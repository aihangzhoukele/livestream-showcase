import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  SquarePen,
  Radar,
  Fingerprint,
  Quote,
  PanelsTopLeft,
  PanelLeft,
  ChevronRight,
  ChevronDown,
  History,
  Download,
  Plus,
  FileText,
  FolderOpen,
  FileDown,
  Type,
  Printer,
  Sparkles,
  BookOpenText,
  TriangleAlert,
  LoaderCircle,
  FileStack,
  Settings,
  X,
} from 'lucide-react'
import { api, newDoc, plain, rich, escape, download, uid, now, cleanFormat } from './core'
import { useWorkspace } from './useWorkspace'
import { Icon, Modal, Menu, Status, Docs } from './ui'
import { Formats, Voices, Quotes, QuoteForm } from './Library'
import { HistoryDialog, NewDialog, Models, AIResult } from './Dialogs'
import Editor from './Editor'
import Research from './Research'
import { exportWord } from './files'
import './app.css'

const pages = [
  ['write', '写作工作台', SquarePen],
  ['review', '文献综述', BookOpenText],
  ['trends', '选题热点', Radar],
  ['voice', '文风学习', Fingerprint],
  ['quotes', '金句库', Quote],
  ['formats', '格式模板', PanelsTopLeft],
]
function Sidebar({ page, go, choose, s, show, collapse }) {
  const recent = s.docs
    .filter((d) => !s.archivedIds?.includes(d.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5)
  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="/mark.svg" alt="" />
        墨屿写作
        <Icon className="mobile-hide" icon={X} label="关闭菜单" onClick={collapse} />
      </div>
      <button className="new-btn" onClick={() => show('new')}>
        <Plus size={18} strokeWidth={2.2} />
        新建文章
      </button>
      <nav>
        {pages.map(([id, label, I]) => (
          <button key={id} className={'nav-item ' + (page === id ? 'active' : '')} onClick={() => go(id)}>
            <I size={19} />
            {label}
          </button>
        ))}
      </nav>
      <div className="recent">
        <div className="recent-caption">
          最近文章
          <Icon label="全部文章" icon={FolderOpen} onClick={() => show('docs')} />
        </div>
        <div className="recent-list">
          {recent.map((d) => (
            <button
              title={d.title || '未命名文章'}
              key={d.id}
              className={d.id === s.current ? 'current' : ''}
              onClick={() => choose(d.id)}
            >
              <FileText size={15} />
              <span>{d.title || '未命名文章'}</span>
            </button>
          ))}
        </div>
      </div>
      <footer>
        <button className={'nav-item ' + (page === 'models' ? 'active' : '')} onClick={() => go('models')}>
          <Settings size={18} />
          模型设置
        </button>
      </footer>
    </aside>
  )
}
function App() {
  const ws = useWorkspace(),
    { s, patch, version } = ws
  const [applying, setApplying] = useState(false)
  const [page, setPage] = useState('write'),
    [modal, show] = useState(''),
    [quote, setQuote] = useState(null)
  const [models, setModels] = useState({ profiles: [] }),
    [toast, toastText] = useState(''),
    toastTimer = useRef()
  const [focus, setFocus] = useState(false),
    [showAI, setAI] = useState(true),
    [folded, fold] = useState(false),
    [mobile, openMobile] = useState(false)
  const [result, setResult] = useState(null),
    [reset, keyUp] = useState(0)
  const editorRef = useRef()
  function notify(text) {
    toastText(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => toastText(''), 3700)
  }
  const active = models.profiles.find((p) => p.id === models.activeId)
  function modelSettings() {
    show('')
    go('models')
  }
  async function selectModel(id) {
    try {
      const next = await api('models/select', { id })
      setModels(next)
      notify('当前模型 · ' + next.profiles.find((m) => m.id === id).model)
    } catch (e) {
      notify(e.message)
    }
  }
  useEffect(() => {
    api('models/list')
      .then(setModels)
      .catch((e) => notify(e.message))
    const esc = (e) => {
      if (e.key === 'Escape') {
        openMobile(false)
        setFocus(false)
      }
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])
  if (!s)
    return (
      <div className="boot">
        {ws.error ? (
          <>
            <TriangleAlert />
            {ws.error}
            <button className="btn" onClick={() => location.reload()}>
              重新连接
            </button>
          </>
        ) : (
          <>
            <LoaderCircle className="spin" />
            正在打开工作台…
          </>
        )}
      </div>
    )
  const doc = s.docs.find((d) => d.id === s.current) || s.docs[0]
  function go(name) {
    if (modal === 'assistant') show('')
    setPage(name)
    openMobile(false)
    setFocus(false)
    document.querySelector('.stage')?.scrollTo(0, 0)
  }
  function close() {
    show('')
    openMobile(false)
  }
  function update(changes) {
    patch((st) => ({
      docs: st.docs.map((d) => (d.id === doc.id ? { ...d, ...changes, updatedAt: now() } : d)),
    }))
  }
  function choose(id) {
    patch({ current: id, archivedIds: (s.archivedIds || []).filter((key) => key !== id) })
    close()
    go('write')
  }
  function archive(id) {
    const archivedIds = new Set(s.archivedIds || [])
    if (archivedIds.has(id)) {
      archivedIds.delete(id)
    } else {
      archivedIds.add(id)
    }
    const docs = [...s.docs]
    let current = s.current
    if (archivedIds.has(current)) {
      let next = docs.find((d) => !archivedIds.has(d.id))
      if (!next) {
        next = newDoc()
        docs.unshift(next)
      }
      current = next.id
    }
    patch({ current, docs, archivedIds: [...archivedIds] })
  }
  function create(title, html, format = doc.format) {
    const d = newDoc(title, html || '<p></p>', format)
    d.voice = doc.voice
    patch((st) => ({ docs: [d, ...st.docs], current: d.id }))
    close()
    go('write')
    version('snapshot', { docId: d.id, message: '创建文章' }).catch((e) => notify(e.message))
  }
  async function exportDoc(which) {
    try {
      if (which === 'word') await exportWord(doc)
      else if (which === 'txt')
        download(
          (doc.title || '未命名文章') + '\n\n' + plain(doc.html),
          'text/plain;charset=utf-8',
          (doc.title || '未命名文章') + '.txt',
        )
      else if (which === 'print') {
        go('write')
        setTimeout(() => window.print(), 160)
      } else download(JSON.stringify(s, null, 2), 'application/json', '墨屿写作-本地工作区.json')
    } catch (e) {
      notify('导出失败 · ' + e.message)
    }
  }
  function editQuote(q) {
    setQuote(q)
    show('quote')
  }
  function getSelection() {
    const ed = editorRef.current
    if (!ed) return { text: '' }
    const { from, to } = ed.state.selection
    return { from, to, text: ed.state.doc.textBetween(from, to, '\n') }
  }
  function addQuote() {
    const { text } = getSelection()
    if (!text) return notify('请先在文章中选中想收藏的句子')
    editQuote({ text, source: doc.title || '未命名文章' })
  }
  function saveQuote(q) {
    patch({ quotes: [q, ...s.quotes.filter((item) => item.id !== q.id)] })
    close()
    notify('已保存到金句库')
  }
  function insert(text) {
    go('write')
    const ed = editorRef.current
    const pos = ed.state.selection.to
    ed.chain().focus().insertContentAt(pos, escape(text).replace(/\n/g, '<br>')).run()
    notify('已插入当前文章')
  }
  async function applyFormat(format, clear) {
    if (applying) return
    setApplying(true)
    try {
      await version('snapshot', { docId: doc.id, message: '应用格式前 · ' + doc.format.name })
      update({ format, html: clear ? cleanFormat(doc.html) : doc.html })
      keyUp((v) => v + 1)
      go('write')
      notify('已应用「' + format.name + '」，原排版已自动备份')
    } catch (e) {
      notify(e.message)
    } finally {
      setApplying(false)
    }
  }
  const busy = !!result?.loading
  async function runAI(task, options = {}) {
    if (busy) {
      show('result')
      return
    }
    if (!active || (!active.local && !active.hasKey)) {
      notify('请配置 API Key 或切换到本机模型')
      modelSettings()
      return
    }
    const selection = page === 'write' ? getSelection() : { text: '' }
    const text = options.text ?? (options.papers ? '' : selection.text || plain(doc.html))
    if (['polish', 'quotes', 'continue'].includes(task) && !text.trim()) return notify('请先在文章中写入内容')
    if (task === 'outline' && !options.topic && !doc.title && !text)
      return notify('请先填写文章标题或输入正文')
    const config = {
      task,
      selection,
      options,
      docId: doc.id,
      original: doc.html,
      model: active.model,
      source: doc.title,
      loading: true,
    }
    setResult(config)
    show('result')
    const style = s.voices.find((v) => v.id === doc.voice)?.rules || ''
    const { papers, topic, instruction } = options
    try {
      const answer = await api('models/generate', {
        task,
        id: active.id,
        text,
        topic: topic ?? (task === 'style' ? '' : doc.title),
        style: options.style ?? style,
        instruction,
        papers,
        format: doc.format.rules,
        applyFormat:
          task === 'ask' &&
          !options.display &&
          !selection.text &&
          /全文|整篇|按模板|按格式|写一篇|撰写一篇|文章初稿/.test(instruction || ''),
      })
      const sources = papers?.length
        ? '\n\n## 参考文献\n\n' +
          papers
            .map(
              (p, i) =>
                '[' +
                (i + 1) +
                '] ' +
                [p.authors?.join('、'), p.title, p.venue, p.year, p.doi ? 'https://doi.org/' + p.doi : p.url]
                  .filter(Boolean)
                  .join('. '),
            )
            .join('\n\n')
        : ''
      setResult({ ...config, loading: false, text: answer.text + sources })
    } catch (e) {
      setResult({ ...config, loading: false, error: e.message })
    }
  }
  async function apply(action, value) {
    const { docId, original, selection, options } = result
    const target = s.docs.find((d) => d.id === docId)
    if (action === 'style') {
      if (!s.voices.some((v) => v.id === options.voiceId))
        return notify('原文风已被删除，可复制规则后新建文风。')
      patch({ voices: s.voices.map((v) => (v.id === options.voiceId ? { ...v, rules: value } : v)) })
      notify('已保存文风规则')
    } else if (action === 'quotes') {
      const items = value
        .filter((text) => !s.quotes.some((q) => q.text === text))
        .map((text) => ({ id: uid(), text, source: result.source || '未命名文章', tag: '文章摘录' }))
      patch({ quotes: [...items, ...s.quotes] })
      notify('已收藏 ' + items.length + ' 条新金句')
    } else if (action === 'new') {
      const title = options.topic || result.source || '写作草稿'
      const content = value.replace(/^#\s+(.+?)[ \t]*\n+/, (line, heading) =>
        heading.trim() === title.trim() ? '' : line,
      )
      create(
        title + ({ review: ' · 文献综述', outline: ' · 研究提纲' }[result.task] || ' · 修订稿'),
        rich(content),
      )
    } else {
      if (doc.id !== docId || !target) return notify('请先回到发起请求的文章，或另存为新文章。')
      if (action === 'replace' && original !== target.html)
        return notify('正文已变化，请另存为新文章，避免覆盖修改。')
      try {
        await version('snapshot', { docId, message: '采用 AI 建议前自动备份' })
      } catch (e) {
        notify(e.message)
        return
      }
      const ed = editorRef.current
      if (!ed || ed.isDestroyed) return notify('已切换文章，请回到原稿后重试。')
      go('write')
      if (action === 'append')
        ed.chain().focus('end').insertContentAt(ed.state.doc.content.size, rich(value)).run()
      else if (selection.text)
        ed.chain()
          .focus()
          .insertContentAt(
            { from: selection.from, to: selection.to },
            value.includes('\n') ? rich(value) : escape(value),
          )
          .run()
      else ed.commands.setContent(rich(value))
      notify('已写入正文，原稿已备份')
    }
    close()
    setResult(null)
  }
  const common = {
    s,
    doc,
    patch,
    update,
    go,
    active,
    models,
    selectModel,
    modelSettings,
    notify,
    runAI,
    busy,
  }
  const currentLabel = pages.find((p) => p[0] === page)?.[1] || '模型设置'
  return (
    <div
      className={'app ' + (folded ? 'folded ' : '') + (focus ? 'focus ' : '') + (mobile ? 'mobile-open' : '')}
    >
      <Sidebar {...{ page, go, choose, s, show }} collapse={() => openMobile(false)} />
      {mobile && <button className="shade" aria-label="收起菜单" onClick={() => openMobile(false)} />}
      <div className="workspace">
        <header className="topbar">
          <Icon
            icon={PanelLeft}
            label="切换侧栏"
            onClick={() => (window.innerWidth <= 940 ? openMobile(true) : fold(!folded))}
          />
          <div className="header-path">
            <strong>{currentLabel}</strong>
            {page === 'write' && (
              <>
                <ChevronRight size={14} />
                <button onClick={() => show('docs')} title="查看全部文章">
                  <span>{doc.title || '未命名文章'}</span>
                  <ChevronDown size={14} />
                </button>
              </>
            )}
          </div>
          <div className="flex1" />
          {result && (
            <button className="btn soft result-link" onClick={() => show('result')}>
              {busy ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}{' '}
              {busy ? '生成中' : '查看结果'}
            </button>
          )}
          <Status {...ws} />
          {page === 'write' && (
            <>
              <span className="top-line" />
              <button className="btn btn-history" title="版本历史" onClick={() => show('history')}>
                <History size={16} />
                <span>版本历史</span>
              </button>
              <Menu
                label={
                  <>
                    <Download size={16} />
                    <span>导出</span>
                  </>
                }
                title="导出文章"
                buttonClass="btn primary export"
              >
                <button onClick={() => exportDoc('word')}>
                  <FileDown size={16} />
                  Word 文档
                </button>
                <button onClick={() => exportDoc('txt')}>
                  <Type size={16} />
                  纯文本 TXT
                </button>
                <button onClick={() => exportDoc('print')}>
                  <Printer size={16} />
                  打印 / 存为 PDF
                </button>
                <button onClick={() => exportDoc('workspace')}>
                  <FileStack size={16} />
                  工作区备份 JSON
                </button>
              </Menu>
              <Icon
                icon={Sparkles}
                className="mobile-ai"
                label="AI 写作助手"
                onClick={() => {
                  setAI(true)
                  show('assistant')
                }}
              />
            </>
          )}
        </header>
        {ws.error && (
          <div className="error-strip">
            {ws.error}
            <button onClick={() => exportDoc('workspace')}>下载未保存的工作区</button>
          </div>
        )}
        <main
          className={
            'stage ' + (page === 'write' ? 'writing' : '') + (modal === 'assistant' ? ' phone-ai' : '')
          }
        >
          <div className="writer-container" hidden={page !== 'write'}>
            <Editor
              key={doc.id + ':' + ws.remount + ':' + reset}
              {...{
                ...common,
                editorRef,
                addQuote,
                focus,
                setFocus,
                showAI,
                setAI,
                openStyles: () => go('formats'),
              }}
            />
          </div>
          {['review', 'trends'].includes(page) && <Research {...common} mode={page} />}
          {page === 'formats' && <Formats {...common} applyFormat={applyFormat} />}
          {page === 'voice' && <Voices {...common} />}
          {page === 'quotes' && <Quotes {...common} editQuote={editQuote} insert={insert} />}
          {page === 'models' && <Models {...common} setModels={setModels} />}
        </main>
      </div>
      {applying && (
        <Modal title="正在应用格式" width={365} lock>
          <div className="row">
            <LoaderCircle size={18} className="spin" />
            正在备份原稿并更新排版…
          </div>
        </Modal>
      )}
      {modal === 'docs' && (
        <Modal
          title="全部文章"
          onClose={close}
          footer={
            <button className="btn primary" onClick={() => show('new')}>
              <Plus size={15} />
              新建文章
            </button>
          }
        >
          <Docs
            docs={s.docs}
            current={doc.id}
            choose={choose}
            archive={archive}
            archivedIds={s.archivedIds}
          />
        </Modal>
      )}
      {modal === 'new' && <NewDialog {...{ s, close, notify, create }} />}
      {modal === 'quote' && <QuoteForm initial={quote} close={close} save={saveQuote} />}
      {modal === 'history' && <HistoryDialog {...{ doc, version, close, notify }} />}
      {modal === 'result' && result && (
        <AIResult
          result={result}
          close={close}
          notify={notify}
          apply={apply}
          retry={() => runAI(result.task, result.options)}
          settings={modelSettings}
        />
      )}
      {toast &&
        createPortal(
          <div role="status" className="toast">
            {toast}
          </div>,
          document.querySelector('dialog[open]') || document.body,
        )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
