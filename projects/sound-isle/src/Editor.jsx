import React, { useMemo } from 'react'
import {
  Plus,
  AudioLines,
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Headphones,
  SlidersVertical,
  Trash2,
  Check,
  Music2,
  Minus,
  Dices,
  Clapperboard,
  Settings2,
  Play,
  Pause,
} from 'lucide-react'
import {
  fmt,
  scenes,
  styles,
  keyLabel,
  tonalities,
  instruments,
  newTrack,
  useScene,
  interpret,
} from './data'
import { IconBtn, Button, Select, Field, Panel, Range, Dialog } from './ui'
import { settings } from './score'
import { voices } from './voices'

export function Arrangement({ song, edit, generate, open, notify }) {
  const preset = (scene) => edit(useScene(scene))
  const shuffle = () => {
    const choices = Object.keys(scenes).filter((s) => s !== song.scene)
    preset(choices[Math.floor(Math.random() * choices.length)])
    notify('已切换场景和推荐配器')
  }
  return (
    <Panel
      className="composition"
      icon={SlidersHorizontal}
      title="创作设置"
      extra={
        <IconBtn
          icon={RotateCcw}
          size={16}
          label="重置当前场景参数"
          onClick={() => {
            edit({ ...useScene(song.scene), duration: 60 })
            notify('已恢复当前场景的默认设置')
          }}
        />
      }
    >
      <div className="composeFields">
        <div className="split">
          <Field label="使用场景">
            <Select
              icon={Clapperboard}
              aria-label="使用场景"
              options={Object.keys(scenes)}
              value={song.scene}
              onChange={preset}
            />
          </Field>
          <Field label="音乐风格">
            <Select
              icon={Music2}
              aria-label="音乐风格"
              options={styles}
              value={song.style}
              onChange={(style) => edit({ style, reverb: undefined })}
            />
          </Field>
        </div>
        <div className="trio">
          <Field label="速度 (BPM)">
            <span className="stepper">
              <button aria-label="减速" onClick={() => edit({ bpm: Math.max(40, song.bpm - 1) })}>
                <Minus size={14} />
              </button>
              <input
                key={song.bpm}
                type="number"
                aria-label="速度"
                min="40"
                max="200"
                defaultValue={song.bpm}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.target.blur()
                }}
                onBlur={(e) => {
                  const bpm = Math.max(40, Math.min(200, Math.round(+e.target.value || song.bpm)))
                  e.target.value = bpm
                  edit({ bpm })
                }}
              />
              <button aria-label="加速" onClick={() => edit({ bpm: Math.min(200, song.bpm + 1) })}>
                <Plus size={14} />
              </button>
            </span>
          </Field>
          <Field label="调式">
            <Select
              aria-label="调式"
              options={tonalities}
              value={keyLabel(song)}
              onChange={(v) => edit({ key: v[0], mode: v.includes('小') ? 'minor' : 'major' })}
            />
          </Field>
          <Field label="时长">
            <Select
              aria-label="时长"
              options={[10, 15, 20, 30, 45, 60, 90, 120, 150, 180].map((n) => [n, fmt(n)])}
              value={song.duration}
              onChange={(duration) => edit({ duration: +duration })}
            />
          </Field>
        </div>
        <div className="field prompt">
          <div className="spread">
            <label htmlFor="prompt">场景描述</label>
            <button className="textBtn" title="随机换一套场景与配器" onClick={shuffle}>
              <Dices size={15} />
              换个灵感
            </button>
          </div>
          <div className="promptBox">
            <textarea
              id="prompt"
              placeholder="写下画面、情绪或想听到的乐器…"
              maxLength="300"
              value={song.prompt}
              onChange={(e) => edit({ prompt: e.target.value })}
            />
            <small>{song.prompt.length}/300</small>
          </div>
        </div>
        <Button className="primary large" icon={Sparkles} onClick={() => generate(interpret(song))}>
          生成配乐
        </Button>
      </div>
    </Panel>
  )
}

const TrackWave = React.memo(function TrackWave({ peaks }) {
  const d = useMemo(() => {
    if (!peaks?.length) return ''
    const n = 520
    let p = ''
    for (let i = 0; i < n; i++) {
      let a = 0
      for (let j = Math.floor((i * peaks.length) / n); j < ((i + 1) * peaks.length) / n; j++)
        a = Math.max(a, peaks[j] || 0)
      const h = Math.max(0.65, Math.min(29, Math.pow(a, 0.85) * 30))
      p += 'M' + i * 2 + ' ' + (30 - h).toFixed(1) + 'v' + (h * 2).toFixed(1)
    }
    return p
  }, [peaks])
  return (
    <svg viewBox="0 0 1040 60" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.62" />
    </svg>
  )
})
export function Mixer({ song, player: p, open, updateTrack }) {
  const solo = song.tracks.some((t) => t.solo)
  const seek = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    p.seek(((e.clientX - r.x) / r.width) * song.duration)
  }
  return (
    <Panel
      className="mix"
      icon={AudioLines}
      title="音轨混音"
      count={song.tracks.length}
      extra={
        <Button className="small" icon={Plus} onClick={() => open('add')}>
          添加音轨
        </Button>
      }
    >
      <div className="timeline">
        <div className="ruler">
          <span>音轨</span>
          <div onClick={seek}>
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i}>{fmt((song.duration * i) / 4)}</span>
            ))}
          </div>
        </div>
        {song.tracks.map((t, i) => {
          const [name, Icon, color] = instruments[t.instrument]
          const dimmed = t.muted || (solo && !t.solo) || !t.volume
          const patch = (fields) => updateTrack(i, fields)
          return (
            <div
              key={t.instrument}
              className={'lane' + (dimmed ? ' dimmed' : '')}
              style={{ '--track': color }}
            >
              <div className="trackControl">
                <button
                  title={'编辑' + name + '音色'}
                  className="trackName"
                  onClick={() => open('track', i)}
                >
                  <Icon size={18} />
                  <span>{name}</span>
                  <Settings2 size={14} />
                </button>
                <Range
                  label={name + '音量'}
                  color={color}
                  value={Math.round(100 * t.volume)}
                  onChange={(v) => patch({ volume: v / 100 })}
                />
              </div>
              <button className="waveStrip" aria-label={name + '定位播放'} onClick={seek}>
                <TrackWave peaks={p.peaks[i]} />
              </button>
              <div className="trackActions">
                <IconBtn
                  size={17}
                  icon={t.muted ? VolumeX : Volume2}
                  label={name + (t.muted ? '取消静音' : '静音')}
                  className={t.muted ? 'warn' : ''}
                  aria-pressed={t.muted}
                  onClick={() => patch({ muted: !t.muted })}
                />
                <IconBtn
                  size={17}
                  icon={Headphones}
                  label={name + (t.solo ? '取消独奏' : '独奏')}
                  className={t.solo ? 'active' : ''}
                  aria-pressed={t.solo}
                  onClick={() => patch({ solo: !t.solo, muted: false })}
                />
              </div>
            </div>
          )
        })}
        <div className="playhead">
          <i style={{ left: (100 * p.pos) / song.duration + '%' }} />
        </div>
      </div>
    </Panel>
  )
}
export function TrackLibrary({ song, edit, close, notify }) {
  return (
    <Dialog title="添加乐器音色" close={close} wide>
      <div className="instrumentGrid">
        {Object.entries(instruments).map(([id, [name, Icon, color, detail]]) => {
          const used = song.tracks.some((t) => t.instrument === id)
          return (
            <button
              key={id}
              className="instrument"
              disabled={used}
              onClick={() => {
                edit({ tracks: [...song.tracks, newTrack(id)] })
                close()
                notify('已添加' + name + '音轨')
              }}
            >
              <div className="spread">
                <Icon color={color} />
                {used ? <Check size={17} /> : <Plus size={17} />}
              </div>
              <strong>{name}</strong>
              <p>{used ? '已在当前作品中' : detail}</p>
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}
export function Dial({ label, value, onChange, left, right }) {
  return (
    <div className="dial">
      <div className="spread">
        {label}
        <strong>{Math.round(100 * value)}%</strong>
      </div>
      <Range label={label} value={Math.round(100 * value)} onChange={(v) => onChange(v / 100)} />
      <div className="spread">
        <small>{left}</small>
        <small>{right}</small>
      </div>
    </div>
  )
}
export function TrackEditor({ i, song, updateTrack, edit, close, player, notify }) {
  const track = song.tracks[i]
  const [name, Icon, color, detail] = instruments[track.instrument]
  const set = (v) => updateTrack(i, v)
  return (
    <Dialog title={name + ' · 音色设置'} close={close}>
      <div className="intro">
        <Icon color={color} />
        {detail}
      </div>
      <Dial
        label="音量"
        value={track.volume}
        left="静音"
        right="最大"
        onChange={(volume) => set({ volume })}
      />
      <Dial
        label="音色明亮度"
        value={track.tone ?? 0.5}
        left="温暖"
        right="明亮"
        onChange={(tone) => set({ tone })}
      />
      <Dial
        label="声像"
        value={((track.pan ?? voices[track.instrument][1]) + 1) / 2}
        left="左声道"
        right="右声道"
        onChange={(v) => set({ pan: 2 * v - 1 })}
      />
      <div className="actions">
        <IconBtn
          label="删除音轨"
          icon={Trash2}
          disabled={song.tracks.length < 2}
          onClick={() => {
            edit({ tracks: song.tracks.filter((_, j) => j !== i) })
            close()
            notify('已移除' + name)
          }}
        />
        <span className="grow" />
        <Button icon={player.playing ? Pause : Play} loading={player.busy} onClick={player.toggle}>
          {player.playing ? '暂停' : '试听混音'}
        </Button>
        <Button className="primary" onClick={close}>
          完成
        </Button>
      </div>
    </Dialog>
  )
}

export function Sounds(props) {
  const { song, edit, open } = props
  const { room, energy } = settings(song)
  return (
    <div className="gridStudio sounds">
      <Panel
        title="整体听感"
        icon={SlidersVertical}
        extra={
          <IconBtn
            label="重置听感"
            icon={RotateCcw}
            onClick={() => edit({ energy: undefined, reverb: undefined })}
          />
        }
      >
        <Dial
          label="演奏力度"
          value={energy}
          onChange={(energy) => edit({ energy })}
          left="舒缓"
          right="强烈"
        />
        <Dial
          label="空间混响"
          value={room}
          onChange={(reverb) => edit({ reverb })}
          left="干声"
          right="空灵"
        />
        <p className="muted">
          点选右侧乐器，单独调节明亮度、音量与声像。戴耳机更容易听出左右声道的变化。
        </p>
        <Button className="primary large" icon={Plus} onClick={() => open('add')}>
          添加乐器音色
        </Button>
      </Panel>
      <Mixer {...props} />
    </div>
  )
}
