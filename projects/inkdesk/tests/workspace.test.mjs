import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handleWorkspace } from '../server/workspace.mjs'

const first = {
  id: '甲/../../a',
  title: '初稿',
  html: '<p>第一段</p>',
  updatedAt: 11,
  format: { font: '宋体' },
}
const second = { id: 'b', title: '第二篇', html: '<p>单独的稿件</p>', updatedAt: 12 }
const state = { docs: [first, second], quotes: ['独立金句'], styles: ['短句为主'] }
const docId = first.id

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'inkdesk-workspace-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return {
    dir,
    call: (action, body = {}) => handleWorkspace(action, body, dir),
    git: (...args) => execFileSync('git', args, { cwd: join(dir, 'history'), encoding: 'utf8' }).trim(),
  }
}

test('首次打开、保存并发冲突、拒绝重复编号和密钥', async (t) => {
  const { call, dir } = await setup(t)
  assert.deepEqual(await call('load'), { state: null, revision: 0 })
  assert.deepEqual(await call('history', { docId }), { versions: [] })
  await assert.rejects(call('save', { revision: 0, state: { docs: [first, first] } }), { status: 400 })
  await assert.rejects(
    call('save', { revision: 0, state: { docs: [{ ...first, config: { apiKey: 'test' } }] } }),
    { status: 400 },
  )
  const attempts = await Promise.allSettled(
    Array.from({ length: 8 }, () => call('save', { state, revision: 0 })),
  )
  assert.equal(attempts.filter((r) => r.value?.revision === 1).length, 1)
  assert.equal(attempts.filter((r) => r.reason?.status === 409).length, 7)
  assert.deepEqual(await call('load'), { state, revision: 1 })
  assert.equal((await stat(join(dir, 'workspace.json'))).mode & 0o777, 0o600)
  assert.deepEqual(await readdir(dir), ['workspace.json'])
})

test('真实 Git 提交仅含指定稿件，重复保存有记录，禁止跨稿访问', async (t) => {
  const { call, dir, git } = await setup(t)
  await writeFile(join(dir, 'models.json'), '{"apiKey":"TEST_ONLY"}')
  await call('save', { state, revision: 0 })
  await assert.rejects(call('snapshot', { docId, revision: 0 }), { status: 409 })
  const {
    versions: [v1],
  } = await call('snapshot', { docId, message: '开题\n第一版' })
  assert.equal(v1.message, '开题 第一版')
  assert.equal(v1.hash, git('rev-parse', 'HEAD'))
  assert.ok(Date.parse(v1.date) > 0)
  const file = git('ls-tree', '-r', '--name-only', 'HEAD')
  assert.match(file, /^docs\/[0-9a-f]{64}\.json$/)
  const record = git('show', 'HEAD:' + file)
  assert.deepEqual(JSON.parse(record).doc, first)
  assert.doesNotMatch(record, /单独的稿件|独立金句|TEST_ONLY/)
  const { versions } = await call('snapshot', { docId, message: '--same' })
  assert.equal(versions.length, 2)
  assert.equal(versions[0].message, '--same')
  assert.deepEqual(versions[1], v1)
  const {
    versions: [other],
  } = await call('snapshot', { docId: second.id })
  assert.deepEqual(await call('history', { docId }), { versions })
  assert.deepEqual(await call('preview', { docId, hash: v1.hash }), { doc: first })
  for (const hash of [other.hash, 'HEAD', '--help', '../workspace.json']) {
    await assert.rejects(call('preview', { docId, hash }), { status: 404 })
  }
  assert.equal(git('status', '--porcelain'), '')
})

test('恢复前自动备份，保留其他稿件和资料，可再撤销恢复', async (t) => {
  const { call, git } = await setup(t)
  await call('save', { state, revision: 0 })
  const {
    versions: [{ hash }],
  } = await call('snapshot', { docId, message: '最初的版本' })
  const draft = { ...first, html: '<p>未提交的新段落</p>', title: '新标题', updatedAt: 30 }
  const another = { ...second, html: '不受影响' }
  const edited = { ...state, docs: [draft, another], quotes: ['新增金句'] }
  await call('save', { state: edited, revision: 1 })
  await assert.rejects(call('restore', { docId, hash, revision: 1 }), { status: 409 })
  await assert.rejects(call('restore', { docId, hash: '0'.repeat(40), revision: 2 }), { status: 404 })
  assert.equal(git('rev-list', '--count', 'HEAD'), '1')
  const restored = await call('restore', { docId, hash, revision: 2 })
  assert.equal(restored.revision, 3)
  assert.deepEqual(restored.state, { ...edited, docs: [first, another] })
  assert.deepEqual(await call('load'), { state: restored.state, revision: 3 })
  assert.equal(restored.versions.length, 3)
  const [active, backup] = restored.versions
  assert.deepEqual(await call('preview', { docId, hash: active.hash }), { doc: first })
  assert.deepEqual(await call('preview', { docId, hash: backup.hash }), { doc: draft })
  const undo = await call('restore', { docId, hash: backup.hash, revision: 3 })
  assert.deepEqual(undo.state, edited)
  assert.equal(git('rev-list', '--count', 'HEAD'), '5')
})

test('已损坏的工作区不会被初始化或覆盖', async (t) => {
  const { call, dir } = await setup(t)
  const file = join(dir, 'workspace.json')
  await writeFile(file, '{"state":')
  await assert.rejects(call('load'), { status: 500 })
  await assert.rejects(call('save', { state, revision: 0 }), { status: 500 })
  assert.equal(await readFile(file, 'utf8'), '{"state":')
})
