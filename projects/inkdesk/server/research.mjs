// Only user-entered search terms and date bounds go to bibliographic services.
// https://help.openalex.org/api/ • https://www.crossref.org/documentation/retrieve-metadata/rest-api/
const SEGMENTER = new Intl.Segmenter('zh-CN', { granularity: 'word' })
const STOP = new Set(
  `
  研究 探讨 探索 探析 浅析 浅谈 分析 视角 视域 视野 时代 现状 发展 实践 应用 实证
  基于 背景 背景下 方法 模式 问题 影响 相关 关于 机制 策略 对策 研究进展 作用 路径
  赋能 驱动 面向 新型 挑战 进展 综述 机遇 案例 设计 趋势 对于 如何 构建 启示 为例
  以及 当代 特征 观察 通过 未来 可能 进行 存在 方式 工作 措施 不同 探究 中的 学的
  面临 各种 具有 其中 作为 前景 中心 成为 我国 促进 及其 基础上
  a an the this that and for with into from how what why their its our has have more
  new results studies study review use using based via research recent case towards
  systematic analysis impact approach effect effects perspectives challenges potential
  opportunities role article applications implications exploring practice application
  emerging overview evaluation evidence trends between through understanding
  integrating among are influence over can will was been were some others beyond
`
    .trim()
    .split(/\s+/),
)
const HAN = /\p{Script=Han}/u

function clean(value, limit = 500) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
  return String(value ?? '')
    .slice(0, limit * 3)
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, token) => {
      if (token[0] !== '#') return entities[token.toLowerCase()]
      const n = Number(token.slice(1).replace(/^x/i, '0x'))
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    })
    .replace(/<\/?[a-z][^<>]*>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit)
}

function abstractText(index) {
  if (!index) return ''
  const words = []
  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue
    for (const i of positions) if (Number.isInteger(i) && i >= 0 && i < 2500) words[i] = word
  }
  return clean(words.join(' '), 10000)
}

function normalize({ title, authors, venue, doi, year, abstract, citations, id }) {
  doi = clean(doi)
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .toLowerCase()
  if (!/^10\.\d{4,9}\/\S+$/i.test(doi)) doi = ''
  const url = doi
    ? 'https://doi.org/' + encodeURI(doi).replace(/#/g, '%23').replace(/\?/g, '%3F')
    : /^https:\/\/openalex\.org\/W\d+$/.test(id)
      ? id
      : ''
  return {
    id: doi || url,
    title: clean(title, 1200),
    authors: authors.map((a) => clean(a, 180)).filter(Boolean),
    year: Number(year),
    venue: clean(venue),
    doi,
    url,
    abstract,
    citations: Number.isSafeInteger(citations) && citations >= 0 ? citations : null,
  }
}

async function request(url, params) {
  const response = await fetch(url + '?' + new URLSearchParams(params), {
    headers: { Accept: 'application/json', 'User-Agent': 'Inkdesk/1.0 (local literature search)' },
    signal: AbortSignal.timeout(8500),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(response.status === 429 ? '达到公共检索限额' : '暂时不可用')
  }
  return response.json()
}

async function openAlex(query, start, end, count) {
  const data = await request('https://api.openalex.org/works', {
    search: query,
    per_page: count,
    filter: `from_publication_date:${start},to_publication_date:${end},type:article,is_retracted:false`,
    select:
      'id,title,authorships,publication_year,doi,cited_by_count,abstract_inverted_index,primary_location',
  })
  return data.results.map((record) =>
    normalize({
      id: record.id,
      title: record.title,
      year: record.publication_year,
      doi: record.doi,
      venue: record.primary_location?.source?.display_name,
      authors: (record.authorships || []).map((a) => a.raw_author_name || a.author?.display_name),
      abstract: abstractText(record.abstract_inverted_index),
      citations: record.cited_by_count,
    }),
  )
}

async function crossref(query, start, end, count) {
  const data = await request('https://api.crossref.org/works', {
    'query.title': query,
    rows: count,
    filter: `from-pub-date:${start},until-pub-date:${end},type:journal-article`,
    select: 'DOI,title,author,container-title,published,is-referenced-by-count,abstract',
  })
  return data.message.items.map((record) =>
    normalize({
      title: record.title?.[0],
      year: record.published?.['date-parts']?.[0]?.[0],
      doi: record.DOI,
      venue: record['container-title']?.[0],
      citations: record['is-referenced-by-count'],
      authors: (record.author || []).map((a) => a.name || [a.given, a.family].filter(Boolean).join(' ')),
      abstract: clean(record.abstract, 10000),
    }),
  )
}

function words(text) {
  const parts = []
  for (const { segment, isWordLike } of SEGMENTER.segment(text.normalize('NFKC').toLowerCase())) {
    if (!segment.trim()) continue
    if (/^(ai|vr|ar|ux|ui|xr|ml|5g|nlp|gpt|llm|iot)$/i.test(segment)) parts.push(segment.toUpperCase())
    else if (
      !isWordLike ||
      !/\p{L}/u.test(segment) ||
      STOP.has(segment) ||
      segment.length < (HAN.test(segment) ? 2 : 3)
    )
      parts.push('')
    else parts.push(segment)
  }
  return parts
}

export async function searchPapers({ query, fromYear, limit } = {}) {
  query = typeof query === 'string' ? query.trim().replace(/\s+/g, ' ') : ''
  if (!query || query.length > 240 || !/[\p{L}\p{N}]/u.test(query))
    throw new Error('请输入 1 至 240 字的检索主题。')
  const date = new Date()
  const year = date.getFullYear()
  const today = [year, date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  const startYear = Number(fromYear || 1500)
  if (!Number.isInteger(startYear) || startYear < 1500 || startYear > year)
    throw new Error('请选择有效的起始年份。')
  const size = Math.min(50, Math.max(1, Math.floor(Number(limit)) || 20))
  const warnings = []
  const terms = words(query).filter(Boolean)
  let success = ''
  for (const [source, search] of [
    ['OpenAlex', openAlex],
    ['Crossref', crossref],
  ]) {
    try {
      const rows = await search(query, startYear + '-01-01', today, size + 5)
      success = source
      const seen = new Set()
      const papers = rows
        .filter((p) => {
          if (!p.id || !p.title || !Number.isInteger(p.year) || p.year < startYear || p.year > year)
            return false
          const title = p.title.toLowerCase().replace(/[\s\p{P}]/gu, '')
          if (seen.has(p.id) || seen.has(title)) return false
          // Character-wise Chinese matching can otherwise return completely unrelated titles.
          if (
            HAN.test(query) &&
            terms.length &&
            !terms.some((t) => title.includes(t.toLowerCase()) || p.abstract.includes(t))
          )
            return false
          seen.add(p.id)
          seen.add(title)
          return true
        })
        .slice(0, size)
      if (!papers.length) continue
      const missing = papers.filter((p) => !p.abstract).length
      if (missing) warnings.push(`${missing} 篇未提供摘要，仅可核对题录。`)
      return { papers, source, warnings }
    } catch (e) {
      const detail =
        e.name === 'TimeoutError' ? '请求超时' : e.message === '达到公共检索限额' ? e.message : '暂时不可用'
      warnings.push(source + ' ' + detail + '。')
    }
  }
  if (!success) throw new Error(warnings.join('') + '请稍后重试或检查网络。')
  warnings.push('未找到匹配文献，可缩短关键词、改用英文或扩大年份范围。')
  return { papers: [], source: success, warnings }
}

// Count distinct papers rather than raw occurrences. Keep ids to expose the evidence behind every label.
export function buildTrends(papers, query = '') {
  const excluded = new Set(words(query).filter(Boolean))
  const topics = new Map()
  for (const { id, title } of papers) {
    if (!id || !title) continue
    const parts = words(title)
    for (let i = 0; i < parts.length; i++) {
      const term = parts[i]
      if (!term) continue
      const next = parts[i + 1]
      const candidates = excluded.has(term) ? [] : [term]
      if (
        next &&
        next !== '学术' &&
        (!excluded.has(term) || !excluded.has(next)) &&
        HAN.test(next) === HAN.test(term)
      ) {
        candidates.push(term + (HAN.test(term) ? '' : ' ') + next)
      }
      for (const name of candidates) {
        if (!topics.has(name)) topics.set(name, new Set())
        topics.get(name).add(id)
      }
    }
  }
  const ranked = Array.from(topics, ([name, ids]) => ({ name, count: ids.size, paperIds: [...ids] }))
    .filter((t) => t.count >= 2)
    .sort((a, b) => b.count - a.count || b.name.length - a.name.length)
  const trends = []
  for (const t of ranked) {
    if (
      trends.some(
        (r) =>
          ((r.name.includes(t.name) || t.name.includes(r.name)) && t.count >= r.count * 0.75) ||
          (t.count === r.count && t.paperIds.every((id) => r.paperIds.includes(id))),
      )
    )
      continue
    trends.push(t)
    if (trends.length === 8) break
  }
  return trends
}
