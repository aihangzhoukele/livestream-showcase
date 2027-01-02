import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { checkWriting, writingMessages } from './prompts.mjs'

const presets = [
  {
    id: 'qwen',
    name: '百炼 Qwen',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    env: 'DASHSCOPE_API_KEY',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    env: 'DEEPSEEK_API_KEY',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-5.4-mini',
    env: 'OPENAI_API_KEY',
  },
  { id: 'ollama', name: 'Ollama', baseUrl: 'http://127.0.0.1:11434/v1', model: 'qwen3:8b' },
]
const builtin = { id: 'builtin', name: '本机千问', model: 'Qwen3-1.7B', baseUrl: '本机离线', builtin: true }

const trim = (value) => (typeof value === 'string' ? value.trim() : '')
const isLocal = (p) =>
  !!p.builtin || ['localhost', '127.0.0.1', '[::1]'].includes(new URL(p.baseUrl).hostname)

function endpoint(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('请填写完整的模型接口地址。')
  }
  if (url.username || url.password || url.href.includes('?') || url.href.includes('#')) {
    throw new Error('请移除接口地址中的账号、参数和片段，密钥请填入 API Key 栏。')
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal({ baseUrl: url }))) {
    throw new Error('远程模型接口需使用 HTTPS，本机服务可使用 http://127.0.0.1。')
  }
  return url.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
}

function keyFor(p) {
  if (p.apiKey || p.disableEnv) return p.apiKey || ''
  const preset = presets.find((item) => item.id === p.id && item.baseUrl === p.baseUrl)
  return preset?.env ? trim(process.env[preset.env]) : ''
}

function loadConfig(dir) {
  let db
  try {
    db = JSON.parse(readFileSync(join(dir, 'models.json'), 'utf8'))
  } catch (err) {
    if (err.code !== 'ENOENT') throw new Error('模型配置无法读取，请检查本机配置文件。')
    db = { profiles: presets.map(({ env, ...p }) => p) }
  }
  if (existsSync(join(dir, 'weights', 'qwen.gguf'))) db.profiles.unshift(builtin)
  // The user may have removed all external profiles, then moved the weights.
  if (!db.profiles.length) db.profiles.push({ ...presets.find((p) => p.id === 'ollama') })
  if (!db.profiles.some((p) => p.id === db.activeId)) {
    db.activeId = db.profiles.find((p) => p.builtin || keyFor(p))?.id ?? db.profiles[0]?.id
  }
  return db
}

// Config edits are small and synchronous to avoid lost updates in the local server.
// Never put an environment key or inferred offline model into the saved list.
function persist(dir, { activeId, profiles }) {
  const file = join(dir, 'models.json')
  const tmp = file + '.' + randomUUID()
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    writeFileSync(tmp, JSON.stringify({ activeId, profiles: profiles.filter((p) => !p.builtin) }), {
      mode: 0o600,
      flag: 'wx',
    })
    renameSync(tmp, file)
  } catch {
    rmSync(tmp, { force: true })
    throw new Error('无法保存模型配置，请检查本机数据目录的写入权限。')
  }
}

function summary(db) {
  const profiles = db.profiles.map((p) => ({
    id: p.id,
    name: p.name,
    baseUrl: p.baseUrl,
    model: p.model,
    hasKey: Boolean(keyFor(p)),
    local: isLocal(p),
    ...(p.builtin ? { builtin: true } : {}),
  }))
  return { profiles, activeId: db.activeId }
}

function update(db, body) {
  const prev = db.profiles.find((p) => p.id === body.id)
  if (prev?.builtin) throw new Error('内置离线模型无需配置，可另建其他模型。')
  if (body.id && !prev) throw new Error('未找到要更新的模型，请刷新后重试。')
  const name = trim(body.name)
  const model = trim(body.model)
  const baseUrl = endpoint(trim(body.baseUrl))
  if (!name || !model) throw new Error('请填写配置名称和模型 ID。')
  if (name.length > 80 || model.length > 256 || baseUrl.length > 2048)
    throw new Error('名称、模型 ID 或接口地址过长。')
  const newKey = trim(body.apiKey)
  if (newKey && !/^[!-~]{1,4096}$/.test(newKey)) throw new Error('请检查 API Key 是否含空格或非法字符。')
  const changed = prev && prev.baseUrl !== baseUrl
  const p = {
    id: prev?.id ?? randomUUID(),
    name,
    baseUrl,
    model,
    apiKey: body.clearKey ? '' : newKey || (!changed && prev?.apiKey) || '',
    disableEnv: Boolean(body.clearKey || changed || prev?.disableEnv),
  }
  if (prev) Object.assign(prev, p)
  else db.profiles.push(p)
  db.activeId = p.id
}

function providerError(code, discover) {
  const reason =
    {
      400: '模型不支持本次请求，请检查模型 ID 或缩短输入。',
      401: '鉴权失败，请检查 API Key 和接口地址是否匹配。',
      402: '模型服务余额不足，请检查额度。',
      403: '当前密钥没有访问权限，请检查区域和模型授权。',
      404: discover
        ? '服务未提供模型列表，请手动填写模型 ID。'
        : '请核对接口地址和模型 ID，使用 Ollama 时请先下载模型。',
      413: '输入超过限制，请减少材料后重试。',
      429: '服务限流或额度不足，请检查用量并稍后重试。',
    }[code] ?? '模型服务暂时不可用，请稍后重试。'
  return new Error(`模型接口返回 ${code}。${reason}`)
}

// Avoid returning provider error bodies: some services echo submitted text and keys.
async function request(p, messages, timeout) {
  const key = keyFor(p)
  if (!isLocal(p) && !key) throw new Error('请先在模型设置中填写 API Key，或选择本机模型。')
  const headers = { Accept: 'application/json' }
  if (key) headers.Authorization = 'Bearer ' + key
  if (messages) headers['Content-Type'] = 'application/json'
  const target = endpoint(p.baseUrl) + (messages ? '/chat/completions' : '/models')
  const signal = AbortSignal.timeout(timeout)
  let res
  let raw
  try {
    res = await fetch(target, {
      headers,
      signal,
      redirect: 'error',
      method: messages ? 'POST' : 'GET',
      body: messages ? JSON.stringify({ model: p.model, messages, stream: false }) : undefined,
    })
    if (res.ok) {
      const chunks = []
      let size = 0
      for await (const chunk of res.body ?? []) {
        size += chunk.byteLength
        if (size > 8 * 1024 * 1024) break
        chunks.push(chunk)
      }
      if (size <= 8 * 1024 * 1024) raw = Buffer.concat(chunks).toString()
    } else {
      await res.body?.cancel()
    }
  } catch {
    if (signal.aborted) throw new Error('模型响应超时，请减少输入或稍后重试。')
    throw new Error(
      isLocal(p)
        ? '无法连接本机模型，请确认服务已启动，端口与地址正确。'
        : '模型接口连接失败，请检查网络和最终接口地址。',
    )
  }
  if (!res.ok) throw providerError(res.status, !messages)
  if (raw === undefined) throw new Error('模型响应超过 8 MB，请缩短输出。')
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('服务没有返回 JSON，请检查 OpenAI 兼容接口地址。')
  }
  if (data?.error) throw new Error('模型拒绝了这次请求，请检查模型 ID、密钥和输入长度。')
  return data
}

async function chat(p, messages, dataDir, test) {
  let text
  if (p.builtin) {
    const { localChat } = await import('./local.mjs')
    text = await localChat(messages, dataDir)
  } else {
    const data = await request(p, messages, test ? 45000 : 120000)
    const choice = data?.choices?.[0]
    if (choice?.finish_reason === 'length')
      throw new Error('模型输出达到长度上限，请分段处理或缩短输出要求。')
    const content = choice?.message?.content
    text = Array.isArray(content) ? content.map((part) => trim(part?.text)).join('\n') : content
  }
  if (!trim(text)) throw new Error('模型未返回有效文字，请检查模型是否支持对话。')
  return text.trim()
}

export async function handleModels(action, body = {}, dataDir) {
  if (!body || typeof body !== 'object') throw new Error('请检查模型请求格式。')
  const db = loadConfig(dataDir)
  if (action === 'list') return summary(db)
  if (action === 'save') {
    update(db, body)
    persist(dataDir, db)
    return summary(db)
  }
  if (['delete', 'select'].includes(action) && !body.id) throw new Error('请先选择模型。')
  const profile = db.profiles.find((p) => p.id === (body.id || db.activeId))
  if (!profile) throw new Error('未找到该模型配置，请重新选择。')
  switch (action) {
    case 'delete':
      if (profile.builtin) throw new Error('内置离线模型无法在配置页删除。')
      if (db.profiles.length === 1) throw new Error('请先添加另一项模型配置。')
      db.profiles = db.profiles.filter((p) => p.id !== profile.id)
      if (db.activeId === profile.id) db.activeId = db.profiles[0].id
      break
    case 'select':
      db.activeId = profile.id
      break
    case 'discover': {
      if (profile.builtin) return { models: [profile.model] }
      const data = await request(profile, null, 15000)
      const ids = Array.isArray(data?.data) ? data.data.map((item) => trim(item?.id)).filter(Boolean) : []
      if (!ids.length) throw new Error('未找到可用模型，请手动填写模型 ID 或先下载本机模型。')
      return { models: [...new Set(ids)].sort() }
    }
    case 'test':
      await chat(profile, [{ role: 'user', content: '请仅回复 OK。' }], dataDir, true)
      return { message: `${profile.model} 已成功返回测试消息。` }
    case 'generate': {
      const answer = await chat(profile, writingMessages(body), dataDir, false)
      return { text: checkWriting(body, answer), model: profile.model }
    }
    default:
      throw new Error('未知模型操作。')
  }
  persist(dataDir, db)
  return summary(db)
}
