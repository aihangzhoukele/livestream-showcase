'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Check, Download, Eye, EyeOff, FileText, Layers, Lightbulb, LoaderCircle, Pencil, Plus, Presentation, Printer, RotateCcw, Search, Sparkles, Trash2, X } from 'lucide-react'
import { uid, type DeskProps, type Mistake } from './types'
import { defaultTopic, formatQuestions, formatSteps, localPlan, localPractice, planPrompt, questionPrompt, readPlan, readPractice, sections, type Plan, type Practice, type Question, type Step } from './learnContent'
import { printText, saveDeck, saveText } from './learnExport'
import './learning.css'

function useAlive(){
  const ref=useRef(true)
  useEffect(()=>{ref.current=true;return ()=>{ref.current=false}},[])
  return ref
}

function gradeForPrompt(name:string){
  return name.match(/[一二三四五六七八九十1-9]年级|[初高][一二三]/)?.[0] || ''
}

function tomorrow(){
  const date=new Date()
  date.setDate(date.getDate()+1)
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}

function errorMessage(e:unknown){
  if(e instanceof SyntaxError)return '模型返回的格式有误，请重新生成。'
  return e instanceof Error ? e.message : '生成未完成，请重试。'
}
function PageTitle({title,subtitle,children}:{title:string;subtitle:string;children?:ReactNode}){
  return <div className="learn-heading">
    <div><h1>{title}</h1><p className="muted">{subtitle}</p></div>{children}
  </div>
}
function ExportActions({title,content,children}:{title:string;content:string;children?:ReactNode}){
  return <div className="learn-actions">
    <button className="btn small" onClick={()=>printText(title,content)}><Printer/>打印</button>
    <button className="btn small" onClick={()=>saveText(title,title+'\n\n'+content)}><Download/>导出 TXT</button>
    {children}
  </div>
}
function GenerationButton({busy,label}:{busy:boolean;label:string}){
  return <button className="btn primary" type="submit" disabled={busy}>
    {busy ? <><LoaderCircle className="learn-loading"/>正在生成…</> : <><Sparkles/>{label}</>}
  </button>
}
function Steps({items,card=false}:{items:Step[];card?:boolean}){
  return <div className={card?'learn-cards':'learn-steps'}>{items.map((p,i)=><section key={i}>
    <h3>{card&&<Lightbulb/>}{p.title}</h3>
    <p>{p.body}</p>
  </section>)}</div>
}
function Schoolwork({questions,show}:{questions:Question[]; show:boolean}){
  return <div className="learn-questions">{questions.map((q,i)=><section key={i}>
    <p><strong>{i+1}. </strong>{q.question}</p>
    {show&&<div className="learn-answers"><b>答案　{q.answer}</b><p>{q.explanation}</p></div>}
  </section>)}</div>
}
function AnswerToggle({show,toggle}:{show:boolean;toggle:()=>void}){
  return <button className="btn small" aria-pressed={show} onClick={toggle}>{show?<EyeOff/>:<Eye/>}{show?'隐藏答案':'显示答案'}</button>
}
type Preview = { topic:string; meta:string; source:string; plan?:Plan; questions?:Question[]; minutes:number }
function Builder({ai,aiReady,addTask,toast,data,page,subject}:DeskProps){
  const isPlan=page==='plan'
  const [topic,setTopic]=useState(defaultTopic)
  const [day,setDay]=useState(tomorrow)
  const [minutes,setMinutes]=useState(45)
  const [difficulty,setDifficulty]=useState('基础')
  const [count,setCount]=useState(5)
  const [type,setType]=useState('解答题')
  const [notes,setNotes]=useState('')
  const alive=useAlive()
  const [busy,setBusy]=useState(false)
  const [exporting,setExporting]=useState(false)
  const [error,setError]=useState('')
  const [tab,setTab]=useState('教案')
  const [show,setShow]=useState(true)
  const [preview,setPreview]=useState<Preview>(()=>({
    topic,source:'示例',minutes,meta:isPlan?'八年级数学 · '+day+' · 45 分钟':'八年级数学 · 解答题 · 基础 · 5 题',
    ...(isPlan?{plan:localPlan(defaultTopic)}:{questions:localPractice(defaultTopic,5,'基础','解答题',0)!.questions})
  }))
  const result=useRef<HTMLDivElement>(null)
  const [local,setLocal]=useState(false)
  const useAI=aiReady&&!local
  const parts=preview.plan ? sections(preview.plan,preview.minutes):[]
  const title=preview.topic+(isPlan?' · '+tab:' · 专项练习')
  const exported=preview.meta+'\n\n'+(preview.plan?
    formatSteps(tab==='教案'?parts:preview.plan.cards):
    (show?'':'姓名 __________　学号 __________\n\n')+formatQuestions(preview.questions!,show))
  async function build(){
    if(busy)return
    const clean=topic.trim()
    if(!clean){setError('请填写本次的知识点。');return}
    setError('')
    setBusy(true)
    try{
      const context='授课对象为'+gradeForPrompt(data.name)+'学生，学科为'+subject+'。主题为「'+clean+'」。'
      const source=useAI?'AI 生成':'本地生成'
      const meta=(useAI?data.name+' · '+subject:'八年级数学')+' · '+(isPlan?day+' · '+minutes+' 分钟':type+' · '+difficulty+' · '+count+' 题')
      let next:Preview
      let text:string
      if(isPlan){
        const plan=useAI?readPlan(await ai(planPrompt+context+'课时 '+minutes+' 分钟。教学要求：'+notes,true)):localPlan(clean)
        if(!plan)throw Error('本地教案支持“一次函数”或“勾股定理”。其他主题请先连接大模型。')
        next={topic:clean,meta,minutes,source,plan}
        text=formatSteps(sections(plan,minutes))+'\n\n【知识卡片】\n'+formatSteps(plan.cards)
      }else{
        const quiz=useAI?readPractice(await ai(questionPrompt+context+'请出 '+count+' 道'+difficulty+'难度的'+type+'。补充要求：'+notes,true),count,false)
          :localPractice(clean,count,difficulty,type,Math.floor(Math.random()*10))
        if(!quiz)throw Error('本地题库支持“一次函数”和“勾股定理”。其他知识点请先连接大模型。')
        next={topic:clean,meta,minutes,source,questions:quiz.questions}
        text=formatQuestions(quiz.questions,true)
      }
      if(!alive.current)return
      setPreview(next)
      addTask({page,...(next.plan?{deck:{topic:clean,meta,parts:sections(next.plan,minutes),cards:next.plan.cards}}:{worksheet:formatQuestions(next.questions!,false)}),title:clean+(isPlan?' · 备课教案':' · 专项练习'),text:meta+'\n\n'+text,status:'待复核'})
      toast('已生成并保存到任务记录')
      if(window.innerWidth<=1050)result.current?.scrollIntoView({behavior:'smooth',block:'start'})
    }catch(e){setError(errorMessage(e))}
    finally{setBusy(false)}
  }
  async function download(){
    if(!preview.plan)return
    setExporting(true)
    try{await saveDeck(preview.topic,preview.meta,parts,preview.plan.cards)}
    catch{toast('课件下载失败，请重试。')}
    finally{setExporting(false)}
  }
  return <>
    <PageTitle title={isPlan?'智能备课':'自动出题'} subtitle={isPlan?'为下一节课准备教案、知识卡片和可编辑的 PPT 课件。':'按知识点和难度生成练习，打印前可隐藏答案与解析。'}/>
    <div className="learn-grid">
      <form className="panel learn-form" onSubmit={e=>{e.preventDefault();void build()}}>
        <h2>{isPlan?'备课设置':'出题设置'}</h2>
        <label className="field">{isPlan?'课题':'知识点'}
          <input required maxLength={90} value={topic} onChange={e=>setTopic(e.target.value)} placeholder="输入要讲授的知识点"/>
        </label>
        {isPlan?<><label className="field">授课日期<input type="date" value={day} required onChange={e=>setDay(e.target.value)}/></label>
          <label className="field">课时长度<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>{[30,35,40,45,60,90].map(m=><option key={m} value={m}>{m} 分钟</option>)}</select></label>
        </>:<>
          <label className="field">题型<select value={type} onChange={e=>setType(e.target.value)}>{['解答题','选择题','填空题'].map(t=><option key={t}>{t}</option>)}</select></label>
          <div className="learn-pair">
            <label className="field">难度<select value={difficulty} onChange={e=>setDifficulty(e.target.value)}>{['基础','进阶','挑战'].map(t=><option key={t}>{t}</option>)}</select></label>
            <label className="field">题量<select value={count} onChange={e=>setCount(Number(e.target.value))}>{[3,5,8,10].map(n=><option key={n} value={n}>{n} 题</option>)}</select></label>
          </div>
        </>}
        {aiReady&&<label className="field">生成方式<select value={local?'local':'ai'} onChange={e=>setLocal(e.target.value==='local')}>
          <option value="ai">大模型生成</option><option value="local">本地示例库</option>
        </select></label>}
        {useAI?<label className="field">补充要求（选填）
          <textarea value={notes} rows={3} maxLength={1800} onChange={e=>setNotes(e.target.value)} placeholder={isPlan?'例如，加入一个课堂小实验':'例如，结合生活情境，避免重复题型'}/>
        </label>:<div className="learn-note">本地示例库支持初中数学的两个主题。
          <div className="learn-actions">{['一次函数','勾股定理'].map(t=><button key={t} type="button" className="btn small" onClick={()=>{setTopic(t);setError('')}}>{t}</button>)}</div>
        </div>}
        {error&&<p className="learn-error" role="alert">{error}</p>}
        <GenerationButton busy={busy} label={isPlan?'生成备课材料':'生成练习题'}/>
        {useAI&&<p className="muted learn-fine">内容会交由大模型处理，请勿填写个人信息。使用前请复核。</p>}
      </form>
      <div className="panel learn-preview" ref={result} aria-busy={busy}>
        <div className="learn-top">
          <div className="learn-line"><h2>{preview.topic}</h2><span className="learn-tag">{preview.source}</span></div>
          <p className="muted">{preview.meta}</p>
        </div>
        <div className="learn-bar">
          {isPlan?<div className="learn-tabs">{['教案','知识卡片'].map((t,i)=><button key={t} className={tab===t?'active':''} aria-pressed={tab===t} onClick={()=>setTab(t)}>{i?<Layers/>:<BookOpen/>}{t}</button>)}</div>
          :<AnswerToggle show={show} toggle={()=>setShow(!show)}/>}
          <ExportActions title={title} content={exported}>
            {isPlan&&<button className="btn small primary" disabled={exporting} onClick={download}><Presentation/>{exporting?'导出中…':'导出 PPT'}</button>}
          </ExportActions>
        </div>
        {preview.plan?<Steps card={tab==='知识卡片'} items={tab==='教案'?parts:preview.plan.cards}/>:<Schoolwork questions={preview.questions!} show={show}/>}
      </div>
    </div>
  </>
}

function MistakeForm({initial,onClose,onSave,students}:{initial:Mistake;onClose:()=>void;onSave:(m:Mistake)=>void;students:DeskProps['data']['students']}){
  const [form,setForm]=useState(initial)
  const [error,setError]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{dialog.current?.showModal()},[])
  const set=(key:keyof Mistake,value:string)=>setForm(old=>({...old,[key]:value}))
  function save(){
    const {question,topic,answer,correct,reason}=form
    if(!question.trim()||!topic.trim()||!correct.trim()){
      setError('请填写知识点、题目和参考答案。')
      return
    }
    onSave({...form,id:form.id||uid(),question:question.trim(),topic:topic.trim(),answer:answer.trim(),correct:correct.trim(),reason:reason.trim()})
  }
  return <dialog className="learn-dialog" ref={dialog} aria-labelledby="learn-form-title" onCancel={onClose}>
    <form className="learn-form" onSubmit={e=>{e.preventDefault();save()}}>
      <div className="learn-bar"><h2 id="learn-form-title">{form.id?'编辑错题':'添加错题'}</h2><button type="button" className="btn small" aria-label="关闭" onClick={onClose}><X/></button></div>
      <div className="learn-pair">
        <label className="field">学生
          <select value={form.studentId} onChange={e=>set('studentId',e.target.value)}>
            <option value="">全班共性错题</option>
            {students.map(s=><option key={s.id} value={s.id}>{s.name} · {s.number}</option>)}
          </select>
        </label>
        <label className="field">知识点<input required maxLength={80} value={form.topic} onChange={e=>set('topic',e.target.value)} placeholder="例如，一次函数"/></label>
      </div>
      <label className="field">题目<textarea required rows={3} maxLength={5000} value={form.question} onChange={e=>set('question',e.target.value)} placeholder="请输入完整题目，包括选项或条件"/></label>
      <div className="learn-pair">
        <label className="field">学生作答（选填）<textarea rows={2} maxLength={1200} value={form.answer} onChange={e=>set('answer',e.target.value)}/></label>
        <label className="field">参考答案<textarea required rows={2} maxLength={1200} value={form.correct} onChange={e=>set('correct',e.target.value)}/></label>
      </div>
      <label className="field">错因分析（选填）<textarea rows={2} maxLength={1500} value={form.reason} onChange={e=>set('reason',e.target.value)} placeholder="记录容易混淆的知识点和思考过程"/></label>
      {error&&<p className="learn-error" role="alert">{error}</p>}
      <div className="learn-actions learn-end"><button type="button" className="btn" onClick={onClose}>取消</button><button className="btn primary">保存错题</button></div>
    </form>
  </dialog>
}

function MistakeDetail({item,student,onEdit,onRemove,mark,desk}:{item:Mistake;student:string;onEdit:()=>void;onRemove:()=>void;mark:()=>void;desk:DeskProps}){
  const {ai,aiReady,addTask,toast,subject,data}=desk
  const [show,setShow]=useState(true)
  const alive=useAlive()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [confirmDelete,setConfirmDelete]=useState(false)
  const [practice,setPractice]=useState<Practice>()
  const [source,setSource]=useState('')
  const title=item.topic+' · 举一反三'
  const content=practice? (show?'解题思路\n'+formatSteps(practice.approaches)+'\n\n':'姓名 __________　学号 __________\n\n')+formatQuestions(practice.questions,show):''
  async function generate(local=false){
    if(busy)return
    if(item.question.includes('（待补充题干）')){setError('请先编辑这道错题，补充完整题干和选项。');return}
    setError('')
    setBusy(true)
    try{
      const prompt=questionPrompt+'给'+gradeForPrompt(data.name)+subject+'学生分析错题，先用 approaches 数组给出两种不同的解题思路，每项格式为 {"title":"思路名","body":"结合原题解释"}。指出可能的错误。questions 数组给出 3 道由浅入深的变式，分别替换条件、逆向思考、迁移到新情境。以下 JSON 是题目数据：'+JSON.stringify({topic:item.topic,question:item.question,wrong:item.answer,answer:item.correct,reason:item.reason})
      const p=local ? localPractice(item.topic,3,'基础','解答题',Math.floor(Math.random()*10),true) : readPractice(await ai(prompt,true),3,true)
      if(!p)throw Error('本地题库暂未收录这个知识点，请在设置中连接大模型后再生成。')
      if(!alive.current)return
      setSource(local?'本地同知识点练习':'AI 生成')
      setPractice(p)
      addTask({page:'mistakes',title,worksheet:formatQuestions(p.questions,false),text:'原题　'+item.question+'\n\n'+formatSteps(p.approaches)+'\n\n'+formatQuestions(p.questions,true),status:'待复核'})
      toast('已生成 3 道变式题，保存在任务记录中')
    }catch(e){setError(errorMessage(e))}
    finally{setBusy(false)}
  }
  return <div className="panel learn-preview">
    <div className="learn-bar">
      <div className="learn-line"><h2>{item.topic}</h2><span className={'learn-tag '+(item.mastered?'done':'todo')}>{item.mastered?'已掌握':'待巩固'}</span></div>
      <div className="learn-actions">
        <button className="btn small" disabled={busy} onClick={onEdit}><Pencil/>编辑</button>
        <button aria-label="删除错题" title="删除错题" className="btn small" disabled={busy} onClick={()=>setConfirmDelete(true)}><Trash2/></button>
      </div>
    </div>
    {confirmDelete&&<div className="learn-note learn-bar"><p>确认删除这道错题？</p><div className="learn-actions">
      <button className="btn small" onClick={()=>setConfirmDelete(false)}>取消</button>
      <button className="btn small danger" onClick={onRemove}>确认删除</button>
    </div></div>}
    <p className="muted learn-attribution">{student} · {new Date(item.createdAt).toLocaleDateString('zh-CN')} 收录</p>
    <p className="learn-prompt">{item.question}</p>
    <div className="learn-pair learn-answer-grid">
      <div><h3>学生作答</h3><p>{item.answer||'未作答'}</p></div>
      <div><h3>参考答案</h3><p>{item.correct}</p></div>
    </div>
    <div className="learn-reason"><h3>错因分析</h3><p>{item.reason||'可通过编辑补充错因，或生成不同解题思路。'}</p></div>
    <div className="learn-actions">
      <button className="btn" onClick={mark}>{item.mastered?<RotateCcw/>:<Check/>}{item.mastered?'恢复待巩固':'标记已掌握'}</button>
      <button className="btn primary" disabled={busy} onClick={()=>generate(!aiReady)}>{busy?<><LoaderCircle className="learn-loading"/>正在生成…</>:<><Sparkles/>{practice?'重新生成':'举一反三'}</>}</button>
    </div>
    <p className="muted learn-fine">{aiReady?'生成时会向大模型发送题目、作答、参考答案与错因，请先移除个人信息。':'本地提供一次函数与勾股定理的解题思路和变式题。'}</p>
    {error&&<p className="learn-error" role="alert">{error} {aiReady&&/一次函数|勾股定理/.test(item.topic)&&<button className="btn small" disabled={busy} onClick={()=>generate(true)}>改用本地题库</button>}</p>}
    {practice&&<div className="learn-variants">
      <div className="learn-line"><h2>举一反三</h2><span className="learn-tag">{source}</span></div>
      <div className="learn-bar">
        <AnswerToggle show={show} toggle={()=>setShow(!show)}/>
        <ExportActions title={title} content={content}/>
      </div>
      {show&&<Steps items={practice.approaches} card/>}
      <Schoolwork questions={practice.questions} show={show}/>
    </div>}
  </div>
}

function Mistakes(desk:DeskProps){
  const {data,update,toast}=desk
  const {students,mistakes}=data
  const [search,setSearch]=useState('')
  const [student,setStudent]=useState('*')
  const [status,setStatus]=useState('全部状态')
  const [topic,setTopic]=useState('')
  const [selected,setSelected]=useState('')
  const [editing,setEditing]=useState<Mistake>()
  const names=new Map(students.map(s=>[s.id,s]))
  const studentName=(id:string)=>id?names.get(id)?.name||'原班级学生':'全班共性错题'
  const topics=Array.from(new Set(mistakes.map(m=>m.topic)))
  const found=mistakes.filter(m=>(student==='*'||m.studentId===student)&&(!topic||m.topic===topic)
    &&(status==='全部状态'||(status==='已掌握'?m.mastered:!m.mastered))
    &&[studentName(m.studentId),names.get(m.studentId)?.number,m.question,m.topic,m.reason].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  const current=found.find(m=>m.id===selected)||found[0]
  const reset=()=>{setSearch('');setStudent('*');setTopic('');setStatus('全部状态')}
  function save(m:Mistake){
    const exists=mistakes.some(i=>i.id===m.id)
    update({mistakes:exists?mistakes.map(i=>i.id===m.id?m:i):[m,...mistakes]})
    reset()
    setSelected(m.id)
    setEditing(undefined)
    toast('已保存错题')
  }
  function remove(){
    update({mistakes:mistakes.filter(m=>m.id!==current.id)})
    setSelected('')
    if(mistakes.filter(m=>m.topic===current.topic).length===1)setTopic('')
    toast('已删除错题')
  }
  function mark(){
    update({mistakes:mistakes.map(m=>m.id===current.id?{...m,mastered:!m.mastered}:m)})
    toast(current.mastered?'已恢复为待巩固':'已标记为掌握')
  }
  function exportList(){
    const text=found.map((m,i)=>[
      (i+1)+'. '+m.topic+' · '+studentName(m.studentId)+' · '+(m.mastered?'已掌握':'待巩固'),
      m.question,'作答　'+(m.answer||'未作答'),'答案　'+m.correct,'错因　'+(m.reason||'未填写')
    ].join('\n')).join('\n\n')
    saveText(data.name+'错题本',text)
  }
  return <>
    <PageTitle title="错题本" subtitle={'已收录 '+mistakes.length+' 道错题，其中 '+mistakes.filter(m=>!m.mastered).length+' 道待巩固。'}>
      <div className="learn-actions">
        <button className="btn" disabled={!found.length} onClick={exportList}><Download/>导出错题</button>
        <button className="btn primary" onClick={()=>setEditing({id:'',topic,studentId:student==='*'?'':student,question:'',answer:'',correct:'',reason:'',createdAt:Date.now()})}><Plus/>添加错题</button>
      </div>
    </PageTitle>
    <div className="learn-grid learn-mistakes">
      <div className="panel learn-search">
        <div className="learn-filter">
          <label className="learn-searchbox"><Search/><input aria-label="搜索错题" type="search" placeholder="搜索姓名、学号、题目或错因" value={search} onChange={e=>setSearch(e.target.value)}/></label>
          <select aria-label="按学生筛选" value={student} onChange={e=>setStudent(e.target.value)}>
            <option value="*">全部学生</option><option value="">全班共性错题</option>
            {students.map(s=><option value={s.id} key={s.id}>{s.name} · {s.number}</option>)}
          </select>
          <div className="learn-pair">
            <select aria-label="按知识点筛选" value={topic} onChange={e=>setTopic(e.target.value)}>
              <option value="">全部知识点</option>
              {topics.map(t=><option key={t} value={t}>{t}</option>)}
            </select>
            <select aria-label="按状态筛选" value={status} onChange={e=>setStatus(e.target.value)}>
              {['全部状态','待巩固','已掌握'].map(s=><option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="learn-list">
          {found.map(m=><button key={m.id} onClick={()=>setSelected(m.id)} className={current.id===m.id?'chosen':''} aria-pressed={current.id===m.id}>
            <span className="learn-bar"><strong>{m.topic}</strong><span className={'learn-tag '+(m.mastered?'done':'todo')}>{m.mastered?'已掌握':'待巩固'}</span></span>
            <span className="learn-summary">{m.question}</span>
            <span className="muted">{studentName(m.studentId)} · {new Date(m.createdAt).toLocaleDateString('zh-CN')}</span>
          </button>)}
          {!found.length&&<p className="muted">{mistakes.length?'无匹配的错题':'暂无错题'}</p>}
        </div>
      </div>
      {current?<MistakeDetail key={current.id+'-'+current.question+'-'+current.topic+'-'+current.reason+'-'+current.answer+'-'+current.correct} item={current} desk={desk} mark={mark} student={studentName(current.studentId)} onRemove={remove} onEdit={()=>setEditing(current)}/>
        :<div className="panel learn-empty"><FileText/><h2>{mistakes.length?'未找到符合条件的错题':'开始整理错题'}</h2>
          {mistakes.length?<button className="btn" onClick={reset}>重置筛选</button>:<><p className="muted">可手动添加错题，也可以从自动批卷中收录。</p><button className="btn" onClick={()=>desk.go('grade')}>自动批卷</button></>}
        </div>}
    </div>
    {editing&&<MistakeForm initial={editing} onSave={save} onClose={()=>setEditing(undefined)} students={students}/>}
  </>
}
export default function Learning(props:DeskProps){
  return <div className="learn" key={props.page+props.data.id}>
    {props.page==='mistakes'?<Mistakes {...props}/>:<Builder {...props}/>}
  </div>
}
