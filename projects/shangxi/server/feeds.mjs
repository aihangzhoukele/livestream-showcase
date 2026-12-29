import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { request as httpsRequest } from 'node:https'
import { BlockList, isIP } from 'node:net'
import { join } from 'node:path'

const MAX_ROWS = 10_000
const MAX_BYTES = 5 * 1024 * 1024
const types = ['sales', 'products', 'videos']
const labels = {
  id: '编号',
  date: '日期',
  name: '商品名',
  category: '行业',
  platform: '平台',
  shop: '店铺',
  orders: '订单量',
  units: '销量',
  commission: '佣金率',
  gmv: '成交额',
  price: '单价',
  refund: '退款额',
  sellers: '商家数',
  searches: '搜索量',
  title: '视频标题',
  creator: '创作者',
  product: '带货商品',
  growth: '增幅',
  views: '播放量',
  likes: '点赞量',
}
class FeedError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
function messageOf(e) {
  return e instanceof FeedError ? e.message : '本地采集服务异常，请检查数据目录和存储空间'
}
function checkedType(type) {
  if (!types.includes(type)) throw new FeedError('类型应为 sales、products 或 videos')
  return type
}
function text(value, label, limit = 200) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim().length > limit ||
    /[\x00-\x1f\x7f]/.test(value)
  )
    throw new FeedError(`${label}需填写 1 到 ${limit} 个字符，不能包含控制字符`)
  return value.trim()
}
function numeric(value, label, options = {}) {
  const { min = 0, max = Number.MAX_SAFE_INTEGER, integer = false } = options
  if (typeof value === 'string' && /^[+-]?\d+(\.\d+)?$/.test(value.trim())) value = Number(value)
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isSafeInteger(value))) {
    const range = max === Number.MAX_SAFE_INTEGER ? `不小于 ${min}` : `介于 ${min} 到 ${max} 之间`
    throw new FeedError(`${label}须为${range}的${integer ? '整数' : '数字'}`)
  }
  return value
}

// Only public IPv4 destinations. Do not fall back to IPv6, proxies, or an unvalidated DNS answer.
const excluded = new BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
])
  excluded.addSubnet(address, prefix)
function publicAddress(ip) {
  return isIP(ip) === 4 && !excluded.check(ip)
}
function webUrl(raw, label, feed = false) {
  const value = text(raw, label, 4096)
  let url
  try {
    url = new URL(value)
  } catch {
    throw new FeedError(`${label}不是有效网址`)
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (
    url.protocol !== 'https:' ||
    !/^https:\/\//i.test(value) ||
    url.username ||
    url.password ||
    (feed && (url.port || url.hash)) ||
    !host.includes('.') ||
    host.includes(':') ||
    /\.(localhost|local|internal|localdomain|home\.arpa|onion)$/.test(host) ||
    (isIP(host) && !publicAddress(host))
  ) {
    throw new FeedError(`${label}仅支持公网 HTTPS 地址${feed ? '（443 端口，无用户信息或片段）' : ''}`)
  }
  return url
}
function record(type, row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new FeedError('需要一条对象记录')
  const id =
    typeof row.id === 'number' && Number.isSafeInteger(row.id) ? String(row.id) : text(row.id, labels.id, 160)
  const date = text(row.date, labels.date, 10)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw new FeedError('日期应为真实的 YYYY-MM-DD 日期')
  const out = { id, date }
  const fields =
    type === 'sales' ? ['name'] : type === 'products' ? ['name', 'shop'] : ['title', 'creator', 'product']
  for (const key of ['category', 'platform', ...fields])
    out[key] = text(row[key], labels[key], key === 'title' ? 500 : 200)
  const has = (key) => row[key] != null && row[key] !== ''
  function number(key, opts) {
    out[key] = numeric(row[key], labels[key], opts)
  }
  function count(key) {
    number(key, { integer: true })
  }
  if (type !== 'videos') {
    number('price')
    count('units')
    number('commission', { max: 100 })
  }
  if (type !== 'products') {
    count('orders')
    number('gmv')
  }
  if (type === 'sales') {
    if (has('refund')) number('refund')
  } else {
    number('growth', { min: -100 })
    for (const key of ['url', 'image'])
      if (has(key)) out[key] = webUrl(row[key], key === 'url' ? '详情链接' : '图片链接').href
    if (type === 'products') {
      for (const key of ['sellers', 'searches']) if (has(key)) count(key)
    } else {
      count('views')
      count('likes')
    }
  }
  return out
}
function validated(type, input, manual = false) {
  if (!Array.isArray(input) || (manual && !input.length) || input.length > MAX_ROWS)
    throw new FeedError(`需要记录数组，每批 ${manual ? '1' : '0'} 到 ${MAX_ROWS} 条`)
  const seen = new Set()
  return input.map((item, i) => {
    try {
      const value = record(type, item)
      const key = value.date + ':' + value.id
      if (seen.has(key)) throw new FeedError('本批存在相同编号和日期，请合并或修正编号后导入')
      seen.add(key)
      return value
    } catch (e) {
      throw new FeedError(`第 ${i + 1} 条，${messageOf(e)}`)
    }
  })
}

function vault(dir) {
  let key
  function secret(create = false) {
    if (key) return key
    const path = join(dir, 'feeds.key')
    try {
      key = readFileSync(path)
    } catch (e) {
      if (!create || e.code !== 'ENOENT') throw new FeedError('无法读取采集密钥，请从备份还原 feeds.key', 500)
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      const bytes = randomBytes(32)
      writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' })
      key = bytes
    }
    if (key.length !== 32) {
      key = null
      throw new FeedError('采集密钥异常，请从备份还原 feeds.key', 500)
    }
    return key
  }
  return {
    seal(data) {
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', secret(true), iv)
      return Buffer.concat([iv, cipher.update(JSON.stringify(data)), cipher.final(), cipher.getAuthTag()])
    },
    open(data) {
      const decipher = createDecipheriv('aes-256-gcm', secret(), data.subarray(0, 12))
      decipher.setAuthTag(data.subarray(-16))
      try {
        return JSON.parse(Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]))
      } catch {
        throw new FeedError('数据源配置无法读取，请核对数据库与 feeds.key 备份', 500)
      }
    },
  }
}

async function download(config, { resolve = lookup, request = httpsRequest, timeout = 15000 }) {
  const { token, url } = config
  const endpoint = webUrl(url, '数据接口', true)
  const signal = AbortSignal.timeout(timeout)
  const timeoutError = new FeedError('采集超时，请检查接口响应速度', 504)
  const elapsed = new Promise((_, reject) =>
    signal.addEventListener('abort', () => reject(timeoutError), { once: true }),
  )
  const fetchBody = async () => {
    const addresses = await resolve(endpoint.hostname, { family: 4, all: true })
    if (signal.aborted) throw timeoutError
    if (!addresses.length || !addresses.every(({ address }) => publicAddress(address)))
      throw new FeedError('数据接口必须解析到公网 IPv4 地址', 400)
    const pinned = addresses[0].address
    const headers = { Accept: 'application/json', 'Accept-Encoding': 'identity' }
    if (token) headers.Authorization = 'Bearer ' + token
    return new Promise((resolveBody, reject) => {
      const req = request(
        endpoint,
        {
          agent: false,
          family: 4,
          method: 'GET',
          headers,
          signal,
          rejectUnauthorized: true,
          lookup: (_host, _options, callback) => callback(null, pinned, 4),
        },
        (res) => {
          const fail = (e) => {
            reject(e)
            res.destroy()
          }
          res.on('error', reject)
          if (res.statusCode < 200 || res.statusCode >= 300) {
            if (res.statusCode >= 300 && res.statusCode < 400)
              return fail(new FeedError('数据源返回重定向，请填写最终 HTTPS 地址', 502))
            return fail(new FeedError(`数据源返回 HTTP ${res.statusCode}，请检查接口权限与配置`, 502))
          }
          const large = new FeedError('返回内容超过 5 MiB，请在数据源端缩小批次', 502)
          if (Number(res.headers['content-length']) > MAX_BYTES) return fail(large)
          const chunks = []
          let size = 0
          res.on('data', (bytes) => {
            size += bytes.length
            if (size > MAX_BYTES) return fail(large)
            chunks.push(bytes)
          })
          res.on('end', () => {
            try {
              resolveBody(
                JSON.parse(
                  Buffer.concat(chunks)
                    .toString('utf8')
                    .replace(/^\uFEFF/, ''),
                ),
              )
            } catch {
              reject(new FeedError('数据源未返回有效的 UTF-8 JSON', 502))
            }
          })
        },
      )
      req.on('error', reject)
      req.end()
    })
  }
  try {
    return await Promise.race([fetchBody(), elapsed])
  } catch (e) {
    if (e instanceof FeedError) throw e
    if (signal.aborted) throw timeoutError
    throw new FeedError('无法连接数据源，请检查域名、网络和 HTTPS 证书', 502)
  }
}

function nextTime(feed, now) {
  if (!feed.enabled) return null
  if (!feed.dailyTime) return new Date(now + feed.minutes * 60_000).toISOString()
  const day = new Date(now + 8 * 3_600_000).toISOString().slice(0, 10)
  const target = Date.parse(`${day}T${feed.dailyTime}:00+08:00`)
  return new Date(target > now ? target : target + 86_400_000).toISOString()
}

// One local server process owns the scheduler. The optional clock and transport keep tests offline.
export function registerFeeds(app, db, dataDir, options = {}) {
  const now = options.now || Date.now
  const iso = () => new Date(now()).toISOString()
  const secrets = vault(dataDir)
  const busy = new Set()
  db.exec(`
    CREATE TABLE IF NOT EXISTS commerce_feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT NOT NULL,
      url TEXT NOT NULL, config BLOB NOT NULL, hasToken INTEGER NOT NULL,
      minutes INTEGER, dailyTime TEXT, enabled INTEGER NOT NULL DEFAULT 1,
      lastRun TEXT, nextRun TEXT, lastError TEXT, lastCount INTEGER
    );
    CREATE TABLE IF NOT EXISTS commerce_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, feedId INTEGER, name TEXT NOT NULL,
      type TEXT NOT NULL, at TEXT NOT NULL, ok INTEGER NOT NULL, count INTEGER NOT NULL, message TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS commerce_rows (
      type TEXT NOT NULL, sourceId TEXT NOT NULL, source TEXT NOT NULL,
      id TEXT NOT NULL, date TEXT NOT NULL, syncedAt TEXT NOT NULL, payload TEXT NOT NULL,
      PRIMARY KEY (type, sourceId, id, date)
    );
    CREATE INDEX IF NOT EXISTS commerce_recent ON commerce_rows(date DESC, syncedAt DESC)
  `)
  const byId = db.prepare('SELECT * FROM commerce_feeds WHERE id=?')
  const upsert = db.prepare(`INSERT INTO commerce_rows(type,sourceId,source,id,date,syncedAt,payload)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(type,sourceId,id,date)
    DO UPDATE SET payload=excluded.payload,syncedAt=excluded.syncedAt`)
  const log = db.prepare('INSERT INTO commerce_log(feedId,name,type,at,ok,count,message) VALUES(?,?,?,?,?,?,?)')
  function persist(feed, rows, error = null) {
    const timestamp = iso()
    const count = rows.length
    db.exec('BEGIN IMMEDIATE')
    try {
      for (const row of rows)
        upsert.run(
          feed.type,
          String(feed.id ?? 'manual'),
          feed.name,
          row.id,
          row.date,
          timestamp,
          JSON.stringify(row),
        )
      if (feed.id)
        db.prepare(`UPDATE commerce_feeds SET lastRun=?,nextRun=?,lastError=?,lastCount=? WHERE id=?`).run(
          timestamp,
          nextTime(feed, now()),
          error,
          error ? null : count,
          feed.id,
        )
      log.run(
        feed.id ?? null,
        feed.name,
        feed.type,
        timestamp,
        error ? 0 : 1,
        count,
        error ?? `已同步 ${count} 条`,
      )
      db.exec('DELETE FROM commerce_log WHERE id <= (SELECT MAX(id) - 500 FROM commerce_log)')
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
    return { count }
  }
  function find(raw) {
    const id = numeric(raw, '数据源编号', { min: 1, integer: true })
    const feed = byId.get(id)
    if (!feed) throw new FeedError('找不到该数据源', 404)
    if (busy.has(id)) throw new FeedError('该数据源正在采集，请稍后操作', 409)
    return feed
  }
  async function run(id) {
    const feed = find(id)
    if (busy.size >= 4) throw new FeedError('已有 4 个采集任务运行中，请稍后再试', 429)
    busy.add(feed.id)
    try {
      const body = await download(secrets.open(feed.config), options)
      const data = Array.isArray(body)
        ? body
        : (body?.records ?? body?.[feed.type] ?? body?.data?.records ?? body?.data)
      return persist(feed, validated(feed.type, data))
    } catch (e) {
      persist(feed, [], messageOf(e))
      throw e
    } finally {
      busy.delete(feed.id)
    }
  }
  function route(handler) {
    return async (req, res) => {
      res.set('Cache-Control', 'no-store')
      try {
        res.json(await handler(req))
      } catch (e) {
        res.status(e instanceof FeedError ? e.status : 500).json({ error: messageOf(e) })
      }
    }
  }
  app.get(
    '/api/feeds',
    route(() => {
      const feeds = db
        .prepare(
          `SELECT id,name,type,url,hasToken,minutes,dailyTime,enabled,lastRun,nextRun,lastError,lastCount
      FROM commerce_feeds ORDER BY id DESC`,
        )
        .all()
        .map((f) => ({ ...f, hasToken: !!f.hasToken, enabled: !!f.enabled, running: busy.has(f.id) }))
      const logs = db
        .prepare('SELECT * FROM commerce_log ORDER BY id DESC LIMIT 100')
        .all()
        .map((l) => ({ ...l, ok: !!l.ok }))
      const result = { feeds, logs, sales: [], products: [], videos: [] }
      for (const row of db
        .prepare(
          'SELECT type,sourceId,source,syncedAt,payload FROM commerce_rows ORDER BY date DESC,syncedAt DESC,rowid DESC',
        )
        .iterate()) {
        const { type, payload, ...metadata } = row
        result[type].push({ ...JSON.parse(payload), ...metadata })
      }
      return result
    }),
  )
  app.post(
    '/api/import/preview',
    route((req) => {
      const type = checkedType(req.body?.type)
      const rows = validated(type, req.body?.records, true)
      const exists = db.prepare(
        "SELECT 1 FROM commerce_rows WHERE type=? AND sourceId='manual' AND id=? AND date=?",
      )
      const updates = rows.reduce((n, row) => n + Number(!!exists.get(type, row.id, row.date)), 0)
      return { count: rows.length, updates, sample: rows.slice(0, 5) }
    }),
  )
  app.post(
    '/api/import',
    route((req) => {
      const type = checkedType(req.body?.type)
      const source = { type, name: '手动导入' }
      let rows
      try {
        rows = validated(type, req.body?.records, true)
      } catch (e) {
        persist(source, [], messageOf(e))
        throw e
      }
      return persist(source, rows)
    }),
  )
  function feedOptions(body) {
    const token = body.token == null || body.token === '' ? '' : text(body.token, '授权令牌', 4096)
    if (/[^\x21-\x7e]/.test(token)) throw new FeedError('请填写纯令牌，不含 Bearer 前缀或空格')
    const dailyTime = body.dailyTime || null
    if (dailyTime && (typeof dailyTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(dailyTime)))
      throw new FeedError('每日时间请使用北京时间 HH:mm')
    const minutes = dailyTime
      ? null
      : numeric(body.minutes ?? 60, '采集间隔（分钟）', { min: 1, max: 525600, integer: true })
    return { token, dailyTime, minutes }
  }
  app.post(
    '/api/feeds',
    route((req) => {
      const body = req.body ?? {}
      const type = checkedType(body.type)
      const name = text(body.name, '数据源名称', 64)
      const url = webUrl(body.url, '数据接口', true)
      const { token, dailyTime, minutes } = feedOptions(body)
      const config = secrets.seal({ url: url.href, token })
      const nextRun = nextTime({ dailyTime, minutes, enabled: true }, now())
      const result = db
        .prepare(
          `INSERT INTO commerce_feeds(name,type,url,config,hasToken,minutes,dailyTime,nextRun)
      VALUES(?,?,?,?,?,?,?,?)`,
        )
        .run(name, type, url.origin, config, +!!token, minutes, dailyTime, nextRun)
      return { id: result.lastInsertRowid }
    }),
  )
  app.post(
    '/api/feeds/:id/run',
    route((req) => run(req.params.id)),
  )
  app.put(
    '/api/feeds/:id',
    route((req) => {
      const feed = find(req.params.id)
      const body = req.body ?? {}
      if (Object.keys(body).some((k) => !['token', 'minutes', 'dailyTime'].includes(k)))
        throw new FeedError('仅支持更新令牌和采集时间')
      if (body.minutes == null && !body.dailyTime) throw new FeedError('请指定采集间隔或每日时间')
      const { token, dailyTime, minutes } = feedOptions(body)
      const nextRun = nextTime({ dailyTime, minutes, enabled: feed.enabled }, now())
      const config = token ? secrets.seal({ url: secrets.open(feed.config).url, token }) : feed.config
      db.prepare(
        'UPDATE commerce_feeds SET config=?,hasToken=?,minutes=?,dailyTime=?,nextRun=? WHERE id=?',
      ).run(config, token ? 1 : feed.hasToken, minutes, dailyTime, nextRun, feed.id)
      return { ok: true }
    }),
  )
  app.patch(
    '/api/feeds/:id',
    route((req) => {
      const feed = find(req.params.id)
      const enabled = req.body?.enabled
      if (typeof enabled !== 'boolean') throw new FeedError('enabled 需为 true 或 false')
      db.prepare('UPDATE commerce_feeds SET enabled=?,nextRun=? WHERE id=?').run(
        +enabled,
        nextTime({ ...feed, enabled }, now()),
        feed.id,
      )
      return { ok: true }
    }),
  )
  app.delete(
    '/api/feeds/:id',
    route((req) => {
      const feed = find(req.params.id)
      db.prepare('DELETE FROM commerce_feeds WHERE id=?').run(feed.id)
      return { ok: true }
    }),
  )

  async function tick() {
    const due = db
      .prepare('SELECT id FROM commerce_feeds WHERE enabled=1 AND nextRun<=? ORDER BY nextRun,id LIMIT 4')
      .all(iso())
    const tasks = due.filter((f) => !busy.has(f.id)).slice(0, 4 - busy.size)
    return Promise.allSettled(tasks.map((f) => run(f.id)))
  }
  const timer =
    options.schedule === false
      ? null
      : setInterval(() => {
          tick().catch(() => console.warn('采集调度异常，请检查本地数据库'))
        }, 10_000).unref()
  return { tick, close: () => clearInterval(timer) }
}
