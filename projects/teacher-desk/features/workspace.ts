import { periods } from './periods'
import { uid, type Page, type Task, type ClassData } from './types'

export type Workspace = {
  version:1; teacher:string; subject:string; current:string; classes:ClassData[];
  model:string; shortcuts:Page[]
}
export const allTools:Page[]=['paper','grade','plan','quiz','mistakes','schedule','students','history']
export const emptyClass=(name:string):ClassData=>({id:uid(),name,students:[],lessons:[],mistakes:[],tasks:[]})
export const two=(n:number)=>String(n).padStart(2,'0')
export function sample(now:number):Workspace{
  const school=emptyClass('演示班')
  school.id='demo'
  const names=Array.from({length:32},(_,i)=>'示例学生'+two(i+1))
  school.students=names.map((name,i)=>({id:'s'+i,name,number:two(i+1),group:'第'+(1+Math.floor(i/4))+'组'}))
  const week=['数学 语文 英语 物理 体育 历史 班会 自习','语文 数学 生物 体育 英语 地理 信息技术 自习','英语 数学 语文 历史 道法 物理 音乐 自习','数学 英语 语文 生物 美术 体育 地理 自习','语文 数学 物理 英语 道法 语文 数学 自习']
  school.lessons=week.flatMap((row,d)=>row.split(' ').map((subject,j)=>({id:'d'+d+'-'+j,day:d+1,period:j+1,subject,teacher:subject+'教师',room:subject==='体育'?'操场':subject==='信息技术'?'计算机教室':'示例教室',start:periods[j][0],end:periods[j][1]})))
  return {version:1,teacher:'示例教师',subject:'数学',current:school.id,classes:[school],model:'deepseek-flash',shortcuts:allTools.slice(0,6)}
}
const store='desk'
function openDB():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('zhixu-showcase-local',1)
    req.onupgradeneeded=()=>req.result.createObjectStore(store)
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
}
export async function loadDesk():Promise<Workspace|undefined>{
  const db=await openDB()
  return new Promise((resolve,reject)=>{
    const request=db.transaction(store).objectStore(store).get('v1')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
    db.close()
  })
}
export async function saveDesk(data:Workspace){
  const db=await openDB()
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction(store,'readwrite')
    tx.objectStore(store).put(data,'v1')
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error)
    db.close()
  })
}
export async function parseBackup(raw:string):Promise<Workspace>{
  const {z}=await import('zod')
  const s=z.string(), id=s.min(1), n=z.number(), saved=JSON.parse(raw)
  const steps=z.array(z.object({title:s,body:s})).min(1).max(16)
  const entry=z.object({id,name:id,students:z.array(z.object({id,number:s,name:id,gender:s.optional(),note:s.optional(),group:s.optional()})),
    lessons:z.array(z.object({id,day:n.int().min(1).max(7),period:n.int().min(1).max(8),subject:s,teacher:s,room:s,start:s,end:s})),
    mistakes:z.array(z.object({id,studentId:s,question:s,answer:s,correct:s,topic:s,reason:s,createdAt:n,mastered:z.boolean().optional()})),
    tasks:z.array(z.object({id,page:z.enum(allTools as [Page,...Page[]]),text:s,title:s,createdAt:n,deck:z.object({topic:s,meta:s,parts:steps,cards:steps}).optional(),worksheet:s.optional(),results:s.optional(),status:z.enum(['待复核','已完成','草稿']).optional()}))})
  const data=z.object({version:z.literal(1),current:id,teacher:id,subject:id,model:z.enum(['deepseek-flash','deepseek-v4-pro']),classes:z.array(entry).min(1),shortcuts:z.array(z.enum(allTools as [Page,...Page[]])).length(6)}).parse(saved)
  if (!data.classes.some(x=>x.id===data.current)||new Set(data.classes.map(c=>c.id)).size!==data.classes.length||new Set(data.shortcuts).size!==6)throw Error('无效备份')
  return data
}
