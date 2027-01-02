import { useEffect, useRef, useState } from 'react'
import {
  X,
  ChevronDown,
  LoaderCircle,
  Upload,
  Check,
  FileText,
  Clipboard,
  ArrowRight,
  CloudCheck,
  AlertCircle,
  Archive,
  ArchiveRestore,
} from 'lucide-react'
import { readFileText } from './files'
import { displayDate, plain, wordCount } from './core'
export function Icon({ icon: I, label, onClick, selected, className = '', children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={'icon-btn ' + (selected ? 'selected ' : '') + className}
      onClick={onClick}
      {...props}
    >
      {I && <I size={17} />}
      {children}
    </button>
  )
}
export function Modal({ title, desc, onClose, children, width = 540, footer, lock = false }) {
  const node = useRef()
  useEffect(() => {
    const el = node.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={node}
      className="modal"
      style={{ width }}
      onCancel={(e) => {
        e.preventDefault()
        if (!lock) onClose()
      }}
      onClick={(e) => {
        if (!lock && e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {desc && <p>{desc}</p>}
          </div>
          {!lock && <Icon icon={X} label="关闭" onClick={onClose} />}
        </div>
        <div className="modal-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  )
}
export function Menu({
  label,
  children,
  className = '',
  buttonClass = 'btn',
  title,
  align = 'right',
  arrow = true,
}) {
  const [open, setOpen] = useState(false),
    ref = useRef(null)
  useEffect(() => {
    const outside = (e) => {
      if (!ref.current.contains(e.target) || e.key === 'Escape') setOpen(false)
    }
    if (open) {
      document.addEventListener('pointerdown', outside)
      document.addEventListener('keydown', outside)
    }
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', outside)
    }
  }, [open])
  return (
    <div className={'pop ' + className} ref={ref}>
      <button
        type="button"
        title={title}
        aria-label={title}
        aria-expanded={open}
        className={buttonClass}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen(!open)}
      >
        {label}
        {arrow && <ChevronDown size={14} />}
      </button>
      {open && (
        <div className={'pop-menu ' + align} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  )
}
export function UploadFile({ onRead, notify, multiple = false, label = '导入文件', className = 'btn' }) {
  const ref = useRef(),
    [busy, setBusy] = useState(false)
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => ref.current.click()}>
        {busy ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}
        {busy ? '正在读取' : label}
      </button>
      <input
        type="file"
        hidden
        multiple={multiple}
        accept=".docx,.pdf,.txt,.md,.markdown"
        ref={ref}
        onChange={async (e) => {
          const files = Array.from(e.target.files)
          e.target.value = ''
          setBusy(true)
          const results = []
          for (const file of files) {
            try {
              const text = await readFileText(file)
              if (!text.trim()) throw Error('未能读取正文，请检查文件是否为扫描件。')
              results.push({ name: file.name.replace(/\.[^.]+$/, ''), text })
            } catch (err) {
              notify(err.message)
            }
          }
          setBusy(false)
          if (results.length) onRead(results)
        }}
      />
    </>
  )
}
export function Docs({ docs, current, choose, archive, archivedIds = [] }) {
  const [query, setQuery] = useState('')
  const [past, setPast] = useState(false)
  const visible = docs
    .filter((d) => archivedIds.includes(d.id) === past)
    .filter(
      (d) =>
        !query.trim() || (d.title + ' ' + plain(d.html)).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <div className="stack">
      <div className="tabs">
        <button className={!past ? 'active' : ''} onClick={() => setPast(false)}>
          写作中 · {docs.length - archivedIds.length}
        </button>
        <button className={past ? 'active' : ''} onClick={() => setPast(true)}>
          已归档 · {archivedIds.length}
        </button>
      </div>
      <input placeholder="搜索文章标题或正文…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="list">
        {visible.map((d) => (
          <div className="row" key={d.id}>
            <button
              className="row-btn flex1"
              onClick={() => choose(d.id)}
              title={past ? '移出归档并打开' : d.title}
            >
              <FileText size={19} />
              <div className="flex1">
                <b>{d.title || '未命名文章'}</b>
                <small>
                  {d.example ? '示例稿 · ' : ''}
                  {displayDate(d.updatedAt, true)}　{wordCount(plain(d.html))} 字
                </small>
              </div>
              {d.id === current ? <Check size={18} /> : <ArrowRight size={17} />}
            </button>
            <Icon
              label={past ? '移出归档' : '归档文章'}
              icon={past ? ArchiveRestore : Archive}
              onClick={() => archive(d.id)}
            />
          </div>
        ))}
        {!visible.length && (
          <div className="empty">{query ? '没有找到匹配的文章' : past ? '暂无归档文章' : '暂无文章'}</div>
        )}
      </div>
      <small>
        {past ? '点击标题即可移出归档并重新打开。' : '归档后不再显示在最近文章中，正文和 Git 版本都会保留。'}
      </small>
    </div>
  )
}
export function Status({ status, error, flush }) {
  return (
    <button
      className={'status ' + (error ? 'bad' : '')}
      title={error || '立即保存（⌘ / Ctrl + S）'}
      onClick={() => flush().catch(() => {})}
    >
      {error ? (
        <AlertCircle size={16} />
      ) : status === 'saving' ? (
        <LoaderCircle className="spin" size={15} />
      ) : (
        <CloudCheck size={17} />
      )}
      <span>{error ? '未保存' : status === 'saving' ? '保存中…' : '已自动保存'}</span>
    </button>
  )
}
export function Copy({ value, notify, className = 'btn' }) {
  return (
    <button
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          notify('已复制到剪贴板')
        } catch {
          notify('浏览器未允许复制，请选择文字后手动复制。')
        }
      }}
    >
      <Clipboard size={15} />
      复制
    </button>
  )
}
