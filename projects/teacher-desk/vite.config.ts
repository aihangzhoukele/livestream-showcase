import { defineConfig, type ViteDevServer, type PreviewServer } from 'vite'
import react from '@vitejs/plugin-react'
import { teacherApi } from './worker/teacher'

const host = '127.0.0.1'
const maxBytes = 220_000

// Keep the optional model key in the local Node process, outside the client bundle.
function connectTeacherApi(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(async (req, res, next) => {
    if (req.url?.split('?')[0] !== '/api/ai') return next()
    const fail = (status: number, error: string) => {
      res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'})
      res.end(JSON.stringify({error}))
    }
    const authority = host + ':' + req.socket.localPort
    const origin = 'http://' + authority
    if (req.headers.host !== authority || req.socket.remoteAddress !== host ||
        (req.headers.origin && req.headers.origin !== origin)) {
      return fail(403, '仅接受本机工作台的请求')
    }
    const method = req.method
    if (method !== 'GET' && method !== 'POST') return fail(405, '请求方式不支持')
    if (method === 'POST' && req.headers.origin !== origin) return fail(403, '请从工作台发起请求')
    if (Number(req.headers['content-length']) > maxBytes) return fail(413, '材料过长，请分段提交')
    try {
      const headers = new Headers()
      for (const name of ['content-type', 'origin', 'sec-fetch-site']) {
        const value = req.headers[name]
        if (typeof value === 'string') headers.set(name, value)
      }
      const chunks: Buffer[] = []
      let size = 0
      if (method === 'POST') {
        for await (const chunk of req) {
          size += chunk.length
          if (size > maxBytes) return fail(413, '材料过长，请分段提交')
          chunks.push(chunk)
        }
      }
      const request = new Request(origin + '/api/ai', {
        method, headers, body: method === 'POST' ? Buffer.concat(chunks).toString('utf8') : undefined
      })
      const result = await teacherApi(request, { DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY })
      const body = await result.text()
      res.writeHead(result.status, Object.fromEntries(result.headers))
      res.end(body)
    } catch {
      fail(400, '请求读取失败')
    }
  })
}

export default defineConfig({
  plugins: [
    react(),
    { name: 'teacher-api', configureServer: connectTeacherApi, configurePreviewServer: connectTeacherApi }
  ],
  server: { host, port: 5173, strictPort: true, cors: false },
  preview: { host, port: 4173, strictPort: true, cors: false }
})
