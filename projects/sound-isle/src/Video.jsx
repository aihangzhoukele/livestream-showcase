import React, { useState, useRef, useEffect } from 'react'
import { Clapperboard, SlidersHorizontal, Upload, Download, AudioLines, Replace, X } from 'lucide-react'
import { Panel, Field, Button, IconBtn } from './ui'
import { Dial } from './Editor'
import { fmt, download } from './data'

function useBlobURL(file) {
  const [url, set] = useState('')
  useEffect(() => {
    if (!file) {
      set('')
      return
    }
    const source = URL.createObjectURL(file)
    set(source)
    return () => URL.revokeObjectURL(source)
  }, [file])
  return url
}
export function Video({ song, edit, player, status, go, notify, file, choose }) {
  const { original = 0.85, music = 0.45, offset = 0 } = song.mix || {}
  const mix = (patch) => edit({ mix: { original, music, offset, ...patch } })
  const input = useRef(null),
    video = useRef(null),
    bgm = useRef(null),
    request = useRef(null)
  const src = useBlobURL(file),
    sound = useBlobURL(player.audio?.blob)
  const [duration, setDuration] = useState(0),
    [error, warn] = useState(''),
    [busy, loading] = useState(false)
  useEffect(() => () => request.current?.abort(), [])
  function sync(force = false) {
    const v = video.current,
      a = bgm.current
    if (!v || !a || !sound) return
    v.volume = original
    a.volume = v.muted ? 0 : music
    a.playbackRate = v.playbackRate
    if (v.paused || v.ended || v.currentTime < offset || v.seeking) {
      a.pause()
      return
    }
    const time = (v.currentTime - offset) % song.duration
    if (force || Math.abs(a.currentTime - time) > 0.18) a.currentTime = time
    if (a.paused) a.play().catch(() => {})
  }
  useEffect(() => {
    sync(true)
  }, [original, music, offset, sound, src])
  function pick(f) {
    if (!f) return
    if (f.size > 500 * 1024 * 1024) return notify('视频超过 500 MB，请选择较小的文件')
    video.current?.pause()
    warn('')
    setDuration(0)
    choose(f)
  }
  const invalid =
    duration > 600
      ? '视频超过 10 分钟，请先裁剪'
      : duration && offset >= duration
        ? '配乐起点必须早于视频结尾'
        : ''
  async function render() {
    video.current?.pause()
    request.current = new AbortController()
    loading(true)
    try {
      const response = await fetch('/api/mix?' + new URLSearchParams({ original, music, offset }), {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'X-Video-Size': String(file.size) },
        body: new Blob([file, player.audio.blob]),
        signal: request.current.signal,
      })
      if (!response.ok) throw Error((await response.json().catch(() => ({}))).error || '视频合成失败。')
      const result = await response.blob()
      if (!result.size || !result.type.startsWith('video/mp4')) throw Error('未收到有效的 MP4 文件。')
      download(result, song.title + '-漫剧配乐.mp4')
      notify('已合成视频，正在下载 MP4')
    } catch (e) {
      if (e.name !== 'AbortError') notify(e.message)
    } finally {
      loading(false)
    }
  }
  return (
    <div className="videoGrid">
      <Panel
        icon={Clapperboard}
        title="漫剧预览"
        className="videoPanel"
        extra={
          file && (
            <Button
              className="small"
              disabled={busy}
              icon={Replace}
              onClick={() => input.current.click()}
            >
              更换视频
            </Button>
          )
        }
      >
        <input
          ref={input}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mov,.m4v,.mkv"
          hidden
          onChange={(e) => {
            pick(e.target.files[0])
            e.target.value = ''
          }}
        />
        {!file ? (
          <button
            className="empty drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              pick(e.dataTransfer.files[0])
            }}
            onClick={() => input.current.click()}
          >
            <Upload size={34} />
            <h2>导入漫剧视频</h2>
            <p>
              点击选择，或将文件拖到这里
              <br />
              推荐 MP4，最长 10 分钟，最大 500 MB
            </p>
          </button>
        ) : (
          <>
            <video
              playsInline
              ref={video}
              src={src || undefined}
              controls
              controlsList="nodownload"
              onLoadedMetadata={(e) => {
                setDuration(e.target.duration)
                sync(true)
              }}
              onError={() => {
                if (src) warn('浏览器无法预览此格式，可尝试在本机直接合成。')
              }}
              onPlay={() => sync(true)}
              onSeeking={() => sync()}
              onSeeked={() => sync(true)}
              onVolumeChange={() => {
                if (bgm.current) bgm.current.volume = video.current.muted ? 0 : music
              }}
              onPause={() => bgm.current?.pause()}
              onTimeUpdate={() => sync()}
            />
            <audio ref={bgm} preload="auto" loop src={sound || undefined} />
            <div className="spread fileInfo">
              <span>{file.name}</span>
              <small>{duration > 0 && fmt(duration)}</small>
              <IconBtn
                icon={X}
                label="移除视频"
                disabled={busy}
                onClick={() => {
                  video.current?.pause()
                  bgm.current?.pause()
                  warn('')
                  setDuration(0)
                  choose(null)
                }}
              />
            </div>
          </>
        )}
        <p className="note">
          {error || '在本机预览和混音，原文件保持不变。视频素材只保留到当前页面关闭或刷新。'}
        </p>
      </Panel>
      <Panel icon={SlidersHorizontal} title="配乐设置" className="form">
        <div className="spread">
          <div className="intro">
            <AudioLines size={17} />
            {song.title} · {fmt(song.duration)}
          </div>
          <button className="textBtn" onClick={() => go('studio')}>
            调整编曲
          </button>
        </div>
        <Dial
          label="视频原声"
          value={original}
          onChange={(original) => mix({ original })}
          left="静音"
          right="原始音量"
        />
        <Dial
          label="背景配乐"
          value={music}
          onChange={(music) => mix({ music })}
          left="静音"
          right="原始音量"
        />
        <Field label="配乐起点（秒）">
          <input
            type="number"
            min="0"
            max="600"
            step=".1"
            value={offset}
            onChange={(e) => mix({ offset: Math.min(600, Math.max(0, Number(e.target.value) || 0)) })}
          />
        </Field>
        {invalid ? (
          <p className="err">{invalid}</p>
        ) : (
          <p className="note">
            从指定位置开始播放配乐，时长不足时自动循环至视频结束。导出以此处的音量设置为准。
          </p>
        )}
        {status.ffmpeg === false && <p className="err">导出需要本机安装 FFmpeg 和 FFprobe。</p>}
        {busy ? (
          <Button icon={X} onClick={() => request.current?.abort()}>
            正在合成 · 点击取消
          </Button>
        ) : (
          <Button
            className="primary large"
            disabled={!file || !player.audio?.blob || !status.ffmpeg || !!invalid}
            icon={Download}
            onClick={render}
          >
            合成并导出 MP4
          </Button>
        )}
      </Panel>
    </div>
  )
}
