// Local code snapshots only. No shell commands, remote operations, or Git hooks.
import { spawnSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync, mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const roots = new Set([
  'package.json',
  'package-lock.json',
  'README.md',
  'vite.config.js',
  'index.html',
  '.gitignore',
  '启动工作台.command',
  'src/data.js',
])
const source =
  /^(?:src|server|public|tests|docs|scripts)\/.+\.(?:js|mjs|cjs|jsx|ts|tsx|css|md|html|svg|png|jpe?g|webp|ico|woff2?|avif|sh)$/iu
const denied =
  /(?:^|\/)(?:\.|node_modules\b|dist\b|data\b|coverage\b|backups?\b|logs?\b|uploads?\b|credentials?\b|secrets?\b|tokens?\b|passwords?\b)|[\\\x00-\x1f\x7f]|\.(?:env|pem|key|log|db|sqlite|csv|xlsx?|jsonl)(?:\.|$)/iu
const credential =
  /-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----|\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_\w{20,}|(?:AKIA|LTAI)[A-Z0-9]{16,})|(?:api[_-]?key|password|secret|access[_-]?token|authorization)["']?\s*[:=]\s*["'][\w/+=.-]{12,}["']|https?:\/\/[^:\s/"'<>()`]+:[^\s/"'<>()`]+@/iu
const sha = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/
const maxFile = 12 * 1024 * 1024
const allowed = (name) => roots.has(name) || (source.test(name) && !denied.test(name))
const split = (data) => data.toString().split('\0').slice(0, -1)
const fail = (message, status = 409) => {
  throw Object.assign(new Error(message), { status })
}
const detail = (e) => (e.status ? e.message : '本地版本操作失败，请检查 Git 和项目文件的读写权限。')

function repository(directory, dataDir) {
  const root = realpathSync(directory)
  const data = dataDir || process.env.SHANGXI_DATA || join(root, 'data')
  const privateDir = existsSync(data) ? realpathSync(data) : resolve(data)
  const accepts = (name) => allowed(name) && !join(root, name).startsWith(privateDir + sep)
  const dot = join(root, '.git')
  if (!existsSync(dot) || !lstatSync(dot).isDirectory()) fail('当前项目未找到独立的本地 Git 仓库。')
  const identity = { NAME: '商析台', EMAIL: 'local@shangxi.invalid' }
  const env = {
    PATH: process.env.PATH,
    LC_ALL: 'C',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_TERMINAL_PROMPT: '0',
    GIT_AUTHOR_NAME: identity.NAME,
    GIT_AUTHOR_EMAIL: identity.EMAIL,
    GIT_COMMITTER_NAME: identity.NAME,
    GIT_COMMITTER_EMAIL: identity.EMAIL,
  }
  function git(args, { input, index, optional = false, binary = false } = {}) {
    const result = spawnSync(
      'git',
      [
        '--literal-pathspecs',
        '-c',
        'core.hooksPath=/dev/null',
        '-c',
        'core.fsmonitor=false',
        '-c',
        'core.precomposeunicode=true',
        '-c',
        'core.attributesFile=/dev/null',
        '-c',
        'commit.gpgSign=false',
        ...args,
      ],
      {
        cwd: root,
        input,
        env: index ? { ...env, GIT_INDEX_FILE: index } : env,
        timeout: 15000,
        maxBuffer: maxFile + 1024,
      },
    )
    if (result.error) fail('无法运行本地 Git，请检查安装、文件大小和权限。', 503)
    if (result.status !== 0) {
      if (optional && result.status === 1) return null
      fail('Git 操作未完成，请检查仓库状态、可用空间和文件权限。')
    }
    return binary ? result.stdout : result.stdout.toString().trimEnd()
  }
  if (realpathSync(git(['rev-parse', '--show-toplevel'])) !== root) fail('仓库根目录与项目目录不一致。')
  const head = () => git(['rev-parse', '--verify', '--quiet', 'HEAD'], { optional: true }) ?? ''
  const branch = () => git(['symbolic-ref', '-q', '--short', 'HEAD'], { optional: true }) ?? ''
  function tree(hash) {
    const entries = new Map()
    if (!hash) return entries
    for (const record of split(git(['ls-tree', '-r', '-l', '-z', hash]))) {
      const [meta, name] = record.split('\t', 2)
      const [mode, type, object, size] = meta.split(/\s+/)
      if (
        record !== meta + '\t' + name ||
        !accepts(name) ||
        type !== 'blob' ||
        !/^100(?:644|755)$/.test(mode) ||
        Number(size) > maxFile
      )
        fail('版本包含非白名单、链接或超大文件。请先在终端核查 Git 跟踪范围。')
      entries.set(name, { mode, object })
    }
    return entries
  }
  function inspect() {
    const current = head(),
      name = branch()
    const blocked = new Set()
    if (!name) blocked.add('请先切换到本地分支')
    if (
      [
        'index.lock',
        'MERGE_HEAD',
        'CHERRY_PICK_HEAD',
        'REVERT_HEAD',
        'rebase-merge',
        'rebase-apply',
        'BISECT_LOG',
      ].some((f) => existsSync(join(dot, f)))
    )
      blocked.add('请先完成终端中正在进行的 Git 操作')
    const tracked = tree(current)
    if (split(git(['ls-files', '-v', '-z'])).some((record) => /^[a-zS] /.test(record)))
      blocked.add('请先解除 Git 跳过检查或稀疏检出的标记')
    const changes = []
    const status = git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'])
    for (const entry of split(status)) {
      const path = entry.slice(3)
      if (entry[0] !== ' ' && !entry.startsWith('??')) blocked.add('请先单独处理已暂存的更改')
      if (!accepts(path)) blocked.add('发现不在源码白名单内的文件，请先移出项目或加入忽略规则')
      else changes.push(path)
    }
    return {
      current,
      branch: name,
      changes,
      tracked,
      blocked: [...blocked],
      dirty: !!(changes.length || blocked.size),
    }
  }
  function list() {
    const { tracked, ...state } = inspect()
    const versions = []
    if (state.current) {
      const parts = split(
        git(['log', '--first-parent', '-100', '-z', '--format=%H%x00%cI%x00%s', state.current]),
      )
      for (let i = 0; i < parts.length; i += 3)
        versions.push({
          hash: parts[i],
          date: parts[i + 1],
          message: credential.test(parts[i + 2])
            ? '已隐藏疑似敏感的提交说明'
            : parts[i + 2].replace(/[\x00-\x1f\x7f]/g, '').slice(0, 200),
        })
    }
    return { ...state, versions }
  }
  function checkContent(bytes, path) {
    if (bytes.length > maxFile || credential.test(bytes.toString('latin1')))
      fail('文件 ' + path + ' 包含疑似凭据或超过 12 MiB，请核查后再试。')
  }
  // Build from exact inspected bytes in a disposable index. Never stage arbitrary worktree files.
  function snapshot({ current, changes }) {
    const tmp = mkdtempSync(join(tmpdir(), 'shangxi-index-'))
    const index = join(tmp, 'index')
    try {
      git(['read-tree', current || '--empty'], { index })
      const records = []
      let total = 0
      const zero = '0'.repeat(
        current.length || (git(['rev-parse', '--show-object-format']) === 'sha256' ? 64 : 40),
      )
      for (const path of changes) {
        const file = join(root, path)
        const stat = lstatSync(file, { throwIfNoEntry: false })
        if (!stat) {
          records.push('0 ' + zero + '\t' + path)
          continue
        }
        if (!stat.isFile() || stat.nlink !== 1 || realpathSync(file).normalize() !== file.normalize())
          fail('请移除源码目录中的符号链接、硬链接或特殊文件。')
        total += stat.size
        if (stat.size > maxFile || total > 80 * 1024 * 1024) fail('单文件限 12 MiB，单次保存限 80 MiB。')
        const bytes = readFileSync(file)
        checkContent(bytes, path)
        const object = git(['hash-object', '-w', '--stdin'], { input: bytes })
        records.push((stat.mode & 0o100 ? '100755' : '100644') + ' ' + object + '\t' + path)
      }
      git(['update-index', '-z', '--index-info'], { index, input: records.join('\0') + '\0' })
      return git(['write-tree'], { index })
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }
  function commit(state, treeId, message, restore) {
    const { current } = state
    if (current && git(['rev-parse', current + '^{tree}']) === treeId)
      fail('该版本与当前源码一致，无需重复提交。')
    const hash = git(['commit-tree', treeId, ...(current ? ['-p', current] : []), '-m', message])
    const verify = inspect()
    if (
      verify.current !== current ||
      verify.branch !== state.branch ||
      verify.blocked.length ||
      (restore && verify.dirty)
    )
      fail('仓库状态发生变化，请刷新后重试。')
    // A two-tree transition protects modified worktree files. Move HEAD only after it succeeds.
    git(restore ? ['read-tree', '-m', '-u', current, hash] : ['read-tree', hash])
    try {
      git(['update-ref', '-m', message, 'HEAD', hash, current || '0'.repeat(hash.length)])
    } catch (error) {
      try {
        git(restore ? ['read-tree', '-m', '-u', hash, current] : ['read-tree', current || '--empty'])
      } catch {
        fail('分支更新和现场恢复均未完成。原版本仍在历史中，请先在终端检查 git status。', 500)
      }
      throw error
    }
    return { hash, message, restart: restore }
  }
  function save({ message } = {}) {
    if (
      typeof message !== 'string' ||
      !message.trim() ||
      message.length > 100 ||
      /[\x00-\x1f\x7f]/.test(message) ||
      credential.test(message)
    )
      fail('请填写 1 至 100 字的单行版本说明，勿包含密钥。', 400)
    const state = inspect()
    if (state.blocked.length) fail(state.blocked[0])
    if (!state.changes.length) fail('暂无需要保存的源码更改。')
    return commit(state, snapshot(state), message.trim(), false)
  }
  function restore({ hash, confirm, current } = {}) {
    if (confirm !== '确认回退' || typeof hash !== 'string' || !sha.test(hash))
      fail('请指定完整版本号并输入“确认回退”。', 400)
    const state = inspect()
    if (!current || current !== state.current) fail('当前版本已变化，请刷新后重新确认。')
    if (state.dirty) fail('请先保存源码更改并清理阻断项，再执行回退。')
    if (hash === current) fail('已经处于所选版本。')
    if (!git(['rev-list', '--first-parent', current]).split('\n').includes(hash))
      fail('仅允许恢复当前分支的历史版本。', 400)
    for (const [path, entry] of tree(hash)) {
      for (let parent = dirname(path); parent !== '.'; parent = dirname(parent)) {
        const stat = lstatSync(join(root, parent), { throwIfNoEntry: false })
        if (stat && !stat.isDirectory()) fail('目标路径与本地链接或文件冲突，请先备份并移出。')
      }
      if (!state.tracked.has(path) && lstatSync(join(root, path), { throwIfNoEntry: false }))
        fail('本地有与目标版本同名的文件，请先备份并移出。')
      if (state.tracked.get(path)?.object !== entry.object)
        checkContent(git(['cat-file', 'blob', entry.object], { binary: true }), path)
    }
    const message = '恢复源码至 ' + hash.slice(0, 10) + '（保留历史）'
    return commit(state, git(['rev-parse', hash + '^{tree}']), message, true)
  }
  return { list, save, restore }
}

export function registerVersions(app, _db, dataDir, root = process.cwd()) {
  const handle = (action) => (req, res) => {
    try {
      res.json(repository(root, dataDir)[action](req.body || {}))
    } catch (e) {
      res.status(e.status || 500).json({ error: detail(e) })
    }
  }
  app.get('/api/versions', handle('list'))
  app.post('/api/versions/save', handle('save'))
  app.post('/api/versions/restore', handle('restore'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const repo = repository(process.cwd())
    const [, , action = 'list', arg, confirm] = process.argv
    if (action === 'list') console.log(JSON.stringify(repo.list(), null, 2))
    else if (action === 'save') console.log(repo.save({ message: arg }))
    else if (action === 'restore') {
      console.log(repo.restore({ hash: arg, confirm, current: repo.list().current }))
      console.log('请重新构建并重启工作台。')
    } else fail('仅支持 list、save 和 restore。', 400)
  } catch (e) {
    console.error(detail(e))
    process.exitCode = 1
  }
}
