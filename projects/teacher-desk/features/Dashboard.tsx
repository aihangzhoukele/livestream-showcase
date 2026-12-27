import {useState} from 'react'
import {CalendarDays, ChevronLeft, ChevronRight, Ellipsis, MapPin, SlidersHorizontal} from 'lucide-react'
import {pages,ToolArt} from './Art'
import type {ClassData, Page, Task} from './types'
import {two,type Workspace} from './workspace'

const dayNames='一二三四五六日'
export const weekDay=(d:Date)=>(d.getDay()+6)%7
const fmtDate=(d:Date)=>two(d.getMonth()+1)+'月'+two(d.getDate())+'日'
export function timeLabel(value:number,now:Date) {
  const date=new Date(value),time=two(date.getHours())+':'+two(date.getMinutes())
  const diff=(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()))/86400000
  if(diff===0)return '今天 '+time
  if(diff===1)return '昨天 '+time
  return (date.getFullYear()!==now.getFullYear()?date.getFullYear()+'/':'')+two(date.getMonth()+1)+'/'+two(date.getDate())+' '+time
}
export function Mini({page}:{page:Page}){
  const [,Icon,color]=pages[page]
  return <span className="mini" style={{color,backgroundColor:color+'13'}}><Icon size={19}/></span>
}
export function Status({task}:{task:Task}){
  return <span className={'taskState '+(task.status==='待复核'?'pending':task.status==='草稿'?'draft':'')}>{task.status||'已完成'}</span>
}
export function TaskList({tasks,onOpen,now,menu}:{tasks:Task[],onOpen:(t:Task)=>void,now:Date,menu:(t:Task)=>void}){
  return <div className="taskRows">
    {tasks.length===0?<div className="void">暂无任务记录</div>:tasks.map(t=><div className="taskRow" key={t.id}>
      <button onClick={()=>onOpen(t)} className="taskInfo"><Mini page={t.page}/><span className="taskTitle">{t.title}<small>{pages[t.page][0]}</small></span><Status task={t}/><time>{timeLabel(t.createdAt,now)}</time></button>
      <button className="iconBtn" onClick={()=>menu(t)} aria-label={t.title+'更多操作'}><Ellipsis size={19}/></button></div>)}
  </div>
}
const shift=(d:Date,days:number)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+days)
function Calendar({data,now,open}:{data:ClassData,now:Date,open:()=>void}){
  const [offset,setOffset]=useState(()=>{
    const next=Array.from({length:7},(_,i)=>i).find(i=>data.lessons.some(l=>l.day===weekDay(shift(now,i))+1&&(!i?l.end>two(now.getHours())+':'+two(now.getMinutes()):true)))
    return next??0
  })
  const selected=shift(now,offset),index=weekDay(selected)
  const lessons=data.lessons.filter(l=>l.day===index+1).sort((a,b)=>a.start.localeCompare(b.start))
  const base=offset-index
  return <section className="panel calendarBox">
    <div className="blockHeading"><h2>课程安排</h2><button className="linkBtn" onClick={open}>完整课表<ChevronRight/></button></div>
    <div className="calControls"><b>{offset===0?'今天 · ':offset===1?'明天 · ':''}{fmtDate(selected)}</b>
      <div><button aria-label="上一周" className="iconBtn" onClick={()=>setOffset(offset-7)}><ChevronLeft size={16}/></button>
        <button className="todayBtn" onClick={()=>setOffset(0)}>今天</button>
        <button aria-label="下一周" className="iconBtn" onClick={()=>setOffset(offset+7)}><ChevronRight size={16}/></button></div></div>
    <div className="calWeek">{Array.from(dayNames,(name,i)=>
      <button key={name} aria-pressed={i===index} onClick={()=>setOffset(base+i)} className={i===index?'on':base+i===0?'today':''}><small>{name}</small><b>{shift(now,base+i).getDate()}</b></button>)}</div>
    <div className="lessons">{lessons.length?lessons.map((l,i)=>
      <button key={l.id} className="lessonLine" onClick={open}>
        <div className="lessonTime"><b>{l.start}</b><small>{l.end}</small></div>
        <i style={{background:['#4c7fff','#9965f8','#25bf9b','#ff9653'][i%4]}}/>
        <div className="lessonName"><b>{l.subject}</b><small>{l.teacher||'待安排教师'}</small></div>
        <span><MapPin size={14}/>{l.room||'待定'}</span>
      </button>):<div className="void">当天没有安排课程<button className="linkBtn" onClick={open}>编辑课表</button></div>}</div>
  </section>
}

type HomeProps={desk:Workspace;now:Date;data:ClassData;go:(p:Page)=>void;onOpen:(t:Task)=>void;menu:(t:Task)=>void;customize:()=>void;pending:()=>void}
export function Dashboard({desk,now,data,go,onOpen,menu,customize,pending}:HomeProps){
  const h=now.getHours(),greet=h<6?'凌晨好':h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好'
  const review=data.tasks.filter(t=>t.status==='待复核').length
  const cnt=data.mistakes.filter(m=>!m.mastered).length
  return <div className="dashboard">
    <section className="welcome">
      <div className="heroDate"><CalendarDays size={16}/>{now.getFullYear()}年{now.getMonth()+1}月{now.getDate()}日<span>星期{dayNames[weekDay(now)]}</span></div>
      <h1>{greet}，{desk.teacher}！</h1>
      <div className="summary">你有 <button onClick={pending}>{review} 份任务</button>待复核，<button onClick={()=>go('mistakes')}>{cnt} 道错题</button>待巩固。</div>
    </section>
    <section className="shortcuts">
      <div className="blockHeading"><h2>快捷入口</h2><button className="linkBtn adjust" onClick={customize}><SlidersHorizontal/>自定义</button></div>
      <div className="toolGrid">{desk.shortcuts.map(p=><button key={p} className="toolCard" onClick={()=>go(p)}>
        <ToolArt page={p}/><strong>{pages[p][0]}</strong></button>)}</div>
    </section>
    <div className="bottomGrid">
      <section className="panel recent">
        <div className="blockHeading"><h2>最近任务</h2><button onClick={()=>go('history')} className="linkBtn">查看全部<ChevronRight/></button></div>
        <TaskList tasks={data.tasks.slice(0,5)} onOpen={onOpen} now={now} menu={menu}/>
      </section>
      <Calendar data={data} now={now} open={()=>go('schedule')}/>
    </div>
  </div>
}

export function HistoryPage({data,now,onOpen,menu,filter}:{data:ClassData,now:Date,onOpen:HomeProps['onOpen'],menu:HomeProps['menu'],filter:string}){
  const [q,setQ]=useState(''),[status,setStatus]=useState(filter),[page,setPage]=useState('')
  const tasks=data.tasks.filter(t=>(!status||t.status===status)&&(!page||t.page===page)&&t.title.toLowerCase().includes(q.toLowerCase()))
  return <div className="pageStack"><h1>历史记录</h1>
    <section className="panel historyBox"><div className="filters">
      <input type="search" aria-label="按名称搜索" placeholder="搜索任务名称" value={q} onChange={e=>setQ(e.target.value)}/>
      <select aria-label="任务类型" value={page} onChange={e=>setPage(e.target.value)}><option value="">全部类型</option>{Array.from(new Set(data.tasks.map(t=>t.page))).map(p=><option value={p} key={p}>{pages[p][0]}</option>)}</select>
      <select aria-label="任务状态" value={status} onChange={e=>setStatus(e.target.value)}><option value="">全部状态</option><option>待复核</option><option>已完成</option><option>草稿</option></select>
    </div>
    <TaskList now={now} tasks={tasks} onOpen={onOpen} menu={menu}/>
    </section></div>
}
