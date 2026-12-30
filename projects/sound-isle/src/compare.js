import Meyda from 'meyda'
import dice from 'fast-dice-coefficient'

// One frame = 125 ms. Fingerprints can be saved as JSON without storing audio.
const RATE = 16384
const SIZE = 2048
const percent = (n) => Math.round(100 * Math.max(0, Math.min(1, n)))

async function mono(buffer) {
  if (buffer.numberOfChannels === 1 && buffer.sampleRate === RATE) {
    return buffer.getChannelData(0)
  }
  const context = new OfflineAudioContext(1, Math.ceil(buffer.duration * RATE), RATE)
  const input = context.createBufferSource()
  input.buffer = buffer
  input.connect(context.destination)
  input.start(0)
  return (await context.startRendering()).getChannelData(0)
}

// Locate spectral peaks between 64 Hz and 2 kHz. Interpolation between bins
// improves bass-note resolution, and octave folding makes the score less
// sensitive to the register of a particular instrument.
function pitchClasses(spectrum) {
  const pitch = new Array(12).fill(0)
  for (let i = 8; i <= 250; i++) {
    const a = spectrum[i - 1],
      b = spectrum[i],
      c = spectrum[i + 1]
    if (b <= a || b < c || b < 0.1) continue
    const peak = i + (0.5 * (a - c)) / (a - 2 * b + c)
    const note = Math.round(69 + 12 * Math.log2((peak * RATE) / SIZE / 440))
    pitch[note % 12] += b
  }
  // Suppress the common pitch floor so two unrelated noisy recordings do
  // not appear identical purely because both excite all twelve classes.
  const floor = pitch.reduce((sum, v) => sum + v, 0) / 12
  const prominent = pitch.map((value) => Math.max(0, value - floor))
  const norm = Math.hypot(...prominent) || 1
  return prominent.map((value) => Math.round((value / norm) * 100))
}

// Capture both the average spectral envelope and how it varies over time.
// Normalize each frame before extraction to reduce recording level bias.
function summarize(frames) {
  const stats = []
  for (let i = 0; i < 13; i++) {
    let sum = 0,
      squares = 0
    for (const frame of frames) {
      sum += frame.mfcc[i]
      squares += frame.mfcc[i] ** 2
    }
    const mean = sum / frames.length
    const sd = Math.sqrt(Math.max(0, squares / frames.length - mean ** 2))
    stats.push(Math.round(mean * 100) / 100, Math.round(sd * 100) / 100)
  }
  return stats
}

export async function fingerprint(audioBuffer, onProgress = () => {}) {
  if (!(audioBuffer?.duration >= 0.5)) throw new Error('请选用至少 0.5 秒的音频。')
  onProgress(0)
  const samples = await mono(audioBuffer)
  // Meyda caches filter banks on its receiver. Keep concurrent analyses separate.
  const analyzer = { ...Meyda, sampleRate: RATE, bufferSize: SIZE }
  const window = new Float32Array(SIZE)
  const frames = []
  let peak = 0,
    lastYield = performance.now()
  for (let start = 0; start < samples.length; start += SIZE) {
    let energy = 0
    for (let j = 0; j < SIZE; j++) {
      const value = samples[start + j] || 0
      window[j] = value
      energy += value * value
    }
    const level = Math.sqrt(energy / SIZE)
    peak = Math.max(peak, level)
    if (level > 1e-6) {
      for (let j = 0; j < SIZE; j++) window[j] *= 0.1 / level
      const { mfcc, amplitudeSpectrum } = analyzer.extract(['mfcc', 'amplitudeSpectrum'], window)
      frames.push({ level, mfcc, pitch: pitchClasses(amplitudeSpectrum) })
    } else {
      frames.push({ level: 0 })
    }
    if (performance.now() - lastYield >= 32) {
      onProgress(start / samples.length)
      await new Promise((resolve) => setTimeout(resolve, 0))
      lastYield = performance.now()
    }
  }

  // Ignore leading/trailing silence but preserve pauses inside the piece.
  const audible = (frame) => frame.level > peak * 0.01
  const active = frames.filter(audible)
  if (active.length < 2) throw new Error('有效声音过短或音量过低，请检查音频。')
  const signal = frames.slice(frames.indexOf(active[0]), frames.lastIndexOf(active.at(-1)) + 1)
  const sequence = signal.map((frame) => {
    if (!audible(frame)) return null
    const dynamics = 100 + Math.round(50 * Math.log10(frame.level / peak))
    return [...frame.pitch, dynamics]
  })
  onProgress(1)
  return { version: 1, sequence, timbre: summarize(active) }
}

function normalize(sequence) {
  return sequence.map((frame, i) => {
    if (!frame) return null
    const notes = frame.slice(0, 12)
    const norm = Math.hypot(...notes)
    const dynamics = frame[12] - (sequence[i - 1]?.[12] ?? 0)
    return { notes: notes.map((v) => v / (norm || 1)), norm, dynamics }
  })
}

function match(a, b) {
  let pitch = 0
  for (let i = 0; i < 12; i++) pitch += a.notes[i] * b.notes[i]
  const beat = Math.exp(-Math.abs(a.dynamics - b.dynamics) / 15)
  // Very low rumbles with no detectable notes only have dynamics to compare.
  return !a.norm && !b.norm ? beat : 0.86 * pitch + 0.14 * beat
}

// Offset search supports matching an excerpt against a longer recording.
// Require 80% of the shorter clip, and penalize incomplete overlap.
function align(short, long) {
  const margin = Math.floor(short.length * 0.2)
  const active = Math.max(
    short.filter(Boolean).length,
    long.length === short.length ? long.filter(Boolean).length : 0,
  )
  const scoreAt = (shift, coarse = false) => {
    let score = 0,
      count = 0
    const start = Math.max(0, -shift)
    const end = Math.min(short.length, long.length - shift)
    const size = end - start
    const samples = coarse ? 128 : size
    for (let j = 0; j < samples; j++) {
      // Sample different positions within each interval to avoid locking
      // onto the same beat during the inexpensive first pass.
      const i = start + (coarse ? Math.floor(((j + ((j * 0.618034) % 1)) * size) / samples) : j)
      const a = short[i],
        b = long[i + shift]
      if (!a && !b) continue
      if (a && b) score += match(a, b)
      count++
    }
    return score / Math.max(count, (active * samples) / size)
  }
  let best = scoreAt(0)
  if (best > 0.99999) return best
  const candidates = []
  for (let shift = -margin; shift <= long.length - short.length + margin; shift++) {
    if (!shift) continue
    if (short.length > 320) candidates.push({ shift, score: scoreAt(shift, true) })
    else best = Math.max(best, scoreAt(shift))
  }
  candidates.sort((a, b) => b.score - a.score || Math.abs(a.shift) - Math.abs(b.shift))
  for (const { shift } of candidates.slice(0, 16)) {
    best = Math.max(best, scoreAt(shift))
  }
  return best
}

export function compareAudio(a, b) {
  if (a?.version !== 1 || b?.version !== 1) throw new Error('请重新导入音频以更新特征。')
  const x = normalize(a.sequence),
    y = normalize(b.sequence)
  const similarity = x.length <= y.length ? align(x, y) : align(y, x)
  // Distance across MFCC means and deviations. These scores are heuristic
  // similarities, not calibrated probabilities or a determination of authorship.
  let variance = 0
  for (let i = 0; i < a.timbre.length; i++) {
    variance += ((a.timbre[i] - b.timbre[i]) / (i === 0 ? 3 : 1)) ** 2
  }
  const distance = Math.sqrt(variance / a.timbre.length)
  return { music: percent(similarity), timbre: percent(Math.exp(-distance / 15)) }
}

function cleanLyrics(text) {
  return String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\[[^\]\n]*\]|【[^】\n]*】/g, '')
    .replace(
      /^\s*(主歌|副歌|桥段|前奏|间奏|尾奏|verse|chorus|bridge|intro|outro)\s*\d*\s*[:：]?\s*$/gm,
      '',
    )
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '')
}

export function compareLyrics(textA, textB) {
  const a = cleanLyrics(textA),
    b = cleanLyrics(textB)
  if (!a || !b) return 0
  if (a === b) return 100
  if (a.length < 2 || b.length < 2) return 0
  return percent(dice(a, b))
}
