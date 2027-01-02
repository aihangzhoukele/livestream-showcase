import { createServer } from 'node:http'
import { readFile, mkdir, chmod } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { handleModels } from './models.mjs'
import { handleWorkspace } from './workspace.mjs'
import { searchPapers, buildTrends } from './research.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dataDir = path.resolve(process.env.INKDESK_DATA || path.join(root, '.data'))
const dist = path.join(root, 'dist')
const port = Number(process.env.PORT || 4387)
const hosts = new Set(['localhost:' + port, '127.0.0.1:' + port])
await mkdir(dataDir, { recursive: true, mode: 0o700 })
if (!process.env.INKDESK_DATA) await chmod(dataDir, 0o700)
const types = {
  '.bcmap': 'application/octet-stream',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
}
function reject(message, status = 400) {
  throw Object.assign(new Error(message), { status })
}
async function api(request, pathname) {
  if (request.method !== 'POST' || !/^application\/json\b/i.test(request.headers['content-type'] || ''))
    reject('请使用 JSON 请求', 405)
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > 24 * 1024 * 1024) reject('工作区超过 24 MB，请先导出并整理资料。', 413)
    chunks.push(chunk)
  }
  const body = JSON.parse(Buffer.concat(chunks).toString() || '{}')
  const [, , group, action] = pathname.split('/')
  if (group === 'models') return handleModels(action, body, dataDir)
  if (group === 'workspace') return handleWorkspace(action, body, dataDir)
  if (group === 'research') {
    const query = String(body.query || '')
      .trim()
      .slice(0, 200)
    if (!query) reject('请输入检索主题')
    const result = await searchPapers({
      query,
      fromYear: Math.min(new Date().getFullYear(), Math.max(1900, Number(body.fromYear) || 2000)),
      limit: 20,
    })
    return { ...result, trends: buildTrends(result.papers, query) }
  }
  reject('接口不存在', 404)
}
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  )
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (
      !hosts.has(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
    )
      reject('只允许本机同源访问', 403)
    const { pathname } = new URL(req.url, 'http://' + req.headers.host)
    if (pathname === '/health' && req.method === 'GET') {
      if (process.env.INKDESK_INSTANCE) res.setHeader('X-Inkdesk-Instance', process.env.INKDESK_INSTANCE)
      return res.end('inkdesk-ready')
    }
    if (pathname.startsWith('/api/')) {
      const result = await api(req, pathname)
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      return res.end(JSON.stringify(result))
    }
    if (!['GET', 'HEAD'].includes(req.method)) reject('不支持的请求', 405)
    const name = pathname === '/' ? '/index.html' : pathname
    if (!/^\/(?:assets\/)?[a-zA-Z0-9_.-]+$/.test(name) || !Object.hasOwn(types, path.extname(name)))
      reject('文件不存在', 404)
    const contents = await readFile(path.join(dist, name))
    res.setHeader('Content-Type', types[path.extname(name)])
    res.end(contents)
  } catch (error) {
    const status =
      error.code === 'ENOENT' ? 404 : error.status >= 400 && error.status < 600 ? error.status : 400
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: status === 404 ? '找不到文件或资源' : error.message || '请求失败' }))
  }
})
server.listen(port, '127.0.0.1', () => console.log('墨屿写作  http://127.0.0.1:' + port))
