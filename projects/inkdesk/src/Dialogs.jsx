import { useEffect, useState } from 'react'
import {
  Plus,
  Check,
  LoaderCircle,
  History,
  GitCommitHorizontal,
  Cpu,
  ShieldCheck,
  Undo2,
  ArrowRight,
  FilePlus2,
  TriangleAlert,
  Cloud,
} from 'lucide-react'
import { Modal, Copy, UploadFile } from './ui'
import { api, displayDate, plain, wordCount, paragraphs } from './core'

export function Models({ models, setModels, notify }) {
  const [id, pick] = useState(models.activeId),
    [form, setForm] = useState({}),
    [busy, loading] = useState(false),
    [message, msg] = useState(''),
    [names, setNames] = useState([])
  function change(data) {
    setForm({ ...form, ...data })
  }
  function choose(i) {
    pick(i)
    setForm(models.profiles.find((p) => p.id === i) || { baseUrl: 'https://', model: '', name: '' })
    msg('')
    setNames([])
  }
  useEffect(() => {
    choose(models.activeId)
  }, [models])
  async function act(action) {
    if (action === 'delete' && !confirm('确定移除此模型配置及保存在本机的密钥？')) return
    loading(true)
    msg('')
    try {
      const result = await api('models/' + action, action === 'save' ? form : { id })
      if (action === 'test') {
        msg(result.message)
      } else if (action === 'discover') {
        setNames(result.models)
        msg('已获取 ' + result.models.length + ' 个模型，可以在模型 ID 中选择。')
      } else {
        setModels(result)
        notify(action === 'delete' ? '模型配置已移除' : '已保存并切换模型')
      }
    } catch (e) {
      msg(e.message)
    } finally {
      loading(false)
    }
  }
  return (
    <div className="inner-page">
      <div className="page-heading">
        <div>
          <h1>模型设置</h1>
          <p>选择本机模型，或添加支持 OpenAI Chat Completions 的接口。</p>
        </div>
        <button className="btn primary" disabled={busy} onClick={() => choose('')}>
          <Plus size={16} />
          添加接口
        </button>
      </div>
      <div className="split model-split">
        <div className="card model-list">
          {models.profiles.map((p) => (
            <button
              key={p.id}
              className={'row-btn ' + (id === p.id ? 'active' : '')}
              disabled={busy}
              onClick={() => choose(p.id)}
            >
              {p.local ? <Cpu size={19} /> : <Cloud size={19} />}
              <div className="flex1">
                <b>{p.name}</b>
                <small>{p.model}</small>
              </div>
              {p.id === models.activeId && <span className="chip">使用中</span>}
            </button>
          ))}
        </div>
        <div className="card stack">
          <h3>{form.builtin ? '本机千问' : id ? '接口配置' : '添加自定义接口'}</h3>
          {form.builtin ? (
            <>
              <div className="notice">
                <ShieldCheck size={20} />
                Qwen3-1.7B · 本机离线推理，无需 API Key。模型仅在使用时载入，空闲两分钟后释放内存。
              </div>
              <p className="muted">
                适合段落润色、提取文风与初步构思。复杂长文可切换更大的模型。请逐条核对文献和引文。
              </p>
            </>
          ) : (
            <>
              <label>
                配置名称
                <input
                  value={form.name || ''}
                  onChange={(e) => change({ name: e.target.value })}
                  placeholder="例如 我的写作助手"
                />
              </label>
              <label>
                接口地址（Base URL）
                <input
                  value={form.baseUrl || ''}
                  onChange={(e) => change({ baseUrl: e.target.value })}
                  placeholder="https://api.example.com/v1"
                />
              </label>
              <label>
                API Key
                <input
                  type="password"
                  value={form.apiKey || ''}
                  autoComplete="off"
                  disabled={form.clearKey}
                  onChange={(e) => change({ apiKey: e.target.value })}
                  placeholder={form.hasKey ? '已配置，留空保持不变' : '本机接口可留空'}
                />
              </label>
              {form.hasKey && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.clearKey || false}
                    onChange={(e) => change({ clearKey: e.target.checked, apiKey: '' })}
                  />
                  清除此配置的密钥
                </label>
              )}
              <label>
                模型 ID
                <input
                  value={form.model || ''}
                  onChange={(e) => change({ model: e.target.value })}
                  placeholder="由服务商提供的模型标识"
                  list="model-options"
                />
              </label>
              {names.length > 0 && (
                <select
                  aria-label="可用模型"
                  value={names.includes(form.model) ? form.model : ''}
                  onChange={(e) => change({ model: e.target.value })}
                >
                  <option disabled value="">
                    从接口返回列表选择
                  </option>
                  {names.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              <small>
                密钥以明文保存在本机专用文件中，不进入
                Git。修改地址后需重填密钥。获取列表与测试连接使用已保存配置。调用云端模型会向服务商发送本次所用的文字和规则，并可能产生费用。
              </small>
            </>
          )}
          <div className="row wrap">
            <button
              disabled={busy}
              className="btn primary"
              onClick={() => act(form.builtin ? 'select' : 'save')}
            >
              <Check size={16} />
              {form.builtin ? '使用此模型' : '保存并使用'}
            </button>
            {id && (
              <button className="btn" disabled={busy} onClick={() => act('test')}>
                测试连接
              </button>
            )}
            {id && !form.builtin && (
              <>
                <button className="btn" disabled={busy} onClick={() => act('discover')}>
                  获取模型列表
                </button>
                <button className="btn flat danger" disabled={busy} onClick={() => act('delete')}>
                  移除
                </button>
              </>
            )}
          </div>
          {busy ? (
            <div className="notice">
              <LoaderCircle size={17} className="spin" />
              处理中…
            </div>
          ) : (
            message && (
              <div className="notice" role="status">
                {message}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
export function HistoryDialog({ doc, version, close, notify }) {
  const [list, setList] = useState([]),
    [busy, loading] = useState(false),
    [peek, preview] = useState(null),
    [name, setName] = useState(''),
    [error, fail] = useState('')
  async function act(action, hash) {
    if (action === 'restore' && !confirm('恢复此版本？当前内容会先备份到 Git，其他文章保持不变。')) return
    loading(true)
    fail('')
    try {
      const data = await version(action, {
        docId: doc.id,
        hash,
        message: name.trim() || '保存 ' + (doc.title || '未命名文章'),
      })
      if (data.versions) setList(data.versions)
      if (action === 'preview') preview({ doc: data.doc, hash })
      if (action === 'snapshot') {
        setName('')
        notify('已创建 Git 版本')
        preview(null)
      }
      if (action === 'restore') {
        close()
        notify('已恢复，原稿已自动备份')
      }
    } catch (e) {
      fail(e.message)
    } finally {
      loading(false)
    }
  }
  useEffect(() => {
    act('history')
  }, [])
  return (
    <Modal
      title="版本历史"
      desc={'Git · ' + (doc.title || '未命名文章')}
      width={800}
      onClose={close}
      lock={busy}
    >
      <div className="stack">
        <div className="row">
          <input
            placeholder="版本说明，如「完成第一轮修改」"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && !busy) act('snapshot')
            }}
          />
          <button className="btn primary" disabled={busy} onClick={() => act('snapshot')}>
            <GitCommitHorizontal size={17} />
            保存版本
          </button>
        </div>
        {error && <p className="bad">{error}</p>}
        <div className="history-grid">
          <div className="history-list">
            {!list.length && <div className="empty">{busy ? '正在读取…' : '还没有手动保存的版本'}</div>}
            {list.map((v) => (
              <button
                key={v.hash}
                className={'row-btn ' + (peek?.hash === v.hash ? 'active' : '')}
                disabled={busy}
                onClick={() => act('preview', v.hash)}
              >
                <History size={16} />
                <div className="flex1">
                  <b>{v.message}</b>
                  <small>
                    {displayDate(v.date, true)} · {v.hash.slice(0, 7)}
                  </small>
                </div>
              </button>
            ))}
          </div>
          <div className="version-preview">
            {peek ? (
              <>
                <h3>{peek.doc.title || '未命名文章'}</h3>
                <p>{plain(peek.doc.html)}</p>
                <button className="btn primary" disabled={busy} onClick={() => act('restore', peek.hash)}>
                  <Undo2 size={16} />
                  恢复此版本
                </button>
              </>
            ) : (
              <div className="empty">
                选择一个版本预览正文。
                <br />
                恢复前会自动备份当前文章。
              </div>
            )}
          </div>
        </div>
        <small>自动保存会更新工作区。点击「保存版本」才会在本机 Git 中留下可回退的记录。</small>
      </div>
    </Modal>
  )
}
export function NewDialog({ s, close, notify, create }) {
  const [name, set] = useState(''),
    [text, setText] = useState(''),
    [format, choose] = useState(s.formats[0].id)
  return (
    <Modal
      title="新建文章"
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={close}>
            取消
          </button>
          <button
            className="btn primary"
            onClick={() =>
              create(
                name.trim(),
                paragraphs(text),
                s.formats.find((f) => f.id === format),
              )
            }
          >
            <FilePlus2 size={16} />
            开始写作
          </button>
        </>
      }
    >
      <div className="stack">
        <label>
          文章标题
          <input placeholder="未命名文章" value={name} autoFocus onChange={(e) => set(e.target.value)} />
        </label>
        <label>
          格式模板
          <select value={format} onChange={(e) => choose(e.target.value)}>
            {s.formats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          正文
          <textarea
            rows="5"
            placeholder="粘贴文章内容，也可以留空…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="row">
          <UploadFile
            notify={notify}
            onRead={([f]) => {
              const lines = f.text.split('\n')
              const title = name.trim() || f.name
              if (lines[0].trim() === title && lines.slice(1).join('').trim()) lines.shift()
              setText(lines.join('\n').trim())
              if (!name) set(f.name)
            }}
          />
          <small>提取 DOCX、PDF、TXT 或 Markdown 正文</small>
        </div>
      </div>
    </Modal>
  )
}
const taskNames = {
  style: '文风学习',
  quotes: '提炼金句',
  outline: '选题与大纲',
  review: '文献综述',
  ask: '写作建议',
  polish: '润色文字',
  continue: '续写下文',
}
export function AIResult({ result, close, apply, retry, notify, settings }) {
  const [draft, set] = useState(''),
    [chosen, choose] = useState([])
  useEffect(() => {
    set(result.text || '')
    choose((result.text || '').split('\n').filter(Boolean))
  }, [result.text])
  const { task, loading, error, model, options, selection } = result
  const quotes = task === 'quotes',
    style = task === 'style'
  return (
    <Modal
      title={options.display || taskNames[task]}
      desc={
        (model || '') +
        (style
          ? ' · ' + options.voiceName
          : selection?.text
            ? ' · 已选 ' + wordCount(selection.text) + ' 字'
            : '')
      }
      onClose={close}
      width={loading ? 470 : 730}
      footer={
        !loading &&
        !error && (
          <>
            <Copy notify={notify} value={draft} />
            <div className="flex1" />
            {quotes ? (
              <button
                className="btn primary"
                disabled={!chosen.length}
                onClick={() => apply('quotes', chosen)}
              >
                收藏选中金句（{chosen.length}）
              </button>
            ) : style ? (
              <button className="btn primary" disabled={!draft.trim()} onClick={() => apply('style', draft)}>
                保存文风规则
              </button>
            ) : (
              <>
                <button className="btn" disabled={!draft.trim()} onClick={() => apply('new', draft)}>
                  另存为新文章
                </button>
                {['polish', 'ask'].includes(task) && (
                  <button className="btn" disabled={!draft.trim()} onClick={() => apply('replace', draft)}>
                    {selection.text ? '替换选中内容' : '替换正文'}
                  </button>
                )}
                <button
                  className="btn primary"
                  disabled={!draft.trim()}
                  onClick={() => apply('append', draft)}
                >
                  <ArrowRight size={15} />
                  追加到文末
                </button>
              </>
            )}
          </>
        )
      }
    >
      {loading ? (
        <div className="ai-loading">
          <LoaderCircle className="spin" size={28} />
          <b>正在生成，请稍候…</b>
          <small>可以关闭此窗口，稍后在顶部查看结果。</small>
        </div>
      ) : error ? (
        <div className="stack">
          <div className="notice warn">
            <TriangleAlert size={17} />
            {error}
          </div>
          <div className="row">
            <button className="btn primary" onClick={retry}>
              重试
            </button>
            <button className="btn" onClick={settings}>
              模型设置
            </button>
          </div>
        </div>
      ) : (
        <div className="stack">
          {options.papers?.length > 0 && (
            <details className="source-details">
              <summary>对照所选文献与摘要（{options.papers.length} 篇）</summary>
              {options.papers.map((p, i) => (
                <div key={p.id}>
                  <b>
                    [{i + 1}] {p.title}
                  </b>
                  <p>{p.abstract || '无摘要，仅提供了题录。'}</p>
                  {/^https?:\/\//.test(p.url) && (
                    <a href={p.url} target="_blank" rel="noreferrer">
                      查看文献
                    </a>
                  )}
                </div>
              ))}
            </details>
          )}
          {quotes ? (
            <div className="stack">
              {(result.text || '')
                .split('\n')
                .filter(Boolean)
                .map((q) => (
                  <label key={q} className="check">
                    <input
                      type="checkbox"
                      checked={chosen.includes(q)}
                      onChange={() =>
                        choose(chosen.includes(q) ? chosen.filter((t) => t !== q) : [...chosen, q])
                      }
                    />
                    {q}
                  </label>
                ))}
            </div>
          ) : (
            <textarea value={draft} rows={14} aria-label="生成结果" onChange={(e) => set(e.target.value)} />
          )}
          <small>
            {quotes
              ? '已核对原文片段，收藏时会保留文章标题。'
              : style
                ? '可以直接修改上面的规则，保存后供后续写作使用。'
                : '这是 AI 初稿，可能误读文献或漏掉限定条件。请核实事实、论据与引文后再使用。'}
          </small>
        </div>
      )}
    </Modal>
  )
}
