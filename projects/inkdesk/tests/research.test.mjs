import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTrends, searchPapers } from '../server/research.mjs'

const year = new Date().getFullYear()

// Each test installs its own mock. Even the fallback path never leaves this process.
function offline(t, openAlex, crossref) {
  const urls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url)
    urls.push(parsed)
    const alex = parsed.hostname === 'api.openalex.org'
    const reply = alex ? openAlex : crossref
    if (reply instanceof Error) throw reply
    if (typeof reply === 'number') return new Response(null, { status: reply })
    return Response.json(alex ? { results: reply } : { message: { items: reply } })
  })
  return urls
}

test('OpenAlex 过滤年份、重复题名与 DOI，恢复摘要并标明缺失项', async (t) => {
  const source = {
    id: 'https://openalex.org/W10',
    doi: 'https://doi.org/10.1234/AB',
    title: '城市韧性：评价指标',
    publication_year: year - 1,
    authorships: [{ author: { display_name: '示例作者' } }],
    abstract_inverted_index: { indicators: [1, 3], urban: [0], and: [2] },
    cited_by_count: 0,
  }
  const urls = offline(t, [
    { ...source, publication_year: year - 2 },
    source,
    { ...source, title: '城市韧性的新指标', doi: '10.1234/ab' },
    { ...source, title: '城市韧性 评价指标', doi: '10.1234/other' },
    { ...source, publication_year: year + 1, title: '城市韧性调查', doi: '10.1234/future' },
    { id: 'https://openalex.org/W12', publication_year: year, title: '城市韧性规划' },
  ])
  const result = await searchPapers({ query: ' 城市韧性 ', fromYear: year - 1 })
  assert.equal(urls.length, 1)
  assert.equal(urls[0].hostname, 'api.openalex.org')
  assert.equal(urls[0].searchParams.get('search'), '城市韧性')
  assert.ok(urls[0].searchParams.get('filter').includes('from_publication_date:' + (year - 1) + '-01-01'))
  assert.equal(result.source, 'OpenAlex')
  assert.deepEqual(
    result.papers.map((p) => p.id),
    ['10.1234/ab', 'https://openalex.org/W12'],
  )
  assert.equal(result.papers[0].abstract, 'urban indicators and indicators')
  assert.equal(result.papers[0].citations, 0)
  assert.deepEqual(result.papers[0].authors, ['示例作者'])
  assert.equal(result.papers[1].abstract, '')
  assert.match(result.warnings.join(''), /1 篇未提供摘要/)
})

test('OpenAlex 限流后使用 Crossref，保留来源和降级提示', async (t) => {
  const urls = offline(t, 429, [
    {
      DOI: '10.1234/Paper',
      title: ['AI literacy &amp; teaching'],
      'container-title': ['Journal'],
      published: { 'date-parts': [[year - 1, 9]] },
      author: [{ given: 'A', family: 'Lee' }],
      abstract: '<jats:p>Teachers &amp; students</jats:p>',
    },
  ])
  const result = await searchPapers({ query: 'AI literacy', fromYear: year - 1 })
  assert.deepEqual(
    urls.map((url) => url.hostname),
    ['api.openalex.org', 'api.crossref.org'],
  )
  assert.equal(urls[1].searchParams.get('query.title'), 'AI literacy')
  assert.equal(result.source, 'Crossref')
  assert.match(result.warnings.join(''), /OpenAlex.*限额/)
  assert.equal(result.papers[0].url, 'https://doi.org/10.1234/paper')
  assert.equal(result.papers[0].year, year - 1)
  assert.equal(result.papers[0].abstract, 'Teachers & students')
  assert.deepEqual(result.papers[0].authors, ['A Lee'])
})

test('两个来源均无匹配题录时给出空结果，不保留中文误匹配', async (t) => {
  const title = '城市治理与社区协作'
  const urls = offline(
    t,
    [{ title, publication_year: year, id: 'https://openalex.org/W100' }],
    [{ title: [title], DOI: '10.1234/urban', published: { 'date-parts': [[year]] } }],
  )
  const result = await searchPapers({ query: '量子光学' })
  assert.equal(urls.length, 2)
  assert.deepEqual(result.papers, [])
  assert.match(result.warnings.join(''), /未找到匹配文献/)
})

test('双源错误和无效输入不会伪装成未找到文献', async (t) => {
  const urls = offline(t, new DOMException('timeout', 'TimeoutError'), 503)
  await assert.rejects(searchPapers({ query: ' ？ ' }), /检索主题/)
  await assert.rejects(searchPapers({ query: '教育', fromYear: year + 1 }), /年份/)
  assert.equal(urls.length, 0)
  await assert.rejects(searchPapers({ query: '教育' }), /OpenAlex.*请求超时.*Crossref.*暂时不可用/)
})

// Only identifiers and titles from a previous OpenAlex search are needed to replay the counts.
test('题名热词可追溯到对应的 DOI，重复论文只计一次', () => {
  const papers = [
    {
      id: '10.20212/j.issn.1008-2441.2026.01.011',
      title: '生成式人工智能对大学生英语写作认知与行为影响研究',
    },
    { id: '10.53104/dyjyyj.2026.02.03.002', title: '生成式人工智能赋能大学英语写作教学的应用策略研究' },
    { id: '10.64216/3080-1516.25.10.001', title: '生成式人工智能赋能高中日语写作教学实践' },
    { id: '10.63385/dmj.v2i1.857', title: '人工智能在法治新闻写作与编辑中的应用与边界' },
  ]
  const query = '生成式人工智能与写作'
  const trends = buildTrends([...papers, papers[0]], query)
  const english = trends.find((t) => t.name.includes('英语'))
  const teaching = trends.find((t) => t.name.includes('教学'))
  assert.deepEqual(english?.paperIds, [papers[0].id, papers[1].id])
  assert.deepEqual(teaching?.paperIds, [papers[1].id, papers[2].id])
  assert.ok(trends.every((t) => t.count >= 2 && t.count === new Set(t.paperIds).size))
  assert.deepEqual(buildTrends([papers[0], papers[0]], query), [])
})
