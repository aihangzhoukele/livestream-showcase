import React, { useState, useEffect, useRef } from 'react'
import WaveSurfer from 'wavesurfer.js'
import {
  Pencil,
  Pause,
  Play,
  VolumeX,
  Volume1,
  Volume2,
  LoaderCircle,
  Clapperboard,
  Repeat,
} from 'lucide-react'
import { renderSong, wavBlob } from './engine'
import { fmt, audioId, keyLabel } from './data'
import { IconBtn, Range } from './ui'

function compact(samples) {
  const peaks = new Float32Array(3600)
  let max = 0.001
  for (let i = 0; i < peaks.length; i++) {
    let sum = 0
    const from = Math.floor((i * samples.length) / peaks.length),
      to = Math.floor(((i + 1) * samples.length) / peaks.length)
    for (let j = from; j < to; j += 3) sum += samples[j] ** 2
    peaks[i] = Math.sqrt((sum * 3) / (to - from))
    max = Math.max(max, peaks[i])
  }
  return peaks.map((p) => Math.min(1, (p / max) * 1.22))
}

export function usePlayer(song, notify) {
  const waveEl = useRef(null),
    wave = useRef(null),
    audio = useRef(null),
    intent = useRef(false),
    project = useRef(null)
  const [pos, setPos] = useState(0),
    [playing, setPlaying] = useState(false),
    [ready, setReady] = useState(''),
    [loop, setLoop] = useState(false)
  const [progress, setProgress] = useState(0),
    [peaks, setPeaks] = useState([]),
    [volume, setVolume] = useState(78),
    [error, setError] = useState(false)
  const id = audioId(song)
  const busy = id !== ready
  useEffect(() => {
    const w = (wave.current = WaveSurfer.create({
      container: waveEl.current,
      waveColor: 'rgba(215,237,239,.68)',
      progressColor: '#64ffd1',
      height: 54,
      barWidth: 2,
      barGap: 2,
      barRadius: 2,
      barMinHeight: 2,
      cursorWidth: 2,
      cursorColor: '#7affd0',
      dragToSeek: true,
      hideScrollbar: true,
      autoScroll: false,
    }))
    w.on('timeupdate', (n) => setPos(n))
    w.on('play', () => setPlaying(true))
    w.on('pause', () => setPlaying(false))
    w.on('finish', () => {
      if (!w.getMediaElement().loop) {
        intent.current = false
        w.setTime(0)
        setPlaying(false)
      }
    })
    return () => {
      w.destroy()
      wave.current = null
    }
  }, [])
  useEffect(() => {
    wave.current.setVolume(volume / 100)
  }, [volume])
  useEffect(() => {
    wave.current.getMediaElement().loop = loop
  }, [loop])
  useEffect(() => {
    const w = wave.current,
      cancel = new AbortController(),
      changed = project.current !== song.id
    if (changed) {
      intent.current = false
      project.current = song.id
      setPeaks([])
      setPos(0)
    }
    w.pause()
    setReady('')
    setError(false)
    setProgress(0)
    const timer = setTimeout(
      async () => {
        try {
          let nextPeaks = []
          const buffer = await renderSong(song, {
            signal: cancel.signal,
            onProgress: setProgress,
            onPeaks: (i, v) => {
              nextPeaks[i] = v
            },
          })
          if (cancel.signal.aborted) return
          const time = changed ? 0 : w.getCurrentTime()
          const blob = wavBlob(buffer)
          await w.loadBlob(blob, [compact(buffer.getChannelData(0))], buffer.duration)
          if (cancel.signal.aborted) return
          audio.current = { id, buffer, blob }
          w.setTime(time >= buffer.duration ? 0 : time)
          setPeaks(nextPeaks)
          setReady(id)
          if (intent.current)
            w.play().catch(() => {
              intent.current = false
              notify('浏览器暂停了自动播放，点击播放即可试听')
            })
        } catch (e) {
          if (!cancel.signal.aborted) {
            console.error(e)
            setError(true)
            intent.current = false
            notify('合成失败，请调整时长后重试')
          }
        }
      },
      changed ? 5 : 230,
    )
    return () => {
      clearTimeout(timer)
      cancel.abort()
    }
  }, [id])
  function seek(time) {
    if (!busy) wave.current.setTime(Math.max(0, Math.min(song.duration, time)))
  }
  function pause() {
    intent.current = false
    wave.current?.pause()
  }
  function toggle() {
    if (busy) return
    if (wave.current.isPlaying()) pause()
    else {
      intent.current = true
      wave.current.play().catch(() => {
        intent.current = false
        notify('请再点击一次播放')
      })
    }
  }
  return {
    waveEl,
    seek,
    toggle,
    pause,
    pos,
    playing,
    loop,
    setLoop,
    volume,
    setVolume,
    busy,
    progress,
    peaks,
    error,
    audio: !busy && audio.current?.id === id ? audio.current : null,
  }
}

export function Hero({ song, player: p, rename, visible }) {
  const last = useRef(78)
  return (
    <section className={'hero' + (visible ? '' : ' hidden')} aria-label="作品试听">
      <div className="heroArt"></div>
      <div className="heroInner">
        <div className="tag">
          <Clapperboard size={14} />
          漫剧配乐
        </div>
        <div className="heroTitle">
          <h1 title={song.title}>{song.title}</h1>
          <IconBtn icon={Pencil} size={17} label="重命名作品" onClick={rename} />
        </div>
        <div className="meta">
          <span>{song.scene}</span>
          <b />
          <span>{song.style}</span>
          <b />
          <span>{song.bpm} BPM</span>
          <b />
          <span>{keyLabel(song)}</span>
        </div>
        <div className="player">
          <button
            title={p.playing ? '暂停 (空格)' : '播放 (空格)'}
            aria-label={p.playing ? '暂停' : '播放'}
            onClick={p.toggle}
            disabled={p.busy}
            className="play"
          >
            {p.busy ? (
              <LoaderCircle className="spin" size={23} />
            ) : p.playing ? (
              <Pause size={21} fill="currentColor" />
            ) : (
              <Play size={21} fill="currentColor" />
            )}
          </button>
          <span className="time">{fmt(p.pos)}</span>
          <div className={'wave' + (p.busy ? ' loading' : '')}>
            <div
              role="slider"
              tabIndex="0"
              aria-label="播放进度"
              aria-valuemin="0"
              aria-valuemax={song.duration}
              aria-valuenow={Math.floor(p.pos)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
                  p.seek(p.pos + (e.key === 'ArrowRight' ? 5 : -5))
              }}
              ref={p.waveEl}
            />
            {p.busy && (
              <div className="synthProgress">
                {p.error ? '合成失败' : '合成音轨中 ' + Math.round(100 * p.progress) + '%'}
              </div>
            )}
          </div>
          <span className="time">{fmt(song.duration)}</span>
          <div className="playerEnd">
            <IconBtn
              icon={Repeat}
              size={19}
              label={p.loop ? '关闭循环' : '循环播放'}
              className={p.loop ? 'active' : ''}
              aria-pressed={p.loop}
              onClick={() => p.setLoop(!p.loop)}
            />
            <i />
            <IconBtn
              icon={p.volume === 0 ? VolumeX : p.volume < 50 ? Volume1 : Volume2}
              size={20}
              label={p.volume ? '静音' : '取消静音'}
              onClick={() => {
                if (p.volume) last.current = p.volume
                p.setVolume(p.volume ? 0 : last.current)
              }}
            />
            <Range label="主音量" value={p.volume} onChange={p.setVolume} color="#f0f5f4" />
          </div>
        </div>
      </div>
    </section>
  )
}
