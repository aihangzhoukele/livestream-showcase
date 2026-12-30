import { strict as assert } from 'node:assert'
import { tmpdir } from 'node:os'
import { rm, cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'

const dir = await mkdtemp(join(tmpdir(), 'sound-isle-check-'))
const source = join(import.meta.dirname, '..')
const home = join(dir, 'home')
const data = join(dir, 'songs')
const fakeConfig = join(home, '.bailian/config.json')
await mkdir(join(home, '.bailian'), { recursive: true })
await mkdir(join(dir, 'dist'))
await writeFile(join(dir, 'dist/index.html'), '<!doctype html>测试')
await cp(join(source, 'server'), join(dir, 'server'), { recursive: true })
await cp(join(source, 'server.mjs'), join(dir, 'server.mjs'))
let called = 0
const mock = createServer(async (req, res) => {
  called++
  let payload = ''
  for await (const line of req) payload += line
  const { model, messages, stream } = JSON.parse(payload)
  const report = { model, messages, stream, auth: req.headers.authorization ?? '', path: req.url }
  if (model === 'bad') {
    res.writeHead(401, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'confidential-value' }))
  } else if (model === 'redirect') {
    res.writeHead(307, { Location: '/unexpected' })
    res.end()
  } else if (model === 'sse') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.write('data: {"choices":[{"delta":{"reasoning_content":"omit-this"}}]}\n\n')
    const b = Buffer.from('data: {"choices":[{"delta":{"content":"如风"}}]}\r\n\r\n')
    res.write(b.subarray(0, b.indexOf('风') + 1))
    await new Promise((r) => setTimeout(r, 20))
    res.write(b.subarray(b.indexOf('风') + 1))
    await new Promise((r) => setTimeout(r, 150))
    res.end('data: {"choices":[{"delta":{"content":"一般"}}]}\n\ndata: [DONE]\n\n')
  } else if (model === 'no-content') {
    res.end('data: [DONE]\n\n')
  } else {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(report) } }] }))
  }
})
mock.listen(0, '127.0.0.1')
await once(mock, 'listening')
const modelURL = 'http://127.0.0.1:' + mock.address().port + '/v1'
await writeFile(
  join(dir, '.env'),
  'OPENAI_API_KEY=sample-key\nOPENAI_BASE_URL=' + modelURL + '\nOPENAI_MODEL=demo\n',
)
await writeFile(
  join(dir, 'mock-provider.mjs'),
  `
  const localFetch = globalThis.fetch
  globalThis.fetch = async (href, init) => {
    if (href.startsWith('${modelURL}/')) return localFetch(href, init)
    if (href !== 'https://ws-test-example.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions') throw new Error('network not allowed')
    const body = JSON.parse(init.body)
    if (init.headers.Authorization !== 'Bearer fake-key' || body.model !== 'qwen-plus' || init.redirect !== 'error' || !body.stream) throw new Error('provider target mismatch')
    return Response.json({ choices: [{message:{content:'模拟百炼验证通过'}}] })
  }
`,
)
const proc = spawn(process.execPath, ['--import', './mock-provider.mjs', 'server.mjs'], {
  cwd: dir,
  env: { STUDIO_USE_BAILIAN: '1', PATH: process.env.PATH, HOME: home, PORT: '53976', STUDIO_DATA_DIR: data },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const api = (path, body, headers = {}) =>
  fetch('http://127.0.0.1:53976' + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
const json = async (path, body, expected = 200, headers = {}) => {
  const r = await api(path, body, headers)
  const obj = await r.json()
  assert.equal(r.status, expected, JSON.stringify({ path, expected, got: r.status, obj }).slice(0, 1500))
  return obj
}

try {
  await Promise.race([
    once(proc.stdout, 'data'),
    once(proc, 'exit').then(() => {
      throw new Error('startup')
    }),
  ])
  assert.equal(await (await api('/')).text(), '<!doctype html>测试')
  assert.equal((await api('/.env')).status, 404)
  assert.equal((await api('/server.mjs')).status, 404)
  const { ffmpeg, ...status } = await json('/api/status')
  assert.equal(typeof ffmpeg, 'boolean')
  assert.deepEqual(status, { git: true, baseURL: modelURL, model: 'demo', ai: true, bailian: false })
  for (const [base_url, valid] of [
    ['https://ws-test-example.cn-beijing.maas.aliyuncs.com', true],
    ['https://ws-test-example.cn-beijing.maas.aliyuncs.com/', true],
    ['http://ws-test-example.cn-beijing.maas.aliyuncs.com', false],
    ['https://ws-test-example.cn-beijing.maas.aliyuncs.com.example.org', false],
    ['https://ws-test-example.cn-beijing.maas.aliyuncs.com@localhost', false],
    ['https://ws-test-example.cn-beijing.maas.aliyuncs.com/abc', false],
    ['http://localhost:8080', false],
  ]) {
    await writeFile(fakeConfig, JSON.stringify({ base_url, api_key: 'fake-key' }))
    assert.equal((await json('/api/status')).bailian, valid)
  }
  await json('/api/status', null, 403, { origin: 'http://evil.example' })
  await json('/api/projects/first/save', { song: { id: 'first' } }, 415, { 'Content-Type': 'text/plain' })
  await json('/api/projects/first/save', { song: { id: 'first', text: 'e'.repeat(1024 * 1024) } }, 413)
  await json('/api/projects/first/save', { song: { id: 'second' } }, 400)
  assert.deepEqual((await json('/api/projects')).projects, [])
  const project = '/api/projects/first'
  assert.deepEqual((await json(project + '/history')).versions, [])
  const first = { id: 'first', title: '测试歌曲', lyrics: '清晨\n你好', tracks: [{ volume: 0.8 }] }
  const second = { ...first, title: '另一个版本', lyrics: '非常好' }
  const v1 = await json(project + '/save', { song: first, message: '第一版' })
  assert.equal(v1.hash.length, 40)
  assert.deepEqual(v1.song, first)
  assert.deepEqual(await json(project), v1)
  const v2 = await json(project + '/save', { song: second, message: '修复\0一下\n文案' })
  assert.notEqual(v1.hash, v2.hash)
  assert.deepEqual(await json(project + '?hash=' + v1.hash), v1)
  assert.deepEqual(
    (await json(project + '/history')).versions.map((x) => x.message),
    ['修复 一下 文案', '第一版'],
  )
  const v3 = await json(project + '/restore', { hash: v1.hash })
  assert.deepEqual(v3.song, first)
  assert.notEqual(v1.hash, v3.hash)
  assert.deepEqual(await json(project), v3)
  await json(project + '/restore', { hash: '--foo' }, 400)
  await json(project + '/restore', { hash: 'a'.repeat(40) }, 404)
  const other = await json('/api/projects/other/save', { song: { id: 'other', name: 'another' } })
  assert.notEqual(other.hash, v1.hash)
  assert.equal((await json('/api/projects')).projects.length, 2)
  await json('/api/projects/other/restore', { hash: v1.hash }, 404)
  const versions = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      json(project + '/save', { song: { ...first, index: i }, message: '快照' + i }),
    ),
  )
  assert.equal((await json(project + '/history')).versions.length, 9)
  assert.deepEqual(
    versions.map((x) => x.song.index),
    [0, 1, 2, 3, 4, 5],
  )
  const parent = join(data, 'first')
  const git = (...args) => execFileSync('git', ['-C', parent, ...args], { encoding: 'utf8' })
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(git('rev-list', '--count', 'HEAD').trim(), '9')
  assert.equal(git('log', '-1', '--format=%ae').trim(), 'studio@localhost')
  assert.equal(git('ls-files').trim(), 'song.json')
  assert.deepEqual(
    JSON.parse(await readFile(join(parent, 'song.json'), 'utf8')),
    (await json(project)).song,
  )
  console.log(
    'PASS static files, origin, limits, status, project history + restore, isolation, concurrent saves',
  )
  const messages = [{ role: 'user', content: '本机模拟测试' }]
  const path = '/api/chat'
  await json(path, { messages, provider: 'bailian', baseURL: modelURL, apiKey: 'fake' }, 400)
  await json(path, { messages, baseURL: 'http://example.org/v1', model: 'test' }, 400)
  await json(path, { messages, baseURL: 'https://example.org/v1', model: 'test' }, 400)
  await json(path, { messages: [] }, 400)
  await writeFile(
    fakeConfig,
    JSON.stringify({
      api_key: 'fake-key',
      base_url: 'https://ws-test-example.cn-beijing.maas.aliyuncs.com/',
    }),
  )
  const bailianResponse = await api(path, {
    messages,
    provider: 'bailian',
    baseURL: modelURL,
    apiKey: 'ignored',
  })
  assert.equal(await bailianResponse.text(), '模拟百炼验证通过')
  assert.equal(called, 0)
  assert.deepEqual(await json(path, { messages }), {
    model: 'demo',
    messages,
    stream: true,
    auth: 'Bearer sample-key',
    path: '/v1/chat/completions',
  })
  assert.equal(
    (
      await json(path, {
        messages,
        model: 'local',
        baseURL: modelURL + '/chat/completions',
        apiKey: 'custom',
      })
    ).auth,
    'Bearer custom',
  )
  assert.equal((await json(path, { messages, model: 'test', baseURL: modelURL + '/local' })).auth, '')
  assert.equal(
    JSON.stringify(await json(path, { messages, model: 'bad' }, 502)).includes('confidential-value'),
    false,
  )
  const beforeRedirect = called
  await json(path, { messages, model: 'redirect' }, 502)
  assert.equal(called, beforeRedirect + 1)
  await json(path, { messages, model: 'no-content' }, 502)
  const streamed = await api(path, { messages, model: 'sse' })
  const chunks = []
  for await (const chunk of streamed.body.pipeThrough(new TextDecoderStream())) chunks.push(chunk)
  assert.deepEqual(chunks, ['如风', '一般'])
  console.log(
    'PASS local mock API, key scoping, redirection blocked, sanitized errors, JSON + UTF-8 SSE chunks',
  )
} finally {
  proc.kill()
  await rm(dir, { force: true, recursive: true })
  mock.closeAllConnections()
  mock.close()
}
