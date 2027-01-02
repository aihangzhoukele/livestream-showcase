import { useState } from 'react'
import {
  Sparkles,
  Plus,
  Quote,
  ArrowUpRight,
  BookText,
  FileText,
  Search,
  Trash2,
  Pencil,
  Check,
  Save,
  Copy as Duplicate,
  ScanText,
  CheckCircle2,
} from 'lucide-react'
import { styles, fonts, fmtVars, plain, uid, now, wordCount } from './core'
import { Icon, Modal, UploadFile, Copy } from './ui'

export function PageHeader({ title, desc, children }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      <div className="row">{children}</div>
    </div>
  )
}
export function QuoteForm({ initial, save, close }) {
  const [q, set] = useState(initial)
  const change = (updates) => set({ ...q, ...updates })
  return (
    <Modal
      title={q.id ? '编辑金句' : '收藏金句'}
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={close}>
            取消
          </button>
          <button
            className="btn primary"
            disabled={!q.text?.trim()}
            onClick={() => save({ ...q, id: q.id || uid(), text: q.text.trim() })}
          >
            <Bookmark />
            保存金句
          </button>
        </>
      }
    >
      <div className="stack">
        <label>
          原文
          <textarea
            rows="5"
            placeholder="写下值得保留的句子…"
            value={q.text || ''}
            onChange={(e) => change({ text: e.target.value })}
          />
        </label>
        <label>
          出处
          <input
            placeholder="作者、文章名或原文链接"
            value={q.source || ''}
            onChange={(e) => change({ source: e.target.value })}
          />
        </label>
        <label>
          标签
          <input
            placeholder="如 教育、研究方法、引言"
            value={q.tag || ''}
            onChange={(e) => change({ tag: e.target.value })}
          />
        </label>
      </div>
    </Modal>
  )
}
function Bookmark() {
  return <Check size={15} />
}
export function Quotes({ s, doc, patch, notify, editQuote, insert }) {
  const [search, setSearch] = useState(''),
    [tag, setTag] = useState('')
  const tags = [...new Set(s.quotes.map((q) => q.tag).filter(Boolean))]
  const results = s.quotes.filter(
    (q) =>
      (!tag || q.tag === tag) &&
      [q.text, q.tag, q.source].join(' ').toLowerCase().includes(search.toLowerCase()),
  )
  return (
    <div className="inner-page">
      <PageHeader title="金句库" desc="收藏读到的好句，保留出处，随时插入当前文章。">
        <button className="btn primary" onClick={() => editQuote({})}>
          <Plus size={17} />
          新增金句
        </button>
      </PageHeader>
      <div className="list-filter">
        <div className="search-field">
          <Search size={17} />
          <input
            placeholder="搜索原文、出处或标签"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">全部标签</option>
          {tags.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <span>共 {results.length} 条</span>
      </div>
      <div className="quote-grid">
        {results.map((q) => (
          <div className="card quote-card" key={q.id}>
            <div className="row">
              <Quote size={23} fill="currentColor" />
              {q.tag && <span className="chip">{q.tag}</span>}
            </div>
            <p>{q.text}</p>
            <small>{q.source || '未标注出处'}</small>
            <div className="quote-controls">
              <Icon icon={Pencil} label="编辑金句" onClick={() => editQuote(q)} />
              <Icon
                icon={Trash2}
                label="删除金句"
                onClick={() => {
                  if (confirm('从金句库删除这条收藏？')) {
                    patch({ quotes: s.quotes.filter((item) => item.id !== q.id) })
                    setTag('')
                  }
                }}
              />
              <div className="flex1" />
              <Copy value={q.text} notify={notify} className="btn flat" />
              <button className="btn soft" title={doc.title} onClick={() => insert(q.text)}>
                <ArrowUpRight size={15} />
                插入文章
              </button>
            </div>
          </div>
        ))}
      </div>
      {!results.length && (
        <div className="empty">没有匹配的金句。可以新增金句，也可以在写作台选中原文后收藏。</div>
      )}
    </div>
  )
}

export function Formats({ s, doc, patch, applyFormat, notify }) {
  const [draft, set] = useState(s.formats.find((f) => f.id === doc.format.id) || doc.format)
  const [tab, setTab] = useState('body')
  const [clear, setClear] = useState(true)
  const current = draft[tab]
  const change = (edits) => set({ ...draft, [tab]: { ...current, ...edits } })
  const exists = s.formats.find((f) => draft.id === f.id)
  function save() {
    if (!draft.name.trim()) {
      notify('请填写模板名称')
      return
    }
    const next = { ...draft, name: draft.name.trim() }
    patch({ formats: exists ? s.formats.map((f) => (f.id === draft.id ? next : f)) : [next, ...s.formats] })
    notify('已保存「' + draft.name + '」')
    return next
  }
  return (
    <div className="inner-page">
      <PageHeader title="格式模板" desc="为标题和正文分别设定排版。每篇文章都会保留应用时的模板副本。">
        <button className="btn" onClick={() => set({ ...draft, name: draft.name + ' 副本', id: uid() })}>
          <Duplicate size={15} />
          复制为新模板
        </button>
        <button
          className="btn primary"
          onClick={() => {
            const f = save()
            if (f) applyFormat(f, clear)
          }}
        >
          <Check size={16} />
          保存并应用到本文
        </button>
      </PageHeader>
      <div className="pills">
        {s.formats.map((f) => (
          <button key={f.id} className={f.id === draft.id ? 'active' : ''} onClick={() => set(f)}>
            {f.name}
          </button>
        ))}
        <button onClick={() => set({ ...s.formats[0], id: uid(), name: '我的模板' })}>
          <Plus size={15} />
          新模板
        </button>
      </div>
      <div className="split format-split">
        <div className="card stack">
          <label>
            模板名称
            <input value={draft.name} onChange={(e) => set({ ...draft, name: e.target.value })} />
          </label>
          <div className="tabs">
            {Object.entries(styles).map(([id, name]) => (
              <button key={id} className={id === tab ? 'active' : ''} onClick={() => setTab(id)}>
                {name}
              </button>
            ))}
          </div>
          <div className="grid-form">
            <label>
              字体
              <select value={current.font} onChange={(e) => change({ font: e.target.value })}>
                {fonts.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label>
              字号（px）
              <input
                type="number"
                min={8}
                max={86}
                step="any"
                value={current.size || ''}
                onChange={(e) => change({ size: Math.min(86, +e.target.value) })}
                onBlur={() => change({ size: Math.max(8, current.size) })}
              />
            </label>
            <label>
              文字颜色
              <div className="color-control">
                <input
                  type="color"
                  aria-label="模板文字颜色"
                  value={current.color}
                  onChange={(e) => change({ color: e.target.value })}
                />
                {current.color}
              </div>
            </label>
            <label>
              字重
              <select
                value={current.bold ? 'bold' : 'normal'}
                onChange={(e) => change({ bold: e.target.value === 'bold' })}
              >
                <option value="normal">常规</option>
                <option value="bold">加粗</option>
              </select>
            </label>
            <label>
              行距
              <select value={current.line} onChange={(e) => change({ line: +e.target.value })}>
                {[1, 1.15, 1.25, 1.5, 1.55, 1.75, 1.8, 2, 2.1, 2.5, 3].map((v) => (
                  <option key={v} value={v}>
                    {v} 倍
                  </option>
                ))}
              </select>
            </label>
            <label>
              首行缩进
              <select value={current.indent} onChange={(e) => change({ indent: +e.target.value })}>
                {[0, 1, 2, 3, 4].map((v) => (
                  <option key={v} value={v}>
                    {v} 字符
                  </option>
                ))}
              </select>
            </label>
            <label>
              对齐
              <select value={current.align} onChange={(e) => change({ align: e.target.value })}>
                <option value="left">左对齐</option>
                <option value="center">居中</option>
                <option value="right">右对齐</option>
                <option value="justify">两端对齐</option>
              </select>
            </label>
          </div>
          <label>
            <span>常用中文字号</span>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value)
                  change({ size: Math.round(((Number(e.target.value) * 4) / 3) * 100) / 100 })
              }}
            >
              <option value="">当前约 {Math.round(current.size * 0.75 * 10) / 10} 磅 · 选择预设</option>
              {Object.entries({
                二号: 22,
                小二: 18,
                三号: 16,
                小三: 15,
                四号: 14,
                小四: 12,
                五号: 10.5,
                小五: 9,
              }).map(([label, pt]) => (
                <option key={label} value={pt}>
                  {label} · {pt} 磅
                </option>
              ))}
            </select>
          </label>
          <label>
            写作格式要求
            <textarea
              rows="3"
              placeholder="章节顺序、摘要字数、引文规范等，生成时一并交给模型。"
              value={draft.rules}
              onChange={(e) => set({ ...draft, rules: e.target.value })}
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={clear} onChange={() => setClear(!clear)} />
            应用时清除手动设置的字体、字号、颜色与对齐
          </label>
          <div className="row">
            <button className="btn primary" onClick={save}>
              <Save size={16} />
              保存模板
            </button>
            {exists && s.formats.length > 1 && (
              <button
                className="btn flat danger"
                onClick={() => {
                  if (confirm('删除该模板？已应用到文章的格式会保留。')) {
                    const next = s.formats.filter((f) => f.id !== draft.id)
                    patch({ formats: next })
                    set(next[0])
                  }
                }}
              >
                删除模板
              </button>
            )}
          </div>
        </div>
        <div className="card">
          <div className="preview-heading">
            <ScanText size={17} />
            实时预览
          </div>
          <div className="format-preview formatted" style={fmtVars(draft)}>
            <div className="article-title">{doc.title || '从问题出发的研究写作'}</div>
            <div className="tiptap">
              <h1>一、研究背景</h1>
              <p>研究始于一个值得追问的问题。把已有的解释放回具体情境，新的线索便会逐渐浮现。</p>
              <h2>（一）研究问题的提出</h2>
              <p>
                梳理相关文献时，需要关注不同作者如何界定概念、选择材料与验证判断。比较这些差异，有助于厘清下一步的研究方向。
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
export function Voices({ s, doc, patch, update, notify, runAI, go }) {
  const [id, select] = useState(doc.voice || s.voices[0].id),
    [sample, setSample] = useState(''),
    [feedback, setFeedback] = useState('')
  const v = s.voices.find((item) => item.id === id) || s.voices[0]
  function edit(data) {
    patch((st) => ({ voices: st.voices.map((item) => (item.id === v.id ? { ...item, ...data } : item)) }))
  }
  function pick(id) {
    select(id)
    setFeedback('')
    setSample('')
  }
  function add(samples) {
    const items = samples.filter((f) => f.text.trim()).map((f) => ({ ...f, id: uid(), date: now() }))
    if (!items.length) return
    edit({ samples: [...items, ...v.samples] })
    setSample('')
    notify('已加入 ' + items.length + ' 篇样文')
  }
  function learn() {
    const samples = v.samples
    const per = Math.max(350, Math.floor(6500 / Math.min(samples.length || 1, 15)))
    const content = samples
      .slice(0, 15)
      .map((f) => {
        const n = Math.floor(per / 3),
          mid = Math.floor(f.text.length / 2)
        const text =
          f.text.length <= per
            ? f.text
            : [f.text.slice(0, n), f.text.slice(mid, mid + n), f.text.slice(-n)].join('…')
        return '《' + f.name + '》\n' + text
      })
      .join('\n\n')
    runAI('style', {
      text: content || v.rules,
      style: v.rules,
      instruction: feedback,
      voiceId: v.id,
      voiceName: v.name,
    })
  }
  return (
    <div className="inner-page">
      <PageHeader title="文风学习" desc="保留样文与反馈，把写法总结成可复用的文风规则。">
        <button
          className="btn"
          onClick={() => {
            const n = { name: '我的文风', id: uid(), rules: '', samples: [] }
            patch({ voices: [n, ...s.voices] })
            pick(n.id)
          }}
        >
          <Plus size={16} />
          新建文风
        </button>
        <button
          className="btn primary"
          onClick={() => {
            update({ voice: v.id })
            go('write')
            notify('本文已使用「' + v.name + '」')
          }}
        >
          <Check size={16} />
          应用到本文
        </button>
      </PageHeader>
      <div className="pills">
        {s.voices.map((item) => (
          <button key={item.id} className={item.id === v.id ? 'active' : ''} onClick={() => pick(item.id)}>
            {item.name || '未命名文风'}
            {item.id === doc.voice && <CheckCircle2 size={14} />}
          </button>
        ))}
      </div>
      <div className="split">
        <div className="card stack">
          <div className="title-row">
            <h3>学习素材</h3>
            <span className="chip">{v.samples.length} 篇</span>
          </div>
          <div className="upload-area">
            <BookText size={26} />
            <UploadFile label="导入样文" notify={notify} multiple onRead={add} />
            <small>支持 Word、PDF、TXT、Markdown，可多选</small>
          </div>
          <textarea
            placeholder="或在这里粘贴一篇样文…"
            rows={5}
            value={sample}
            onChange={(e) => setSample(e.target.value)}
          />
          <div className="spread">
            <button
              className="btn flat"
              onClick={() => add([{ name: doc.title || '当前文章', text: plain(doc.html) }])}
            >
              <FileText size={15} />
              使用当前文章
            </button>
            <button
              className="btn"
              disabled={!sample.trim()}
              onClick={() => add([{ name: sample.trim().slice(0, 18), text: sample.trim() }])}
            >
              添加样文
            </button>
          </div>
          <div className="list">
            {v.samples.map((f) => (
              <details className="sample" key={f.id}>
                <summary>
                  {f.name} · {wordCount(f.text)} 字
                </summary>
                <p>{f.text}</p>
                <button
                  className="btn flat danger"
                  onClick={() => {
                    if (confirm('移除该样文？保存过的文风规则会保留。'))
                      edit({ samples: v.samples.filter((item) => item.id !== f.id) })
                  }}
                >
                  移除样文
                </button>
              </details>
            ))}
          </div>
        </div>
        <div className="card stack">
          <div className="title-row">
            <h3>文风规则</h3>
            <small>编辑后自动保存</small>
          </div>
          <label>
            文风名称
            <input value={v.name} onChange={(e) => edit({ name: e.target.value })} />
          </label>
          <label>
            写作指导
            <textarea
              rows={6}
              value={v.rules}
              placeholder="描述句式、用词、节奏与论证习惯，或通过样文提取…"
              onChange={(e) => edit({ rules: e.target.value })}
            />
          </label>
          <label>
            本次学习反馈
            <textarea
              rows={3}
              value={feedback}
              placeholder="例如，保留设问式开头，减少长句，结尾更克制…"
              onChange={(e) => setFeedback(e.target.value)}
            />
          </label>
          <small>每次基于原有规则和最近 15 篇样文学习。长文抽取开头、中段和结尾，确认后更新规则。</small>
          <div className="spread">
            <button
              className="btn primary"
              disabled={!v.samples.length && (!feedback.trim() || !v.rules)}
              onClick={learn}
            >
              <Sparkles size={16} />
              {v.rules ? '继续学习' : '提取文风'}
            </button>
            {s.voices.length > 1 && (
              <button
                className="btn flat danger"
                onClick={() => {
                  if (confirm('删除该文风及关联样文？')) {
                    const voices = s.voices.filter((item) => item.id !== v.id)
                    patch({ voices, docs: s.docs.map((d) => (d.voice === v.id ? { ...d, voice: '' } : d)) })
                    pick(voices[0].id)
                  }
                }}
              >
                删除文风
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
