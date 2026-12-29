import React, { useEffect, useRef, useState } from 'react'
import {
  DatabaseBackup,
  CheckCircle2,
  Copy,
  FileCode2,
  GitBranch,
  GitCommitHorizontal,
  History,
  RefreshCw,
  RotateCcw,
  Save,
  TriangleAlert,
} from 'lucide-react'
import { api, stamp } from './data.js'
import { Modal, Empty } from './ui.jsx'

const wrap = { flexWrap: 'wrap', gap: 10 }
const text = { minWidth: 0, overflowWrap: 'anywhere' }
const warn = { background: '#fff6e9', color: '#965813' }
const accent = '#6654d9'

export default function Versions({ notify }) {
  const [repo, setRepo] = useState(null)
  const [busy, setBusy] = useState('load')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showFiles, setShowFiles] = useState(false)
  const [target, setTarget] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  const [restart, setRestart] = useState(false)
  const lock = useRef(false)
  const sequence = useRef(0)

  async function load() {
    const id = ++sequence.current
    setBusy('load')
    setError('')
    try {
      const result = await api('versions')
      if (sequence.current === id) setRepo(result)
    } catch (e) {
      if (sequence.current === id) {
        setRepo(null)
        setError(e.message)
      }
    } finally {
      if (sequence.current === id) setBusy('')
    }
  }
  useEffect(() => {
    load()
    return () => {
      sequence.current++
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    const restoring = !!target
    if (lock.current || busy || !repo || (restoring ? repo.dirty || confirmation !== '确认回退' : !canSave))
      return
    lock.current = true
    setError('')
    const action = restoring ? 'restore' : 'save'
    setBusy(action)
    try {
      const result = await api(
        'versions/' + action,
        restoring
          ? { hash: target.hash, current: repo.current, confirm: confirmation }
          : { message: message.trim() },
      )
      if (result.restart) setRestart(true)
      setTarget(null)
      setMessage('')
      notify(restoring ? '源码已回退，请重启工作台' : '已保存本地版本 ' + result.hash.slice(0, 8))
      await load()
    } catch (e) {
      setTarget(null)
      await load()
      setError(e.message)
    } finally {
      lock.current = false
    }
  }

  async function copy(hash) {
    try {
      await navigator.clipboard.writeText(hash)
      notify('已复制完整版本号')
    } catch {
      window.prompt('复制完整版本号', hash)
    }
  }
  const canSave = !!(repo?.changes.length && !repo.blocked.length && message.trim())
  const newest = repo?.versions[0]
  const repoBlocked = !!repo?.blocked.length
  const refresh = (
    <button className="btn mini" onClick={load} disabled={!!busy}>
      <RefreshCw size={14} />
      {busy === 'load' ? '读取中…' : '刷新'}
    </button>
  )
  const hashButton = (hash) => (
    <button
      type="button"
      className="link"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
      onClick={() => copy(hash)}
      title="复制完整版本号"
      aria-label={'复制版本号 ' + hash.slice(0, 8)}
    >
      <code>{hash.slice(0, 8)}</code>
      <Copy size={13} />
    </button>
  )
  return (
    <div className="stack">
      {restart && (
        <div className="notice" role="status" style={warn}>
          <strong>源码已回退，重启后生效。</strong> 在原启动窗口按 Control+C
          停止服务，在项目文件夹运行 npm run dev 重新构建并启动。
        </div>
      )}
      {error && (
        <div className="notice" role="alert" style={warn}>
          {error}
        </div>
      )}
      {!repo ? (
        <section className="panel pad">
          <div className="spread">
            <h2>本地 Git 仓库</h2>
            {refresh}
          </div>
          {busy ? <Empty>正在读取本地版本…</Empty> : <p className="muted" style={{marginTop:12}}>合集 ZIP 不含独立版本库。要保存自己的版本，请按项目说明里的「可选的本地 Git 版本管理」初始化独立副本。下方的数据库备份可单独使用。</p>}
        </section>
      ) : (
        <>
          <div className="grid2">
            <section className="panel pad stack">
              <div className="spread" style={wrap}>
                <div className="row" style={{ gap: 8 }}>
                  <GitBranch size={19} color={accent} />
                  <h2>当前版本</h2>
                </div>
                <span className="tag" style={repo.dirty ? warn : { background: '#e8f8f2', color: '#087855' }}>
                  {repoBlocked ? '需处理' : repo.dirty ? '有待保存修改' : '已保存全部修改'}
                </span>
              </div>
              <div style={{ ...text, flex: 1 }}>
                <strong style={{ fontSize: 17, lineHeight: 1.5 }}>
                  {newest?.message || '还没有保存过版本'}
                </strong>
                <div className="row muted small" style={{ ...wrap, marginTop: 8 }}>
                  <span>{repo.branch || '未选择分支'}</span>
                  {newest && (
                    <>
                      {hashButton(newest.hash)}
                      <span>{stamp(newest.date)}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="spread" style={wrap}>
                <div className="row" style={{ gap: 7 }}>
                  {repoBlocked ? (
                    <TriangleAlert size={16} color="#b86c17" />
                  ) : repo.changes.length ? (
                    <FileCode2 size={16} color={accent} />
                  ) : (
                    <CheckCircle2 size={16} color="#118a67" />
                  )}
                  {repo.changes.length ? (
                    <button className="link" onClick={() => setShowFiles(true)}>
                      查看 {repo.changes.length} 个文件的修改清单
                    </button>
                  ) : (
                    <span className="muted">{repoBlocked ? '请查看下方提示' : '暂无待保存的源码修改'}</span>
                  )}
                </div>
                {refresh}
              </div>
            </section>
            <form className="panel pad stack" onSubmit={submit}>
              <div className="row" style={{ gap: 8 }}>
                <GitCommitHorizontal size={20} color={accent} />
                <h2>保存本地版本</h2>
              </div>
              <label>
                版本说明
                <input
                  style={{ width: '100%' }}
                  value={message}
                  maxLength={100}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="例如，新增佣金筛选和商品对比"
                  disabled={!!busy}
                />
              </label>
              <div className="spread" style={wrap}>
                <span className="muted small">仅保存源码和项目素材，不上传 GitHub。</span>
                <button className="btn primary" disabled={!!busy || !canSave}>
                  <Save size={16} />
                  {busy === 'save' ? '保存中…' : '保存版本'}
                </button>
              </div>
            </form>
          </div>
          {repoBlocked && (
            <div className="notice" role="alert" style={warn}>
              {repo.blocked.map((reason) => (
                <div key={reason}>{reason}</div>
              ))}
            </div>
          )}
          <Snapshots notify={notify} />
          <section className="panel pad">
            <div className="spread" style={wrap}>
              <div className="row" style={{ gap: 8 }}>
                <History size={18} color={accent} />
                <h2>版本历史</h2>
                <span className="tag">{repo.versions.length}</span>
              </div>
              <span className="muted small">
                {repo.dirty ? '请先保存修改并处理提示，再回退版本。' : '回退会创建新版本，并保留原有记录。'}
              </span>
            </div>
            {!repo.versions.length ? (
              <Empty>保存第一个版本后，即可在这里查看历史。</Empty>
            ) : (
              <div style={{ marginTop: 10 }}>
                {repo.versions.map((version, i) => {
                  const active = version.hash === repo.current
                  return (
                    <div
                      key={version.hash}
                      className="row"
                      style={{
                        padding: '18px 0',
                        gap: 15,
                        borderBottom: i === repo.versions.length - 1 ? 'none' : '1px solid #eef0f5',
                      }}
                    >
                      <span
                        style={{
                          display: 'grid',
                          placeItems: 'center',
                          flex: '0 0 36px',
                          height: 36,
                          borderRadius: 11,
                          background: active ? '#efedff' : '#f4f5f8',
                          color: active ? accent : '#8791a7',
                        }}
                      >
                        <GitCommitHorizontal size={21} />
                      </span>
                      <div style={{ ...text, flex: 1 }}>
                        <strong>{version.message || '未填写版本说明'}</strong>
                        <div className="row muted small" style={{ ...wrap, marginTop: 6 }}>
                          {hashButton(version.hash)}
                          <span>{stamp(version.date)}</span>
                        </div>
                      </div>
                      {active ? (
                        <span className="tag" style={{ color: accent, background: '#efedff' }}>
                          当前版本
                        </span>
                      ) : (
                        <button
                          className="btn mini"
                          disabled={!!busy || repo.dirty}
                          onClick={() => {
                            setConfirmation('')
                            setTarget(version)
                          }}
                        >
                          <RotateCcw size={14} />
                          回退
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
            <div className="notice" style={{ marginTop: 8 }}>
              版本管理只恢复代码。店铺数据、知识库和连接配置请另行备份。若页面打不开，可按项目内的《版本管理》说明从终端恢复。
            </div>
          </section>
        </>
      )}
      {!repo && !busy && <Snapshots notify={notify} />}
      {showFiles && repo && (
        <Modal title="待保存的文件" close={() => setShowFiles(false)}>
          <div className="stack">
            <div className="muted">
              共 {repo.changes.length} 个文件，包含新增、修改和删除。保存前请检查是否含有密钥或真实客户信息。
            </div>
            <div style={{ maxHeight: '45vh', overflow: 'auto' }}>
              {repo.changes.map((path) => (
                <div className="row" key={path} style={{ padding: '9px 0', borderBottom: '1px solid #eef0f5' }}>
                  <FileCode2 size={15} style={{ flexShrink: 0 }} color={accent} />
                  <code style={text}>{path}</code>
                </div>
              ))}
            </div>
            <button className="btn" onClick={() => setShowFiles(false)}>
              关闭清单
            </button>
          </div>
        </Modal>
      )}
      {target && repo && (
        <Modal
          title="确认回退源码"
          close={() => {
            if (!lock.current) setTarget(null)
          }}
        >
          <form className="stack" onSubmit={submit}>
            <div className="notice" style={warn}>
              当前版本 {repo.current.slice(0, 8)}{' '}
              将被下方版本的源码替换。历史记录和业务数据会保留。完成后需要重启工作台。
            </div>
            <div style={text}>
              <strong>{target.message}</strong>
              <div className="muted small" style={{ marginTop: 6 }}>
                {target.hash.slice(0, 8)} · {stamp(target.date)}
              </div>
            </div>
            <label>
              请输入「确认回退」继续
              <input
                data-focus
                autoComplete="off"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                disabled={!!busy}
              />
            </label>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" type="button" disabled={!!busy} onClick={() => setTarget(null)}>
                取消
              </button>
              <button className="btn danger" disabled={!!busy || confirmation !== '确认回退'}>
                <RotateCcw size={15} />
                {busy === 'restore' ? '正在回退…' : '确认回退'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function Snapshots({ notify }) {
  const [files, set] = useState([]),
    [busy, wait] = useState(false)
  useEffect(() => {
    api('backups')
      .then((r) => set(r.files))
      .catch((e) => notify(e.message))
  }, [])
  async function backup() {
    wait(true)
    try {
      const r = await api('backups', {})
      set(r.files)
      notify('数据库备份已保存并通过校验')
    } catch (e) {
      notify(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <section className="panel pad stack">
      <div className="spread" style={wrap}>
        <h2>
          <DatabaseBackup size={18} className="brand" />
          业务数据备份
        </h2>
        <button className="btn" disabled={busy} onClick={backup}>
          {busy ? '正在核验备份…' : '备份数据库'}
        </button>
      </div>
      <p className="muted">
        单独保存销售记录、商品、视频、采集配置与知识库到本机
        data/snapshots。密钥文件与浏览器收藏需另行保管。备份不会提交到 Git。
      </p>
      {files.length > 0 && (
        <details>
          <summary>
            已有 {files.length} 份备份 · 最近一次 {stamp(files[0].created)}
          </summary>
          {files.map((f) => (
            <div key={f.name} style={{ ...wrap, padding: '10px 0' }} className="spread small">
              <code>{f.name}</code>
              {stamp(f.created)} · {Math.ceil(f.size / 1024)} KB
            </div>
          ))}
          <p className="muted small">要恢复数据库，请先停止服务并保留当前数据，详见项目文档《版本管理》。</p>
        </details>
      )}
    </section>
  )
}
