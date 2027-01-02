import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handleModels } from '../server/models.mjs'

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'inkdesk-model-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return { dir, call: (action, body) => handleModels(action, body, dir) }
}

async function mockAPI(t) {
  const api = { requests: [], answer: 'OK', status: 200 }
  const server = createServer(async (req, res) => {
    let raw = ''
    for await (const chunk of req) raw += chunk
    api.requests.push({ path: req.url, auth: req.headers.authorization, body: raw && JSON.parse(raw) })
    res.writeHead(api.status, { 'content-type': 'application/json' })
    if (api.status !== 200) return res.end(JSON.stringify({ error: { message: req.headers.authorization } }))
    res.end(
      JSON.stringify(
        req.url.endsWith('/models')
          ? { data: [{ id: 'z' }, { id: 'a' }, { id: 'z' }] }
          : { choices: [{ message: { content: api.answer } }] },
      ),
    )
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return Object.assign(api, {
    config: {
      baseUrl: 'http://127.0.0.1:' + server.address().port + '/v1/',
      name: '本地测试',
      model: 'mock',
      apiKey: 'fake-token',
    },
  })
}

test('离线权重存在时显示默认配置，可切换，不可修改或删除', async (t) => {
  const { call, dir } = sandbox(t)
  assert.equal((await call('list')).profiles.length, 4)
  mkdirSync(join(dir, 'weights'))
  writeFileSync(join(dir, 'weights', 'qwen.gguf'), '')
  const { profiles, activeId } = await call('list')
  assert.equal(activeId, 'builtin')
  assert.ok(profiles[0].builtin && profiles[0].local)
  assert.deepEqual(await call('discover'), { models: ['Qwen3-1.7B'] })
  await assert.rejects(call('delete', { id: activeId }), /内置/)
  await assert.rejects(call('save', { id: activeId }), /内置/)
  await call('select', { id: 'ollama' })
  assert.equal((await call('list')).activeId, 'ollama')
  assert.equal((await call('select', { id: 'builtin' })).profiles.length, 5)
})

test('保存、切换、发现、试用、清除密钥和删除配置', async (t) => {
  const { call, dir } = sandbox(t)
  const { config, requests } = await mockAPI(t)
  const saved = await call('save', config)
  const id = saved.activeId
  assert.ok(!JSON.stringify(saved).includes(config.apiKey))
  if (process.platform !== 'win32') assert.equal(statSync(join(dir, 'models.json')).mode & 0o777, 0o600)
  const edit = { ...config, apiKey: '', id }
  await call('save', edit)
  assert.deepEqual(await call('discover'), { models: ['a', 'z'] })
  assert.equal(requests[0].auth, 'Bearer fake-token')
  assert.equal(requests[0].path, '/v1/models')
  await call('select', { id: 'qwen' })
  assert.match((await call('test', { id })).message, /成功/)
  assert.equal(requests[1].path, '/v1/chat/completions')
  assert.equal(requests[1].body.model, 'mock')
  await call('save', { ...edit, clearKey: true })
  await call('test')
  assert.equal(requests[2].auth, undefined)
  await call('save', { ...config, id })
  await call('save', { ...edit, baseUrl: config.baseUrl.replace('127.0.0.1', 'localhost') })
  assert.equal((await call('list')).profiles.find((p) => p.id === id).hasKey, false)
  assert.notEqual((await call('delete', { id })).activeId, id)
  await assert.rejects(call('test', { id }), /未找到/)
})

test('环境密钥不写入配置，不随地址变化转发，拒绝非本机明文地址', async (t) => {
  const prior = process.env.DASHSCOPE_API_KEY
  process.env.DASHSCOPE_API_KEY = 'fake-env-key'
  t.after(() => {
    if (prior === undefined) delete process.env.DASHSCOPE_API_KEY
    else process.env.DASHSCOPE_API_KEY = prior
  })
  const { call, dir } = sandbox(t)
  const defaultQwen = (await call('list')).profiles[0]
  assert.ok(defaultQwen.hasKey)
  await call('save', defaultQwen)
  assert.ok(!readFileSync(join(dir, 'models.json'), 'utf8').includes('fake-env-key'))
  const { config, requests } = await mockAPI(t)
  await call('save', { ...defaultQwen, baseUrl: config.baseUrl })
  await call('test')
  assert.equal(requests[0].auth, undefined)
  for (const baseUrl of [
    'http://example.org',
    'https://user:key@example.org',
    'file:///tmp/foo',
    'https://host/?key=secret',
  ]) {
    await assert.rejects(call('save', { ...config, baseUrl }), /接口地址|HTTPS/)
  }
})

test('生成写作结果时核对引用范围、金句原文及文风，不透传服务错误', async (t) => {
  const { call } = sandbox(t)
  const api = await mockAPI(t)
  await call('save', api.config)
  const review = {
    task: 'review',
    topic: '教育',
    papers: [{ title: '第一篇' }, { title: '第二篇', abstract: '摘要内容' }],
  }
  await assert.rejects(call('generate', { ...review, papers: [] }), /勾选/)
  api.answer = '关于教育的讨论 [1] [2]。'
  assert.deepEqual(await call('generate', review), { text: api.answer, model: 'mock' })
  const papers = JSON.parse(api.requests[0].body.messages[1].content).文献
  assert.equal(papers[0].摘要, '未提供')
  assert.equal(papers[1].编号, '[2]')
  api.answer = '超出范围 [3]。'
  await assert.rejects(call('generate', review), /编号/)
  api.answer = '原句。\n改写出来的句子。\n原句。'
  const { text } = await call('generate', { task: 'quotes', text: '原句。另一句。' })
  assert.equal(text, '原句。')
  for (const task of ['polish', 'continue', 'ask', 'style', 'outline']) {
    const result = await call('generate', { task, text: '样文。', style: '短句为主' })
    assert.equal(result.text, api.answer)
    assert.match(api.requests.at(-1).body.messages[1].content, /短句为主/)
  }
  api.status = 401
  await assert.rejects(
    call('test'),
    (err) => err.message.includes('401') && !err.message.includes(api.config.apiKey),
  )
})

test('按模型选定的原句编号还原金句，去重并拒绝越界或杜撰内容', async (t) => {
  const { call } = sandbox(t)
  const api = await mockAPI(t)
  await call('save', api.config)
  const input = { task: 'quotes', text: '风停了。河水依旧向前。\n他说：“明天见！”\n四。五。六。' }
  api.answer = '编号：3，2、3、199'
  const selected = await call('generate', input)
  assert.equal(selected.text, '他说：“明天见！”\n河水依旧向前。')
  const material = JSON.parse(api.requests.at(-1).body.messages[1].content)
  assert.equal(material.候选原句[2], '3. 他说：“明天见！”')
  api.answer = '[1,2,3,4,5,6]'
  assert.equal((await call('generate', input)).text.split('\n').length, 5)
  api.answer = '888'
  await assert.rejects(call('generate', input), /序号超出/)
  api.answer = '河水正在向前。'
  await assert.rejects(call('generate', input), /原文/)
  api.answer = '“河水依旧向前。”'
  assert.equal((await call('generate', input)).text, '河水依旧向前。')
})

test('去掉模型自拟书目，在正文中核验引用编号', async (t) => {
  const { call } = sandbox(t)
  const api = await mockAPI(t)
  await call('save', api.config)
  const review = { task: 'review', papers: [{ title: '真实题名' }] }
  api.answer = '论点 [1]。\n\n## 参考文献  \n[1] 模型生成的书目'
  assert.equal((await call('generate', review)).text, '论点 [1]。')
  api.answer = '正文没有引文。\n\n**参考文献**\n[1] 模型生成的书目'
  await assert.rejects(call('generate', review), /编号/)
  api.answer = '论文提纲 [2]。\n\nReferences\n[2] 虚构条目'
  await assert.rejects(call('generate', { ...review, task: 'outline' }), /编号/)
})

test('段落处理不附带整篇文章的排版指令', async (t) => {
  const { call } = sandbox(t)
  const api = await mockAPI(t)
  await call('save', api.config)
  api.answer = '句子简明。'
  for (const task of ['polish', 'continue', 'ask']) {
    await call('generate', { task, text: '原文句子。', format: '请给出关键词和摘要', topic: '文章题目' })
    const met = JSON.parse(api.requests.at(-1).body.messages[1].content)
    assert.equal(met.格式要求, undefined)
  }
})
