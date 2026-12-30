import test from 'node:test'
import assert from 'node:assert/strict'
import { score } from '../src/score.js'
import { draftLyrics } from '../src/lyricDraft.js'
import { compareLyrics } from '../src/compare.js'
import { initialSong, scenes, useScene, interpret } from '../src/data.js'

test('场景预设可重演，每种配器都有可演奏的音符', () => {
  for (const scene in scenes) {
    const song = { ...initialSong, ...useScene(scene) }
    const tracks = score(song)
    assert.deepEqual(score(song), tracks)
    assert.equal(tracks.length, song.tracks.length)
    for (const notes of tracks) {
      assert(notes.length > 0)
      assert(
        notes.every(
          (n) =>
            n.time >= 0 &&
            n.duration > 0 &&
            n.time + n.duration <= song.duration + 0.001 &&
            n.midi >= 0 &&
            n.midi < 128,
        ),
      )
    }
    assert.notDeepEqual(tracks, score({ ...song, seed: song.seed + 223 }))
  }
})
test('本地关键词影响配器与速度', () => {
  const result = interpret({ ...initialSong, prompt: '缓慢，长笛和钢琴，去掉贝斯' })
  assert.equal(result.bpm, 78)
  assert(result.tracks.some((t) => t.instrument === 'flute'))
  assert(!result.tracks.some((t) => t.instrument === 'bass'))
})
test('歌词有段落与不同版本，查重忽略标点与分段标签', () => {
  const lyric = draftLyrics(initialSong)
  assert.match(lyric, /\[副歌\]/)
  assert.notEqual(draftLyrics(initialSong), lyric)
  assert.equal(compareLyrics(lyric, lyric.replaceAll('\n', '，')), 100)
  assert.equal(compareLyrics(lyric, ''), 0)
})
