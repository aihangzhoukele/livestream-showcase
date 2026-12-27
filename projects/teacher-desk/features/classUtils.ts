import Papa from 'papaparse'
import type { Lesson, Student } from './types'

import {periods} from './periods'
export {periods}
export const days = ['周一','周二','周三','周四','周五','周六','周日']
export type Rule = Pick<Lesson, 'subject'|'room'|'teacher'> & {count:number}
const subjects: Record<string,number> = {
  语文:6, 数学:6, 英语:5, 物理:3, 历史:2, 地理:2, 生物:2, '道德与法治':2,
  体育:3, 音乐:1, 美术:1, 信息技术:1, 劳动:1, 班会:1, 自习:4,
}

export function getRules(lessons: Lesson[], subject:string, teacher:string, preset=false): Rule[] {
  const counts = new Map<string, Rule>()
  for (const lesson of lessons) {
    if (lesson.day > 5) continue
    const {subject,teacher,room} = lesson
    const key = JSON.stringify([subject,teacher,room])
    const item = counts.get(key)
    if (item) item.count++
    else counts.set(key,{subject,teacher,room,count:1})
  }
  if (counts.size && !preset) return [...counts.values()]
  const byName = new Map([...counts.values()].map(rule=>[rule.subject,rule]))
  return Object.entries(subjects).map(([name,count]) => ({
    subject:name, count, teacher:byName.get(name)?.teacher || (name===subject ? teacher : ''),
    room: byName.get(name)?.room || '',
  }))
}

// Spread each subject across days before assigning periods. Prefer core subjects in
// the morning, but keep consecutive repeats apart if a different subject is available.
export function arrange(rules: Rule[], makeId:()=>string): Lesson[] {
  const week = Array.from({length:5}, () => [] as Rule[])
  for (const item of [...rules].sort((a,b) => b.count-a.count)) {
    for (let n=0;n<item.count;n+=5) {
      const choices = week.map(day => ({day, score:day.length + Math.random()}))
        .sort((a,b) => a.score-b.score).slice(0,item.count-n)
      for (const {day} of choices) day.push(item)
    }
  }
  return week.flatMap((day,d) => {
    const result:Lesson[] = []
    while (day.length) {
      const i = result.length
      const weight = (item:Rule) => {
        const priority = /^(语文|数学|英语|物理|化学)$/.test(item.subject) ? 2
          : /体育|音乐|美术|班会|自习|劳动/.test(item.subject) ? -2 : 0
        const repeat = result[i-1]?.subject===item.subject && i!==4 ? 20 : 0
        const remaining = day.filter(x=>x===item).length
        return (i<4 ? priority : -priority) - repeat + 3*(remaining-1) + Math.random()*3
      }
      const best = day.map((rule,index)=>({index,score:weight(rule)})).sort((a,b)=>b.score-a.score)[0]
      const [{subject,teacher,room}] = day.splice(best.index,1)
      const [start,end] = periods[i]
      result.push({id:makeId(),day:d+1,period:i+1,subject:subject.trim(),teacher:teacher.trim(),room:room.trim(),start,end})
    }
    return result
  })
}

export function downloadCsv(name:string,rows:string[][]) {
  const content=Papa.unparse(rows,{escapeFormulae:true})
  const url=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url
  a.download=name+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export const studentHeader = ['学号','姓名','性别','小组','备注']
export const studentRow = (s:Omit<Student, "id">) => [s.number,s.name,s.gender??'',s.group??'',s.note??'']
export const numberKey = (n:string)=>n.normalize('NFKC').trim().toUpperCase().replace(/^0+(?=\d+$)/,'')
export function nextNumber(used:Set<string>) {
  let n=1
  while (used.has(String(n))) n++
  return String(n).padStart(2,'0')
}

export function parseText(text:string):string[][] {
  text=text.replace(/^\ufeff/,'').trimEnd()
  const line=text.split(/[\r\n]/).find(row=>row.trim()) || ''
  const delimiter=['\t',',','，',';','；'].find(d=>line.includes(d))
  if (!delimiter) return text.split(/\r?\n/).map(row=>row.trim().split(/\s+/))
  const result = Papa.parse<string[]>(text,{delimiter,skipEmptyLines:'greedy'})
  if (result.errors.length) throw Error('分隔符或引号有误，请按模板检查表格。')
  return result.data
}

const aliases=[
  ['学号','编号','学生编号','学生学号','id','number','studentid','studentno','studentnumber','考号','序号','班级学号'],
  ['姓名','名字','学生姓名','学生','name','studentname','学生名字'],
  ['性别','学生性别','gender','sex'],
  ['小组','分组','组别','组号','所在小组','group','groupname','学习小组'],
  ['备注','说明','note','notes','remark','remarks'],
]
export type Candidate = {student:Omit<Student,'id'>; reason:string}

export function recognize(raw:unknown[][],current:Student[]):Candidate[] {
  const rows=raw.map(row=>row.map(x=>String(x??'').trim())).filter(row=>row.some(Boolean))
  if (!rows.length) return []
  if (rows.length>1001) throw Error('每次最多导入 1000 人，请分批导入。')
  const headers = rows[0].map(x=>x.toLowerCase().replace(/[\s*_（）()]/g,'').replace(/必填|选填/g,''))
  let indexes=aliases.map(names=>headers.findIndex(x=>names.includes(x)))
  if (indexes[1]!==-1) rows.shift()
  else if (indexes.some(x=>x!==-1)) throw Error('表头里找不到“姓名”列，请检查列名。')
  else if (rows[0].length===1) indexes=[-1,0,-1,-1,-1]
  else if (['男','女'].includes(rows[0][1])) indexes=[-1,0,1,2,3]
  else if (!/\d/.test(rows[0][0]) && /\d/.test(rows[0][1])) indexes=[1,0,2,3,4]
  else indexes=[0,1,2,3,4]

  const used=new Set(current.map(s=>numberKey(s.number)))
  const names=new Set(current.map(s=>s.name))
  const occupied=new Set([...used, ...rows.map(row=>numberKey(row[indexes[0]] || ''))])
  return rows.map(row=>{
    const [given,name,gender,group,note]=indexes.map(i=>row[i]||'')
    const number=given||nextNumber(occupied)
    const student={number,name,gender,group,note}
    const key=numberKey(number)
    const reason = !name ? '缺少姓名' : used.has(key) ? '学号重复'
      : !given && names.has(name) ? '重名，请填写学号'
      : number.length>32 || name.length>40 || gender.length>8 || group.length>32 || note.length>300 ? '字段过长' : ''
    if (!reason) {
      used.add(key)
      occupied.add(key)
      names.add(name)
    }
    return {student, reason}
  })
}
