import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Scissors,Clapperboard,Drama,ImagePlus,Video,ScanLine,Box,FolderOpen,LayoutTemplate,BookOpen,Settings2,ChevronDown,ChevronRight,GitBranch,Upload as ExportIcon,CloudCheck,LoaderCircle,PanelLeft,Check,CircleHelp,FolderClosed,AlertCircle} from 'lucide-react'
import type {Asset,Project,Settings,Shot} from './types'
import {StudioCtx,api,type Route,type Dialog,type Studio} from './common'
import {editMessages,parseEdit,localEdit} from './engine'
import {Editor} from './Editor'
import {Knowledge,Templates} from './Library'
import {Director,Shots} from './Creative'
import {Scene,Generate} from './Generate'
import {MediaLibrary} from './Media'
import {ModelSettings} from './Settings'
import {Versions,Projects,Export,Help} from './Dialogs'
import './style.css'

const groups=[
 ['创作工作台',[['edit','智能剪辑',Scissors],['director','AI 编导',Clapperboard],['drama','短剧创作',Drama]]],
 ['生成工具',[['image','文生图',ImagePlus],['video','图生视频',Video],['shots','镜头设计',ScanLine],['scene','场景三视图',Box]]],
 ['资源管理',[['assets','素材库',FolderOpen],['templates','模板空间',LayoutTemplate],['docs','知识库',BookOpen]]]
] as const
type Step={p:Project,past:Project[],future:Project[]}
function App(){
 const [id,setId]=useState(localStorage.getItem('projectId')||'demo')
 const [step,setStep]=useState<Step>(),[settings,updateSettings]=useState<Settings>(),[useAI,setAI]=useState(false)
 const [route,setPage]=useState<Route>('edit'),[dialog,modal]=useState<Dialog>(''),[compact,toggle]=useState(false)
 const [busy,progress]=useState(''),[msg,say]=useState(''),[error,setError]=useState(''),[saved,status]=useState('已自动保存')
 const [prompt,setPrompt]=useState(''),[imageId,setImageId]=useState('')
 const timer=useRef(0), pending=useRef(Promise.resolve()), current=useRef<Project|null>(null), stored=useRef<Project|null>(null)
 const [revision,bump]=useState(0)
 const notify=(s:string)=>{say(s);clearTimeout(timer.current);timer.current=window.setTimeout(()=>say(''),4000)}
 async function run(label:string,fn:()=>Promise<void>){
   progress(label);try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{progress('')}
 }
 function setSettings(next:Settings){updateSettings(next);setAI(next.hasKey&&!!next.textModel)}
 function load(project:Project,key:string){
   stored.current=project;current.current=project
   setStep({p:project,past:[],future:[]});setId(key);localStorage.setItem('projectId',key)
   setPage('edit');modal('');setImageId('');setPrompt('');status('已自动保存');bump(v=>v+1)
 }
 useEffect(()=>{run('正在打开工作台',async()=>{
   setSettings(await api('/api/settings'))
   const k=(await api<any[]>('/api/projects')).some(o=>o.id===id)?id:'demo'
   load(await api('/api/projects/'+k),k)
 })},[])
 async function save(value=current.current){
   if(!value)return
   const next=pending.current.catch(()=>{}).then(async()=>{
     if(value===stored.current)return
     status('正在保存')
     try{await api('/api/projects/'+id,value,'PUT');stored.current=value;if(value===current.current)status('已自动保存')}
     catch(e){status('保存失败');throw e}
   })
   pending.current=next
   return next
 }
 useEffect(()=>{
   if(!step)return
   current.current=step.p
   save().catch(()=>notify('自动保存失败，请检查本地服务'))
   const unload=(e:BeforeUnloadEvent)=>{if(stored.current!==current.current){e.preventDefault();e.returnValue=true}}
   window.addEventListener('beforeunload',unload)
   return()=>window.removeEventListener('beforeunload',unload)
 },[step])
 const patch=(v:Partial<Project>)=>setStep(s=>s&&({p:{...s.p,...v},past:[...s.past.slice(-59),s.p],future:[]}))
 const undo=()=>setStep(s=>s&&s.past.length?{p:s.past.at(-1)!,past:s.past.slice(0,-1),future:[s.p,...s.future]}:s)
 const redo=()=>setStep(s=>s&&s.future.length?{p:s.future[0],past:[...s.past,s.p],future:s.future.slice(1)}:s)
 const go=(page:Route)=>{if(window.innerWidth<=680)toggle(false);setPage(page);modal('')}
 const overlays=<>{busy&&<div className="busy" role="status"><div><LoaderCircle className="spin" size={21}/>{busy}</div></div>}{msg&&<div className="toast"><Check/>{msg}</div>}{error&&<div className="busy"><section className="modal stack" style={{width:420}}><h2 className="row"><AlertCircle color="#ffa67b"/>操作未完成</h2><div style={{lineHeight:1.8,overflowWrap:'anywhere'}}>{error}</div><button className="btn" onClick={()=>setError('')}>知道了</button></section></div>}</>
 if(!step||!settings)return <>{overlays}<div className="loading"><img src="/mark.svg"/>帧序 <button className="btn" onClick={()=>location.reload()}>重新加载</button></div></>
 const {p}=step
 async function upload(files:File[]){
   const result:Asset[]=[]
   for(const [i,f] of files.entries()){
     progress('正在导入素材 '+(i+1)+' / '+files.length)
     const data=new FormData();data.set('file',f);result.push(await api('/api/upload',data))
   }
   return result
 }
 const switchTo=(key:string)=>run('打开项目',async()=>{await save();load(await api('/api/projects/'+key),key)})
 const restore=(hash:string)=>run('正在恢复版本',async()=>{await save();load(await api('/api/projects/'+id+'/restore',{hash}),id);notify('已恢复，原版本仍保留在 Git 历史中')})
 const edit=(shots?:Shot[])=>run(useAI?'模型正在编排镜头':'正在匹配素材和节奏',async()=>{
    const template=p.templates.find(t=>t.id===p.templateId)||p.templates[0]
    const assets=p.assetIds.map(i=>p.assets.find(a=>a.id===i)).filter(a=>a&&a.kind!=='audio') as Asset[]
    if(!assets.length){modal('selection');return}
    const input={brief:p.brief,template,assets,docs:p.docs,shots}
    const clips=useAI?parseEdit((await api('/api/chat',{messages:editMessages(input)})).text,input):localEdit(input)
    if(!clips.length)throw Error('未匹配到素材，请重新选择')
    await save()
    if(p.clips.length)await api('/api/projects/'+id+'/history',{message:'自动剪辑前 · '+p.name})
    const next={...p,clips,transition:template.transition}
    await save(next)
    setStep(s=>s&&({p:next,past:[...s.past.slice(-59),s.p],future:[]}));status('已自动保存');go('edit');bump(i=>i+1)
    notify((useAI?'AI':'本地规则')+' 已编排 '+clips.length+' 个镜头'+(p.clips.length?'，覆盖前已自动存版':''))
 })
 const ctx:Studio={p,id,patch,route,go,settings,setSettings,run,notify,modal,upload,save,undo,redo,canUndo:!!step.past.length,canRedo:!!step.future.length,edit,switchTo,restore,prompt,setPrompt,imageId,setImageId,useAI,setAI,progress}
 const close=()=>modal('')
 return <StudioCtx.Provider value={ctx}>
 <div className={'app'+(compact?' compact':'')}>
  {compact&&<button aria-label="收起菜单" className="closeRail" onClick={()=>toggle(false)}/>}
  <aside>
   <div className="brand"><img src="/mark.svg" alt=""/><strong>帧序</strong><span>AI</span></div>
   <nav>{groups.map(([title,items])=><section key={title}><h4>{title}</h4>{items.map(([key,label,Icon])=><button title={label} key={key} onClick={()=>go(key)} className={key===route?'selected':''}><Icon/><span>{label}</span></button>)}</section>)}</nav>
   <div className="navfoot"><button onClick={()=>modal('settings')} title="模型设置"><Settings2/><span>模型设置</span><i className={settings.hasKey?'online':''}/></button><button onClick={()=>modal('help')} title="使用帮助"><CircleHelp/><span>使用帮助</span></button></div>
  </aside>
  <main>
   <header className="topbar between"><div className="row crumbs"><button className="icon collapse" title="收起或展开功能栏" onClick={()=>toggle(v=>!v)}><PanelLeft size={17}/></button><span className="divider"/><button className="row projectBtn" onClick={()=>modal('projects')}><FolderClosed size={17}/>我的项目</button><ChevronRight size={14} className="muted"/><button className="row pname" onClick={()=>modal('projects')}><b>{p.name}</b><ChevronDown size={14}/></button>
   <button className="row save" onClick={()=>run('正在保存',save)}><CloudCheck/>{saved}</button></div>
   <div className="row actions"><button className="btn versions" onClick={()=>modal('versions')}><GitBranch/>版本管理</button><button className="btn primary export" onClick={()=>modal('export')}><ExportIcon/>导出视频</button></div></header>
   {route==='edit'?<Editor key={revision} paused={!!dialog||!!busy}/>:route==='templates'?<Templates/>:route==='docs'?<Knowledge/>:route==='assets'?<MediaLibrary/>:route==='director'||route==='drama'?<Director key={route} mode={route}/>:route==='shots'?<Shots/>:route==='scene'?<Scene/>:<Generate key={route} kind={route}/>}
  </main>
 </div>
 {dialog==='settings'?<ModelSettings close={close}/>:dialog==='versions'?<Versions close={close}/>:dialog==='projects'?<Projects close={close}/>:dialog==='export'?<Export close={close}/>:dialog==='selection'?<MediaLibrary selection close={close}/>:dialog==='help'?<Help close={close}/>:null}
 {overlays}
 </StudioCtx.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)
