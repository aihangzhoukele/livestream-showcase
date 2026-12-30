import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { seed } from '../src/seed.ts'

// Each project has an isolated, local Git history. Media lives outside Git so a
// rollback restores references to the original, immutable uploaded files.
export function createStore(home){
  const root=path.join(home,'projects')
  fs.mkdirSync(root,{recursive:true, mode:0o700})
  const folder=id=>{
    if(!/^(demo|[0-9a-f-]{36})$/.test(id))throw Error('无效项目')
    return path.join(root,id)
  }
  const file=id=>path.join(folder(id),'project.json')
  function git(id,...args){
    return execFileSync('git',['-c','user.name=Frame Studio','-c','user.email=local@frame.invalid','-c','commit.gpgsign=false','-c','core.hooksPath=/dev/null',...args],{cwd:folder(id),encoding:'utf8',maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']}).trim()
  }
  const read=id=>JSON.parse(fs.readFileSync(file(id),'utf8'))
  function write(id,state){
    if(typeof state?.name!=='string'||!state.name.trim()||!['assets','clips','templates','docs','boards','assetIds'].every(k=>Array.isArray(state[k]))) throw Error('项目数据不完整')
    if(!state.assets.every(a=>/^\/(media|demo)\/[\w.-]+$/.test(a.url)&&(!a.thumb||/^\/(media|demo)\/[\w.-]+$/.test(a.thumb)))||state.templates.some(t=>t.cover&&!/^\/(media|demo)\/[\w.-]+$/.test(t.cover))) throw Error('请使用工作台本地素材')
    const next=file(id)+'.tmp'
    fs.writeFileSync(next,JSON.stringify(state,null,2)+'\n',{mode:0o600})
    fs.renameSync(next,file(id))
  }
  function commit(id,message,allowEmpty=false){
    git(id,'add','--','project.json')
    if(!allowEmpty&&!git(id,'diff','--cached','--name-only'))return false
    git(id,'commit','--allow-empty','-m',String(message||'保存版本').replace(/[\x00-\x1F]/g,' ').slice(0,120))
    return true
  }
  function create(name,isDemo=false){
    const id=isDemo?'demo':randomUUID()
    fs.mkdirSync(folder(id),{recursive:true,mode:0o700})
    git(id,'init','-q','-b','main')
    write(id,seed((String(name||'').trim()||'未命名项目').slice(0,80),isDemo))
    commit(id,isDemo?'向山而行 · 示例初剪':'创建项目')
    return id
  }
  if(!fs.existsSync(file('demo')))create('向山而行',true)
  function history(id){
    const rows=git(id,'log','--format=%H%x09%aI%x09%s').split('\n').filter(Boolean)
    return {dirty:Boolean(git(id,'status','--porcelain','--','project.json')),versions:rows.map(row=>{const [hash,date,message]=row.split('\t');return {hash,date,message}})}
  }
  function restore(id,hash){
    if(!/^[0-9a-f]{40}$/.test(hash)||!history(id).versions.some(v=>v.hash===hash))throw Error('找不到此版本')
    const state=JSON.parse(git(id,'show',hash+':project.json'))
    commit(id,'回退前自动备份')
    write(id,state)
    commit(id,'恢复至 '+hash.slice(0,7),true)
    return state
  }
  const list=()=>fs.readdirSync(root).filter(id=>/^(demo|[0-9a-f-]{36})$/.test(id)&&fs.existsSync(file(id))).map(id=>{
    const p=read(id)
    return {id,name:p.name,count:p.clips.length,updated:fs.statSync(file(id)).mtimeMs}
  }).sort((a,b)=>b.updated-a.updated)
  return {read,write,create,list,commit,restore,history}
}
