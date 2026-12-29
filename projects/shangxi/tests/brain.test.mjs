import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'
import { registerBrain } from '../server/brain.mjs'

async function serve(t, app) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}
async function setup(t, existing = null) {
  const dir = existing ?? mkdtempSync(join(tmpdir(), 'shangxi-test-'))
  const db = new DatabaseSync(join(dir, 'test.sqlite'))
  t.after(() => db.close())
  if (!existing) t.after(() => rmSync(dir, { recursive: true, force: true }))
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  registerBrain(app, db, dir)
  const url = await serve(t, app)
  return {
    dir,
    db,
    request: async (path, payload, status = 200) => {
      const r = await fetch(
        url + '/api/' + path,
        payload !== undefined
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            }
          : {},
      )
      const body = await r.json()
      assert.equal(r.status, status, JSON.stringify(body).slice(0, 160))
      if (status !== 200) assert.ok(body.error)
      return body
    },
  }
}

test('无模型时检索工作台口径、跨文档引用、无依据拒答', async (t) => {
  const { request } = await setup(t)
  const { docs, config } = await request('brain')
  assert.equal(config.enabled, false)
  assert.equal(docs.length, 6)
  const result = await request('ask', { question: '怎么找既是爆品又是佣金最高的产品？' })
  assert.equal(result.mode, 'local')
  assert.match(result.answer, /1,000/)
  assert.match(result.answer, /30%/)
  assert.match(result.answer, /单件预估佣金/)
  assert.equal(result.sources.length, 2)
  assert.ok(result.sources.every((item) => item.version === 1 && item.excerpt))
  const ocean = await request('ask', { question: '蓝海怎么选？' })
  assert.match(ocean.answer, /5,000/)
  const none = await request('ask', { question: '财务部门的报销发票有什么要求' })
  assert.deepEqual(none.sources, [])
  assert.match(none.answer, /没有找到/)
  await request('ask', { question: ' ' }, 400)
  await request('image', { prompt: '测试用图' }, 409)
  await request('brain/test', {}, 409)
})

test('草稿、长文分段、并发冲突保护、旧版本重新发布与审计', async (t) => {
  const { request } = await setup(t)
  const doc = await request('docs', {
    title: '企业流程',
    content: '面料。'.repeat(400) + '订货暗号是紫檀手环。',
  })
  const ask = () => request('ask', { question: '订货暗号' })
  assert.ok(doc.localOnly && !doc.published)
  assert.equal((await ask()).sources.length, 0)
  const v2 = await request('docs', { ...doc, published: true })
  const hit = await ask()
  assert.match(hit.answer, /紫檀手环/)
  assert.ok(hit.sources[0].excerpt.length <= 420)
  assert.equal(hit.sources[0].version, 2)
  await request('docs', { ...doc, published: true }, 409)
  const v3 = await request('docs', { ...v2, content: '流程暂停。' })
  assert.equal((await ask()).sources.length, 0)
  const { versions } = await request('docs/' + doc.id + '/history')
  assert.deepEqual(
    versions.map((v) => v.version),
    [3, 2, 1],
  )
  await request('docs', { ...versions[1], version: v3.version })
  assert.equal((await ask()).sources[0].version, 4)
  const { logs } = await request('brain')
  assert.ok(logs.some((log) => log.detail.includes('#' + doc.id + ' v4')))
  assert.ok(!JSON.stringify(logs).includes('紫檀手环'))
  await request('docs/99999/history', undefined, 404)
  await request('docs', { title: '测试', content: ' ' }, 400)
  await request('docs', { title: '测试', content: '正文', published: 'false' }, 400)
})

test('OpenAI 兼容 HTTP 模拟服务、密钥隔离、仅本地内容和重启恢复', async (t) => {
  const calls = []
  const mock = express()
  mock.use(express.json())
  const key = 'fixture-key'
  mock.post('/v1/chat/completions', (req, res) => {
    calls.push({ auth: req.headers.authorization, body: req.body })
    res.json({ choices: [{ message: { content: '测试回复 [1]' + key } }] })
  })
  mock.post('/v1/images/generations', (req, res) => {
    calls.push({ auth: req.headers.authorization, body: req.body })
    res.json({
      data: [
        {
          b64_json:
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+KDvQ5QAAAABJRU5ErkJggg==',
        },
      ],
    })
  })
  const baseUrl = (await serve(t, mock)) + '/v1'
  const { dir, request } = await setup(t)
  const config = await request('brain/config', {
    enabled: true,
    baseUrl,
    model: 'mock',
    imageModel: 'mock-image',
    apiKey: key,
  })
  assert.ok(config.hasKey)
  assert.equal(config.apiKey, undefined)
  if (process.platform !== 'win32') assert.equal(statSync(join(dir, 'brain.private.json')).mode & 0o777, 0o600)
  await request('docs', { title: '仓储策略', content: '甲仓次日送达。', localOnly: true, published: true })
  const privateResult = await request('ask', { question: '仓储策略和爆品规则' })
  assert.equal(privateResult.mode, 'local')
  await request('ask', { question: '蓝海规则', local: true })
  assert.equal(calls.length, 0)
  const response = await request('ask', {
    question: '如何计算佣金',
    context: { gmv: 34567, token: 'private-test' },
  })
  assert.equal(response.mode, 'model')
  assert.ok(!response.answer.includes(key))
  const messages = JSON.stringify(calls[0].body.messages)
  assert.match(messages, /34567/)
  assert.match(messages, /单件预估佣金/)
  assert.ok(!/甲仓|private-test/.test(messages))
  assert.equal(calls[0].auth, 'Bearer ' + key)
  const image = await request('image', { prompt: '测试图', size: '1024x1536' })
  assert.ok(image.image.startsWith('data:image/png;base64,'))
  assert.equal(calls[1].body.size, '1024x1536')
  assert.equal((await request('brain/test', {})).ok, true)
  assert.equal(calls[2].body.messages.length, 1)
  assert.match(calls[2].body.messages[0].content, /连接测试/)
  await request('image', { prompt: '测试图', size: 'auto' }, 400)
  await request('brain/config', { ...config, apiKey: '' })
  const newApp = await setup(t, dir)
  const brain = await newApp.request('brain')
  assert.equal(brain.docs.length, 7)
  assert.deepEqual(brain.config, config)
  assert.ok(!JSON.stringify(brain).includes(key))
  const changed = await newApp.request('brain/config', { baseUrl: baseUrl + '/other' })
  assert.ok(!changed.hasKey)
  for (const baseUrl of [
    'http://cloud.example/v1',
    'https://k:' + 'p@test.example/v1',
    'https://other.example/v1?key=bad',
    'javascript:test',
    'https://site.com/v1/chat/completions',
  ]) {
    await request('brain/config', { baseUrl }, 400)
  }
})

test('模型错误与重定向不泄漏凭据，不重放原请求', async (t) => {
  const mock = express()
  let calls = 0
  mock.post('/chat/completions', (req, res) => {
    calls++
    if (calls === 1) res.status(401).send('dummy-cred')
    else res.redirect(307, '/wrong')
  })
  mock.post('/wrong', (req, res) => {
    calls++
    res.status(404).end()
  })
  const baseUrl = await serve(t, mock)
  const { request } = await setup(t)
  await request('brain/config', { enabled: true, baseUrl, apiKey: 'dummy-cred' })
  const err = await request('ask', { question: '佣金' }, 502)
  assert.ok(!JSON.stringify(err).includes('dummy-cred'))
  assert.match(err.error, /401/)
  await request('ask', { question: '佣金' }, 502)
  assert.equal(calls, 2)
  assert.equal((await request('brain/config', { clearKey: true })).hasKey, false)
})

test('通过隔离的模拟百炼 CLI 验证标准输入与图片返回', { skip: process.platform === 'win32' }, async (t) => {
  const { request, dir } = await setup(t)
  const oldPath = process.env.PATH
  t.after(() => {
    process.env.PATH = oldPath
  })
  writeFileSync(
    join(dir, 'bailian'),
    `#!${process.execPath}
let input = ''
process.stdin.on('data', data => input += data)
process.stdin.on('end', () => {
  if (process.argv[2] === 'text') {
    if (!process.argv.includes('--no-stream') || !JSON.parse(input)[1].content.includes('蓝海')) process.exit(4)
    console.log(JSON.stringify({data:{content:'模拟百炼回复'}}))
  } else {
    console.log(JSON.stringify({output:{results:[{url:'https://example.org/image.png'}]}}))
  }
})`,
    { mode: 0o700 },
  )
  process.env.PATH = dir
  await request('brain/config', { baseUrl: 'bailian://local', enabled: true })
  assert.equal((await request('ask', { question: '蓝海' })).answer, '模拟百炼回复')
  assert.equal((await request('image', { prompt: '示例' })).image, 'https://example.org/image.png')
})
