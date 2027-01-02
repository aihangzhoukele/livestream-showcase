import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, open, readFile, readdir, rename, rmdir, stat, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const error = (message, status = 400) => Object.assign(new Error(message), { status })
const validId = (id) => typeof id === 'string' && !!id.trim() && id.length <= 256

// A second local server can share the same data directory. Lock both the
// revision check and the entire restore, including the two Git commits.
async function locked(dir, perform) {
  const lock = join(dir, '.workspace-lock')
  const owner = join(lock, process.pid + '-' + randomUUID())
  const deadline = Date.now() + 60000
  for (;;) {
    try {
      await mkdir(lock, { mode: 0o700 })
      await writeFile(owner, '', { flag: 'wx', mode: 0o600 })
      break
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      if (Date.now() >= deadline) throw error('工作区正忙，请稍后重试。', 503)
      // Only unlink a specific dead owner's random file, never recursively
      // remove a lock directory another process may already have claimed.
      try {
        const [name] = await readdir(lock)
        if (name && /^\d+-[0-9a-f-]+$/.test(name)) {
          try {
            process.kill(Number(name.split('-')[0]), 0)
          } catch (err) {
            if (err.code === 'ESRCH') {
              await unlink(join(lock, name))
              await rmdir(lock)
            }
          }
        } else if (!name && Date.now() - (await stat(lock)).mtimeMs > 5000) {
          await rmdir(lock)
        }
      } catch (err) {
        if (!['ENOENT', 'ENOTEMPTY'].includes(err.code)) throw err
      }
      await delay(15 + Math.random() * 25)
    }
  }
  try {
    return await perform()
  } finally {
    await unlink(owner)
    await rmdir(lock)
  }
}

async function writeJson(file, value) {
  const temp = file + '.' + randomUUID() + '.tmp'
  const handle = await open(temp, 'wx', 0o600)
  try {
    try {
      await handle.writeFile(JSON.stringify(value, null, 2) + '\n')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(temp, file)
  } catch (e) {
    await unlink(temp).catch(() => {})
    throw e
  }
}

function validate(state) {
  if (!Array.isArray(state?.docs)) throw error('工作区缺少稿件列表。')
  const ids = new Set()
  for (const doc of state.docs) {
    if (
      !validId(doc?.id) ||
      ids.has(doc.id) ||
      typeof doc.html !== 'string' ||
      typeof doc.title !== 'string'
    ) {
      throw error('请检查稿件编号、标题和正文。')
    }
    ids.add(doc.id)
  }
  // Model settings have a separate store and must never enter Git.
  const pending = [state]
  while (pending.length) {
    for (const [key, value] of Object.entries(pending.pop())) {
      if (
        /^(api[-_]?key|secret([-_]?key)?|password|authorization|(access[-_]?|refresh[-_]?)?token)$/i.test(key)
      ) {
        throw error('请在模型设置中单独保存密钥。')
      }
      if (value && typeof value === 'object') pending.push(value)
    }
  }
}

async function load(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'))
    if (!Number.isSafeInteger(data?.revision) || data.revision < 1) throw error('版本号无效。')
    validate(data.state)
    return data
  } catch (e) {
    if (e.code === 'ENOENT') return { state: null, revision: 0 }
    throw error('无法读取工作区，已停止写入。请检查 workspace.json 或从备份恢复。', 500)
  }
}

async function git(repo, ...args) {
  try {
    const { stdout } = await run(
      'git',
      [
        '--git-dir=.git',
        '--work-tree=.',
        '-c',
        'core.hooksPath=/dev/null',
        '-c',
        'user.name=Inkdesk',
        '-c',
        'user.email=local@inkdesk.invalid',
        '-c',
        'commit.gpgSign=false',
        ...args,
      ],
      {
        cwd: repo,
        timeout: 45000,
        maxBuffer: 128 * 1024 * 1024,
        env: {
          PATH: process.env.PATH,
          GIT_CONFIG_GLOBAL: '/dev/null',
          GIT_CONFIG_NOSYSTEM: '1',
          GIT_TERMINAL_PROMPT: '0',
          LC_ALL: 'C',
        },
      },
    )
    return stdout
  } catch (e) {
    if (e.code === 'ENOENT') throw error('找不到 Git，请先安装 Git 后再使用版本历史。', 503)
    throw error('无法操作稿件版本库，请检查 Git 和本地磁盘空间。', 500)
  }
}

// Document IDs never appear in paths, git arguments or ref names.
const pathFor = (id) => 'docs/' + createHash('sha256').update(id).digest('hex') + '.json'

async function history(repo, id) {
  try {
    await stat(join(repo, '.git', 'HEAD'))
  } catch (e) {
    if (e.code === 'ENOENT') return []
    throw e
  }
  const log = await git(repo, 'log', '--all', '-z', '--format=%H%x00%cI%x00%s', '--', pathFor(id))
  const fields = log.split('\0')
  const versions = []
  for (let i = 0; i + 2 < fields.length; i += 3) {
    versions.push({ hash: fields[i], date: fields[i + 1], message: fields[i + 2] })
  }
  return versions
}

async function commit(repo, doc, message) {
  await mkdir(join(repo, 'docs'), { recursive: true, mode: 0o700 })
  await git(repo, 'init', '--quiet', '--initial-branch=main')
  const file = pathFor(doc.id)
  // Repeated checkpoints of the same text should remain visible in git log.
  await writeJson(join(repo, file), { snapshotId: randomUUID(), doc })
  await git(repo, 'add', '--', file)
  const title = String(message ?? '')
    .replace(/[\x00-\x1f\x7f\u2028\u2029]+/g, ' ')
    .trim()
    .slice(0, 200)
  await git(repo, 'commit', '--quiet', '--only', '-m', title || '保存稿件版本', '--', file)
}

async function preview(repo, id, hash) {
  if (
    typeof hash !== 'string' ||
    !/^[0-9a-f]{40,64}$/.test(hash) ||
    !(await history(repo, id)).some((item) => item.hash === hash)
  ) {
    throw error('这份稿件没有该版本。', 404)
  }
  const raw = await git(repo, 'show', '--no-textconv', hash + ':' + pathFor(id))
  let doc
  try {
    doc = JSON.parse(raw).doc
  } catch {}
  if (doc?.id !== id) throw error('版本数据无效。', 500)
  validate({ docs: [doc] })
  return doc
}

export async function handleWorkspace(action, body = {}, dataDir) {
  const dir = resolve(dataDir)
  const file = join(dir, 'workspace.json')
  const repo = join(dir, 'history')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  if (action === 'load') return load(file)
  if (!['save', 'snapshot', 'history', 'preview', 'restore'].includes(action)) {
    throw error('未知工作区操作。', 404)
  }
  if (action !== 'save' && !validId(body?.docId)) throw error('请指定稿件。')
  return locked(dir, async () => {
    const { docId, hash } = body
    if (action === 'history') return { versions: await history(repo, docId) }
    if (action === 'preview') return { doc: await preview(repo, docId, hash) }
    const { state, revision } = await load(file)
    if ((action !== 'snapshot' || body.revision !== undefined) && body.revision !== revision) {
      throw error('工作区已在其他窗口更新，请先复制未保存的内容，再刷新页面。', 409)
    }
    const next = revision + 1
    if (action === 'save') {
      validate(body.state)
      await writeJson(file, { state: body.state, revision: next })
      return { revision: next }
    }
    const index = state?.docs.findIndex((doc) => doc.id === docId) ?? -1
    if (index < 0) throw error('未找到稿件，请先保存。', 404)
    const current = state.docs[index]
    if (action === 'snapshot') {
      await commit(repo, current, body.message)
      return { versions: await history(repo, docId) }
    }
    const doc = await preview(repo, docId, hash)
    await commit(repo, current, '恢复前自动备份')
    await commit(repo, doc, '恢复到版本 ' + hash.slice(0, 8))
    const versions = await history(repo, docId)
    state.docs[index] = doc
    await writeJson(file, { state, revision: next })
    return { state, revision: next, versions }
  })
}
