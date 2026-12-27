'use client'

import { useEffect, useRef, useState, useMemo, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Download, FileSpreadsheet, Pencil, Plus, Search, Shuffle, Trash2, Upload, UserPlus, X } from 'lucide-react'
import { uid, type DeskProps, type Lesson, type Student } from './types'
import { arrange, days, downloadCsv, getRules, nextNumber, numberKey, parseText, periods, recognize, studentHeader, studentRow, type Rule } from './classUtils'
import './classes.css'

export default function Classes(props:DeskProps & {searchNumber?:string}) {
  return <div className="zx-class" key={props.page + props.data.id}>
    {props.page==='schedule'?<Schedule {...props}/>:<Students {...props}/>}
  </div>
}

function Dialog({title,close,children,wide=false}:{title:string;close:()=>void;children:ReactNode;wide?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current!; d.showModal(); return ()=>d.close()},[])
  return <dialog ref={ref} className={'zc-dialog'+(wide?' wide':'')} onCancel={e=>{e.preventDefault();close()}} aria-label={title}>
    <div className="zc-row"><h2>{title}</h2><button type="button" aria-label="关闭" className="zc-icon" onClick={close}><X size={20}/></button></div>
    {children}
  </dialog>
}

function Schedule({data,teacher,subject,update,toast}:DeskProps) {
  const {lessons}=data
  const [weekends,setWeekends]=useState(lessons.some(l=>l.day>5))
  const [edit,setEdit]=useState<Lesson|null>(null)
  const [rules,setRules]=useState<Rule[]|null>(null)
  const [preview,setPreview]=useState<Lesson[]|null>(null)
  const [error,setError]=useState('')
  const today=new Date().getDay()||7
  const shown=(preview||lessons).filter(l=>weekends || l.day<=5)
  const count=rules?.reduce((a,r)=>a+r.count,0)??0
  const valid=rules?.every(r=>r.subject.trim()&&Number.isInteger(r.count)&&r.count>=1)
  const remove=()=>lessons.filter(l=>l.id!==edit?.id)
  const patch=(obj:Partial<Lesson>)=>{if(edit) setEdit({...edit,...obj});setError('')}
  const changeRule=(i:number,obj:Partial<Rule>)=>setRules(rules!.map((r,j)=>i===j?{...r,...obj}:r))
  function generate() {
    setPreview([...arrange(rules!,uid), ...lessons.filter(l=>l.day>5)])
    setRules(null)
    window.scrollTo({top:0})
  }
  function save() {
    if(!edit||!edit.subject.trim()) return setError('请输入课程名称。')
    if(edit.start>=edit.end) return setError('结束时间须晚于开始时间。')
    const conflict=remove().find(l=>l.day===edit.day && (l.period<edit.period ? l.end>edit.start : l.start<edit.end))
    if(conflict) return setError('时间与第 '+conflict.period+' 节「'+conflict.subject+'」冲突，请按节次调整。')
    update({lessons:[...remove(),{...edit,id:edit.id||uid(),subject:edit.subject.trim(),teacher:edit.teacher.trim(),room:edit.room.trim()}]})
    setEdit(null)
    toast('已保存课程')
  }
  const openRules=()=>setRules(getRules(preview||lessons,subject,teacher))
  const exportWeek=()=>downloadCsv(data.name+'-每周课表',[
    ['节次',...days.slice(0,lessons.some(l=>l.day>5)?7:5)],
    ...periods.map((_,i)=>['第'+(i+1)+'节',...days.slice(0,lessons.some(l=>l.day>5)?7:5).map((_,d)=>{
      const l=lessons.find(l=>l.period===i+1&&l.day===d+1)
      return l?[l.subject,l.teacher,l.room,l.start+'–'+l.end].filter(Boolean).join(' '):''
    })])
  ])

  return <>
    <div className="zc-row zc-heading"><div><h1>{preview?'预览新课表':'班级课表'}</h1>
      <p className="muted">{data.name} · 每周 {(preview||lessons).length} 节课</p></div>
      <div className="zc-tools">{preview?<>
        <button className="btn" onClick={()=>setPreview(null)}>取消</button>
        <button className="btn" onClick={openRules}>调整方案</button>
        <button className="btn primary" onClick={()=>{update({lessons:preview});setPreview(null);toast('已更新每周课表')}}>应用新课表</button>
      </>:<>
        <button className="btn" onClick={exportWeek} disabled={!lessons.length}><Download size={17}/>导出课表</button>
        <button className="btn primary" onClick={openRules}><Shuffle size={17}/>自动排课</button>
      </>}</div>
    </div>
    <section className="panel">
      <div className="zc-row zc-pre"><span className="muted">{preview?'应用后将替换周一至周五的课程，周末保持不变。':'点击空位添加课程，点击已有课程可修改或删除。'}</span>
        <label><input type="checkbox" checked={weekends} onChange={e=>setWeekends(e.target.checked)}/>显示周末</label>
      </div>
      <div className="zc-scroll"><table className={'zc-week'+(weekends?' all':'')}>
        <thead><tr><th>节次</th>{days.slice(0,weekends?7:5).map((day,d)=><th className={d+1===today?'today':''} key={day}>{day}{d+1===today?' · 今天':''}</th>)}</tr></thead>
        <tbody>{periods.map(([start,end],i)=><tr key={start}>
          <th>第 {i+1} 节<small>{start}–{end}</small></th>
          {days.slice(0,weekends?7:5).map((day,d)=>{
            const l=shown.find(l=>l.day===d+1&&l.period===i+1)
            const info=l?[l.start===start&&l.end===end?'':l.start+'–'+l.end,l.teacher,l.room].filter(Boolean).join(' · '):''
            const color=l?['数学','语文','英语','物理','体育','历史'].indexOf(l.subject):-1
            return <td key={day}><button disabled={!!preview} className={!l?'empty':'zc-color-'+(color>=0?color:l.subject.charCodeAt(0)%6)}
              aria-label={day+'第'+(i+1)+'节 '+(l?.subject||'添加课程')} title={info}
              onClick={()=>{setEdit(l||{id:'',day:d+1,period:i+1,start,end,subject:'',teacher:'',room:''});setError('')}}>
              {l?<>{l.subject}{info&&<small>{info}</small>}</>:<Plus size={18}/>}
            </button></td>
          })}
        </tr>)}</tbody>
      </table></div>
    </section>
    {edit&&<Dialog title={days[edit.day-1]+' · 第 '+edit.period+' 节'} close={()=>setEdit(null)}>
      <form onSubmit={e=>{e.preventDefault();save()}}>
        <label className="field">课程名称<input required autoFocus value={edit.subject} maxLength={30} placeholder="例如 数学" onChange={e=>patch({subject:e.target.value,...(!edit.teacher&&e.target.value===subject?{teacher}:{})})}/></label>
        <div className="zc-half">
          <label className="field">任课教师<input value={edit.teacher} maxLength={30} onChange={e=>patch({teacher:e.target.value})}/></label>
          <label className="field">上课地点<input value={edit.room} maxLength={30} onChange={e=>patch({room:e.target.value})}/></label>
          <label className="field">开始时间<input required type="time" value={edit.start} onChange={e=>patch({start:e.target.value})}/></label>
          <label className="field">结束时间<input required type="time" value={edit.end} onChange={e=>patch({end:e.target.value})}/></label>
        </div>
        {error&&<p role="alert">{error}</p>}
        <div className="zc-foot">{edit.id&&<button type="button" className="btn danger" onClick={()=>{update({lessons:remove()});setEdit(null);toast('已删除课程')}}>删除课程</button>}
          <button className="btn" type="button" onClick={()=>setEdit(null)}>取消</button><button className="btn primary">保存课程</button></div>
      </form>
    </Dialog>}
    {rules&&<Dialog title="自动排课" close={()=>setRules(null)} wide>
      <div className="zc-row"><p className="muted">周一至周五，每天最多 8 节。主课优先排在上午。</p>
        <button className="btn small" onClick={()=>setRules(getRules(lessons,subject,teacher,true))}>使用示例配比</button></div>
      <div className="zc-rule"><span>课程名称</span><span>任课教师</span><span>上课地点</span><span>每周节数</span></div>
      <div className="zc-rules">{rules.map((r,i)=><div className="zc-rule" key={i}>
        <input aria-label="课程名称" maxLength={30} value={r.subject} onChange={e=>changeRule(i,{subject:e.target.value})}/>
        <input aria-label="任课教师" maxLength={30} value={r.teacher} onChange={e=>changeRule(i,{teacher:e.target.value})}/>
        <input aria-label="上课地点" maxLength={30} value={r.room} onChange={e=>changeRule(i,{room:e.target.value})}/>
        <input aria-label="每周节数" type="number" min={1} max={40} value={r.count||''} onChange={e=>changeRule(i,{count:Number(e.target.value)})}/>
        <button className="zc-icon" aria-label={'移除'+r.subject} onClick={()=>setRules(rules.filter((_,j)=>j!==i))}><X size={16}/></button>
      </div>)}</div>
      <div className="zc-row"><button className="btn small" onClick={e=>{
        const panel=e.currentTarget.parentElement?.previousElementSibling
        setRules([...rules,{subject:'',teacher:'',room:'',count:1}])
        requestAnimationFrame(()=>panel?.scrollTo(0,panel.scrollHeight))
      }}><Plus size={16}/>添加课程</button><span className={count>40?'zc-warn':''}>合计 {count} / 40 节</span></div>
      {!valid&&<p role="alert">请填写课程名称和正整数节数。</p>}
      {count>40&&<p role="alert">总节数超出上限，请减少 {count-40} 节。</p>}
      <div className="zc-foot"><button className="btn" onClick={()=>setRules(null)}>取消</button>
        <button className="btn primary" disabled={!count||!valid||count>40} onClick={generate}>生成并预览</button></div>
    </Dialog>}
  </>
}

function Students({data,update,toast,searchNumber}:DeskProps & {searchNumber?:string}) {
  const {students}=data
  const [edit,setEdit]=useState<Student|null>(null)
  const [remove,setRemove]=useState<Student|null>(null)
  const affected=remove?data.mistakes.filter(m=>m.studentId===remove.id).length:0
  const [batch,setBatch]=useState(false)
  const [query,setQuery]=useState(searchNumber||'')
  const [page,setPage]=useState(1)
  const [error,setError]=useState('')
  const sorted=[...students].sort((a,b)=>a.number.localeCompare(b.number,'zh',{numeric:true}))
  const results=sorted.filter(s=>studentRow(s).some(v=>v.toLowerCase().includes(query.trim().toLowerCase())))
  const pages=Math.max(Math.ceil(results.length/10),1)
  const index=Math.min(page,pages)
  function patch(obj:Partial<Student>) { if(edit) setEdit({...edit,...obj});setError('') }
  function save() {
    if(!edit) return
    const row={...edit,id:edit.id||uid(),name:edit.name.trim(),number:edit.number.trim(),group:edit.group?.trim(),note:edit.note?.trim()}
    if (!row.name || !row.number) return setError('请填写姓名和学号。')
    if(students.some(s=>s.id!==row.id&&numberKey(s.number)===numberKey(row.number))) return setError('班内已有相同学号，请更换学号。')
    const next=[...students.filter(s=>s.id!==row.id),row].sort((a,b)=>a.number.localeCompare(b.number,'zh',{numeric:true}))
    update({students:next})
    setQuery('')
    setPage(Math.floor(next.indexOf(row)/10)+1)
    setEdit(null)
    toast(edit.id?'已更新学生信息':'已登记 '+row.name)
  }
  return <>
    <div className="zc-row zc-heading">
      <div><h1>学生管理</h1><p className="muted">{data.name} · 共 {students.length} 名学生</p></div>
      <div className="zc-tools">
        <button className="btn" disabled={!students.length} onClick={()=>downloadCsv(data.name+'-学生名单',[studentHeader,...sorted.map(studentRow)])}><Download size={17}/>导出名单</button>
        <button className="btn" onClick={()=>setBatch(true)}><Upload size={17}/>批量导入</button>
        <button className="btn primary" onClick={()=>{setError('');setEdit({id:'',name:'',number:nextNumber(new Set(students.map(s=>numberKey(s.number))))})}}><UserPlus size={17}/>添加学生</button>
      </div>
    </div>
    <section className="panel">
      <div className="zc-row zc-pre"><h2>学生名单</h2><label className="zc-search"><Search size={17}/><input type="search" placeholder="搜索姓名、学号或小组" aria-label="搜索学生" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label></div>
      <div className="zc-scroll">
        <table className="zc-roster"><thead><tr>{[...studentHeader,'操作'].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{results.slice((index-1)*10,index*10).map((s,i)=><tr key={s.id}>
            <td>{s.number}</td><td><div className="zc-person"><b className={'zc-color-'+i%6}>{s.name.slice(0,1)}</b>{s.name}</div></td>
            <td>{s.gender||'—'}</td><td>{s.group||'—'}</td><td>{s.note||'—'}</td>
            <td><button className="zc-icon" title="编辑" aria-label={'编辑'+s.name} onClick={()=>{setEdit(s);setError('')}}><Pencil size={16}/></button>
              <button className="zc-icon delete" title="删除" aria-label={'删除'+s.name} onClick={()=>setRemove(s)}><Trash2 size={16}/></button></td>
          </tr>)}</tbody>
        </table>
      </div>
      {!results.length?<p className="zc-blank muted">{query?'未找到匹配的学生，请尝试其他关键词。':'当前班级还没有学生，可添加一名学生或批量导入名单。'}</p>:
        <div className="zc-row zc-bottom"><span className="muted">显示 {(index-1)*10+1}–{Math.min(index*10,results.length)} 人，共 {results.length} 人</span>
          <div className="zc-tools"><button className="zc-icon" aria-label="上一页" disabled={index<=1} onClick={()=>setPage(index-1)}><ChevronLeft size={18}/></button>
            {index} / {pages}<button className="zc-icon" aria-label="下一页" disabled={index>=pages} onClick={()=>setPage(index+1)}><ChevronRight size={18}/></button></div></div>}
    </section>
    {remove&&<Dialog title="删除学生" close={()=>setRemove(null)}>
      <p>确定从{data.name}删除 {remove.name}（{remove.number}）吗？{affected>0&&'关联的 '+affected+' 道错题将保留为班级错题。'}此操作无法撤销。</p>
      <div className="zc-foot"><button className="btn" onClick={()=>setRemove(null)}>取消</button><button className="btn danger" onClick={()=>{
        update({students:students.filter(s=>s.id!==remove.id),mistakes:data.mistakes.map(m=>m.studentId===remove.id?{...m,studentId:''}:m)})
        setRemove(null);toast('已删除学生')
      }}>确认删除</button></div>
    </Dialog>}
    {edit&&<Dialog title={edit.id?'编辑学生信息':'添加学生'} close={()=>setEdit(null)}>
      <form onSubmit={e=>{e.preventDefault();save()}}>
        <div className="zc-half">
          <label className="field">姓名<input autoFocus required placeholder="学生姓名" maxLength={40} value={edit.name} onChange={e=>patch({name:e.target.value})}/></label>
          <label className="field">学号<input required maxLength={32} value={edit.number} onChange={e=>patch({number:e.target.value})}/></label>
          <label className="field">性别<select value={edit.gender||''} onChange={e=>patch({gender:e.target.value})}>
            <option value="">未填写</option><option>男</option><option>女</option>
            {edit.gender&&!['男','女'].includes(edit.gender)&&<option>{edit.gender}</option>}
          </select></label>
          <label className="field">小组<input maxLength={32} value={edit.group||''} placeholder="如 第一组" onChange={e=>patch({group:e.target.value})}/></label>
        </div>
        <label className="field">备注<textarea rows={3} maxLength={300} placeholder="可选" value={edit.note||''} onChange={e=>patch({note:e.target.value})}/></label>
        {error&&<p role="alert">{error}</p>}
        <div className="zc-foot"><button type="button" className="btn" onClick={()=>setEdit(null)}>取消</button><button className="btn primary">保存</button></div>
      </form>
    </Dialog>}
    {batch&&<Importer students={students} close={()=>setBatch(false)} onSave={rows=>{
      update({students:[...students,...rows]});setQuery('');setPage(1);setBatch(false);toast('已登记 '+rows.length+' 名学生')
    }}/>}
  </>
}

function Importer({students,close,onSave}:{students:Student[];close:()=>void;onSave:(students:Student[])=>void}) {
  const [text,setText]=useState('')
  const [sheet,setSheet]=useState<unknown[][]|null>(null)
  const [fileName,setFileName]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const fileInput=useRef<HTMLInputElement>(null)
  const {rows,problem}=useMemo(()=>{
    try {return {rows:recognize(sheet??parseText(text),students),problem:''}}
    catch(e){return {rows:[],problem:(e as Error).message}}
  },[sheet,text,students])
  const valid=rows.filter(r=>!r.reason)
  async function load(file:File) {
    setBusy(true);setError('');setSheet(null);setText('');setFileName('')
    try {
      if(file.size>3*1024*1024) throw Error('文件不能超过 3 MB。')
      let values:unknown[][]
      if(/\.xlsx$/i.test(file.name)) {
        const read=(await import('read-excel-file')).default
        values=await read(file)
      } else if(/\.(csv|tsv|txt)$/i.test(file.name)){
        const buf=await file.arrayBuffer()
        let s=new TextDecoder().decode(buf)
        if(s.includes('\uFFFD')) s=new TextDecoder('gb18030').decode(buf)
        values=parseText(s)
      } else throw Error('请使用 .xlsx、.csv 或文本文件。')
      if(!values.length) throw Error('文件中没有找到学生信息。')
      setFileName(file.name);setSheet(values)
    } catch(e) {setError(e instanceof Error && /[\u4e00-\u9fa5]/.test(e.message)?e.message:'文件读取失败，请确认格式或改为粘贴名单。')}
    finally {setBusy(false)}
  }
  return <Dialog title="批量导入学生" close={close} wide>
    <div className="zc-row"><p className="muted">支持 Excel（.xlsx）首张表格、CSV 和文本文件。</p>
      <button className="btn small" onClick={()=>downloadCsv('学生导入模板',[studentHeader])}><Download size={15}/>下载模板</button></div>
    <input type="file" hidden ref={fileInput} accept=".xlsx,.csv,.tsv,.txt" onChange={e=>{const f=e.target.files?.[0];if(f) void load(f);e.target.value=''}}/>
    <button className="zc-upload" disabled={busy} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&e.dataTransfer.files[0]) void load(e.dataTransfer.files[0])}} onClick={()=>fileInput.current?.click()}>
      <FileSpreadsheet size={22}/>{busy?'正在读取…':fileName||'点击选择或拖入名单文件（最多 3 MB）'}
    </button>
    {!sheet?<label className="field">或粘贴名单，每人一行
      <textarea value={text} maxLength={350000} rows={3} disabled={busy} onChange={e=>{setText(e.target.value);setError('')}} placeholder={'学号，姓名，性别，小组，备注\n01，示例学生01，男，第一组，'}/></label>
      :<button className="btn small" onClick={()=>{setSheet(null);setFileName('')}}>移除文件</button>}
    <p className="muted">只填姓名也可自动分配学号。同名学生请注明学号。重复学号会跳过，已有信息不会被覆盖。</p>
    {(error||problem)&&<p role="alert">{error||problem}</p>}
    {!!rows.length&&<>
      <b>待导入 {valid.length} 人 · 跳过 {rows.length-valid.length} 人</b>
      <div className="zc-scroll zc-preview"><table className="zc-roster">
        <thead><tr>{[...studentHeader,'状态'].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{rows.map(({student,reason},i)=><tr key={i}>{studentRow(student).map((v,j)=><td key={j}>{v||'—'}</td>)}
          <td className={reason?'zc-warn':''}>{reason||'可导入'}</td></tr>)}</tbody>
      </table></div>
    </>}
    {sheet&&!rows.length&&!problem&&<p role="alert">表格中没有学生数据。</p>}
    <div className="zc-foot"><button className="btn" onClick={close}>取消</button>
      <button className="btn primary" disabled={busy||!valid.length} onClick={()=>onSave(valid.map(({student})=>({...student,id:uid()})))}>确认导入{valid.length?' '+valid.length+' 人':''}</button></div>
  </Dialog>
}
