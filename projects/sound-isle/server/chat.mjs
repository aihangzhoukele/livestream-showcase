import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { HttpError } from './http.mjs'

const openAI = 'https://api.openai.com/v1'
const validKey = (key) => typeof key === 'string' && /^[\x21-\x7e]{1,4096}$/.test(key)
const text = (value) => (typeof value === 'string' ? value.trim() : '')

function endpoint(value) {
  let url
  try {
    url = new URL(value)
  } catch {}
  if (!url || value.length > 1024 || url.search || url.hash || url.username || url.password) {
    throw new HttpError(400, '请检查 API 地址，请勿在地址中填写密钥或参数。')
  }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new HttpError(400, '远程 API 地址需要使用 HTTPS，HTTP 仅限本机服务。')
  }
  const base = (url.origin + url.pathname).replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
  return { base, target: base + '/chat/completions', local }
}

// Only the explicit Bailian provider can use this key. No client-supplied URL,
// model path, or redirect may change its destination.
async function bailianConfig() {
  if (process.env.STUDIO_USE_BAILIAN !== '1') return null
  try {
    const file = join(homedir(), '.bailian', 'config.json')
    const { api_key: key, base_url: base } = JSON.parse(await readFile(file, 'utf8'))
    if (
      !validKey(key) ||
      typeof base !== 'string' ||
      !/^https:\/\/ws-[a-z0-9-]+\.cn-beijing\.maas\.aliyuncs\.com\/?$/.test(base)
    )
      return null
    return { target: new URL('/compatible-mode/v1/chat/completions', base).href, key }
  } catch {
    return null
  }
}

function defaults() {
  const base = text(process.env.OPENAI_BASE_URL) || openAI
  const model = text(process.env.OPENAI_MODEL) || 'gpt-4o-mini'
  const key = text(process.env.OPENAI_API_KEY)
  return { ...endpoint(base), model, key }
}

export async function status() {
  const bailian = Boolean(await bailianConfig())
  try {
    const { base, model, local, key } = defaults()
    return { bailian, baseURL: base, model, ai: local || validKey(key) }
  } catch {
    return { bailian, baseURL: openAI, model: 'gpt-4o-mini', ai: false }
  }
}

async function credentials(body) {
  if (body.provider === 'bailian') {
    const config = await bailianConfig()
    if (!config) throw new HttpError(400, '本机百炼配置不可用，请检查配置或改用自定义接口。')
    return { ...config, model: text(body.model) || 'qwen-plus' }
  }
  const configuredURL = text(body.baseURL)
  let server
  try {
    server = defaults()
  } catch (err) {
    if (!configuredURL) throw err
  }
  const { target, local } = configuredURL ? endpoint(configuredURL) : server
  const key = text(body.apiKey) || (target === server?.target ? server.key : '')
  if ((!local || key) && !validKey(key)) {
    throw new HttpError(400, '请在模型设置中填写有效的 API Key。')
  }
  const model = text(body.model) || (target === server?.target ? server.model : '')
  return { key, model, target }
}

function upstreamError(code) {
  const reasons = {
    400: '模型拒绝了请求，请检查模型名称、接口格式及上下文长度。',
    401: 'API Key 验证失败，请检查密钥。',
    402: '模型服务余额不足，请检查账户。',
    403: '没有调用该模型的权限，请检查密钥和模型授权。',
    404: '找不到模型或接口路径，请检查 API 地址与模型名称。',
    408: '模型响应超时，请稍后重试。',
    413: '对话过长，请缩短后重试。',
    422: '模型无法解析当前输入，请检查模型名称和请求内容。',
    429: '调用过于频繁或额度不足，请稍后重试或检查配额。',
  }
  return new HttpError(502, reasons[code] || '模型服务暂时不可用，请检查网络和接口设置。')
}

function parseResponse(json) {
  let event
  try {
    event = JSON.parse(json)
  } catch {
    throw new HttpError(502, '接口响应格式不兼容，请使用 Chat Completions 接口。')
  }
  if (event?.error) throw upstreamError(event.error.code)
  const choice = event?.choices?.[0]
  const content = choice?.delta?.content ?? choice?.message?.content
  if (Array.isArray(content)) return content.map((item) => item?.text || '').join('')
  return typeof content === 'string' ? content : ''
}

// Stream only user-facing content. Never return upstream headers, error bodies,
// usage metadata, or reasoning tokens to the browser.
async function forward(response, res, signal, timer) {
  const isJSON = response.headers.get('content-type')?.includes('application/json')
  let pending = ''
  let length = 0
  async function write(json) {
    const value = parseResponse(json)
    if (value && !res.write(value)) await once(res, 'drain', { signal })
  }
  read: for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    timer.refresh()
    length += chunk.length
    if (length > 4_194_304) throw new HttpError(502, '模型回复过长，请缩短输入后重试。')
    pending += chunk
    if (isJSON) continue
    let newline
    while ((newline = pending.indexOf('\n')) >= 0) {
      const line = pending.slice(0, newline).trim()
      pending = pending.slice(newline + 1)
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (data === '[DONE]') {
        pending = ''
        break read
      }
      if (data) await write(data)
    }
  }
  const rest = pending.trim().replace(/^data:\s*/, '')
  if (rest && rest !== '[DONE]') await write(rest)
  if (!res.headersSent) throw new HttpError(502, '模型没有返回文本，请检查模型和接口地址。')
  res.end()
}

let active = 0
export async function chat(body, res) {
  if (active >= 4) throw new HttpError(429, '还有多条对话正在生成，请稍后重试。')
  if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 100) {
    throw new HttpError(400, '请提供 1 至 100 条对话消息。')
  }
  const messages = body.messages.map((item) => {
    if (!['system', 'user', 'assistant'].includes(item?.role) || !text(item?.content)) {
      throw new HttpError(400, '对话消息格式不正确。')
    }
    return { role: item.role, content: item.content }
  })
  active++
  const controller = new AbortController()
  const abort = () => controller.abort()
  res.on('close', abort)
  const timer = setTimeout(abort, 120_000)
  try {
    const { target, key, model } = await credentials(body)
    if (!model || model.length > 200) throw new HttpError(400, '请填写有效的模型名称。')
    const response = await fetch(target, {
      method: 'POST',
      redirect: 'error',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream, application/json',
        ...(key && { Authorization: 'Bearer ' + key }),
      },
      body: JSON.stringify({ model, messages, stream: true }),
    })
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      throw upstreamError(response.status)
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('X-Accel-Buffering', 'no')
    await forward(response, res, controller.signal, timer)
  } catch (err) {
    if (err instanceof HttpError) throw err
    throw controller.signal.aborted ? new HttpError(504, '模型响应超时，请稍后重试。') : upstreamError()
  } finally {
    res.off('close', abort)
    clearTimeout(timer)
    controller.abort()
    active--
  }
}
