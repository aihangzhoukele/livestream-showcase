'use client'
import {useEffect,useState,useRef,lazy,Suspense,type ReactNode} from 'react'
import { Bell, Check, CheckCheck, ChevronDown, ChevronRight, Download, FileClock, GraduationCap, Menu, PanelLeft, Pencil, Plus, Search, Settings, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { uid, type Task, type ClassData,type DeskProps,type Page } from '../features/types'
import { Avatar,pages } from '../features/Art'
import { Dashboard,HistoryPage,Mini,Status,timeLabel } from '../features/Dashboard'
import { allTools,emptyClass,loadDesk,parseBackup,sample,saveDesk,type Workspace } from '../features/workspace'
import {saveDeck,saveText,printText} from '../features/learnExport'
const Learning=lazy(()=>import('../features/Learning'))
const Classes=lazy(()=>import('../features/Classes'))
const Assess=lazy(()=>import('../features/Assess'))

const nav:[string,Page[]][]=[['',['home']],['教学工具',['paper','grade','plan','quiz','mistakes']],['班级管理',['schedule','students']],['工作记录',['history']]]
const modelName=(m:string)=>m==='deepseek-flash'?'DeepSeek Flash':'DeepSeek V4 Pro'
async function chat(model:string,prompt:string,json=false){
  let response
  try{response=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt,json})})}
  catch{throw Error('连接失败，请检查网络后重试。')}
  const result=await response.json().catch(()=>({})) as {text?:string;error?:string}
  if(!response.ok||!result.text)throw Error(result.error||'生成失败，请稍后重试。')
  return String(result.text)
}
function Modal({title,close,children,wide=false}:{title:string;close:()=>void;children:ReactNode;wide?:boolean}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
  return <dialog className={'deskDialog '+(wide?'wide':'')} ref={ref} aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <section><div className="blockHeading"><h2>{title}</h2><button className="iconBtn" aria-label="关闭" onClick={close}><X size={20}/></button></div>{children}</section>
  </dialog>
}

type DialogType='search'|'notices'|'custom'|'task'|'actions'|'create'|'rename'|'remove'|'restore'|null
export default function Home(){
  const [desk,setDesk]=useState<Workspace|null>(null),[now,setNow]=useState(new Date())
  const [page,setPage]=useState<Page>('home'),[dialog,show]=useState<DialogType>(null)
  const [menu,setMenu]=useState(''),[fold,setFold]=useState(false),[drawer,setDrawer]=useState(false)
  const [aiReady,setReady]=useState(false),[offline,setOffline]=useState(false)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState(''),[selected,select]=useState(''),[q,setQ]=useState(''),[filter,setFilter]=useState('')
  const [tools,choose]=useState<Page[]>([]),[restore,setRestore]=useState<Workspace>()
  const last=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  function toast(s:string){setMessage(s);clearTimeout(last.current);last.current=setTimeout(()=>setMessage(''),3600)}
  useEffect(()=>{
    let live=true
    loadDesk().then(d=>{if(live)setDesk(d??sample(Date.now()))}).catch(()=>{if(live){setOffline(true);setDesk(sample(Date.now()))}})
    fetch('/api/ai').then(r=>r.json()).then(o=>{if(live)setReady(Boolean((o as {ready?:boolean}).ready))}).catch(()=>{})
    const tick=setInterval(()=>setNow(new Date()),30000)
    const esc=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setMenu('');setDrawer(false)}
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setQ('');setMenu('');show('search')}
    }
    const hide=(e:MouseEvent)=>{if(!(e.target as Element).closest('.popWrap'))setMenu('')}
    document.addEventListener('keydown',esc);document.addEventListener('click',hide)
    return ()=>{live=false;clearInterval(tick);document.removeEventListener('keydown',esc);document.removeEventListener('click',hide)}
  },[])
  useEffect(()=>{if(desk)saveDesk(desk).then(()=>setOffline(false)).catch(()=>setOffline(true))},[desk])
  useEffect(()=>{
    const sync=()=>{
      const next=location.hash.slice(1)
      setPage(Object.hasOwn(pages,next)?next as Page:'home')
      setDrawer(false);setMenu('');show(null);window.scrollTo(0,0)
    }
    sync();window.addEventListener('hashchange',sync);return ()=>window.removeEventListener('hashchange',sync)
  },[])
  if(!desk)return <div className="loading">正在打开教师工作台…</div>
  const data=desk.classes.find(c=>c.id===desk.current)!
  const task=data.tasks.find(t=>t.id===selected)
  const reviews=data.tasks.filter(t=>t.status==='待复核')
  const change=(patch:Partial<Workspace>)=>setDesk(prev=>prev&&({...prev,...patch}))
  function alter(fn:(c:ClassData)=>ClassData){setDesk(prev=>prev&&({...prev,classes:prev.classes.map(c=>c.id===data.id?fn(c):c)}))}
  function update(patch:Partial<ClassData>){alter(c=>({...c,...patch}))}
  function go(p:Page,status=''){setMenu('');show(null);setFilter(status);setDrawer(false);setPage(p);if(location.hash!=='#'+p)location.hash=p;window.scrollTo(0,0)}
  function selectClass(c:ClassData){setMenu('');change({current:c.id});toast('已切换到'+c.name)}
  function promptFor(d:DialogType,value=''){setMenu('');setQ(value);show(d)}
  const onOpen=(t:Task)=>{select(t.id);show('task')}
  const actions=(t:Task)=>{select(t.id);show('actions')}
  const setStatus=(t:Task)=>{const status=t.status==='已完成'?'待复核':'已完成';update({tasks:data.tasks.map(x=>x.id===t.id?{...x,status}:x)});show(null);toast('任务已标记为'+status)}
  const props:DeskProps={data,page,teacher:desk.teacher,subject:desk.subject,aiReady,toast,go,update,
    addTask:t=>{const created={id:uid(),createdAt:Date.now(),...t};alter(c=>({...c,tasks:[created,...c.tasks]}))},
    ai:(prompt,json)=>chat(desk.model,prompt,json)}
  const link=(p:Page)=>{const [name,Icon]=pages[p];return <button key={p} title={name} onClick={()=>go(p)} aria-current={page===p?'page':undefined} className="navItem"><Icon/><span>{name}</span></button>}
  const match=(str:string)=>str.toLowerCase().includes(q.trim().toLowerCase())
  const dt=()=>data.tasks.filter(t=>match(t.title)).slice(0,10)
  const students=()=>data.students.filter(t=>q.trim()&&match(t.number+' '+t.name)).slice(0,8)
  const searchTools=()=>allTools.filter(p=>match(pages[p][0]))
  const close=()=>show(null)
  async function exportMaterial(t:Task){
    setBusy(true)
    try{
      if(t.deck) await saveDeck(t.deck.topic,t.deck.meta,t.deck.parts,t.deck.cards)
      if(t.worksheet) printText(t.title,'姓名 __________　学号 __________\n\n'+t.worksheet)
      if(t.results) (await import('../features/assessment')).saveText(t.title+'-成绩.csv',t.results,true)
    }catch{show(null);toast('导出失败，请重试')}
    finally{setBusy(false)}
  }
  const toggleMenu=(s:string)=>setMenu(menu===s?'':s)
  return <div className={'shell '+(fold?'fold ':'')+(drawer?'drawer':'')}>
    {drawer&&<button aria-label="收起导航" className="navMask" onClick={()=>setDrawer(false)}/>}
    <aside className="sidebar">
      <button className="brand" onClick={()=>go('home')} aria-label="知序教师工作台"><img width="37" height="37" src="/favicon.svg" alt=""/><b>知序</b><span>教师工作台</span></button>
      <div className="navContent">{nav.map(([label,items])=><nav key={label} aria-label={label||'首页'}>{label&&<small>{label}</small>}{items.map(link)}</nav>)}</div>
      <div className="sidebarFoot">
        {link('settings')}
        <button className="modelPill" title="大模型设置" onClick={()=>go('settings')}><Sparkles size={19}/><span>{aiReady?modelName(desk.model):'本地模式'}</span><i className={aiReady?'live':''}/></button>
      </div>
    </aside>
    <div className="content">
      <header className="top">
        <div className="leftHead">
          <button className="iconBtn hideSmall" aria-label={fold?'展开导航':'折叠导航'} onClick={()=>setFold(!fold)}><PanelLeft size={20}/></button>
          <button className="iconBtn showSmall" aria-label="打开导航" onClick={()=>setDrawer(true)}><Menu size={21}/></button>
          <span className="vline"/><b>{pages[page][0]}</b>
        </div>
        <div className="rightHead">
          <div className="popWrap">
            <button aria-expanded={menu==='classes'} className="classSelect" onClick={()=>toggleMenu('classes')}><GraduationCap size={20}/><span>{data.name}</span>{data.id==='demo'&&<small className="demoTag">示例</small>}<ChevronDown size={15}/></button>
            {menu==='classes'&&<div className="pop classPop"><div className="popLabel">切换班级</div>{desk.classes.map(c=><button key={c.id} onClick={()=>selectClass(c)}>{c.name}{c.id==='demo'&&<small>示例</small>}{data.id===c.id&&<Check size={16}/>}</button>)}<hr/><button onClick={()=>promptFor('create')}><Plus size={17}/>新建班级</button><button onClick={()=>promptFor('rename',data.name)}><Pencil size={16}/>重命名当前班级</button></div>}
          </div>
          <span className="vline"/>
          <button className="iconBtn" title="搜索  ⌘ K" aria-label="搜索" onClick={()=>promptFor('search')}><Search size={20}/></button>
          <button className="iconBtn notif" title="待办提醒" aria-label="待办提醒" onClick={()=>promptFor('notices')}><Bell size={20}/>{reviews.length>0&&<i/>}</button>
          <div className="popWrap">
            <button className="profile" aria-label="个人菜单" onClick={()=>toggleMenu('profile')}><Avatar/><span>{desk.teacher}</span><ChevronDown size={15}/></button>
            {menu==='profile'&&<div className="pop"><div className="popLabel">{desk.teacher} · {desk.subject}</div><button onClick={()=>go('settings')}><Settings size={17}/>个人与模型设置</button><button onClick={()=>go('history')}><FileClock size={17}/>历史记录</button></div>}
          </div>
        </div>
      </header>
      <main key={data.id+page}>
        {offline&&<div role="alert" className="offline">浏览器存储不可用，离开前请在系统设置中导出备份。</div>}
        <Suspense fallback={<p className="muted">正在打开…</p>}>
          {page==='home'?<Dashboard data={data} desk={desk} now={now} go={go} onOpen={onOpen} menu={actions} pending={()=>go('history','待复核')} customize={()=>{choose(desk.shortcuts);show('custom')}}/>:
          page==='history'?<HistoryPage key={filter} data={data} now={now} onOpen={onOpen} menu={actions} filter={filter}/>:
          page==='settings'?<Preferences desk={desk} change={change} aiReady={aiReady} toast={toast} askRestore={r=>{setRestore(r);show('restore')}}/>:
          page==='paper'||page==='grade'?<Assess {...props}/>:page==='schedule'||page==='students'?<Classes key={filter} {...props} searchNumber={filter}/>:<Learning {...props}/>}
        </Suspense>
      </main>
    </div>
    {(dialog==='create'||dialog==='rename')&&<Modal title={dialog==='create'?'新建班级':'重命名班级'} close={close}><form className="pageStack" onSubmit={e=>{
      e.preventDefault()
      if(!q.trim()||desk.classes.some(c=>c.name===q.trim()&&(dialog==='create'||c.id!==data.id)))return
      if(dialog==='create'){const c=emptyClass(q.trim());change({classes:[...desk.classes,c],current:c.id});go('students')}
      else update({name:q.trim()})
      close();toast(dialog==='create'?'班级已创建，可以导入学生名单了':'班级已重命名')
    }}>
      <label className="field">班级名称<input autoFocus value={q} onChange={e=>setQ(e.target.value)} maxLength={24} placeholder="例如，九年级（2）班"/></label>
      {dialog==='create'&&<p className="hint">新班级拥有独立的学生名单、课表和任务记录。示例班级仍可在顶部切换查看。</p>}
      {desk.classes.some(c=>c.name===q.trim()&&(dialog==='create'||c.id!==data.id))?<p className="errorNote">此班级名称已存在</p>:<button className="btn primary" disabled={!q.trim()}>{dialog==='create'?'创建班级':'保存'}</button>}
    </form></Modal>}
    {dialog==='custom'&&<Modal title="自定义快捷入口" close={close}>
      <p className="hint">按选择顺序排列，请选 6 项（{tools.length}/6）</p><div className="chooseList">{allTools.map(p=>
      <button key={p} disabled={!tools.includes(p)&&tools.length===6} onClick={()=>choose(tools.includes(p)?tools.filter(t=>t!==p):[...tools,p])}><Mini page={p}/>{pages[p][0]}{tools.includes(p)&&<b>{tools.indexOf(p)+1}</b>}</button>)}</div>
      <div className="dialogActions"><button className="btn" onClick={()=>choose(allTools.slice(0,6))}>恢复默认</button><button className="btn primary" disabled={tools.length!==6} onClick={()=>{change({shortcuts:tools});close()}}>保存</button></div>
    </Modal>}
    {dialog==='search'&&<Modal title="搜索工作台" close={close} wide><input type="search" autoFocus aria-label="搜索" placeholder="搜索工具、任务或当前班级学生" value={q} onChange={e=>setQ(e.target.value)}/><div className="searchList">
      {searchTools().map(p=><button key={p} onClick={()=>go(p)}><Mini page={p}/>{pages[p][0]}<ChevronRight/></button>)}
      {students().map(s=><button key={s.id} onClick={()=>{go('students',s.number)}}><Mini page="students"/>{s.number} {s.name}<ChevronRight/></button>)}
      {dt().map(t=><button key={t.id} onClick={()=>onOpen(t)}><Mini page={t.page}/>{t.title}<ChevronRight/></button>)}
      {!dt().length&&!searchTools().length&&!students().length&&<p className="void">没有匹配的内容</p>}
    </div></Modal>}
    {dialog==='notices'&&<Modal title="待办提醒" close={close}><div className="searchList">
      {reviews.map(t=><button key={t.id} onClick={()=>onOpen(t)}><Mini page={t.page}/>{t.title}<Status task={t}/></button>)}
      {data.mistakes.some(m=>!m.mastered)&&<button onClick={()=>go('mistakes')}><Mini page="mistakes"/>{data.mistakes.filter(m=>!m.mastered).length} 道错题待巩固<ChevronRight/></button>}
      {!reviews.length&&data.mistakes.every(m=>m.mastered)&&<p className="void">已处理所有待办</p>}
    </div></Modal>}
    {task&&dialog==='task'&&<Modal title={task.title} close={close} wide><div className="taskMeta">{pages[task.page][0]} · {timeLabel(task.createdAt,now)}<Status task={task}/></div>
      <div className="taskBody">{task.text}</div>
      <div className="dialogActions">{(task.deck||task.worksheet||task.results)&&<button className="btn" disabled={busy} onClick={()=>exportMaterial(task)}>{busy?'准备中…':task.deck?'导出 PPT':task.worksheet?'打印无答案练习':'导出成绩表'}</button>}<button className="btn" onClick={()=>saveText(task.title,task.title+'\n\n'+task.text)}><Download/>导出记录</button><button className="btn primary" onClick={()=>setStatus(task)}><CheckCheck/>{task.status==='已完成'?'重新复核':'确认完成'}</button></div></Modal>}
    {task&&dialog==='actions'&&<Modal title={task.title} close={close}><div className="searchList"><button onClick={()=>onOpen(task)}><FileClock/>查看详情</button><button onClick={()=>setStatus(task)}><CheckCheck/>{task.status==='已完成'?'重新复核':'确认完成'}</button>
      <button onClick={()=>saveText(task.title,task.text)}><Download/>导出记录</button><button className="errorNote" onClick={()=>show('remove')}><Trash2/>删除记录</button></div></Modal>}
    {task&&dialog==='remove'&&<Modal title="删除任务记录？" close={close}><p>删除「{task.title}」后无法恢复。已收录的错题会保留。</p><div className="dialogActions"><button className="btn" onClick={close}>取消</button><button className="btn danger" onClick={()=>{update({tasks:data.tasks.filter(t=>t.id!==task.id)});close();toast('记录已删除')}}>删除</button></div></Modal>}
    {restore&&dialog==='restore'&&<Modal title="恢复备份？" close={close}><p>备份包含 {restore.classes.length} 个班级。恢复后将覆盖此浏览器内的全部工作台数据。</p><div className="dialogActions"><button className="btn" onClick={close}>取消</button><button className="btn primary" onClick={()=>{setDesk(restore);go('home');toast('已恢复备份')}}>恢复备份</button></div></Modal>}
    {message&&<div role="status" className="toast">{message}</div>}
  </div>
}

function Preferences({desk,change,aiReady,toast,askRestore}:{desk:Workspace;change:(patch:Partial<Workspace>)=>void;aiReady:boolean;toast:(s:string)=>void;askRestore:(r:Workspace)=>void}){
 const [teacher,setTeacher]=useState(desk.teacher),[subject,setSubject]=useState(desk.subject),[checking,setChecking]=useState(false),[test,setTest]=useState('')
 const file=useRef<HTMLInputElement>(null)
 async function testAI(){
   setChecking(true);setTest('')
   try{await chat(desk.model,'简短回复“连接正常”。');setTest('已收到 '+modelName(desk.model)+' 的回复，连接正常。')}
   catch(e){setTest((e as Error).message)}
   finally{setChecking(false)}
 }
 function backup(){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(desk)],{type:'application/json'}));a.download='知序备份-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 return <div className="pageStack preferences">
  <h1>系统设置</h1>
  <form className="panel pageStack" onSubmit={e=>{e.preventDefault();change({teacher:teacher.trim(),subject:subject.trim()});toast('个人资料已更新')}}>
    <h2>教师资料</h2><div className="formRow"><label className="field">显示名称<input value={teacher} onChange={e=>setTeacher(e.target.value)} required maxLength={12}/></label><label className="field">授课学科<input value={subject} onChange={e=>setSubject(e.target.value)} required maxLength={18}/></label></div><button className="btn primary" disabled={!teacher.trim()||!subject.trim()}>保存资料</button>
  </form>
  <section className="panel pageStack"><h2>大模型 API</h2>
    <div className="formRow"><label className="field">模型<select disabled={checking} value={desk.model} onChange={e=>{setTest('');change({model:e.target.value})}}><option value="deepseek-flash">DeepSeek Flash</option><option value="deepseek-v4-pro">DeepSeek V4 Pro</option></select></label>
    <label className="field">接口地址<input value="https://api.deepseek.com/chat/completions" readOnly/></label></div>
    <p className="hint">{aiReady?'服务端已配置密钥。':'未读取到 DEEPSEEK_API_KEY，请在服务端环境变量中配置后重启。'}使用 AI 时，提交的内容会发送给 DeepSeek 并按用量计费。请先去除姓名、联系方式等个人信息，批改结果由教师确认。</p>
    <div className="flexRow"><button className="btn" onClick={testAI} disabled={checking||!aiReady}>{checking?'测试中…':'测试连接'}</button><span role="status">{test}</span></div>
  </section>
  <section className="panel pageStack"><h2>数据与备份</h2>
    <p className="hint">名单、课表、错题和任务保存在当前浏览器中。清理浏览器数据或更换设备前，请导出备份并妥善保管。示例班级使用虚构数据，可从顶部班级菜单新建空白班级。</p>
    <div className="flexRow"><button className="btn" onClick={backup}><Download/>导出备份</button><button className="btn" onClick={()=>file.current?.click()}><Upload/>导入备份</button>
    <input type="file" ref={file} hidden accept=".json" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{askRestore(await parseBackup(await f.text()))}catch{toast('备份文件格式不正确')}}}/></div>
  </section><p className="hint">知序教师工作台　v1.0.1</p>
 </div>
}
