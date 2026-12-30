// No service account or network access beyond this loopback fixture.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chat, describeVideo, generateImage, generateVideo, getSettings, saveSettings, testConnection } from '../server/models.mjs'

test('settings, two model protocols, local delivery, and credential boundaries', async t => {
  const oldHome = process.env.STUDIO_HOME
  const home = process.env.STUDIO_HOME = await mkdtemp(join(tmpdir(), 'studio-model-test-'))
  t.after(async () => {
    if (oldHome == null) delete process.env.STUDIO_HOME
    else process.env.STUDIO_HOME = oldHome
    await rm(home, { recursive: true, force: true })
  })
  const key = 'fixture-key-never-expose'
  const image = join(home, 'frame.png')
  const movie = join(home, 'video.mp4')
  const ffmpeg = (...args) => execFileSync(process.env.FFMPEG_PATH || 'ffmpeg',
    ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=teal:s=320x180:d=2', ...args, 'pipe:1'])
  const jpg = ffmpeg('-frames:v', '1', '-c:v', 'mjpeg', '-f', 'image2pipe')
  const mp4 = ffmpeg('-movflags', '+empty_moov+frag_keyframe', '-f', 'mp4')
  const requests = []
  let origin
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const raw = Buffer.concat(chunks).toString()
    const body = req.headers['content-type']?.startsWith('application/json') ? JSON.parse(raw) : raw
    requests.push({ path: req.url, headers: req.headers, body })
    const send = obj => res.end(JSON.stringify(obj))
    switch (req.url) {
      case '/compatible-mode/v1/chat/completions':
      case '/v1/chat/completions':
        if (body.model === 'broken') {
          res.statusCode = 401
          return send({ error: { message: key } })
        }
        if (body.model === 'text-only') {
          res.statusCode = 400
          return send({ error: { message: key } })
        }
        if (Array.isArray(body.messages.at(-1).content)) {
          const frames = body.messages.at(-1).content.filter(item => item.type === 'image_url')
          const index = {
            description: '青色背景', tags: ['青色', '背景', '青色'],
            frames: frames.map((_, i) => ({ description: '青色画面', text: i === 0 ? '片头' : '' }))
          }
          return send({ choices: [{ message: { content: JSON.stringify(index) } }] })
        }
        return send({ choices: [{ message: { content: '已连通' } }] })
      case '/api/v1/services/aigc/multimodal-generation/generation':
        return send({ output: { choices: [{ message: { content: [{ image: origin + '/frame.jpg' }] } }] } })
      case '/frame.jpg': return res.end(jpg)
      case '/api/v1/services/aigc/video-generation/video-synthesis':
        return send({ output: { task_id: 'video-1' } })
      case '/api/v1/tasks/video-1':
        return send({ output: { task_status: 'SUCCEEDED', video_url: origin + '/file.mp4' } })
      case '/file.mp4': return res.end(mp4)
      case '/v1/images/generations':
      case '/v1/images/edits':
        if (body.prompt === 'bad') return send({ data: [{ url: 'https://127.0.0.1/untrusted' }] })
        return send({ data: [{ b64_json: jpg.toString('base64') }] })
      case '/v1/videos': return send({ id: 'video-2' })
      case '/v1/videos/video-2': return send({ status: 'completed' })
      case '/v1/videos/video-2/content':
        res.writeHead(302, { Location: '/file.mp4' })
        return res.end()
      default: res.writeHead(404).end()
    }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  origin = 'http://127.0.0.1:' + server.address().port

  assert.equal((await getSettings()).hasKey, false)
  await assert.rejects(testConnection(), /API Key/)
  await assert.rejects(saveSettings({ baseUrl: 'http://example.org' }), /HTTPS/)
  await assert.rejects(saveSettings({ baseUrl: origin + '?api_key=' + key }), /凭据/)
  const visible = await saveSettings({ baseUrl: origin, apiKey: key })
  assert.equal(visible.hasKey, true)
  assert.equal(JSON.stringify(visible).includes(key), false)
  assert.equal((await stat(join(home, 'model-settings.json'))).mode & 0o777, 0o600)
  await saveSettings({ apiKey: '' })
  assert.equal((await testConnection()).ok, true)
  assert.equal(requests.at(-1).body.model, 'qwen3.6-plus')
  assert.equal(requests.at(-1).headers.authorization, 'Bearer ' + key)

  for (const provider of ['bailian', 'openai']) {
    if (provider === 'openai') {
      const swapped = await saveSettings({ provider, baseUrl: origin + '/v1', videoModel: 'test-video' })
      assert.equal(swapped.hasKey, false)
      await saveSettings({ apiKey: key })
    }
    assert.equal(await chat([{ role: 'user', content: '检查连接' }]), '已连通')
    const progress = []
    const args = { prompt: '林间', ratio: '9:16', outputPath: image, onProgress: val => progress.push(val) }
    await generateImage(args)
    assert.equal(progress.at(-1), 1)
    assert.equal((await readFile(image)).subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    await generateImage({ ...args, referencePath: image })
    if (provider === 'bailian') {
      assert.equal(requests.at(-1).headers.authorization, undefined)
      assert.match(requests.at(-2).body.input.messages[0].content[0].image, /^data:image\/png;base64,/)
      assert.equal(requests.at(-2).body.parameters.size, '864*1536')
    } else {
      assert.equal(requests.at(-1).path, '/v1/images/edits')
      assert.match(requests.at(-1).body, /filename="reference.png"/)
    }
    progress.length = 0
    const taskIndex = requests.length
    await generateVideo({ ...args, inputPath: image, outputPath: movie })
    const task = requests[taskIndex]
    if (provider === 'bailian') {
      assert.equal(task.headers['x-dashscope-async'], 'enable')
      assert.equal(task.body.input.media[0].type, 'first_frame')
      assert.match(task.body.input.media[0].url, /^data:image\/jpeg;base64,/)
    } else {
      assert.match(task.body, /name="input_reference"/)
      assert.match(task.body, /720x1280/)
      assert.equal(requests.at(-2).headers.authorization, 'Bearer ' + key)
    }
    assert.deepEqual(await readFile(movie), mp4)
    assert.equal(requests.at(-1).headers.authorization, undefined)
    assert.equal(progress.at(-1), 1)
    assert.deepEqual(progress, progress.toSorted((a, b) => a - b))
    const count = requests.length
    const indexed = await describeVideo({ inputPath: movie, duration: 2 })
    assert.equal(requests.length, count + 1)
    const payload = requests.at(-1).body
    const samples = payload.messages.at(-1).content.filter(item => item.type === 'image_url')
    assert.equal(samples.length, 5)
    assert.ok(samples.every(item => item.image_url.url.startsWith('data:image/jpeg;base64,')))
    assert.equal(JSON.stringify(payload).includes(movie), false)
    assert.equal(indexed.description, '青色背景')
    assert.deepEqual(indexed.tags, ['青色', '背景'])
    assert.equal(indexed.transcript.split('\n').length, 5)
    assert.match(indexed.transcript, /画面约 0.16 秒.*画面文字「片头」/)
    assert.match(indexed.transcript, /画面约 1.84 秒/)
  }
  await saveSettings({ textModel: 'text-only' })
  await assert.rejects(describeVideo({ inputPath: movie, duration: 2 }), /多模态/)
  await assert.rejects(generateImage({ prompt: 'bad', outputPath: image }), /未能下载/)
  await saveSettings({ textModel: 'broken' })
  await assert.rejects(testConnection(), err => err.message.includes('401') && !err.message.includes(key))
  assert.equal((await saveSettings({ clearKey: true })).hasKey, false)
  assert.equal((await readFile(join(home, 'model-settings.json'), 'utf8')).includes(key), false)
})
