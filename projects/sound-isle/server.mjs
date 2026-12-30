import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { chat, status } from './server/chat.mjs'
import { ffmpegAvailable, mix } from './server/mix.mjs'
import { projects, gitAvailable } from './server/projects.mjs'
import { HttpError, readJson, send, serveStatic } from './server/http.mjs'

const root = import.meta.dirname
try {
  process.loadEnvFile(join(root, '.env'))
} catch (err) {
  if (err.code !== 'ENOENT') throw err
}
const port = Number(process.env.PORT || 4381)
const hosts = new Set(['127.0.0.1:' + port, 'localhost:' + port])
const dist = join(root, 'dist')
const data = resolve(root, process.env.STUDIO_DATA_DIR || '.studio-data')

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'")
  try {
    const { host, origin } = req.headers
    const base = 'http://' + host
    if (!hosts.has(host) || (origin && origin !== base)) {
      throw new HttpError(403, '只允许从本机工作台访问。')
    }
    const url = new URL(req.url, base)
    if (url.origin !== base) throw new HttpError(403, '请求来源无效。')
    const path = url.pathname
    if (!path.startsWith('/api/')) {
      if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, '请求方式无效。')
      return await serveStatic(dist, path, req, res)
    }
    if (['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) {
      throw new HttpError(403, '只允许工作台直接访问。')
    }
    if (path === '/api/status' && req.method === 'GET') {
      return send(res, 200, { git: gitAvailable, ffmpeg: ffmpegAvailable, ...(await status()) })
    }
    if (path === '/api/mix' && req.method === 'POST') return await mix(req, res, url.searchParams)
    const body = req.method === 'POST' ? await readJson(req) : null
    if (path === '/api/chat' && req.method === 'POST') return await chat(body, res)
    if (path === '/api/projects' || path.startsWith('/api/projects/')) {
      return send(res, 200, await projects(data, req.method, url, body))
    }
    throw new HttpError(404, '接口不存在。')
  } catch (err) {
    if (res.destroyed) return
    if (!req.complete) req.resume()
    if (res.headersSent) return res.destroy()
    if (err instanceof HttpError) return send(res, err.status, { error: err.message })
    // Avoid leaking project contents, local paths or credentials via error logs.
    console.error('工作台请求失败', err.code ?? err.name)
    send(res, 500, { error: '本机操作失败，请检查 Git、存储空间与目录权限。' })
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log('作曲工作台已启动  http://127.0.0.1:' + port)
})
