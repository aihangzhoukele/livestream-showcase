import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleAlert,
  FilePlus2,
  FileText,
  Library,
  LoaderCircle,
  Pencil,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { api, uid, now, displayDate, plain } from './core.js'
import { Modal, Icon, UploadFile } from './ui.jsx'
import './research.css'

const year = new Date().getFullYear()
const suggested = ['生成式人工智能与教育', '乡村振兴', '城市韧性', 'AI literacy']
const safeLink = (url) => /^https?:\/\//i.test(url || '')
const doiLink = (doi) => 'https://doi.org/' + encodeURI(doi).replace(/#/g, '%23').replace(/\?/g, '%3F')

function PaperForm({ paper, library, onSave, onClose }) {
  const form = useRef()
  const [notice, setNotice] = useState('')
  function importPaper([{ name, text }]) {
    if (!form.current) return
    const fields = form.current.elements
    const head = text.slice(0, 7500)
    const match = head.match(
      /(?:摘\s*要|\bAbstract\b)[：:\s\]】.\-—]*([\s\S]{12,4000}?)(?:[【\[\s]*关\s*键\s*[词字]|\bKey\s*words?\b|\n\s*(?:[一1][、.． ]*)?(?:引言|前言|Introduction)|$)/i,
    )
    const doi = head.slice(0, 2000).match(/(?:doi[：:\s]+|doi\.org\/)(10\.\d{4,9}\/[^\s，。]+)/i)?.[1]
    if (!fields.namedItem('title').value.trim()) fields.namedItem('title').value = name.slice(0, 1200)
    if (doi && !fields.namedItem('doi').value) fields.namedItem('doi').value = doi.replace(/[.,;]+$/, '')
    const target = fields.namedItem('abstract')
    if (!target.value.trim() && match) target.value = match[1].trim()
    setNotice(
      match
        ? '已尝试提取摘要并用文件名补全空白题名，请对照原文核对题录和摘要。'
        : '未识别到完整的摘要区间，请核对题名并手动粘贴摘要。',
    )
    setError('')
  }

  const [error, setError] = useState('')
  function submit(e) {
    e.preventDefault()
    const read = Object.fromEntries(
      [...new FormData(e.currentTarget)].map(([key, value]) => [key, value.trim()]),
    )
    const doi = read.doi.replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, '').toLowerCase()
    if (!read.title) return setError('请填写文献题名。')
    if (doi && !/^10\.\d{4,9}\/\S+$/i.test(doi)) return setError('请填写完整 DOI，例如 10.xxxx/xxxxx。')
    if (read.url && !safeLink(read.url)) return setError('原文链接需以 https:// 或 http:// 开头。')
    if (
      library.some(
        (p) =>
          p.id !== paper.id &&
          (doi ? p.doi === doi : p.title === read.title && Number(p.year) === Number(read.year)),
      )
    ) {
      return setError('收藏中已有这篇文献，请在原记录中编辑。')
    }
    onSave({
      id: paper.id || doi || uid(),
      title: read.title,
      year: Number(read.year) || null,
      authors: read.authors
        .split(/[、;；\n]+/)
        .map((a) => a.trim())
        .filter(Boolean),
      venue: read.venue,
      abstract: read.abstract,
      doi,
      url: read.url || (doi ? doiLink(doi) : ''),
      citations: paper.citations ?? null,
      manual: true,
    })
  }
  return (
    <Modal
      title={paper.id ? '编辑收藏文献' : '手动添加文献'}
      onClose={onClose}
      width={580}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            取消
          </button>
          <button className="btn primary" type="submit" form="rs-paper-form">
            <Check size={16} />
            保存并选用
          </button>
        </>
      }
    >
      <form ref={form} className="rs-form" id="rs-paper-form" onSubmit={submit}>
        <div className="row wrap">
          <UploadFile label="从论文文件提取摘要" notify={setError} onRead={importPaper} />
          <small>PDF、DOCX、TXT 或 Markdown</small>
        </div>
        {notice && <small>{notice}</small>}
        <label>
          文献题名 *
          <input
            autoFocus
            name="title"
            required
            maxLength={1200}
            defaultValue={paper.title}
            placeholder="请输入完整题名"
          />
        </label>
        <label>
          作者
          <input
            name="authors"
            maxLength={2000}
            defaultValue={paper.authors?.join('、')}
            placeholder="多位作者用顿号或分号分隔"
          />
        </label>
        <div className="rs-form-row">
          <label>
            期刊或会议
            <input name="venue" maxLength={500} defaultValue={paper.venue} />
          </label>
          <label>
            发表年份
            <input name="year" type="number" min="1500" max={year} defaultValue={paper.year || ''} />
          </label>
        </div>
        <label>
          DOI
          <input name="doi" maxLength={500} defaultValue={paper.doi} placeholder="可粘贴 DOI 链接" />
        </label>
        <label>
          原文链接
          <input
            name="url"
            type="url"
            maxLength={2048}
            defaultValue={paper.url === (paper.doi && doiLink(paper.doi)) ? '' : paper.url}
            placeholder="有 DOI 时可留空"
          />
        </label>
        <label>
          摘要
          <textarea
            name="abstract"
            rows={5}
            maxLength={10000}
            defaultValue={paper.abstract}
            placeholder="粘贴原文摘要，便于比较研究方法和发现"
          />
        </label>
        {error && (
          <span role="alert" className="rs-error">
            {error}
          </span>
        )}
      </form>
    </Modal>
  )
}

function PaperRow({ p, picked, saved, toggle, bookmark, edit }) {
  const [expanded, setExpanded] = useState(false)
  const author = p.authors.slice(0, 4).join('、') + (p.authors.length > 4 ? ' 等' : '')
  return (
    <article className={'rs-paper' + (picked ? ' rs-picked' : '')}>
      <input
        className="rs-check"
        type="checkbox"
        checked={picked}
        onChange={toggle}
        aria-label={'选用 ' + p.title}
      />
      <div className="rs-info">
        <button className="rs-title" onClick={toggle} aria-pressed={picked}>
          {p.title}
        </button>
        <div className="rs-meta">
          {[author, p.venue, p.year].filter(Boolean).join(' · ') || '未填写作者和年份'}
        </div>
        <div className="rs-paper-links">
          {p.abstract ? (
            <button className="rs-link" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
              {expanded ? '收起摘要' : '查看摘要'}
              <ChevronDown size={14} className={expanded ? 'rs-rotate' : ''} />
            </button>
          ) : (
            <span>暂无摘要</span>
          )}
          {safeLink(p.url) && (
            <a
              className="rs-link"
              href={p.url}
              title={p.doi || p.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              查看来源
              <ArrowUpRight size={14} />
            </a>
          )}
          {p.citations != null && <span>被引 {p.citations} 次</span>}
          {saved && (
            <button className="rs-link" onClick={edit}>
              <Pencil size={13} />
              编辑收藏
            </button>
          )}
        </div>
        {expanded && p.abstract && (
          <div className="rs-abstract">
            {p.abstract}
            {p.doi && <small>DOI　{p.doi}</small>}
          </div>
        )}
      </div>
      <Icon label={saved ? '取消收藏' : '收藏文献'} className={saved ? 'rs-saved' : ''} onClick={bookmark}>
        <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
      </Icon>
    </article>
  )
}

function Trends({ cache, selected, choose }) {
  return (
    <section className="rs-card rs-trends">
      <div className="rs-flex">
        <h3>
          <ChartNoAxesCombined size={18} />
          主题词分布
        </h3>
        {selected && (
          <button className="rs-link" onClick={() => choose(null)}>
            清除筛选 <X size={14} />
          </button>
        )}
      </div>
      {cache.trends.length ? (
        <div className="rs-bars">
          {cache.trends.map((t) => (
            <button
              key={t.name}
              className="rs-bar"
              onClick={() => choose(selected === t.name ? null : t)}
              aria-pressed={selected === t.name}
              title={'选用含“' + t.name + '”的 ' + t.count + ' 篇文献'}
            >
              <span>{t.name}</span>
              <b>{t.count} 篇</b>
              <i>
                <em style={{ width: (100 * t.count) / cache.papers.length + '%' }} />
              </i>
            </button>
          ))}
        </div>
      ) : (
        <p>题名中暂未找到至少两篇共有的主题词。可以扩大检索范围，或直接勾选论文生成提纲。</p>
      )}
      <small>
        按本次检索中含相同主题词的题名数统计，无法据此判断全领域增速。点击主题词即可选用对应论文。
      </small>
    </section>
  )
}

export default function Research({ s, doc, patch, runAI, notify, active, mode, go, busy }) {
  const trend = mode === 'trends'
  const cache = s.searchCache
  const library = s.library || []
  const [query, setQuery] = useState(cache?.query || '')
  const [fromYear, setYear] = useState(cache?.fromYear || year - 2)
  const [savedOnly, setSavedOnly] = useState(!cache && library.length > 0 && !trend)
  const [filter, setFilter] = useState('')
  const [trendName, setTrendName] = useState('')
  const [checked, setChecked] = useState([])
  const [topic, setTopic] = useState('')
  const [instruction, setInstruction] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (trend) setSavedOnly(false)
    setFilter('')
    setTrendName('')
  }, [trend])

  const byId = new Map([...(cache?.papers || []), ...library].map((p) => [p.id, p]))
  const saved = new Set(library.map((p) => p.id))
  const selected = checked.map((id) => byId.get(id)).filter(Boolean)
  const related = trend && !savedOnly && cache?.trends.find((t) => t.name === trendName)
  const source = savedOnly ? library : (cache?.papers || []).map((p) => byId.get(p.id))
  const rows = source.filter(
    (p) =>
      (!related || related.paperIds.includes(p.id)) &&
      [p.title, p.venue, p.year, p.doi, ...p.authors]
        .join(' ')
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  )
  const all = rows.length > 0 && rows.every((p) => checked.includes(p.id))
  const generating = searching || busy
  const defaultTopic = related ? cache.query + ' · ' + related.name : savedOnly ? '' : cache?.query
  const missing = selected.filter((p) => !p.abstract).length

  async function search(input) {
    const q = input.trim()
    if (!q || searching) return
    setQuery(q)
    setSearching(true)
    setError('')
    try {
      const result = await api('research', { query: q, fromYear })
      if (!mounted.current) return
      patch({ searchCache: { ...result, query: q, fromYear, time: now() } })
      setSavedOnly(false)
      setTrendName('')
      setTopic('')
      setFilter('')
      setChecked([])
    } catch (e) {
      setError(e.message)
    } finally {
      setSearching(false)
    }
  }
  function choose(t) {
    setTrendName(t?.name || '')
    setTopic('')
    setFilter('')
    setChecked(t?.paperIds || [])
  }
  function toggle(id) {
    setChecked(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id])
  }
  function toggleAll() {
    const ids = rows.map((p) => p.id)
    setChecked(all ? checked.filter((id) => !ids.includes(id)) : [...new Set([...checked, ...ids])])
  }
  function remove(p) {
    patch({ library: library.filter((x) => x.id !== p.id) })
    setChecked(checked.filter((id) => id !== p.id))
    setDeleting(null)
    notify('已取消收藏')
  }
  function bookmark(p) {
    if (saved.has(p.id)) return p.manual ? setDeleting(p) : remove(p)
    patch({ library: [p, ...library] })
    notify('已加入我的收藏')
  }
  function savePaper(p) {
    patch({ library: [p, ...library.filter((x) => x.id !== p.id)] })
    setChecked([...new Set([...checked, p.id])])
    setSavedOnly(true)
    setFilter('')
    setTrendName('')
    setEditing(null)
    notify('已保存到我的收藏')
  }
  async function generate() {
    if (!selected.length || generating) return
    try {
      await runAI(trend ? 'outline' : 'review', {
        papers: selected,
        topic:
          topic.trim() ||
          defaultTopic ||
          (selected.length === 1 ? selected[0].title : '围绕所选论文的共同研究问题'),
        instruction: instruction.trim(),
      })
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <div className="rs-root">
      <section className="rs-card rs-hero">
        <h2>{trend ? '探索研究热点' : '检索学术文献'}</h2>
        <p>
          {trend
            ? '从近期论文标题中找到高频主题，再结合摘要拟定研究提纲。'
            : '输入研究主题，查找相关论文并勾选文献生成综述。'}
        </p>
        <form
          className="rs-search"
          onSubmit={(e) => {
            e.preventDefault()
            search(query)
          }}
        >
          <label>
            <Search size={19} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={200}
              aria-label="研究主题"
              placeholder="输入中英文主题或关键词"
              disabled={searching}
            />
          </label>
          <select
            value={fromYear}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="发表年份"
            disabled={searching}
          >
            {[year, year - 1, year - 2, year - 4, year - 9, 2000, 1900].map((y) => (
              <option value={y} key={y}>
                {y === year ? '今年' : y + ' 年至今'}
              </option>
            ))}
          </select>
          <button className="btn primary" type="submit" disabled={searching || !query.trim()}>
            {searching && <LoaderCircle className="spin" size={16} />}
            {searching ? '检索中' : '检索文献'}
          </button>
        </form>
        <div className="rs-suggest">
          {doc?.title && (
            <button
              type="button"
              className="rs-fromdoc"
              title="从当前文章提取前两个关键词，或填入标题。确认后再检索"
              onClick={() => {
                const keywords = plain(doc.html).match(/关键词[：:]\s*([^\n]+)/)?.[1]
                const topic =
                  keywords
                    ?.split(/[、,;，；]/)
                    .slice(0, 2)
                    .map((w) => w.trim())
                    .join(' ') || doc.title
                setQuery(topic.slice(0, 200))
              }}
            >
              <FileText size={13} />
              使用本文主题
            </button>
          )}
          <span>试试</span>
          {suggested.map((q) => (
            <button key={q} onClick={() => search(q)} disabled={searching}>
              {q}
            </button>
          ))}
        </div>
        {error && (
          <p className="rs-error" role="alert">
            <CircleAlert size={15} />
            {error}
          </p>
        )}
      </section>

      {trend && !savedOnly && cache?.papers.length > 0 && (
        <Trends cache={cache} selected={trendName} choose={choose} />
      )}
      <div className="rs-grid">
        <section className="rs-card rs-results" aria-busy={searching}>
          <div className="rs-flex rs-heading">
            <div className="rs-tabs">
              <button
                aria-pressed={!savedOnly}
                onClick={() => {
                  setSavedOnly(false)
                  setFilter('')
                }}
              >
                检索结果{cache ? ' ' + cache.papers.length : ''}
              </button>
              <button
                aria-pressed={savedOnly}
                onClick={() => {
                  setSavedOnly(true)
                  setFilter('')
                }}
              >
                我的收藏 {library.length}
              </button>
            </div>
            <button className="btn flat" disabled={searching} onClick={() => setEditing({})}>
              <FilePlus2 size={15} />
              手动添加
            </button>
          </div>
          {!savedOnly && cache && (
            <div className="rs-source">
              <strong>{related ? '含“' + related.name + '”的文献' : cache.query}</strong>
              <span>
                {cache.source} · {cache.fromYear} 年至今 · 检索于 {displayDate(cache.time)}
              </span>
              {cache.warnings?.length > 0 && <span>{cache.warnings.join(' ')}</span>}
            </div>
          )}
          {source.length > 0 && (
            <div className="rs-flex rs-filter">
              <label>
                <input
                  type="checkbox"
                  className="rs-check"
                  checked={all}
                  onChange={toggleAll}
                  disabled={!rows.length}
                />
                全选 {rows.length} 篇
              </label>
              <input
                type="search"
                aria-label="筛选文献"
                placeholder="筛选题名、作者、期刊"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          )}
          {searching ? (
            <div className="rs-empty" role="status">
              <LoaderCircle className="spin" size={24} />
              正在查询学术文献…
            </div>
          ) : rows.length ? (
            rows.map((p) => (
              <PaperRow
                key={p.id}
                p={p}
                picked={checked.includes(p.id)}
                saved={saved.has(p.id)}
                toggle={() => toggle(p.id)}
                bookmark={() => bookmark(p)}
                edit={() => setEditing(p)}
              />
            ))
          ) : (
            <div className="rs-empty">
              <div className="rs-empty-mark">
                {savedOnly ? <Library size={26} /> : <BookOpen size={26} />}
              </div>
              <strong>
                {filter
                  ? '没有匹配的文献'
                  : savedOnly
                    ? '还没有收藏文献'
                    : cache
                      ? '未检索到相关论文'
                      : '从一篇论文开始'}
              </strong>
              <p>
                {filter
                  ? '试试更短的关键词。'
                  : savedOnly
                    ? '点击论文右侧的书签即可收藏，也可以手动添加。'
                    : cache
                      ? '试试其他关键词，或扩大年份范围。'
                      : '输入主题检索 OpenAlex、Crossref，或手动添加已有文献。'}
              </p>
            </div>
          )}
        </section>

        <aside className="rs-card rs-draft">
          <h3>
            <Sparkles size={18} />
            {trend ? '选题提纲' : '撰写综述'}
          </h3>
          <div className="rs-flex rs-count">
            <span>
              已选 <b>{selected.length}</b> 篇
            </span>
            {selected.length > 0 && (
              <button className="rs-link" onClick={() => setChecked([])}>
                清空选择
              </button>
            )}
          </div>
          {selected.length > 0 && (
            <ol>
              {selected.map((p, i) => (
                <li key={p.id}>
                  <span>{i + 1}.</span>
                  <span title={p.title}>{p.title}</span>
                  <button title="移除" aria-label={'取消选用 ' + p.title} onClick={() => toggle(p.id)}>
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          {missing > 0 && <small className="rs-warn">{missing} 篇缺少摘要，仅能参考题录。</small>}
          <label>
            研究主题
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={400}
              placeholder={defaultTopic || '默认根据勾选文献归纳'}
            />
          </label>
          <label>
            补充要求
            <textarea
              rows={3}
              value={instruction}
              maxLength={2400}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder={
                trend
                  ? '例如，聚焦高校课堂，设计可在一学期内完成的实证研究'
                  : '例如，对比研究方法，重点说明结论分歧与局限'
              }
            />
          </label>
          <button className="btn primary" onClick={generate} disabled={generating || !selected.length}>
            <Sparkles size={16} />
            {trend ? '生成选题提纲' : '生成文献综述'}
          </button>
          <small>
            {selected.length
              ? '将所选题录和摘要交给 ' + (active?.model || '当前模型') + ' 处理。'
              : '请先勾选需要参考的文献。'}
          </small>
          <button className="rs-switch" onClick={() => go(trend ? 'review' : 'trends')}>
            {trend ? <FileText size={16} /> : <ChartNoAxesCombined size={16} />}
            {trend ? '转到文献综述' : '查看选题热点'}
            <ArrowUpRight size={15} />
          </button>
        </aside>
      </div>

      {editing && (
        <PaperForm paper={editing} library={library} onSave={savePaper} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <Modal
          title="移除收藏文献？"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button className="btn" onClick={() => setDeleting(null)}>
                取消
              </button>
              <button className="btn primary" onClick={() => remove(deleting)}>
                确认移除
              </button>
            </>
          }
        >
          <p>“{deleting.title}”的手动录入内容也将一并移除。</p>
        </Modal>
      )}
    </div>
  )
}
