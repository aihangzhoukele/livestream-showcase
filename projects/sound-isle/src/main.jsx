import React, { useRef, useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Plus,
  PanelLeft,
  Sparkles,
  CloudCheck,
  Download,
  ArrowUpRight,
  Menu,
  FolderOpen,
  GitBranch,
  GitCommitHorizontal,
  RotateCcw,
  FileMusic,
  FileAudio2,
  FileText,
  LoaderCircle,
  Disc3,
  Copy,
} from 'lucide-react'
import {
  api,
  read,
  write,
  menu,
  initialSong,
  uid,
  seed,
  fmt,
  stamp,
  useScene,
  scenes,
  download,
} from './data'
import { IconBtn, Panel, Button, Dialog, Toast, Field, Select } from './ui'
import { Arrangement, Mixer, Sounds, TrackLibrary, TrackEditor } from './Editor'
import { Hero, usePlayer } from './player'
import { midiBlob } from './engine'
import { Video } from './Video'
import { Chat, Lyrics, ModelSettings } from './AI'
import './style.css'
const Compare = lazy(() => import('./Similarity.jsx'))

function Side({ page, go, collapsed, mobile, closeMenu, open }) {
  const item = ([id, label, Icon]) => (
    <button
      key={id}
      className={'navItem' + (page === id ? ' current' : '')}
      onClick={() => go(id)}
      aria-current={page === id ? 'page' : undefined}
      aria-label={label}
      title={label}
    >
      <Icon size={19} />
      <span>{label}</span>
    </button>
  )
  return (
    <>
      {mobile && <div className="veil" onClick={closeMenu} />}
      <aside className={mobile ? 'opened' : ''}>
        <div className="brand">
          <img src="/logo.svg" width="38" height="38" alt="" />
          <strong>声屿</strong>
          <span>Studio</span>
        </div>
        <button
          className="newBtn"
          onClick={() => {
            closeMenu()
            open('new')
          }}
          title="新建作品"
          aria-label="新建作品"
        >
          <Plus size={19} />
          <span>新建作品</span>
        </button>
        <nav>
          <h3>创作工具</h3>
          {menu.slice(0, 5).map(item)}
          <h3>项目管理</h3>
          {menu.slice(5, 7).map(item)}
        </nav>
        <div className="grow" />
        <button
          className={'aiTile' + (page === 'chat' ? ' selected' : '')}
          aria-label="AI 创作助手"
          title="AI 创作助手"
          onClick={() => go('chat')}
        >
          <div>
            <Sparkles size={18} />
            <b>AI 创作助手</b>
            <ArrowUpRight size={16} />
          </div>
          <span>和 AI 聊聊创作灵感</span>
          <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 25 }, (_, i) => (
              <path
                key={i}
                d={
                  'M -5 ' +
                  (32 + i) +
                  ' C 50 ' +
                  (-15 + i * 2.4) +
                  ' 80 ' +
                  (83 - i * 1.25) +
                  ' 128 ' +
                  (29 - i * 0.55) +
                  ' S 185 ' +
                  (7 + i * 1.65) +
                  ' 220 ' +
                  (17 + i * 1.6)
                }
                fill="none"
                stroke="currentColor"
                opacity={0.63 - i * 0.017}
                strokeWidth=".8"
              />
            ))}
          </svg>
        </button>
        <div className="sideFooter">{item(menu[7])}</div>
      </aside>
    </>
  )
}

function EditorDialog({ type, song, close, commit, newSong, edit, notify }) {
  const [value, set] = useState(type === 'rename' ? song.title : ''),
    [scene, setScene] = useState(song.scene),
    [busy, loading] = useState(false)
  const save = type === 'save',
    create = type === 'new'
  const submit = async (e) => {
    e.preventDefault()
    const text = value.trim()
    if (!text && !save) return notify('请输入作品名称')
    loading(true)
    try {
      if (create)
        await newSong({ ...initialSong, ...useScene(scene), title: text, id: uid(), seed: seed() })
      else if (save) {
        await commit(song, text || '保存《' + song.title + '》')
        notify('已保存至 Git 版本历史')
      } else edit({ title: text })
      close()
    } catch (e) {
      notify(e.message)
    } finally {
      loading(false)
    }
  }
  return (
    <Dialog title={save ? '保存版本' : create ? '新建作品' : '重命名作品'} close={close}>
      <form className="form" onSubmit={submit}>
        <Field label={save ? '版本说明' : '作品名称'}>
          <input
            autoFocus
            value={value}
            maxLength={save ? 100 : 36}
            placeholder={save ? '例如：降低鼓组音量，保留对白空间' : '给你的配乐取个名字'}
            onChange={(e) => set(e.target.value)}
          />
        </Field>
        {create && (
          <Field label="使用场景">
            <Select options={Object.keys(scenes)} value={scene} onChange={setScene} />
          </Field>
        )}
        {save && <p className="note">将编曲、音色参数和歌词存入本机 Git，可在「版本历史」中随时回退。</p>}
        <div className="actions">
          <Button onClick={close}>取消</Button>
          <Button
            className="primary"
            type="submit"
            disabled={busy || (!save && !value.trim())}
            loading={busy}
          >
            {save ? '保存版本' : create ? '创建作品' : '确定'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function Export({ song, player, close, notify }) {
  const choices = [
    ['WAV 音频', '立体声 · 44.1 kHz / 16 bit', FileAudio2, () => player.audio?.blob, 'wav', player.busy],
    ['MIDI 编曲', '多轨乐谱 · 适合在编曲软件中继续编辑', FileMusic, () => midiBlob(song), 'mid', false],
    [
      '歌词文本',
      song.lyrics ? 'UTF-8 纯文本' : '当前作品暂无歌词',
      FileText,
      () => new Blob([song.lyrics], { type: 'text/plain;charset=utf-8' }),
      'txt',
      !song.lyrics,
    ],
  ]
  return (
    <Dialog title="导出作品" close={close}>
      <div className="intro">
        <Disc3 size={19} />
        {song.title}　·　{fmt(song.duration)}
      </div>
      {choices.map(([title, detail, Icon, blob, ext, disabled]) => (
        <button
          key={ext}
          className="exportRow"
          disabled={disabled}
          onClick={() => {
            try {
              download(blob(), song.title + '.' + ext)
              close()
              notify('已开始导出 ' + ext.toUpperCase())
            } catch (e) {
              notify('导出失败，请重新尝试')
            }
          }}
        >
          <Icon size={21} />
          <div className="grow">
            <b>{title}</b>
            <small>{detail}</small>
          </div>
          <Download size={17} />
        </button>
      ))}
    </Dialog>
  )
}
function Library({ projects, song, select, open, copy }) {
  const [search, find] = useState('')
  const list = projects.filter((v) => v.song.title.toLowerCase().includes(search.toLowerCase()))
  return (
    <Panel
      title="本机作品"
      icon={FolderOpen}
      count={projects.length}
      extra={
        <input
          className="search"
          type="search"
          aria-label="搜索作品"
          placeholder="搜索作品"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
      }
    >
      <div className="projectGrid">
        {list.map(({ song: s, id, updatedAt }) => (
          <article key={id}>
            <button
              className={'projectCard scene' + Object.keys(scenes).indexOf(s.scene)}
              onClick={() => select(s)}
            >
              <strong>{s.title}</strong>
              <span>
                {s.style}　·　{fmt(s.duration)}
              </span>
            </button>
            <div className="spread">
              <small>{id === song.id ? '当前作品' : stamp(updatedAt)}</small>
              <IconBtn
                icon={Copy}
                label="创建副本"
                onClick={() => copy({ ...s, id: uid(), title: s.title + ' 副本' })}
              />
            </div>
          </article>
        ))}
        <button className="addCard" onClick={() => open('new')}>
          <Plus />
          新建作品
        </button>
      </div>
    </Panel>
  )
}
function HistoryPage({ song, commit, select, open, notify, revision }) {
  const [versions, list] = useState(null),
    [chosen, choose] = useState(null),
    [busy, loading] = useState(false)
  const fetchList = () =>
    api('projects/' + song.id + '/history')
      .then((d) => list(d.versions))
      .catch((e) => notify(e.message))
  useEffect(() => {
    fetchList()
  }, [song, revision])
  async function restore() {
    loading(true)
    try {
      await commit(song, '回退前的自动备份')
      const { song: s } = await api('projects/' + song.id + '/restore', { hash: chosen.hash })
      select(s)
      notify('已恢复版本，回退前的内容已备份')
    } catch (e) {
      notify(e.message)
    } finally {
      loading(false)
    }
  }
  return (
    <Panel
      title={song.title + ' · 版本历史'}
      icon={GitBranch}
      extra={
        <Button icon={Plus} className="small" onClick={() => open('save')}>
          新版本
        </Button>
      }
    >
      <p className="note">
        使用本机 Git 管理。生成配乐时自动创建版本，也可随时手动保存。回退会保留以往记录。
      </p>
      {versions?.length ? (
        versions.map((v, i) => (
          <div className="listRow" key={v.hash}>
            <GitCommitHorizontal className={!i ? 'mint' : ''} size={22} />
            <div className="grow">
              <b>{v.message}</b>
              <small>
                {stamp(v.date)}　·　{v.hash.slice(0, 8)}
                {!i ? '　最新提交' : ''}
              </small>
            </div>
            <Button className="small" icon={RotateCcw} onClick={() => choose(v)}>
              回退
            </Button>
          </div>
        ))
      ) : (
        <div className="empty">{versions ? '该作品尚无已保存版本' : '正在读取记录…'}</div>
      )}
      {chosen && (
        <Dialog title="回退作品版本" close={() => choose(null)}>
          <p className="muted">
            将恢复「{chosen.message}」的编曲和歌词。当前草稿会先保存为一个独立版本。
          </p>
          <div className="actions">
            <Button onClick={() => choose(null)}>取消</Button>
            <Button className="primary" loading={busy} onClick={restore}>
              确认回退
            </Button>
          </div>
        </Dialog>
      )}
    </Panel>
  )
}
function App() {
  const [file, choose] = useState(null)
  const [storageError, failStorage] = useState(false)
  const [revision, bump] = useState(0)
  const [page, setPage] = useState('studio'),
    [collapsed, collapse] = useState(false),
    [mobile, toggleMenu] = useState(false)
  const [drafts, store] = useState(() => read('drafts', {}))
  const [song, setSong] = useState(() => drafts[read('id', initialSong.id)]?.song || initialSong)
  const [status, setStatus] = useState({}),
    [config, setConfig] = useState(null),
    [dialogs, setDialogs] = useState([])
  const [modal, setModal] = useState(null),
    [notice, tell] = useState(''),
    [saved, setSaved] = useState(true)
  const timer = useRef(null),
    hadSong = useRef(!!drafts[song.id]),
    latest = useRef(song)
  const notify = useCallback((t) => {
    tell(t)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => tell(''), 3400)
  }, [])
  const player = usePlayer(song, notify)
  const open = (type, index) => setModal({ type, index }),
    close = () => setModal(null)
  const go = (p) => {
    if (!['studio', 'sounds', 'lyrics'].includes(p)) player.pause()
    setPage(p)
    toggleMenu(false)
    window.scrollTo(0, 0)
  }
  const edit = (patch) => {
    setSaved(false)
    setSong((s) => ({ ...s, ...patch }))
  }
  const select = (s) => {
    player.pause()
    if (s.id !== song.id) {
      setDialogs([])
      choose(null)
    }
    setSong(s)
    go('studio')
  }
  async function commit(s, message) {
    const result = await api('projects/' + s.id + '/save', { song: s, message })
    bump((n) => n + 1)
    return result
  }
  async function newSong(s) {
    try {
      await commit(s, '创建作品')
    } catch (e) {
      notify(e.message)
    }
    select(s)
  }
  const generate = (changes) => {
    const next = { ...song, ...changes }
    player.pause()
    player.seek(0)
    setSong(next)
    commit(next, '生成配乐 · ' + next.scene + ' / ' + next.style)
      .then(() => notify('已生成新编曲并保存版本'))
      .catch((e) => notify(e.message))
  }
  useEffect(() => {
    api('status')
      .then((st) => {
        setStatus(st)
        const remembered = read('model', null)
        if (st.bailian && remembered?.provider === 'bailian')
          setConfig({ provider: 'bailian', model: remembered.model })
        else if (st.ai && remembered?.provider !== 'off')
          setConfig({ provider: 'custom', model: st.model, baseURL: st.baseURL })
      })
      .catch(() => notify('本机服务未连接，版本和模型功能暂不可用'))
    api('projects')
      .then(({ projects }) => {
        const entries = Object.fromEntries(projects.map((p) => [p.id, p]))
        const prev = entries[song.id]
        if (!hadSong.current && prev && latest.current === song) setSong(prev.song)
        if (!prev) commit(song, '初始版本').catch((e) => notify(e.message))
        store((old) => ({ ...entries, ...old }))
      })
      .catch((e) => notify(e.message))
  }, [])
  useEffect(() => {
    latest.current = song
    store((old) => ({ ...old, [song.id]: { id: song.id, song, updatedAt: new Date().toISOString() } }))
    const t = setTimeout(() => setSaved(true), 450)
    return () => clearTimeout(t)
  }, [song])
  useEffect(() => {
    if (!Object.keys(drafts).length) return
    try {
      write('id', song.id)
      write('drafts', drafts)
      failStorage(false)
    } catch {
      failStorage(true)
      notify('浏览器存储空间不足，请保存为 Git 版本')
    }
  }, [drafts])
  useEffect(() => {
    const keys = (e) => {
      if (modal || e.isComposing) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        open('save')
        return
      }
      if (e.target.closest('button,input,select,textarea,[contenteditable]')) return
      if (e.code === 'Space' && ['studio', 'lyrics', 'sounds'].includes(page)) {
        e.preventDefault()
        player.toggle()
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  const projects = Object.values(drafts).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  const updateTrack = (i, patch) =>
    edit({ tracks: song.tracks.map((t, j) => (i === j ? { ...t, ...patch } : t)) })
  const props = {
    page,
    revision,
    song,
    player,
    go,
    edit,
    generate,
    commit,
    select,
    newSong,
    notify,
    open,
    close,
    projects,
    updateTrack,
    config,
    status,
  }
  const heading = menu.find((v) => v[0] === page)[1]
  return (
    <div className={'app' + (collapsed ? ' collapsed' : '')}>
      <Side {...props} collapsed={collapsed} mobile={mobile} closeMenu={() => toggleMenu(false)} />
      <main>
        <header>
          <div className="heading">
            <IconBtn
              className="desktop"
              label={collapsed ? '展开侧边栏' : '收起侧边栏'}
              icon={PanelLeft}
              size={20}
              onClick={() => collapse(!collapsed)}
            />
            <IconBtn className="mobile" label="打开菜单" icon={Menu} onClick={() => toggleMenu(true)} />
            <h2>{heading}</h2>
          </div>
          <div className="tools">
            <span className="saved" title="草稿自动保存在此浏览器">
              <CloudCheck size={16} />
              {storageError ? '草稿未保存' : saved ? '草稿已保存' : '保存中…'}
            </span>
            <Button icon={GitBranch} className="save" aria-label="保存版本" onClick={() => open('save')}>
              <span>保存版本</span>
            </Button>
            <Button icon={Download} className="primary export" onClick={() => open('export')}>
              导出作品
            </Button>
          </div>
        </header>
        <div className="content">
          <Hero
            song={song}
            player={player}
            visible={['studio', 'lyrics', 'sounds'].includes(page)}
            rename={() => open('rename')}
          />
          {page === 'studio' && (
            <div className="gridStudio">
              <Arrangement {...props} />
              <Mixer {...props} />
            </div>
          )}
          {page === 'video' && <Video {...props} file={file} choose={choose} />}
          {page === 'sounds' && <Sounds {...props} />}
          {page === 'lyrics' && <Lyrics {...props} />}
          {page === 'compare' && (
            <Suspense fallback={<LoaderCircle className="spin" />}>
              <Compare {...props} />
            </Suspense>
          )}
          {page === 'library' && <Library {...props} copy={newSong} />}
          {page === 'history' && <HistoryPage {...props} />}
          {page === 'settings' && (
            <ModelSettings
              {...props}
              configure={(value) => {
                setConfig(value)
                write(
                  'model',
                  value?.provider === 'bailian'
                    ? { provider: 'bailian', model: value.model }
                    : !value
                      ? { provider: 'off' }
                      : null,
                )
              }}
            />
          )}
          {page === 'chat' && <Chat {...props} dialogs={dialogs} setDialogs={setDialogs} />}
        </div>
      </main>
      {modal?.type === 'add' && <TrackLibrary {...props} />}
      {modal?.type === 'track' && <TrackEditor {...props} i={modal.index} />}
      {['save', 'rename', 'new'].includes(modal?.type) && <EditorDialog {...props} type={modal.type} />}
      {modal?.type === 'export' && <Export {...props} />}
      <Toast text={notice} />
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
