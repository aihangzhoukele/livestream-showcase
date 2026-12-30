import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createStore } from '../server/store.mjs'

async function isolated(t) {
  const home = await mkdtemp(join(tmpdir(),'帧序 Git 测试-'))
  // An inherited hook environment must not point temporary commits at a user's checkout.
  const env = Object.entries(process.env).filter(([key])=>key.startsWith('GIT_'))
  for(const [key] of env) delete process.env[key]
  process.env.GIT_CONFIG_NOSYSTEM='1'
  process.env.GIT_CONFIG_GLOBAL=join(home,'empty-gitconfig')
  t.after(async()=>{
    delete process.env.GIT_CONFIG_NOSYSTEM
    delete process.env.GIT_CONFIG_GLOBAL
    for(const [key,value] of env) process.env[key]=value
    await rm(home,{recursive:true,force:true})
  })
  return {home,store:createStore(home)}
}

test('初始化一次示例仓库，重启保留项目与未提交编辑',async t=>{
  const {store,home}=await isolated(t)
  assert.deepEqual(store.list().map(p=>p.id),['demo'])
  const demo = store.read('demo')
  assert.ok(demo.clips.length>0)
  const initial = store.history('demo')
  assert.equal(initial.dirty,false)
  assert.equal(initial.versions.length,1)
  assert.match(initial.versions[0].hash,/^[a-f0-9]{40}$/)
  const state = {...demo,brief:'重启后仍可继续编辑'}
  store.write('demo',state)
  const reopened = createStore(home)
  assert.deepEqual(reopened.read('demo'),state)
  assert.deepEqual(reopened.history('demo'),{...initial,dirty:true})
})

test('同名项目独立，写入、创建 Git 版本与空提交互不影响',async t=>{
  const {store}=await isolated(t)
  const a = store.create('剪辑'), b = store.create('剪辑')
  assert.notEqual(a,b)
  assert.equal(store.list().length,3)
  const baseline = store.read(b)
  assert.deepEqual(baseline.clips,[])
  const history = store.history(b)
  const next = {...store.read(a),name:'第一版',docs:[{id:'d',title:'通用',body:'片尾文案：再见',enabled:true}]}
  store.write(a,next)
  assert.ok(store.history(a).dirty)
  assert.equal(store.commit(a,'第一版\n修改结尾'),true)
  const saved = store.history(a)
  assert.equal(saved.dirty,false)
  assert.equal(saved.versions.length,2)
  assert.equal(saved.versions[0].message,'第一版 修改结尾')
  assert.equal(store.commit(a,'内容没有变化'),false)
  assert.equal(store.commit(a,'标记版本',true),true)
  assert.equal(store.history(a).versions.length,3)
  assert.equal(store.list().find(item=>item.id===a).name,'第一版')
  assert.deepEqual(store.read(b),baseline)
  assert.deepEqual(store.history(b),history)
})

test('回退自动备份未提交的时间线，保留全部历史，备份可再次恢复',async t=>{
  const {store}=await isolated(t)
  const initial = store.read('demo')
  const first = store.history('demo').versions[0]
  const second = {...initial,clips:initial.clips.slice(1),ratio:'9:16'}
  store.write('demo',second)
  store.commit('demo','竖屏改版')
  const saved = store.history('demo').versions
  const pending = {...second,clips:second.clips.slice(1),brief:'尚未提交的修改'}
  store.write('demo',pending)
  assert.deepEqual(store.restore('demo',first.hash),initial)
  assert.deepEqual(store.read('demo'),initial)
  const {dirty,versions} = store.history('demo')
  assert.equal(dirty,false)
  assert.equal(versions.length,saved.length+2)
  assert.deepEqual(versions.slice(2),saved)
  assert.equal(versions[1].message,'回退前自动备份')
  assert.match(versions[0].message,/恢复至/)
  assert.deepEqual(store.restore('demo',versions[1].hash),pending)
  assert.deepEqual(store.read('demo'),pending)
  assert.deepEqual(store.history('demo').versions.slice(1),versions)
})

test('无效或其他项目的版本、非法项目标识与不完整数据均不改动草稿',async t=>{
  const {store}=await isolated(t)
  const id = store.create('新项目')
  const other = store.history('demo').versions[0].hash
  const pending = {...store.read(id),brief:'保留草稿'}
  store.write(id,pending)
  const before = store.history(id)
  for(const hash of [other,'0'.repeat(40),'HEAD','not-a-hash','']) {
    assert.throws(()=>store.restore(id,hash),/找不到此版本/)
  }
  assert.throws(()=>store.read('../demo'),/无效项目/)
  assert.throws(()=>store.write(id,{name:'不完整'}),/项目数据不完整/)
  assert.throws(()=>store.write(id,{...pending,assets:[{url:'https://example.com/movie.mp4'}]}),/本地素材/)
  assert.deepEqual(store.read(id),pending)
  assert.deepEqual(store.history(id),before)
})
