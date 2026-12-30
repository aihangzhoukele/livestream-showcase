import { execFile } from 'node:child_process'
import { lstat, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { devNull } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { HttpError } from './http.mjs'

const run = promisify(execFile)
const projectId = /^[a-zA-Z0-9_-]{1,80}$/
const fullHash = /^(?:[\da-f]{40}|[\da-f]{64})$/

// A song has its own repository. Never walk up to the application repository
// or inherit the user's work tree, hooks, signing keys, or Git identity.
const gitEnv = {
  PATH: process.env.PATH,
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_TERMINAL_PROMPT: '0',
  GIT_TEMPLATE_DIR: '',
}

export const gitAvailable = await run('git', ['--version'], { env: gitEnv }).then(
  () => true,
  () => false,
)

async function git(cwd, ...args) {
  const { stdout } = await run(
    'git',
    [
      '--git-dir=.git',
      '--work-tree=.',
      '-c',
      'core.hooksPath=' + devNull,
      '-c',
      'user.name=Studio',
      '-c',
      'user.email=studio@localhost',
      ...args,
    ],
    { cwd, env: gitEnv, timeout: 15_000, maxBuffer: 8 * 1024 * 1024 },
  )
  return stdout.trim()
}

async function directoryExists(path) {
  try {
    if ((await lstat(path)).isDirectory()) return true
    throw new HttpError(409, '项目目录异常，请检查本机数据目录。')
  } catch (err) {
    if (err.code === 'ENOENT') return false
    throw err
  }
}

async function head(dir) {
  if (!(await directoryExists(dir)) || !(await directoryExists(join(dir, '.git')))) return null
  try {
    return await git(dir, 'rev-parse', '--verify', '-q', 'HEAD')
  } catch (err) {
    if (err.code === 1) return null
    throw err
  }
}

async function load(dir, id, hash) {
  if (!hash) throw new HttpError(404, '项目还没有保存过版本。')
  if (!fullHash.test(hash)) throw new HttpError(400, '版本号无效。')
  const content = await git(dir, 'show', hash + ':song.json').catch(() => {
    throw new HttpError(404, '项目中找不到此版本。')
  })
  const song = JSON.parse(content)
  if (song.id !== id) throw new HttpError(409, '项目编号冲突，请使用新的编号。')
  return { song, hash }
}

async function commit(dir, song, message) {
  const temp = join(dir, '.song-' + crypto.randomUUID())
  try {
    await writeFile(temp, JSON.stringify(song, null, 2) + '\n', { mode: 0o600 })
    await rename(temp, join(dir, 'song.json'))
    await git(dir, 'add', '--', 'song.json')
    await git(dir, 'commit', '--quiet', '--allow-empty', '-m', message, '--', 'song.json')
    return { song, hash: await git(dir, 'rev-parse', 'HEAD') }
  } finally {
    await rm(temp, { force: true })
  }
}

async function list(data) {
  const rows = []
  if (!(await directoryExists(data))) return rows
  const names = (await readdir(data, { withFileTypes: true })).filter(
    (entry) => entry.isDirectory() && projectId.test(entry.name),
  )
  for (const { name: id } of names) {
    const dir = join(data, id)
    const hash = await head(dir)
    if (!hash) continue
    const { song } = await load(dir, id, hash)
    const updatedAt = await git(dir, 'log', '-1', '--format=%cI', hash)
    rows.push({ id, title: song.title || song.name || '未命名作品', updatedAt, hash, song })
  }
  return rows.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}

// Keep the write/commit pair indivisible across browser tabs.
let pending = Promise.resolve()
function serialize(job) {
  const next = pending.then(job)
  pending = next.catch(() => {})
  return next
}

export async function projects(data, method, url, body) {
  if (!gitAvailable) throw new HttpError(503, '本机未找到 Git，安装后请重新启动工作台。')
  if (method === 'GET' && url.pathname === '/api/projects') {
    return { projects: await list(data) }
  }

  const match = url.pathname.match(
    /^\/api\/projects\/([a-zA-Z0-9_-]{1,80})(?:\/(history|save|restore))?$/,
  )
  if (!match) throw new HttpError(404, '项目路径无效。')
  const [, id, action] = match
  const dir = join(data, id)
  if (method === 'GET' && !action) {
    const current = await head(dir)
    return load(dir, id, current && (url.searchParams.get('hash') ?? current))
  }
  if (method === 'GET' && action === 'history') {
    const current = await head(dir)
    if (!current) return { versions: [] }
    const log = await git(dir, 'log', '--format=%H%x00%s%x00%cI', current)
    const versions = log.split('\n').map((line) => {
      const [hash, message, date] = line.split('\0')
      return { hash, message, date }
    })
    return { versions }
  }
  if (method !== 'POST' || !['save', 'restore'].includes(action)) {
    throw new HttpError(405, '此操作不支持当前请求方式。')
  }
  return serialize(async () => {
    const current = await head(dir)
    if (action === 'restore') {
      if (!current) throw new HttpError(404, '项目还没有保存过版本。')
      const { song, hash } = await load(dir, id, body.hash)
      return commit(dir, song, '回退至 ' + hash.slice(0, 8))
    }

    if (body.song?.id !== id) throw new HttpError(400, '歌曲和项目编号不一致。')
    const message =
      typeof body.message === 'string'
        ? body.message
            .replace(/[\x00-\x1f\x7f]/g, ' ')
            .trim()
            .slice(0, 160)
        : ''
    if (current) await load(dir, id, current)
    else {
      await mkdir(dir, { recursive: true, mode: 0o700 })
      await git(dir, 'init', '--quiet', '--initial-branch=main')
    }
    return commit(dir, body.song, message || (current ? '保存作品' : '初始版本'))
  })
}
