import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

export async function readJson(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, '请求需要使用 JSON 格式。')
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > 1024 * 1024) {
      req.resume()
      throw new HttpError(413, '请求超过 1 MB，请缩短输入内容。')
    }
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch {}
  throw new HttpError(400, '无法读取请求内容。')
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
}

export async function serveStatic(root, pathname, req, res) {
  let name
  try {
    name = decodeURIComponent(pathname)
  } catch {}
  if (
    !name ||
    name.includes('\0') ||
    name.includes('\\') ||
    name.split('/').some((part) => part.startsWith('.'))
  ) {
    throw new HttpError(404, '找不到页面。')
  }
  if (name.endsWith('/') || !extname(name)) name = '/index.html'
  const file = await realpath(resolve(root, '.' + name)).catch(() => null)
  if (!file || !file.startsWith(root + sep) || !(await stat(file)).isFile()) {
    throw new HttpError(
      404,
      name === '/index.html' ? '工作台尚未构建，请先运行 npm run build。' : '找不到文件。',
    )
  }
  res.setHeader('Content-Type', mime[extname(file).toLowerCase()] || 'application/octet-stream')
  if (name.startsWith('/assets/')) res.setHeader('Cache-Control', 'public, max-age=86400')
  if (req.method === 'HEAD') return res.end()
  await pipeline(createReadStream(file), res)
}
