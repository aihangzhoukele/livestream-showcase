import React, { useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  CircleCheck,
  FileText,
  FileUp,
  History,
  KeyRound,
  Laptop,
  LockKeyhole,
  MessageSquareText,
  PencilLine,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
  SquareTerminal,
  Workflow,
} from 'lucide-react'
import { api, stamp, unique } from './data.js'
import { Modal, Empty, Find, Select, Pages } from './ui.jsx'

const wrap = { flexWrap: 'wrap' }
const bodyText = { lineHeight: 1.8, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }
const icon = {
  color: '#635be7',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#f1f0ff',
  width: 36,
  height: 36,
  borderRadius: 10,
  flexShrink: 0,
}
const divider = { paddingTop: 14, borderTop: '1px solid #ecedf3' }
const checked = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
  cursor: 'pointer',
  display: 'inline-flex',
}
const blankDoc = { title: '', category: '企业标准', content: '', published: false, localOnly: true }

function Logs({ logs, close }) {
  return (
    <Modal title="操作记录" close={close} wide>
      <div className="stack">
        <div className="muted small">最近 100 次知识库与模型操作 · 北京时间</div>
        {logs.length ? (
          logs.map((log) => (
            <div key={log.id} className="spread" style={{ ...divider, ...wrap, gap: 8 }}>
              <div className="row" style={{ ...wrap, gap: 8, overflowWrap: 'anywhere' }}>
                <span className="tag">{log.action}</span>
                <span>{log.detail}</span>
              </div>
              <span className="muted small">{stamp(log.createdAt)}</span>
            </div>
          ))
        ) : (
          <Empty>暂无操作记录</Empty>
        )}
      </div>
    </Modal>
  )
}

function Editor({ doc, setDoc, notify, refresh, categories }) {
  const [busy, setBusy] = useState(false)
  function patch(key, value) {
    setDoc((previous) => ({ ...previous, [key]: value }))
  }
  async function save(published) {
    if (busy) return
    setBusy(true)
    try {
      const saved = await api('docs', { ...doc, published })
      setDoc(null)
      notify(published ? '已在本机知识库发布 v' + saved.version : '草稿已保存，不参与检索')
      await refresh()
    } catch (error) {
      notify(error.message)
    } finally {
      setBusy(false)
    }
  }
  const invalid = busy || !doc.title.trim() || !doc.content.trim() || !doc.category.trim()
  return (
    <Modal title={doc.id ? '编辑文档 · v' + doc.version : '新建文档'} close={() => setDoc(null)} wide>
      <div className="stack">
        {doc.restoreFrom && (
          <div className="notice">已载入 v{doc.restoreFrom} 的内容。保存后将生成新版本，原有历史保留。</div>
        )}
        <div className="grid2">
          <label>
            文档标题
            <input
              data-focus
              value={doc.title}
              maxLength={100}
              onChange={(e) => patch('title', e.target.value)}
              placeholder="例如，家居类目选品规范"
            />
          </label>
          <label>
            业务分类
            <input
              list="brain-categories"
              value={doc.category}
              maxLength={40}
              onChange={(e) => patch('category', e.target.value)}
              placeholder="选择或新建分类"
            />
          </label>
          <datalist id="brain-categories">
            {categories.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>
        <label>
          正文
          <textarea
            value={doc.content}
            onChange={(e) => patch('content', e.target.value)}
            maxLength={100000}
            rows={10}
            style={{ width: '100%', minHeight: 210, resize: 'vertical', lineHeight: 1.7 }}
            placeholder="写明适用范围、指标口径、判断条件和例外情况。"
          />
        </label>
        <div className="spread" style={wrap}>
          <label style={checked}>
            <input
              type="checkbox"
              checked={doc.localOnly}
              onChange={(e) => patch('localOnly', e.target.checked)}
              style={{ width: 16, height: 16 }}
            />
            仅本地检索
          </label>
          <span className="muted small">{doc.content.length.toLocaleString()} / 100,000</span>
        </div>
        <div className="notice" style={bodyText}>
          {doc.localOnly
            ? '命中该文档时，助手只返回本地原文，不调用模型。'
            : '发布后，助手可将匹配的文档片段发给你启用的模型。'}
          {doc.published && ' 将已发布文档转为草稿后，旧版一并退出检索。'}
        </div>
        <div className="row" style={{ ...wrap, justifyContent: 'flex-end' }}>
          <button className="btn" disabled={invalid} onClick={() => save(false)}>
            {doc.published ? '转为草稿' : '保存草稿'}
          </button>
          <button className="btn primary" disabled={invalid} onClick={() => save(true)}>
            <Check size={16} />
            {doc.published ? '发布新版本' : '发布到知识库'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Versions({ versions, close, restore }) {
  const [index, select] = useState(0)
  const current = versions[index]
  return (
    <Modal title="文档版本" close={close} wide>
      <div className="stack">
        <Select
          aria="查看历史版本"
          options={versions.map((v, i) => [
            String(i),
            'v' +
              v.version +
              (i === 0 ? ' · 当前' : '') +
              (v.published ? ' · 已发布' : ' · 草稿') +
              ' · ' +
              stamp(v.updatedAt),
          ])}
          value={String(index)}
          onChange={(value) => select(Number(value))}
        />
        <div className="row" style={wrap}>
          <span className="tag">{current.category}</span>
          <h2 style={{ overflowWrap: 'anywhere' }}>{current.title}</h2>
        </div>
        <div style={{ ...bodyText, maxHeight: '38vh', overflow: 'auto' }}>{current.content}</div>
        <div className="spread" style={{ ...divider, ...wrap }}>
          <span className="muted small">{current.localOnly ? '仅本地检索' : '允许模型引用'}</span>
          <button
            className="btn primary"
            disabled={!index}
            onClick={() =>
              restore({
                ...current,
                version: versions[0].version,
                restoreFrom: current.version,
                published: versions[0].published,
                localOnly: current.localOnly || versions[0].localOnly,
              })
            }
          >
            <RotateCcw size={15} />
            恢复到编辑器
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Knowledge({ brain: { docs }, notify, refresh, ask, openLogs }) {
  const [query, search] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [doc, setDoc] = useState(null)
  const [history, showHistory] = useState(null)
  const file = useRef(null)
  const categories = unique(docs.map((item) => item.category))
  const published = docs.filter((item) => item.published)
  const q = query.trim().toLowerCase()
  const filtered = docs.filter(
    (item) =>
      (!category || item.category === category) &&
      (!status || (status === 'private' ? item.localOnly : item.published === (status === 'active'))) &&
      [item.title, item.category, item.content].some((s) => s.toLowerCase().includes(q)),
  )
  async function importFile(event) {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (!chosen) return
    try {
      if (!/\.(txt|md|markdown)$/i.test(chosen.name)) throw Error('请选择 TXT 或 Markdown 文本文件')
      if (chosen.size > 400000) throw Error('请拆分为每篇 10 万字以内的文本文件')
      const content = new TextDecoder('utf-8', { fatal: true }).decode(await chosen.arrayBuffer())
      if (content.includes('\0') || !content.trim() || content.length > 100000)
        throw Error('文件正文需为 1 至 100,000 个字符')
      setDoc({ ...blankDoc, title: chosen.name.replace(/\.[^.]+$/, '').slice(0, 100), content })
    } catch (err) {
      notify(err instanceof TypeError ? '文件无法解析，请使用 UTF-8 编码的文本' : err.message)
    }
  }
  async function viewHistory(id) {
    try {
      showHistory((await api('docs/' + id + '/history')).versions)
    } catch (err) {
      notify(err.message)
    }
  }
  return (
    <div className="stack">
      <section className="panel pad stack">
        <div className="spread" style={{ ...wrap, gap: 12 }}>
          <div className="row">
            <span style={icon}>
              <BookOpen size={20} />
            </span>
            <div>
              <h2>业务文档</h2>
              <div className="small muted" style={{ marginTop: 4 }}>
                已发布 {published.length} 篇 · 草稿 {docs.length - published.length} 篇 · 允许模型引用{' '}
                {published.filter((d) => !d.localOnly).length} 篇
              </div>
            </div>
          </div>
          <div className="row" style={wrap}>
            <button className="link" onClick={openLogs}>
              操作记录
            </button>
            <input
              ref={file}
              type="file"
              hidden
              style={{ display: 'none' }}
              accept=".txt,.md,.markdown"
              onChange={importFile}
            />
            <button className="btn" onClick={() => file.current.click()} title="导入 UTF-8 文本或 Markdown">
              <FileUp size={16} />
              导入文本
            </button>
            <button
              className="btn primary"
              onClick={() => setDoc({ ...blankDoc, category: category || blankDoc.category })}
            >
              <Plus size={16} />
              新建文档
            </button>
          </div>
        </div>
        <div className="spread" style={{ ...divider, ...wrap, gap: 12 }}>
          <div className="row" style={wrap}>
            <Find q={query} set={search} placeholder="搜索标题或正文" />
            <Select all="全部分类" value={category} options={categories} onChange={setCategory} />
            <Select
              all="全部状态"
              value={status}
              options={[
                ['active', '已发布'],
                ['draft', '草稿'],
                ['private', '仅本地'],
              ]}
              onChange={setStatus}
            />
          </div>
          <button className="btn" onClick={() => ask('如何筛选佣金最高的爆品？')}>
            <MessageSquareText size={16} />
            问知识库
          </button>
        </div>
      </section>
      <Pages rows={filtered} reset={[query, category, status].join('|')} limit={8}>
        {(rows) => (
          <div className="grid2">
            {rows.map((d) => (
              <article className="panel pad stack" key={d.id} style={{ minWidth: 0, gap: 12 }}>
                <div className="spread" style={{ ...wrap, gap: 8 }}>
                  <div className="row" style={{ ...wrap, gap: 8 }}>
                    <span className="tag" style={{ overflowWrap: 'anywhere' }}>
                      {d.category}
                    </span>
                    <span className="small" style={{ color: d.published ? '#11866b' : '#9a6a13' }}>
                      {d.published ? '已发布' : '草稿'}
                    </span>
                    {d.localOnly && (
                      <span className="row muted small" style={{ gap: 4 }}>
                        <LockKeyhole size={13} />
                        仅本地
                      </span>
                    )}
                  </div>
                  <span className="muted small">v{d.version}</span>
                </div>
                <div className="row" style={{ gap: 7 }}>
                  <FileText size={17} style={{ flexShrink: 0, color: '#7776a2' }} />
                  <h2 style={{ overflowWrap: 'anywhere' }}>{d.title}</h2>
                </div>
                <div
                  className="muted"
                  style={{
                    lineHeight: 1.7,
                    overflowWrap: 'anywhere',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {d.content}
                </div>
                <div className="spread" style={{ ...divider, ...wrap, gap: 8, marginTop: 'auto' }}>
                  <span className="small muted">{stamp(d.updatedAt)}</span>
                  <div className="row" style={{ gap: 8 }}>
                    <button className="btn mini" onClick={() => viewHistory(d.id)}>
                      <History size={14} />
                      版本
                    </button>
                    <button className="btn mini" onClick={() => setDoc(d)}>
                      <PencilLine size={14} />
                      查看与编辑
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Pages>
      <p className="muted small" style={bodyText}>
        发布只在本机知识库生效。文档用于助手问答，选品页的筛选条件需单独设置。
      </p>
      {doc && <Editor {...{ doc, setDoc, notify, refresh, categories }} />}
      {history && (
        <Versions
          versions={history}
          close={() => showHistory(null)}
          restore={(item) => {
            showHistory(null)
            setDoc(item)
          }}
        />
      )}
    </div>
  )
}

const presets = {
  cli: {
    title: '百炼 CLI',
    baseUrl: 'bailian://local',
    model: 'qwen-plus',
    imageModel: 'qwen-image-3.0',
    icon: SquareTerminal,
  },
  api: {
    title: '兼容 API',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1-mini',
    imageModel: 'gpt-image-1',
    icon: Workflow,
  },
  local: {
    title: '本机 Ollama',
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen3:8b',
    imageModel: '',
    icon: Laptop,
  },
}
const method = (config) =>
  config.baseUrl === presets.cli.baseUrl ? 'cli' : config.baseUrl === presets.local.baseUrl ? 'local' : 'api'
const draftConfig = (config) => ({ ...config, apiKey: '', clearKey: false })

function Models({ brain: { config }, refresh, notify, openLogs }) {
  const [draft, setDraft] = useState(() => draftConfig(config))
  const [preset, setPreset] = useState(() => method(config))
  const [busy, setBusy] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [result, setResult] = useState(null)
  const changed =
    ['model', 'imageModel', 'baseUrl', 'enabled'].some((k) => config[k] !== draft[k]) ||
    draft.apiKey ||
    draft.clearKey
  const keepsKey = config.hasKey && draft.baseUrl === config.baseUrl
  function patch(fields) {
    setResult(null)
    setDraft((previous) => ({ ...previous, ...fields }))
  }
  function choose(name) {
    if (name === preset) return
    setPreset(name)
    const { model, imageModel, baseUrl } = presets[name]
    patch({ model, imageModel, baseUrl, apiKey: '', clearKey: false, enabled: false })
  }
  async function submit(test) {
    setBusy(test ? 'test' : 'save')
    setConfirm(false)
    setResult(null)
    try {
      if (test) {
        const { model } = await api('brain/test', {})
        setResult({ text: model + ' 已返回有效对话结果。图片接口需单独生成验证。' })
      } else {
        const saved = await api('brain/config', draft)
        setDraft(draftConfig(saved))
        setPreset(method(saved))
        notify('配置已保存，本次没有调用模型')
      }
      await refresh()
    } catch (error) {
      setResult({ error: true, text: error.message })
    } finally {
      setBusy('')
    }
  }
  const disableTest = !config.enabled || !!changed || !!busy
  return (
    <div className="stack">
      <section className="panel pad stack">
        <div className="spread" style={wrap}>
          <div className="row">
            <span style={icon}>
              <Radio size={19} />
            </span>
            <h2>模型服务</h2>
            <span className="tag">{config.enabled ? '已启用' : '仅本地检索'}</span>
          </div>
          <button className="link" onClick={openLogs}>
            操作记录
          </button>
        </div>
        <div className="row" style={{ ...divider, ...wrap }}>
          {Object.entries(presets).map(([id, opt]) => (
            <button
              key={id}
              disabled={!!busy}
              aria-pressed={id === preset}
              className={'btn' + (id === preset ? ' primary' : '')}
              onClick={() => choose(id)}
            >
              <opt.icon size={16} />
              {opt.title}
            </button>
          ))}
        </div>
        {preset === 'cli' ? (
          <div className="notice" style={bodyText}>
            使用本机百炼 CLI 的当前认证，无需在此填写密钥。启用后会通过 CLI 将请求发给百炼，可能按用量计费。
          </div>
        ) : (
          <div className="grid2">
            <label>
              API 根地址
              <input
                disabled={!!busy}
                value={draft.baseUrl}
                onChange={(e) => patch({ baseUrl: e.target.value, apiKey: '', clearKey: false })}
                placeholder="https://…/v1"
                autoComplete="off"
              />
            </label>
            <label>
              API Key
              <input
                disabled={!!busy || draft.clearKey}
                type="password"
                value={draft.apiKey}
                onChange={(e) => patch({ apiKey: e.target.value })}
                autoComplete="new-password"
                placeholder={keepsKey ? '已保存，留空沿用' : '按服务商要求填写'}
              />
            </label>
          </div>
        )}
        {keepsKey && (
          <label style={checked}>
            <input
              style={{ width: 16, height: 16 }}
              type="checkbox"
              checked={draft.clearKey}
              disabled={!!busy}
              onChange={(e) => patch({ apiKey: '', clearKey: e.target.checked })}
            />
            保存时清除已有密钥
          </label>
        )}
        {!keepsKey && config.hasKey && (
          <div className="small" style={{ color: '#a45314' }}>
            保存新地址会移除旧地址的密钥。
          </div>
        )}
        <div className="grid2">
          <label>
            对话模型
            <input
              disabled={!!busy}
              value={draft.model}
              maxLength={150}
              onChange={(e) => patch({ model: e.target.value })}
              placeholder="填写实际可用的模型 ID"
            />
          </label>
          <label>
            图片模型
            <input
              disabled={!!busy}
              value={draft.imageModel}
              maxLength={150}
              onChange={(e) => patch({ imageModel: e.target.value })}
              placeholder="留空关闭模型生图"
            />
          </label>
        </div>
        {preset !== 'cli' && (
          <p className="muted small" style={bodyText}>
            支持 OpenAI 兼容的 /chat/completions 与 /images/generations
            接口。请按服务商填写实际模型名，根地址不含调用路径。仅本机地址支持 HTTP。
          </p>
        )}
        <label style={checked}>
          <input
            type="checkbox"
            style={{ width: 16, height: 16 }}
            checked={draft.enabled}
            disabled={!!busy}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
          启用模型调用
        </label>
        <div className="spread" style={{ ...divider, ...wrap, gap: 10 }}>
          <span className="small muted">
            {changed
              ? '有未保存的改动，保存后可测试对话。'
              : config.enabled
                ? '测试将发送一次固定的对话请求，可能计费。'
                : '启用并保存后可测试对话。'}
          </span>
          <div className="row" style={wrap}>
            <button disabled={disableTest} className="btn" onClick={() => setConfirm(true)}>
              {busy === 'test' ? '等待模型回复…' : '测试对话接口'}
            </button>
            <button
              className="btn primary"
              disabled={!!busy || !changed || !draft.baseUrl.trim() || !draft.model.trim()}
              onClick={() => submit(false)}
            >
              <CircleCheck size={16} />
              保存配置
            </button>
          </div>
        </div>
        {result && (
          <div
            className="notice"
            role="status"
            style={{ ...bodyText, color: result.error ? '#ae373d' : '#126c55' }}
          >
            {result.text}
          </div>
        )}
      </section>
      <div className="grid2">
        <section className="panel pad stack">
          <div className="row">
            <ShieldCheck color="#635be7" size={19} />
            <h2>资料使用范围</h2>
          </div>
          <div className="muted" style={bodyText}>
            关闭模型时，问答只检索已发布的本地文档。启用后，助手可将问题、当前经营摘要和匹配的知识片段交给模型。命中仅本地文档时，本次问答会留在本机。
          </div>
        </section>
        <section className="panel pad stack">
          <div className="row">
            <KeyRound color="#635be7" size={19} />
            <h2>密钥与用量</h2>
          </div>
          <div className="muted" style={bodyText}>
            密钥单独保存在本机数据目录，不写入
            Git。请使用可信地址，避免在问题或图片描述里填写敏感信息。模型问答、测试和生图可能按服务商规则收费。
          </div>
        </section>
      </div>
      {confirm && (
        <Modal title="测试对话接口" close={() => setConfirm(false)}>
          <div className="stack">
            <div style={bodyText}>
              向 {config.model}{' '}
              发送一次“连接测试，请只回答‘正常’”。不附带知识库或经营数据，可能产生一次调用费用。
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setConfirm(false)}>
                取消
              </button>
              <button className="btn primary" onClick={() => submit(true)}>
                发送测试
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default function Brain(props) {
  const [logs, setLogs] = useState(false)
  if (!props.brain?.config) return <Empty>正在读取本地知识库</Empty>
  const Panel = props.page === 'knowledge' ? Knowledge : Models
  return (
    <>
      <Panel {...props} openLogs={() => setLogs(true)} />
      {logs && <Logs logs={props.brain.logs} close={() => setLogs(false)} />}
    </>
  )
}
