import { DatabaseSync } from 'node:sqlite'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { registerBackup } from './snapshots.mjs'
import { registerBrain } from './brain.mjs'
import { registerVersions } from './versions.mjs'
import { registerFeeds } from './feeds.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
process.umask(0o077)
const app = express(),
  port = Number(process.env.PORT || 37821)
const dataDir = resolve(process.env.SHANGXI_DATA || 'data')
mkdirSync(dataDir, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(resolve(dataDir, 'workspace.sqlite'))
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;')
app.disable('x-powered-by')
app.use((req, res, next) => {
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return res.status(403).end()
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' https: data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  })
  next()
})
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
    req.headers['sec-fetch-site'] === 'cross-site' ||
    (req.method !== 'GET' && req.headers['x-workbench'] !== 'shangxi')
  ) {
    return res.status(403).json({ error: '仅允许本机工作台操作' })
  }
  next()
})
app.use(express.json({ limit: '12mb' }))
app.get('/api/health', (_req, res) => res.json({ app: 'shangxi', ready: true }))
registerFeeds(app, db, dataDir)
registerBrain(app, db, dataDir)
registerVersions(app, db, dataDir)
registerBackup(app, db, dataDir)
app.use('/api', (_, res) => res.status(404).json({ error: '找不到接口' }))
app.use(express.static('dist', { index: 'index.html', maxAge: 0 }))
app.use((err, req, res, _next) => {
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: '数据过大，请分批导入' })
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: '请检查 JSON 格式' })
  res.status(500).json({ error: '本地请求失败，请检查服务状态' })
})
app.listen(port, '127.0.0.1', () => console.log('商析台已启动 http://127.0.0.1:' + port))
