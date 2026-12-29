import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import express from 'express'
import { registerVersions } from '../server/versions.mjs'

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'shangxi-fixture-'))
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim()
  const write = (name, text) => writeFileSync(join(dir, name), text)
  const read = (name) => readFileSync(join(dir, name), 'utf8')
  const remove = (name) => rmSync(join(dir, name))
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'commit.gpgSign', 'false')
  mkdirSync(join(dir, 'src'))
  mkdirSync(join(dir, 'data'))
  write('.gitignore', '.env*\ndata/\n*.log\n')
  write('.env.local', 'private')
  write('data/business.js', 'private')
  write('server.log', 'private')
  write('src/app.js', 'version 1')
  write('启动工作台.command', 'echo test')
  const app = express()
  app.use(express.json())
  registerVersions(app, null, join(dir, 'data'), dir)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const call = async (path = '', body, code = 200) => {
    const response = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/versions' + path,
      body
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {},
    )
    const data = await response.json()
    assert.equal(response.status, code, JSON.stringify(data))
    if (code !== 200) assert.ok(data.error)
    return data
  }
  const save = (message, code) => call('/save', { message }, code)
  const restore = (hash, current, code, confirm = '确认回退') =>
    call('/restore', { hash, current, confirm }, code)
  return { dir, git, call, write, read, remove, save, restore }
}

test('代码回退保留历史与业务数据，可再次前进', async (t) => {
  const { call, save, restore, git, write, read, remove } = await fixture(t)
  const empty = await call()
  assert.equal(empty.current, '')
  assert.equal(empty.branch, 'main')
  assert.equal(empty.dirty, true)
  const first = await save('首次提交')
  assert.equal(first.restart, false)
  assert.equal((await call()).dirty, false)
  assert.deepEqual(
    git('ls-files')
      .split('\n')
      .filter((n) => n.includes('private') || n.includes('data/') || n.includes('.env') || n.endsWith('.log')),
    [],
  )
  await save('空提交', 409)
  write('src/app.js', 'version 2')
  write('src/新页面.jsx', 'new file')
  remove('启动工作台.command')
  const second = await save('增加页面')
  write('data/business.js', '新数据')
  const log = await call()
  assert.equal(log.versions[0].message, '增加页面')
  assert.equal(log.versions[1].hash, first.hash)
  assert.equal(log.current, second.hash)
  assert.ok(Number.isFinite(Date.parse(log.versions[0].date)))
  const third = await restore(first.hash, second.hash)
  assert.equal(third.restart, true)
  assert.equal(git('rev-parse', 'HEAD^'), second.hash)
  assert.equal(git('rev-parse', 'HEAD^{tree}'), git('rev-parse', first.hash + '^{tree}'))
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(read('src/app.js'), 'version 1')
  assert.equal(read('启动工作台.command'), 'echo test')
  assert.throws(() => read('src/新页面.jsx'))
  await restore(second.hash, third.hash)
  assert.equal(read('src/app.js'), 'version 2')
  assert.equal(read('src/新页面.jsx'), 'new file')
  assert.equal(read('data/business.js'), '新数据')
  assert.equal(git('rev-list', '--count', 'HEAD'), '4')
})

test('拒绝脏工作区、过期版本、缺少确认、参数注入和分支外提交', async (t) => {
  const { save, restore, git, write, read, call } = await fixture(t)
  const first = await save('一')
  write('src/app.js', 'version 2')
  const second = await save('二')
  await restore(first.hash, first.hash, 409)
  await restore(first.hash, second.hash, 400, 'yes')
  await restore('--help', second.hash, 400)
  const other = git('commit-tree', 'HEAD^{tree}', '-m', 'unreachable')
  await restore(other, second.hash, 400)
  write('src/app.js', 'unsaved')
  await restore(first.hash, second.hash, 409)
  git('add', 'src/app.js')
  assert.ok((await call()).blocked.length)
  await save('不能碰暂存区', 409)
  assert.equal(read('src/app.js'), 'unsaved')
  assert.equal(git('show', ':src/app.js'), 'unsaved')
  assert.equal(git('rev-parse', 'HEAD'), second.hash)
})

test('阻止敏感文件、无关文件、链接和疑似密钥入库', async (t) => {
  const { dir, git, write, save, call, remove } = await fixture(t)
  const first = await save('一')
  for (const file of ['src/private.csv', 'src/secrets.js', 'src/archive.sqlite.js', 'public-key.txt']) {
    write(file, 'sensitive')
    assert.ok((await call()).blocked.length)
    await save('不能存', 409)
    remove(file)
  }
  symlinkSync(join(dir, '.env.local'), join(dir, 'src/linked.js'))
  await save('链接', 409)
  remove('src/linked.js')
  const fake = 'sk-' + 'a'.repeat(25)
  write('src/app.js', fake)
  await save('敏感内容', 409)
  await save(fake, 400)
  await save('说明\n换行', 400)
  assert.equal(git('rev-parse', 'HEAD'), first.hash)
  assert.equal(git('diff', '--cached'), '')
})

test('终端可独立保存与回退，目标版本不覆盖本地忽略文件', async (t) => {
  const { dir, git, write, save, read, remove, restore } = await fixture(t)
  const cli = (...args) =>
    execFileSync(process.execPath, [resolve('server/versions.mjs'), ...args], { cwd: dir, encoding: 'utf8' })
  cli('save', '初版')
  const first = JSON.parse(cli('list')).current
  remove('src/app.js')
  write('.gitignore', '.env*\ndata/\n*.log\nsrc/app.js\n')
  const second = await save('调整忽略规则')
  write('src/app.js', '不可覆盖')
  await restore(first, second.hash, 409)
  assert.equal(read('src/app.js'), '不可覆盖')
  remove('src/app.js')
  cli('restore', first, '确认回退')
  assert.equal(read('src/app.js'), 'version 1')
  assert.equal(git('rev-list', '--count', 'HEAD'), '3')
})

test('分支锁冲突时恢复索引与文件，保留原有提交和待保存内容', async (t) => {
  const { save, restore, git, write, read, remove } = await fixture(t)
  const first = await save('一')
  write('src/app.js', 'version 2')
  const lock = '.git/refs/heads/main.lock'
  write(lock, '')
  await save('二', 409)
  assert.equal(git('rev-parse', 'HEAD'), first.hash)
  assert.equal(git('diff', '--cached'), '')
  assert.equal(read('src/app.js'), 'version 2')
  remove(lock)
  const second = await save('二')
  write(lock, '')
  await restore(first.hash, second.hash, 409)
  assert.equal(git('rev-parse', 'HEAD'), second.hash)
  assert.equal(git('status', '--porcelain'), '')
  assert.equal(read('src/app.js'), 'version 2')
})

test('Git 未检查的工作区文件也能阻止回退', async (t) => {
  const { save, restore, git, write, read, call } = await fixture(t)
  const first = await save('一')
  write('src/app.js', 'version 2')
  const second = await save('二')
  git('update-index', '--assume-unchanged', 'src/app.js')
  write('src/app.js', '未保存')
  assert.ok((await call()).blocked.length)
  await restore(first.hash, second.hash, 409)
  assert.equal(read('src/app.js'), '未保存')
})
