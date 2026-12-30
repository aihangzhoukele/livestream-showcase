import MidiPackage from '@tonejs/midi'
import { clamp, lengthOf, tempoOf, levelOf, score, settings } from './score.js'
import { addRoom, sample, voices } from './voices.js'

export { score }

function arrangement(song) {
  const hasSolo = song.tracks.some((track) => track.solo)
  const events = score(song)
  return song.tracks.map((track, index) => ({
    ...track,
    notes: events[index],
    active: !track.muted && levelOf(track) > 0 && (!hasSolo || track.solo) && voices[track.instrument],
  }))
}

function makeBus(ctx, track, song, destination) {
  const id = track.instrument
  const [, pan, mix, , , , cutoff] = voices[id]
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  const warmth = song.style === 'Lo-Fi' ? 0.48 : 1
  const color = 2 ** (3.4 * (clamp(track.tone ?? 0.5) - 0.5))
  filter.frequency.value = Math.min(ctx.sampleRate * 0.46, cutoff * warmth * color)
  filter.Q.value = -0.8
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = clamp(track.pan ?? pan, -1, 1)
  const gain = ctx.createGain()
  gain.gain.value = levelOf(track) * mix
  filter.connect(stereo).connect(gain).connect(destination)
  if (color === 1) return filter
  const shelf = ctx.createBiquadFilter()
  shelf.type = 'highshelf'
  shelf.frequency.value = id === 'bass' ? 145 : 1050
  shelf.gain.value = 18 * (clamp(track.tone ?? 0.5) - 0.5)
  shelf.connect(filter)
  return shelf
}

// Render a mono stem once, then let Web Audio pan and filter it as a unit.
// This also gives the editor a precise pre-fader waveform, even for muted tracks.
function stem(ctx, track) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, ctx.length, rate)
  const out = buffer.getChannelData(0)
  const [, , , attack, release] = voices[track.instrument]
  const drop = Math.exp(-4.4 / (rate * release))
  for (const { midi, time, duration, velocity } of track.notes) {
    const src = sample(ctx, track.instrument, midi).getChannelData(0)
    const start = Math.round(time * rate)
    const hold = Math.round(rate * duration)
    const stop = Math.min(src.length, out.length - start, hold + Math.ceil(rate * release * 1.5))
    const rise = Math.min(Math.round(rate * Math.min(attack, duration * 0.65)), stop)
    const slope = velocity / rise
    const sustain = Math.min(hold, stop)
    let i = 0
    for (; i < rise; i++) out[start + i] += src[i] * slope * i
    for (; i < sustain; i++) out[start + i] += src[i] * velocity
    let gain = velocity
    for (; i < stop; i++) {
      out[start + i] += src[i] * gain
      gain *= drop
    }
  }
  return buffer
}

function waveform(buffer, count) {
  const data = buffer.getChannelData(0)
  const peaks = new Float32Array(count)
  const stride = data.length / count
  let max = 0.00001
  let j = 0
  for (let i = 0; i < count; i++) {
    let peak = 0
    const stop = Math.round((i + 1) * stride)
    for (; j < stop; j++) peak = Math.max(peak, Math.abs(data[j]))
    peaks[i] = peak
    max = Math.max(peak, max)
  }
  for (let i = 0; i < count; i++) peaks[i] /= max
  return peaks
}

function finish(buffer) {
  const intro = Math.floor(0.009 * buffer.sampleRate)
  const tail = Math.min(buffer.length * 0.24, buffer.sampleRate * 1.15)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < data.length; i++) {
      // Fixed gain keeps changes to the mixer audible, including quiet solos.
      const x = data[i] * 1.57
      const fade = Math.min(i / intro, (data.length - 1 - i) / tail, 1)
      data[i] = ((0.949 * x) / Math.sqrt(1 + x * x)) * fade
    }
  }
  return buffer
}

export async function renderSong(song, options = {}) {
  const { signal, onProgress, sampleRate = 44100 } = options
  const progress = (n) => {
    if (signal?.aborted) throw new DOMException('已取消渲染', 'AbortError')
    onProgress?.(n)
  }
  progress(0)
  const tracks = arrangement(song)
  const seconds = lengthOf(song)
  const ctx = new OfflineAudioContext(2, Math.round(sampleRate * seconds), sampleRate)
  const { room } = settings(song)
  const reverb = room && tracks.length ? new Float32Array(ctx.length) : null
  // Pairwise summation keeps floating-point rounding reproducible even when
  // Web Audio schedules parallel branches in a different order.
  let mix
  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i]
    if (i) progress((0.55 * i) / tracks.length)
    if (!track.active && !options.onPeaks) continue
    if (!voices[track.instrument]) continue
    const buffer = stem(ctx, track)
    if (options.onPeaks) options.onPeaks(i, waveform(buffer, options.peakCount ?? 1200))
    if (track.active) {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const sum = ctx.createGain()
      mix?.connect(sum)
      mix = sum
      source.connect(makeBus(ctx, track, song, sum))
      if (reverb) {
        const data = buffer.getChannelData(0)
        const [, , gain, , , send] = voices[track.instrument]
        const level = levelOf(track) * gain * send
        for (let j = 0; j < data.length; j++) reverb[j] += level * data[j]
      }
      source.start()
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  mix?.connect(ctx.destination)
  progress(0.55)
  // Report progress at Web Audio block boundaries during longer mixes.
  const checkpoints = ctx.suspend && ctx.resume ? Math.min(7, Math.floor(seconds / 12)) : 0
  for (let i = 1; i <= checkpoints; i++) {
    const ratio = i / (checkpoints + 1)
    ctx
      .suspend(seconds * ratio)
      .then(() => {
        const resumed = ctx.resume()
        if (!signal?.aborted) onProgress?.(0.55 + 0.28 * ratio)
        return resumed
      })
      .catch(() => {})
  }
  const buffer = await ctx.startRendering()
  progress(0.85)
  if (reverb) addRoom(buffer, reverb, room)
  progress(0.97)
  finish(buffer)
  progress(1)
  return buffer
}

export function wavBlob(buffer) {
  const { sampleRate, numberOfChannels: channels, length } = buffer
  const payload = length * channels * 2
  const bytes = new ArrayBuffer(44 + payload)
  const out = new DataView(bytes)
  const ascii = (offset, text) => {
    for (let i = 0; i < text.length; i++) out.setUint8(offset + i, text.charCodeAt(i))
  }
  ascii(0, 'RIFF')
  out.setUint32(4, 36 + payload, true)
  ascii(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, channels, true)
  out.setUint32(24, sampleRate, true)
  out.setUint32(28, sampleRate * channels * 2, true)
  out.setUint16(32, channels * 2, true)
  out.setUint16(34, 16, true)
  ascii(36, 'data')
  out.setUint32(40, payload, true)
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < length; i++) {
      out.setInt16(44 + 2 * (i * channels + c), Math.round(clamp(data[i], -1, 1) * 32767), true)
    }
  }
  return new Blob([bytes], { type: 'audio/wav' })
}

export function midiBlob(song) {
  const midi = new MidiPackage.Midi()
  midi.header.setTempo(tempoOf(song))
  midi.header.timeSignatures = [{ ticks: 0, timeSignature: [4, 4] }]
  midi.header.update()
  let channel = 0
  for (const track of arrangement(song)) {
    if (!track.active) continue
    const out = midi.addTrack()
    out.name = track.instrument
    const [program, pan] = voices[track.instrument]
    if (channel === 9) channel++
    out.channel = track.instrument === 'drums' ? 9 : channel++ % 16
    out.instrument.number = program
    out.addCC({ number: 10, time: 0, value: 0.5 + clamp(track.pan ?? pan, -1, 1) * 0.5 })
    for (const event of track.notes) {
      out.addNote({ ...event, velocity: Math.max(1 / 127, levelOf(track) * event.velocity) })
    }
  }
  return new Blob([midi.toArray()], { type: 'audio/midi' })
}
