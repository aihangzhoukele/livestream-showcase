import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { EventEmitter, once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'
import express from 'express'
import { registerFeeds } from '../server/feeds.mjs'

const sale = {
  id: '001',
  date: '2026-08-10',
  name: '折叠衣架',
  category: '家居',
  platform: '店铺',
  price: 12.8,
  units: 10,
  orders: 8,
  gmv: 128,
  commission: 20,
}
const product = {
  id: 'p1',
  date: sale.date,
  name: sale.name,
  category: '家居',
  platform: '联盟',
  shop: '示例店',
  price: 12.8,
  units: 220,
  growth: 13.5,
  commission: 30,
  searches: 3500,
  sellers: 12,
}
const video = {
  id: 'v1',
  date: sale.date,
  title: '小空间收纳',
  creator: '示例达人',
  category: '家居',
  platform: '抖音',
  views: 124000,
  likes: 1100,
  growth: 42.3,
  orders: 25,
  gmv: 320,
  product: sale.name,
}
const spec = {
  name: '自营',
  type: 'sales',
  url: 'https://shop.example/privatePath?key=querySecret',
  token: 'testToken',
  minutes: 1,
}

// HTTP routes are exercised in-process. The external HTTPS transport and DNS never touch the network.
async function fixture(t, overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'shangxi-test-feeds-'))
  const db = new DatabaseSync(':memory:')
  const app = express()
  app.use(express.json({ limit: '12mb' }))
  const mock = {
    requests: [],
    addresses: ['8.8.8.8'],
    content: JSON.stringify({ records: [sale] }),
    code: 200,
    time: Date.parse('2026-08-10T15:59:30Z'),
    headers: {},
  }
  const service = registerFeeds(app, db, dir, {
    schedule: false,
    now: () => mock.time,
    resolve: async () => mock.addresses.map((address) => ({ address, family: 4 })),
    request(endpoint, options, callback) {
      const req = new EventEmitter()
      req.end = () => {
        mock.requests.push({ endpoint, options })
        if (mock.pending) return
        const stream = Readable.from([Buffer.from(mock.content)])
        stream.statusCode = mock.code
        stream.headers = mock.headers
        callback(stream)
      }
      return req
    },
    ...overrides,
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    service.close()
    server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  async function call(path = '/feeds', body, status = 200, method = body === undefined ? 'GET' : 'POST') {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const result = await response.json()
    assert.equal(response.status, status, path + ' ' + JSON.stringify(result).slice(0, 180))
    if (status >= 400) assert.ok(result.error)
    return result
  }
  return { db, dir, service, mock, call }
}

test('手动导入三类数据，保留历史，跨批更新，未知字段不入库', async (t) => {
  const { call } = await fixture(t)
  assert.deepEqual(await call(), { feeds: [], logs: [], sales: [], products: [], videos: [] })
  await call('/import', { type: 'sales', records: [sale, { ...sale, date: '2026-08-09' }] })
  await call('/import', { type: 'sales', records: [{ ...sale, orders: '9', refund: '', unknown: '多余字段' }] })
  await call('/import', { type: 'products', records: [product] })
  await call('/import', { type: 'videos', records: [video] })
  const { sales, products, videos, logs } = await call()
  assert.equal(sales.length, 2)
  assert.equal(sales[0].orders, 9)
  assert.equal(sales[1].orders, 8)
  assert.equal(sales[0].sourceId, 'manual')
  assert.equal(sales[0].id, '001')
  assert.ok(!('refund' in sales[0]) && !('unknown' in sales[0]))
  assert.equal(products[0].commission, 30)
  assert.equal(videos[0].creator, '示例达人')
  assert.ok(logs.length === 4 && logs.every((l) => l.ok && l.feedId === null))
})

test('预览已校验的前五行和覆盖数量，不改动当前数据或日志', async (t) => {
  const { call } = await fixture(t)
  await call('/import', { type: 'sales', records: [sale] })
  const rows = Array.from({ length: 8 }, (_, i) => ({ ...sale, id: i ? 'SKU' + i : sale.id, units: '22' }))
  const result = await call('/import/preview', { type: 'sales', records: rows })
  assert.equal(result.count, 8)
  assert.equal(result.updates, 1)
  assert.equal(result.sample.length, 5)
  assert.equal(result.sample[0].units, 22)
  await call('/import/preview', { type: 'sales', records: [sale, sale] }, 400)
  const data = await call()
  assert.equal(data.logs.length, 1)
  assert.equal(data.sales.length, 1)
  assert.equal(data.sales[0].units, 10)
})

test('日期、必填字段、百分数、计数、重复键和 URL 严格校验，失败整批回滚', async (t) => {
  const { call } = await fixture(t)
  for (const invalid of [
    { date: '2026-02-29' },
    { id: 9007199254740992 },
    { gmv: ' ' },
    { units: -1 },
    { orders: 0.1 },
    { commission: 101 },
    { commission: true },
    { name: '' },
    { platform: undefined },
    { id: sale.id },
  ]) {
    const error = await call(
      '/import',
      { type: 'sales', records: [sale, { ...sale, id: '002', ...invalid }] },
      400,
    )
    assert.match(error.error, /第 2 条/)
  }
  await call('/import', { type: 'products', records: [{ ...product, image: 'javascript:alert(1)' }] }, 400)
  await call('/import', { type: 'videos', records: [{ ...video, growth: -101 }] }, 400)
  await call('/import', { type: 'sales', records: [] }, 400)
  await call('/import', { type: 'others', records: [sale] }, 400)
  const result = await call()
  assert.equal(result.sales.length + result.products.length + result.videos.length, 0)
  assert.ok(result.logs.every((l) => !l.ok))
})

test('配置加密，令牌不回传，手动运行和跨来源去重，删除源后保留历史', async (t) => {
  const { call, db, dir, mock } = await fixture(t)
  const { id } = await call('/feeds', spec)
  const { id: other } = await call('/feeds', { ...spec, name: '第二来源' })
  assert.equal(statSync(join(dir, 'feeds.key')).mode & 0o777, 0o600)
  assert.equal(readFileSync(join(dir, 'feeds.key')).length, 32)
  const config = db.prepare('SELECT config FROM commerce_feeds WHERE id=?').get(id).config
  assert.doesNotMatch(Buffer.from(config).toString(), /privatePath|testToken|querySecret/)
  await call('/import', { type: 'sales', records: [sale] })
  await call(`/feeds/${id}/run`, {})
  await call(`/feeds/${id}/run`, {})
  await call(`/feeds/${other}/run`, {})
  const [request] = mock.requests
  assert.equal(request.endpoint.href, spec.url)
  assert.equal(request.options.headers.Authorization, 'Bearer testToken')
  assert.equal(request.options.agent, false)
  request.options.lookup('shop.example', {}, (error, ip, family) => {
    assert.ifError(error)
    assert.equal(ip, '8.8.8.8')
    assert.equal(family, 4)
  })
  const result = await call()
  assert.equal(result.sales.length, 3)
  assert.equal(result.feeds[0].url, 'https://shop.example')
  assert.equal(result.feeds[0].hasToken, true)
  assert.doesNotMatch(JSON.stringify(result), /privatePath|testToken|querySecret/)
  await call(`/feeds/${id}`, undefined, 200, 'DELETE')
  await call(`/feeds/${id}/run`, {}, 404)
  assert.equal((await call()).sales.length, 3)
})

test('更新令牌和采集计划不改变来源或地址，空令牌保留，暂停状态不受影响', async (t) => {
  const { call, mock } = await fixture(t)
  const { id } = await call('/feeds', spec)
  const path = '/feeds/' + id
  await call(path + '/run', {})
  await call(path, { enabled: false }, 200, 'PATCH')
  await call(path, { url: 'https://another.example', minutes: 15 }, 400, 'PUT')
  await call(path, { minutes: 15, token: 'newToken' }, 200, 'PUT')
  await call(path, { dailyTime: '10:30', token: '' }, 200, 'PUT')
  await call(path + '/run', {})
  const result = await call()
  assert.equal(result.sales.length, 1)
  assert.equal(result.feeds[0].nextRun, null)
  assert.equal(result.feeds[0].dailyTime, '10:30')
  assert.equal(mock.requests[1].endpoint.href, spec.url)
  assert.equal(mock.requests[1].options.headers.Authorization, 'Bearer newToken')
  assert.doesNotMatch(JSON.stringify(result), /newToken/)
})

test('按北京时间每日与分钟定时，暂停不触发，恢复重新计算，断档仅补跑一次', async (t) => {
  const { call, mock, service } = await fixture(t)
  await call('/feeds', spec)
  const { id } = await call('/feeds', { ...spec, name: '每日采集', dailyTime: '00:00' })
  let data = await call()
  assert.equal(data.feeds[0].nextRun, '2026-08-10T16:00:00.000Z')
  assert.equal(data.feeds[1].nextRun, '2026-08-10T16:00:30.000Z')
  await service.tick()
  assert.equal(mock.requests.length, 0)
  mock.time += 30_000
  await service.tick()
  assert.equal(mock.requests.length, 1)
  data = await call()
  assert.equal(data.feeds[0].nextRun, '2026-08-11T16:00:00.000Z')
  await call(`/feeds/${id}`, { enabled: false }, 200, 'PATCH')
  mock.time += 2 * 86400_000
  await service.tick()
  assert.equal(mock.requests.length, 2)
  data = await call()
  assert.equal(data.feeds[0].nextRun, null)
  assert.equal(data.feeds[1].lastCount, 1)
  await call(`/feeds/${id}`, { enabled: true }, 200, 'PATCH')
  assert.equal((await call()).feeds[0].nextRun, '2026-08-13T16:00:00.000Z')
})

test('校验 HTTPS 与公网地址，拦截混合 DNS、重定向、超大响应和无效协议', async (t) => {
  const { call, mock } = await fixture(t)
  for (const url of [
    'http://shop.example',
    'https://127.1',
    'https://[::ffff:127.0.0.1]',
    'https://localhost',
    'https://0x7f000001',
    'https://169.254.169.254',
    'https://user:' + 'secret@shop.example',
    'https://test.local',
    'https://shop.example:8443',
  ])
    await call('/feeds', { ...spec, url }, 400)
  await call('/feeds', { ...spec, minutes: 0 }, 400)
  await call('/feeds', { ...spec, dailyTime: '24:00' }, 400)
  const { id } = await call('/feeds', spec)
  const run = (status) => call(`/feeds/${id}/run`, {}, status)
  for (const privateIP of [
    '192.168.1.1',
    '10.0.0.1',
    '172.17.0.1',
    '169.254.169.254',
    '100.64.1.1',
    '127.0.0.1',
    '::1',
  ]) {
    mock.addresses = ['8.8.8.8', privateIP]
    await run(400)
  }
  assert.equal(mock.requests.length, 0)
  mock.addresses = ['8.8.8.8']
  mock.code = 302
  mock.headers = { location: 'http://127.0.0.1' }
  await run(502)
  assert.equal(mock.requests.length, 1)
  mock.code = 200
  mock.content = 'x'.repeat(5 * 1024 * 1024 + 1)
  assert.match((await run(502)).error, /5 MiB/)
  mock.content = '<html>invalid</html>'
  await run(502)
  mock.content = JSON.stringify({ error: 'privateError' })
  await run(400)
  assert.ok((await call()).feeds[0].lastError)
  mock.content = JSON.stringify({ data: { records: [sale] } })
  await run(200)
  const result = await call()
  assert.equal(result.feeds[0].lastError, null)
  assert.equal(result.sales.length, 1)
  assert.doesNotMatch(JSON.stringify(result), /privateError|testToken/)
})

test('超时避免卡住调度，同一接口不允许重复并发运行', async (t) => {
  const { call, mock, service } = await fixture(t, { timeout: 180 })
  const { id } = await call('/feeds', spec)
  mock.pending = true
  mock.time += 60_000
  const task = service.tick()
  assert.equal((await call()).feeds[0].running, true)
  await call(`/feeds/${id}/run`, {}, 409)
  await task
  const data = await call()
  assert.equal(data.feeds[0].running, false)
  assert.match(data.feeds[0].lastError, /超时/)
  assert.equal(data.logs.length, 1)
})
