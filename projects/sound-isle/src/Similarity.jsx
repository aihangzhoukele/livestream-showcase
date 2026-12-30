import React, { useState, useRef, useEffect } from 'react'
import { get, set } from 'idb-keyval'
import { Upload, Plus, Trash2, ScanSearch, Music2, LibraryBig, AudioLines, FileAudio } from 'lucide-react'
import { Panel, Button, Field, Select, IconBtn, Dialog } from './ui'
import { uid, fmt } from './data'
import { renderSong } from './engine'
import { fingerprint, compareAudio, compareLyrics } from './compare'

async function audioOf(file) {
  if (file.size > 100 * 1024 * 1024) throw Error('单个音频请控制在 100 MB 以内。')
  const context = new OfflineAudioContext(1, 1, 44100)
  try {
    return await context.decodeAudioData(await file.arrayBuffer())
  } catch {
    throw Error('音频解码失败，请尝试 WAV、MP3 或 M4A 文件。')
  }
}
const libKey = 'sound-isle:references'
const blank = () => ({ name: '', lyrics: '', audio: null })
function FilePick({ onLoad, disabled, title }) {
  const ref = useRef()
  return (
    <>
      <input
        hidden
        ref={ref}
        type="file"
        accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg"
        onChange={(e) => {
          const f = e.target.files[0]
          if (f) onLoad(f)
          e.target.value = ''
        }}
      />
      <Button icon={Upload} disabled={disabled} onClick={() => ref.current.click()}>
        {title}
      </Button>
    </>
  )
}
export default function Compare({ song, player, notify, projects }) {
  const [lib, library] = useState([]),
    [candidate, load] = useState(null),
    [ref, setRef] = useState(null),
    [progress, busy] = useState(''),
    [results, report] = useState(null)
  const [err, showErr] = useState('')
  const [source, pick] = useState('file')
  useEffect(() => {
    get(libKey)
      .then((v) => library(v || []))
      .catch(() => notify('无法读取浏览器本地参考库'))
  }, [])
  async function task(msg, fn) {
    busy(msg)
    showErr('')
    try {
      await fn()
    } catch (e) {
      if (ref) showErr(e.message || '音频处理失败')
      else notify(e.message || '音频处理失败')
    } finally {
      busy('')
    }
  }
  const selected = candidate || { name: song.title, lyrics: song.lyrics, audio: player.audio?.buffer }
  async function saveList(list) {
    await set(libKey, list)
    library(list)
    report(null)
  }
  function pickFile(file, target) {
    task('正在解码…', async () => {
      const audio = await audioOf(file)
      target((v) => ({ ...blank(), ...v, name: file.name.replace(/\.[^.]+$/, ''), audio }))
      report(null)
    })
  }
  const analyze = (buf) => fingerprint(buf, (n) => busy('提取音频特征 ' + Math.round(n * 100) + '%'))
  function include() {
    task('正在添加参考曲…', async () => {
      let f = ref
      if (source !== 'file') {
        const s = projects.find((e) => e.id === source)?.song || song
        const audio = s.id === song.id && player.audio ? player.audio.buffer : await renderSong(s)
        f = { name: s.title, lyrics: s.lyrics, audio }
      }
      if (!f.name.trim() || (!f.audio && !f.lyrics.trim()))
        throw Error('请填写曲名，并选择音频或粘贴歌词。')
      const item = {
        id: uid(),
        name: f.name.trim(),
        lyrics: f.lyrics,
        duration: f.audio?.duration,
        fp: f.audio ? await analyze(f.audio) : null,
      }
      await saveList([item, ...lib])
      setRef(null)
      notify('已加入本机参考库')
    })
  }
  function run() {
    task('正在比对…', async () => {
      if (!selected.audio && !selected.lyrics.trim()) throw Error('请先导入音频或输入待查歌词。')
      const fp = selected.audio && lib.some((v) => v.fp) ? await analyze(selected.audio) : null
      const rows = lib.map((v) => {
        const audio = fp && v.fp ? compareAudio(fp, v.fp) : {}
        const lyrics =
          v.lyrics.trim() && selected.lyrics.trim() ? compareLyrics(selected.lyrics, v.lyrics) : undefined
        return { name: v.name, id: v.id, ...audio, lyrics }
      })
      report(rows)
      if (rows.every((r) => r.music == null && r.lyrics == null))
        notify('没有可对比的共同内容，请为两边都添加音频或歌词')
    })
  }
  return (
    <div className="stack">
      <div className="two">
        <Panel icon={ScanSearch} title="待查作品" className="form">
          <div className="spread">
            <div className="intro">
              <FileAudio size={18} />
              <strong>{selected.name || '文本查重'}</strong>
            </div>
            <FilePick title="导入音频" disabled={!!progress} onLoad={(f) => pickFile(f, load)} />
          </div>
          <div className="spread">
            <small>
              {selected.audio
                ? fmt(selected.audio.duration) + ' · ' + (candidate ? '导入音频' : '当前混音')
                : candidate
                  ? '仅歌词'
                  : '正在合成当前混音…'}
            </small>
            {candidate ? (
              <button
                className="textBtn"
                onClick={() => {
                  load(null)
                  report(null)
                }}
              >
                使用当前作品
              </button>
            ) : (
              <button
                className="textBtn"
                onClick={() => {
                  load(blank())
                  report(null)
                }}
              >
                仅查歌词
              </button>
            )}
          </div>
          <Field label="待查歌词（选填）">
            <textarea
              rows="4"
              maxLength="20000"
              placeholder="可直接粘贴待查歌词，不影响创作原稿"
              value={selected.lyrics}
              onChange={(e) => {
                load({ ...selected, lyrics: e.target.value })
                report(null)
              }}
            />
          </Field>
          <Button
            className="primary large"
            icon={ScanSearch}
            loading={!!progress}
            disabled={(!candidate && player.busy) || !lib.length}
            onClick={run}
          >
            {progress || '开始查重'}
          </Button>
        </Panel>
        <Panel
          icon={LibraryBig}
          title="本地参考库"
          count={lib.length}
          extra={
            <Button
              icon={Plus}
              className="small"
              disabled={!!progress}
              onClick={() => {
                showErr('')
                setRef(blank())
                pick('file')
              }}
            >
              添加参考曲
            </Button>
          }
        >
          {lib.length ? (
            <div className="refList">
              {lib.map((v) => (
                <div className="listRow" key={v.id}>
                  <Music2 size={18} />
                  <div className="grow">
                    <b>{v.name}</b>
                    <small>
                      {[v.fp && fmt(v.duration) + ' 音频', v.lyrics && '含歌词']
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <IconBtn
                    label={'移除' + v.name}
                    icon={Trash2}
                    disabled={!!progress}
                    onClick={() => {
                      if (window.confirm('从本机参考库中移除《' + v.name + '》？'))
                        task('正在移除', () => saveList(lib.filter((x) => x.id !== v.id)))
                    }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              <AudioLines size={36} />
              <b>先添加一首参考曲</b>
              <p>选择已有作品、导入音频或粘贴歌词。音频仅在浏览器中分析，参考库保存特征和歌词。</p>
            </div>
          )}
        </Panel>
      </div>
      {results && (
        <Panel title="相似度结果" icon={AudioLines}>
          <div className="resultTable">
            <div className="resultRow">
              <span>参考作品</span>
              <span>配乐</span>
              <span>音色</span>
              <span>歌词</span>
            </div>
            {results.map((v) => (
              <div className="resultRow" key={v.id}>
                <b>{v.name}</b>
                {['music', 'timbre', 'lyrics'].map((k) => (
                  <span key={k}>
                    {v[k] == null ? (
                      '未比对'
                    ) : (
                      <>
                        <strong>{v[k]}%</strong>
                        <meter value={v[k]} min={0} max={100} />
                      </>
                    )}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </Panel>
      )}
      <p className="note">
        只与本机参考库比对。配乐按音高分布和节奏变化匹配，音色比较频谱包络，歌词比较相邻字对。分数仅供创作自查，无法据此判断版权归属。
      </p>
      {ref && (
        <Dialog title="添加参考曲" close={() => !progress && setRef(null)}>
          <div className="form">
            <Field label="参考来源">
              <Select
                value={source}
                onChange={pick}
                options={[
                  ['file', '本地音频或歌词'],
                  ...projects.map((v) => [v.id, v.song.title + (v.id === song.id ? ' · 当前作品' : '')]),
                ]}
              />
            </Field>
            {source === 'file' && (
              <>
                <FilePick
                  title={ref.audio ? '重新选择音频 · ' + fmt(ref.audio.duration) : '选择参考音频（可选）'}
                  onLoad={(f) => pickFile(f, setRef)}
                  disabled={!!progress}
                />
                <Field label="参考曲名">
                  <input
                    value={ref.name}
                    placeholder="请输入名称"
                    onChange={(e) => setRef({ ...ref, name: e.target.value })}
                  />
                </Field>
                <Field label="参考歌词（可选）">
                  <textarea
                    rows="5"
                    maxLength="20000"
                    value={ref.lyrics}
                    placeholder="粘贴参考歌词"
                    onChange={(e) => setRef({ ...ref, lyrics: e.target.value })}
                  />
                </Field>
              </>
            )}
            {err && <p className="err">{err}</p>}
            <Button className="primary" loading={!!progress} onClick={include}>
              {progress || '加入参考库'}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
