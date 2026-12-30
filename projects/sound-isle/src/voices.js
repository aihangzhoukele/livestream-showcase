import { random } from './score.js'

// All instruments are synthesized here. No downloaded recordings or IRs.
// Tuple values: program, default pan, mix gain, attack, release, room send, cutoff.
export const voices = {
  piano: [0, -0.16, 0.28, 0.004, 0.46, 0.69, 8400],
  guitar: [24, -0.28, 0.245, 0.006, 0.27, 0.54, 9400],
  strings: [48, 0.23, 0.153, 0.24, 0.49, 0.86, 6700],
  bass: [33, 0, 0.256, 0.008, 0.16, 0.1, 2800],
  synth: [89, 0.19, 0.18, 0.075, 0.36, 0.75, 3900],
  flute: [73, -0.085, 0.228, 0.066, 0.23, 1, 7600],
  bells: [10, 0.35, 0.21, 0.005, 0.91, 1, 12800],
  choir: [52, -0.09, 0.155, 0.255, 0.62, 0.91, 6100],
  drums: [0, 0, 0.53, 0.001, 0.12, 0.29, 15800],
}

const tau = Math.PI * 2
const cache = new Map()

// A damped sinusoidal oscillator via a two-pole recurrence. The fundamental,
// resonances and attack transients can each decay at a different rate.
function partial(data, rate, pitch, level, decay = 0, phase = 0) {
  if (pitch >= rate * 0.47 || level < 0.0002) return
  const angle = (tau * pitch) / rate
  const f = Math.exp(-decay / rate)
  const a = 2 * Math.cos(angle) * f
  const b = f * f
  let prev = level * Math.sin(phase - angle)
  let now = level * Math.sin(phase)
  const stop = decay ? Math.min(data.length, Math.ceil((rate * 10) / decay)) : data.length
  for (let i = 0; i < stop; i++) {
    data[i] += now
    const next = a * now - b * prev
    prev = now
    now = next
  }
}

function percussion(out, sr, pitch, rng) {
  let phi = 0
  let previous = 0
  let smooth = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / sr
    const noise = rng() * 2 - 1
    smooth += 0.32 * (noise - smooth)
    const high = noise - previous
    previous = noise
    if (pitch === 36 || pitch === 41) {
      const isKick = pitch === 36
      phi += (tau * ((isKick ? 49 : 84) + 109 * Math.exp(-t * (isKick ? 45 : 28)))) / sr
      out[i] =
        Math.sin(phi) * Math.exp(-t * (isKick ? 8.3 : 6.6)) * (isKick ? 1 : 0.68) +
        smooth * 0.41 * Math.exp(-t * 71) +
        Math.sin(1.99 * phi) * 0.18 * Math.exp(-t * 19)
    } else if (pitch === 37 || pitch === 38) {
      const rim = pitch === 37
      out[i] =
        (0.46 * Math.sin(t * tau * (rim ? 466 : 187)) + 0.21 * Math.sin(t * tau * (rim ? 1200 : 340))) *
          Math.exp(-t * (rim ? 39 : 23)) +
        (smooth + 0.24 * noise) * (rim ? 0.61 : 1) * Math.exp(-t * (rim ? 24 : 14))
    } else {
      const crash = pitch === 49
      out[i] = (0.37 * high + 0.19 * noise) * Math.exp(-t * (crash ? 3.1 : 39)) * (crash ? 0.5 : 0.58)
    }
  }
}

function pitched(out, rate, instrument, midi, rng) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  const add = (ratio, level, decay, phase = 0) => partial(out, rate, hz * ratio, level, decay, phase)
  if (instrument === 'piano' || instrument === 'guitar') {
    const piano = instrument === 'piano'
    const harmonics = piano
      ? [0.94, 0.41, 0.21, 0.089, 0.113, 0.055, 0.039, 0.024, 0.02, 0.016, 0.014]
      : [0.86, 0.39, 0.29, 0.17, 0.06, 0.028, 0.096, 0.06, 0.049, 0.027, 0.024, 0.02, 0.017, 0.015]
    harmonics.forEach((level, i) => {
      const n = i + 1
      const ratio = n * Math.sqrt(1 + (piano ? 0.00012 : 0.000028) * (n * n - 1))
      const decay = (piano ? 0.84 : 1.37) + (hz / 720) ** 0.91 + i * (piano ? 1.12 : 0.79)
      const phase = i * i * 0.46
      add(ratio, level * (piano ? 0.69 : 1), decay, phase)
      if (piano) add(ratio * 1.0015, level * 0.31, decay + 0.08, phase)
    })
    add(2.004, 0.25, 18)
    add(piano ? 4.91 : 7.125, 0.099, 36)
    for (let i = 0; i < rate * 0.023; i++) out[i] += (rng() - 0.5) * 0.064 * (1 - i / (rate * 0.023)) ** 2
  } else if (instrument === 'bells') {
    add(1, 0.86, 0.89)
    add(2, 0.2, 1.48)
    add(2.763, 0.17, 3)
    add(5.408, 0.124, 5.8)
    add(7.1, 0.046, 6)
    add(1.0035, 0.3, 1.13)
  } else if (instrument === 'bass') {
    add(1, 0.92, 0.32)
    add(2, 0.37, 0.95)
    add(3, 0.14, 1.75)
    add(4, 0.085, 3.4)
    add(5, 0.067, 8.3)
    add(6, 0.07, 14)
  } else if (instrument === 'flute') {
    add(1, 0.89)
    add(2, 0.21)
    add(3, 0.065)
    add(4, 0.034)
    let air = 0
    for (let i = 0; i < out.length; i++) {
      air += 0.49 * (rng() * 2 - 1 - air)
      out[i] += air * 0.055
    }
  } else {
    const choir = instrument === 'choir'
    const synth = instrument === 'synth'
    for (let i = 1; i <= (choir ? 26 : 15); i++) {
      const f = hz * i
      const resonance = (center, width) => Math.exp(-(((f - center) / width) ** 2))
      const level = choir
        ? (0.7 + 0.45 * resonance(420, 170) + 0.9 * resonance(980, 165) + 0.53 * resonance(2360, 280)) /
          i ** 1.32
        : (synth && i % 2 === 0 ? 0.32 : 1) / i ** (synth ? 1.36 : 1.14)
      // Three slightly out-of-tune sections keep a long note in motion.
      const phase = rng() * tau
      add(i, level * 0.58, 0, phase)
      add(i * 0.9958, level * 0.34, 0, phase - 1.3)
      add(i * 1.0051, level * 0.34, 0, phase + 1.1)
    }
    if (synth) add(0.5, 0.26)
  }
}

export function sample(context, instrument, midi) {
  const sr = context.sampleRate
  const key = sr + ':' + instrument + ':' + midi
  if (cache.has(key)) return cache.get(key)
  const rng = random(midi * 41 + instrument.charCodeAt(0))
  const length = instrument === 'drums' ? (midi === 49 ? 2.6 : 0.86) : 5.6
  const buffer = context.createBuffer(1, Math.ceil(sr * length), sr)
  const data = buffer.getChannelData(0)
  if (instrument === 'drums') percussion(data, sr, midi, rng)
  else pitched(data, sr, instrument, midi, rng)
  // Vibrato is part of the cached source, so long sessions do not require an
  // oscillator and an automation graph for each individual note.
  const depth = { choir: 6.2, strings: 3, flute: 8, synth: 2.5 }[instrument]
  if (depth) {
    const speed = tau * (instrument === 'synth' ? 1.6 : 4.87 + depth * 0.08)
    const amp = (sr / speed) * (2 ** (depth / 1200) - 1)
    for (let i = data.length - 1; i > 0; i--) {
      const pos = i - amp * (1 - Math.cos((i * speed) / sr))
      const j = Math.floor(pos)
      data[i] = data[j] + (pos - j) * (data[j + 1] - data[j])
    }
  }
  // Damp the tail of long samples, even for unusually slow tempi.
  const fade = Math.ceil(sr * 0.089)
  for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade
  if (cache.size >= 66) cache.delete(cache.keys().next().value)
  cache.set(key, buffer)
  return buffer
}

// Four coupled delays form a stereo room. A normalized Hadamard transform
// distributes the reflections; high-frequency damping darkens the tail.
export function addRoom(buffer, send, amount) {
  const sr = buffer.sampleRate
  const line = (ms) => new Float32Array(Math.round((sr * ms) / 1000))
  const a = line(29.73),
    b = line(33.87),
    c = line(41.11),
    d = line(47.33)
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  const allpass = (ms) => {
    const delay = line(ms)
    let j = 0
    return (x) => {
      const v = delay[j] - 0.62 * x
      delay[j] = x + 0.62 * v
      if (++j === delay.length) j = 0
      return v
    }
  }
  const diffuse1 = allpass(8.37),
    diffuse2 = allpass(5.13)
  const wideL = allpass(3.49),
    wideR = allpass(4.1)
  const gain = amount * 0.32
  let ia = 0,
    ib = 0,
    ic = 0,
    id = 0
  let va = 0,
    vb = 0,
    vc = 0,
    vd = 0
  let low = 0,
    input = 0
  for (let i = 0; i < send.length; i++) {
    low += 0.019 * (send[i] - low)
    input += 0.46 * (send[i] - low - input)
    const x = diffuse2(diffuse1(input))
    va += 0.65 * (a[ia] - va)
    vb += 0.65 * (b[ib] - vb)
    vc += 0.65 * (c[ic] - vc)
    vd += 0.65 * (d[id] - vd)
    a[ia] = x + 0.413 * (va + vb + vc + vd)
    b[ib] = x + 0.413 * (va - vb + vc - vd)
    c[ic] = x + 0.413 * (va + vb - vc - vd)
    d[id] = x + 0.413 * (va - vb - vc + vd)
    if (++ia === a.length) ia = 0
    if (++ib === b.length) ib = 0
    if (++ic === c.length) ic = 0
    if (++id === d.length) id = 0
    left[i] += gain * wideL(va + vc)
    right[i] += gain * wideR(vb + vd)
  }
}
