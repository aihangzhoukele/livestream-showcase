// The arrangement is generated from scale degrees. A saved seed always reproduces
// the same performance, even after a mixer change or a MIDI round-trip export.
import { Note, Scale } from 'tonal'

export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const lengthOf = (song) => clamp(+song.duration || 30, 0.1, 600)
export const tempoOf = (song) => clamp(+song.bpm || 88, 30, 260)
export const levelOf = (track) => clamp(track.volume ?? 0.75)

export function random(seed) {
  let s = seed | 0
  return () => {
    let z = (s += 0x6d2b79f5)
    z = Math.imul(z ^ (z >>> 15), z | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

// Dynamics, tonic-relative progressions and register. Zero is the tonic.
const scenes = {
  都市夜景: [0.46, [0, 5, 2, 6, 3, 5, 0, 6], [5, 3, 0, 4, 1, 3, 5, 4], 72],
  奇幻冒险: [0.78, [0, 2, 5, 6, 0, 3, 5, 6], [0, 4, 5, 3, 5, 3, 0, 4], 78],
  温馨日常: [0.42, [0, 3, 6, 2, 5, 2, 3, 0], [0, 2, 3, 4, 0, 5, 1, 4], 75],
  紧张追逐: [0.96, [0, 0, 5, 6, 0, 3, 5, 4], [0, 0, 5, 4, 5, 5, 3, 4], 69],
  浪漫邂逅: [0.5, [2, 6, 0, 5, 3, 6, 2, 5], [3, 4, 2, 5, 1, 4, 0, 0], 74],
  离别回忆: [0.27, [0, 6, 5, 3, 5, 2, 3, 4], [5, 3, 0, 4, 3, 2, 1, 4], 71],
}

const styles = {
  // room, swing (beats), energy offset, keyboard pattern (half-beat slots)
  电影感: [0.58, 0, 0, [0, 2, 3, 6]],
  氛围电子: [0.65, 0.016, 0.02, [0, 1, 3, 4, 5, 7]],
  流行: [0.29, 0.02, 0.12, [0, 3, 4, 6]],
  古风: [0.5, 0, -0.04, [0, 2, 3, 4, 6, 7]],
  'Lo-Fi': [0.32, 0.108, -0.07, [0, 3, 6]],
  摇滚: [0.18, 0.009, 0.2, [0, 1, 2, 3, 4, 5, 6, 7]],
}
export function settings(song) {
  const [room, swing, lift, slots] = styles[song.style] ?? styles.电影感
  const [base, minor, major, center] = scenes[song.scene] ?? scenes.都市夜景
  const energy = clamp(song.energy ?? base + lift)
  return {
    room: clamp(song.reverb ?? room),
    swing,
    slots,
    energy,
    center,
    progression: song.mode === 'major' ? major : minor,
  }
}

function diatonic(song) {
  const key = Note.get(song.key ?? 'D').pc || 'D'
  const tonic = Note.midi(key + '4')
  const offsets = Scale.get(key + (song.mode === 'major' ? ' major' : ' minor')).notes.map(
    (note) => (Note.chroma(note) - Note.chroma(key) + 12) % 12,
  )
  return (degree) => tonic + offsets[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7)
}

function near(note, target) {
  return note + 12 * Math.round((target - note) / 12)
}

// Give the phrase a recurring rhythm and a complementary answer. Long notes
// rest on chord tones; quick passing tones follow the chosen scale.
function motif(rng, energy, pentatonic, major) {
  const patterns = [
    [0, 1.5, 2, 3.5],
    [0, 0.5, 2, 3],
    [0.5, 1.5, 2, 3],
    [0, 1, 2.5, 3.5],
    [0, 1.5, 2.5],
    [0.5, 1, 2.5],
    [0, 1, 2],
    [0, 2, 3.5],
  ]
  const contours = [
    [0, 1, 2, 4, 2],
    [4, 3, 2, 0, 2],
    [2, 1, 0, 2, 4],
    [0, 2, 4, 2, 0],
    [2, 4, 2, 0, 2],
    [4, 2, 0, -1, 0],
    [2, 0, -1, 0, 2],
    [0, 2, 1, 0, 2],
  ]
  const permitted = major ? [0, 1, 2, 4, 5] : [0, 2, 3, 4, 6]
  return [0, 1, 2, 3].map((i) => {
    const index = Math.floor(rng() * 4) + (i % 2 || energy < 0.4 ? 4 : 0)
    const times = patterns[index].slice()
    if (energy < 0.32 && i % 2) times.pop()
    if (energy > 0.72 && times[1] > 0.5) times.splice(1, 0, 0.5)
    const turn = Math.floor(rng() * contours.length)
    return (root, phrase, note, target, previous) => {
      const offsets = contours[(turn + phrase * 3) % contours.length]
      return times.map((t, j) => {
        const len = (times[j + 1] ?? 4) - t
        const preferred = offsets[j]
        const options = [preferred, 0, 2, 4].filter(
          (d) => (len <= 1 || d % 2 === 0) && (!pentatonic || permitted.includes((root + d + 7) % 7)),
        )
        const focus = previous ? 0.65 * previous + 0.35 * target : target
        // Minimize large jumps, while allowing the motif to reach beyond one octave.
        const candidates = (options.length ? options : [0])
          .map((d, k) => {
            const midi = near(note(root + d), clamp(focus, 61, 79))
            const leap = previous ? Math.abs(midi - previous) : 0
            const cost =
              (k === 0 ? 0 : 2.7) +
              0.38 * Math.abs(midi - target) +
              Math.max(0, midi - 82) +
              1.4 * Math.max(0, leap - 5) +
              (midi === previous ? (j === 0 ? 1.4 : 5) : 0)
            return { midi, cost }
          })
          .sort((a, b) => a.cost - b.cost)
        previous = candidates[0].midi
        return [t, previous, len]
      })
    }
  })
}

function percussion(put, bar, energy, style, rng, ending) {
  const film = style === '电影感' || style === '古风'
  const rock = style === '摇滚'
  const slow = energy < 0.38
  // MIDI channel 10: kick, low tom, rim, snare, closed hats and ride.
  put(0, 36, 0.6, 0.88)
  if (ending) {
    if (energy > 0.5) put(0, 49, 2, 0.58)
    return
  }
  if (film) {
    put(2, 41, 0.85, 0.62)
    if (!slow) put(3.5, 41, 0.6, 0.4)
    if (energy > 0.64) {
      put(1.5, 36, 0.6, 0.62)
      put(3, 38, 0.6, 0.56)
    }
    if (bar % 4 === 0) put(0, 49, 2, 0.36)
  } else {
    for (const beat of slow ? [2] : [1, 3]) put(beat, rock || style === '流行' ? 38 : 37, 0.45, 0.8)
    if (!slow || bar % 2) put(style === 'Lo-Fi' ? 2.5 : 2, 36, 0.7, 0.79)
    if (style === '氛围电子' && energy > 0.5) {
      put(1, 36, 0.6, 0.6)
      put(3, 36, 0.6, 0.6)
    } else if (bar % 2 && energy > 0.4) put(1.5, 36, 0.65, 0.61)
    if (rock && bar % 4 === 0) put(0, 49, 2, 0.85)
  }
  if (!film || energy > 0.35) {
    for (let i = 0; i < 8; i++) {
      if ((slow || (film && energy < 0.72)) && !(i % 2)) continue
      if (i > 0 && rng() < 0.12) continue
      put(i / 2, 42, 0.24, (i % 2 ? 0.58 : 0.36) * (film ? 0.58 : 1))
    }
  }
  if (bar % 4 === 3 && energy > 0.47) {
    put(3.5, 41, 0.35, 0.68)
    put(3.75, 41, 0.25, 0.46)
  }
}

export function score(song) {
  const { swing, slots, energy, center, progression } = settings(song)
  const note = diatonic(song)
  const beat = 60 / tempoOf(song)
  const seconds = lengthOf(song)
  const nBars = Math.ceil(seconds / (beat * 4) - 1e-8)
  const seed = (song.seed ?? 1) | 0
  const rng = random(seed)
  const themes = motif(rng, energy, song.style === '古风', song.mode === 'major')
  const offset = rng() < 0.46 ? 4 : 0
  const priority = ['flute', 'piano', 'guitar', 'synth', 'bells', 'choir', 'strings']
  const lead = priority.find((id) => song.tracks.some((t) => t.instrument === id))
  const ranks = new Map()
  return song.tracks.map((track) => {
    const id = track.instrument
    const rank = ranks.get(id) || 0
    ranks.set(id, rank + 1)
    const primary = id === lead && rank === 0
    const human = random(seed ^ (id.charCodeAt(0) * 12289) ^ ((rank + 1) * 9721))
    const events = []
    let previous = null
    for (let bar = 0; bar < nBars; bar++) {
      const beatsLeft = seconds / beat - bar * 4
      const ending = beatsLeft < 4.8 && (beatsLeft >= 0.8 || bar === 0)
      if (beatsLeft < 0.8 && bar > 0) break
      const phrase = Math.floor(bar / 4) % 2
      const section = Math.floor(bar / 8) % 3
      const opening = bar < 2 && nBars > 5
      const reduced = section === 1 && bar % 8 < 2
      // Let the melody enter on its own, make room for dialogue, then build back up.
      const light = nBars > 8 && energy < 0.74
      const backing = !primary && song.tracks.length > 1
      const drop = light && backing && !ending && (opening || reduced)
      const dynamics = drop
        ? id === 'drums' || id === 'bass'
          ? 0.18
          : 0.5
        : ending
          ? 0.68
          : opening
            ? 0.8
            : reduced
              ? 0.68
              : phrase
                ? 1.05
                : 0.91
      const intensity = (0.8 + energy * 0.25) * dynamics * [1, 0.86, 1.06, 0.77][bar % 4]
      const density = opening || reduced ? energy * 0.65 : energy
      const root = ending ? 0 : progression[(bar + offset) % progression.length]
      const chord = [0, 2, 4].map((d) => near(note(root + d), 61)).sort((a, b) => a - b)
      const low = near(note(root), 40)
      const put = (at, midi, beats, amplitude) => {
        const swingOffset = at % 1 === 0.5 ? swing : 0
        const jitter = (human() - 0.5) * (id === 'drums' ? 0.007 : 0.016)
        const time = Math.max(0, (bar * 4 + at + swingOffset) * beat + jitter)
        const duration = Math.min(beats * beat, seconds - time)
        const velocity = clamp(amplitude * intensity * (0.91 + human() * 0.15), 0.02, 1)
        if (duration >= 0.036) events.push({ time, duration, midi, velocity })
      }
      if (id === 'drums') {
        percussion(put, bar, density, song.style, human, ending)
        continue
      }
      if (id === 'bass') {
        put(0, low, ending ? beatsLeft : energy > 0.65 ? 1.3 : 2.55, 0.79)
        if (!ending) {
          if (energy > 0.65) put(1.5, low + 12, 0.4, 0.5)
          put(
            energy > 0.65 ? 2 : 2.75,
            bar % 2 ? near(note(root + 4), low + 5) : low,
            energy > 0.65 ? 0.9 : 1.05,
            0.62,
          )
          if (energy > 0.65) put(3, low, 0.78, 0.55)
        }
        continue
      }
      if (primary) {
        const target = center + (phrase ? 2 : 0) + (id === 'choir' ? -5 : 0)
        const phraseNotes = ending
          ? [[0, near(note(0), target), beatsLeft]]
          : themes[(bar + (section === 1 ? 2 : 0)) % 4](root, phrase, note, target, previous)
        for (const [at, pitch, len] of phraseNotes) {
          put(at, pitch, Math.max(0.16, len * 0.95), at === 0 ? 0.91 : 0.78)
          previous = pitch
        }
      }
      if (id === 'strings' || id === 'choir' || (id === 'synth' && !primary)) {
        const size = primary ? 2 : 3
        for (let i = 0; i < size; i++) {
          const pitch = id === 'choir' ? chord[i] : chord[i] - (i === 2 && !primary ? 12 : 0)
          const pulse = density > 0.74 && id !== 'choir' && !ending
          if (pulse) {
            for (const tick of [0, 1.5, 2, 3]) put(tick + 0.012 * i, pitch, 0.69, 0.48)
          } else {
            put(0.024 * i, pitch - (primary ? 12 : 0), ending ? beatsLeft : 3.85, primary ? 0.38 : 0.59)
          }
        }
      } else if (id === 'bells' && !primary) {
        const at = bar % 2 ? 2.5 : 0.5
        put(ending ? 0 : at, near(note(root + 4), 81), 1.5, 0.56)
        if (!ending) put(at + 0.5, near(note(root + (bar % 2 ? 2 : 0)), 77), 1.3, 0.42)
      } else if (id === 'piano' || id === 'guitar' || id === 'synth') {
        const strum = song.style === '流行' || song.style === '摇滚' || song.style === 'Lo-Fi'
        if (ending || (strum && (id !== 'guitar' || primary))) {
          const steps = ending ? [0] : song.style === '摇滚' ? [0, 1, 1.5, 2, 3, 3.5] : [0, 1.5, 3]
          for (const step of steps) {
            chord.forEach((pitch, i) =>
              put(
                step + i * 0.024,
                pitch - (i === 2 ? 12 : 0),
                ending ? beatsLeft : song.style === '摇滚' ? 0.43 : 0.96,
                primary ? 0.34 : 0.54,
              ),
            )
          }
        } else {
          const arp = [low + 12, near(note(root + 4), 57), near(note(root + 2), 62), near(note(root), 65)]
          slots.forEach((tick, i) => {
            if (reduced && i % 2) return
            const j = (phrase ? [0, 2, 1, 3, 2, 1, 2, 3] : [0, 1, 2, 1, 3, 2, 1, 2])[i]
            put(tick / 2, arp[j], 1.34, (i ? 0.45 : 0.62) * (primary ? 0.84 : 1))
          })
        }
      } else if (!primary) {
        put(1.5, near(note(root + 2), 75), 1.6, 0.55)
      }
    }
    events.sort((a, b) => a.time - b.time)
    // A single MIDI channel cannot release two overlapping instances of the
    // same pitch independently. Merge unisons; retrigger repeated notes.
    const last = new Map()
    return events.filter((event) => {
      const prior = last.get(event.midi)
      if (prior && prior.time + prior.duration > event.time) {
        const gap = event.time - prior.time
        if (gap < 0.05) {
          prior.velocity = Math.max(prior.velocity, event.velocity)
          prior.duration = Math.max(prior.duration, gap + event.duration)
          return false
        }
        prior.duration = gap - 0.004
      }
      last.set(event.midi, event)
      return true
    })
  })
}
