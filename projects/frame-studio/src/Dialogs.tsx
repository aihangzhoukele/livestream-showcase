import {useEffect,useState} from 'react'
import {ArrowDownToLine,ArrowLeft,Check,Clapperboard,Folder,GitCommitHorizontal,History,Info,Loader2,Plus,RotateCcw,Save,Scissors,Video} from 'lucide-react'
import {useStudio,api,Modal,job,duration,clock,transitions,Aspect} from './common'
import type {Template} from './types'
type Props={close:()=>void}
type Version={hash:string,date:string,message:string}
type HistoryList={versions:Version[],dirty:boolean}
const date=(s:string|number)=>new Date(s).toLocaleString('zh-CN',{hour12:false})
export function Versions({close}:Props){
 const {save,run,notify,id,restore}=useStudio()
 const [data,set]=useState<HistoryList>(),[description,describe]=useState(''),[chosen,choose]=useState<Version>()
 const path='/api/projects/'+id+'/history'
 useEffect(()=>{run('读取 Git 历史',async()=>{await save();set(await api(path))})},[])
 const record=()=>run('正在保存版本',async()=>{
   await save();set(await api(path,{message:description.trim()||'手动存档'}));describe('');notify('版本已保存')
 })
 return <Modal title="版本管理" close={close} width={585}>
 {chosen?<div className="stack">
  <div className="hint">恢复至 {chosen.hash.slice(0,7)} · {date(chosen.date)}</div><h3>{chosen.message}</h3>
  <p className="note">将恢复这个版本的时间线、素材列表、模板和知识库。未提交的修改会先自动备份，所有历史版本都会保留。</p>
  <div className="between"><button className="btn" onClick={()=>choose(undefined)}><ArrowLeft/>取消</button><button className="btn primary" onClick={()=>restore(chosen.hash)}><RotateCcw/>确认回退</button></div>
 </div>:<div className="stack">
  <div className="between"><b className="row"><GitCommitHorizontal color="var(--accent)"/>本地 Git · main</b><span className="hint">{data?.dirty?'当前有未提交的修改':'已与最近版本同步'}</span></div>
  <form className="row" onSubmit={e=>{e.preventDefault();record()}}><input aria-label="版本说明" value={description} maxLength={100} onChange={e=>describe(e.target.value)} placeholder="版本说明，如「第一版 · 调整节奏」"/><button className="btn primary"><Save/>保存版本</button></form>
  <div className="records">{data?.versions.map((v,i)=><div key={v.hash} className="between record"><div className="row"><History size={16} color={i?'#8d8e9e':'#af92ff'}/><div><b>{v.message}</b><p className="hint">{date(v.date)}　<code>{v.hash.slice(0,7)}</code></p></div></div>{!i&&!data.dirty?<span className="hint">当前版本</span>:<button className="btn" onClick={()=>choose(v)}><RotateCcw size={14}/>回退</button>}</div>)}</div>
  <div className="hint">切换版本不会改动原始文件、导出的成片或模型设置。</div>
 </div>}
 </Modal>
}
export function Projects({close}:Props){
 const {p,id,patch,run,save,switchTo}=useStudio()
 const [name,rename]=useState(p.name),[draft,setName]=useState('')
 const [list,setList]=useState<{id:string,count:number,name:string,updated:number}[]>([])
 useEffect(()=>{run('读取本地项目',async()=>{await save();setList(await api('/api/projects'))})},[])
 return <Modal title="我的项目" close={close}><div className="stack">
 <label className="field">当前项目名称<div className="row"><input value={name} maxLength={80} onChange={e=>rename(e.target.value)}/><button className="btn" disabled={!name.trim()||name===p.name} onClick={()=>{patch({name:name.trim()});close()}}>重命名</button></div></label>
 <form className="row" onSubmit={e=>{e.preventDefault();run('创建项目',async()=>{await save();const res=await api('/api/projects',{name:draft});switchTo(res.id)})}}><input value={draft} onChange={e=>setName(e.target.value)} maxLength={80} placeholder="输入新项目名称"/><button className="btn primary"><Plus/>新建项目</button></form>
 <div className="records">{list.map(a=><button className="between record" key={a.id} onClick={()=>a.id===id?close():switchTo(a.id)}><div className="row"><Folder color="var(--accent)"/><div><b>{a.name}</b><div className="hint">{a.count} 个镜头 · {date(a.updated)}</div></div></div>{a.id===id&&<Check color="var(--accent)"/>}</button>)}</div>
 </div></Modal>
}
export function Export({close}:Props){
 const {p,patch,go,modal}=useStudio()
 const [resolution,set]=useState(1080),[n,pct]=useState(-1),[url,ready]=useState(''),[error,fail]=useState('')
 const render=async()=>{
  fail('');pct(0)
  try{const result=await job('/api/export',{project:p,resolution},pct);ready(result.url);pct(100)}
  catch(e){pct(-1);fail((e as Error).message)}
 }
 return <Modal title={url?'导出完成':'导出视频'} close={n>=0&&!url?()=>{}:close}>
 {url?<div className="stack"><video className="renderPreview" controls src={url} playsInline/>
  <div className="hint">{p.name} · {resolution}p · MP4 · {clock(duration(p.clips))}</div>
  <a className="btn primary" href={url} download={p.name+'.mp4'}><ArrowDownToLine/>下载视频</a>
 </div>:n>=0?<div className="stack rendering"><Loader2 className="spin" size={28}/><b>本地渲染中　{n}%</b><progress value={n} max={100}/><div className="hint">请等待渲染完成后再关闭窗口</div></div>:p.clips.length?<div className="stack">
   <div className="row"><Video color="var(--accent)"/><b>{p.name}</b><span className="hint">· {p.clips.length} 个镜头 · {clock(duration(p.clips),true)}</span></div>
   <div className="between"><span>画幅</span><Aspect value={p.ratio} change={ratio=>patch({ratio})}/></div>
   <div className="between"><span>分辨率</span><div className="row">{[720,1080].map(r=><button className={resolution===r?'btn primary':'btn'} key={r} onClick={()=>set(r)}>{r}p</button>)}</div></div>
   <div className="between"><span>转场</span><select style={{width:140}} value={p.transition} onChange={e=>patch({transition:e.target.value as Template['transition']})}>{Object.entries(transitions).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
   <div className="between"><label className="row"><input type="checkbox" checked={p.showCaptions} onChange={e=>patch({showCaptions:e.target.checked})}/>烧录字幕</label><label className="row"><input type="checkbox" checked={!p.muted} onChange={e=>patch({muted:!e.target.checked})}/>保留视频原声</label></div>
   <p className="hint">MP4 · H.264 · 30 fps · AAC　背景音轨为{p.assets.find(a=>a.id===p.audioId)?.name||'空'}。文件在本机渲染，完成后可预览并下载。</p>
   {error&&<span className="danger">{error}</span>}
   <button className="btn primary" onClick={render}><Clapperboard/>开始导出</button>
 </div>:<div className="stack"><p>请先在时间线中添加镜头。</p><button className="btn primary" onClick={()=>{go('edit');modal('selection')}}>选择素材</button></div>}
 </Modal>
}
export function Help({close}:Props){
 return <Modal title="使用帮助" close={close} width={585}><div className="stack help">
 <h3 className="row"><Scissors/>从素材到成片</h3>
 <p>在「我的项目」新建项目，或直接编辑示例。在「素材库」导入视频、照片、音频，补充描述、标签或字幕，方便检索和自动匹配。</p>
 <p>进入「模板空间」，导入一条或多条参考成片，提取切点后选择节奏。回到「智能剪辑」勾选素材、填写要求，点击「一键生成剪辑」。</p>
 <p>点击时间尺定位，拖动镜头排序，双击镜头调整入点和时长，点击字幕修改文字。空格播放，方向键逐帧移动，⌘B 分割，⌘Z 撤销。</p>
 <h3 className="row"><Info/>本地模式与模型</h3>
 <p>本地模式按预设和关键词编排。接入 API 后，剪辑和编导可按相关性引用已启用的知识库文档，并发送必要的素材描述和字幕。可在页面顶部的模式按钮切换。</p>
 <p>图片、视频生成和画面索引需要对应的模型，可能计费。三视图可先用本地草图校对布局。模型返回结果不一定准确，请检查后再导出。</p>
 <h3 className="row"><History/>保存和回退</h3><p>项目自动保存到本地。「版本管理」可创建 Git 版本，回退前自动备份。导出支持最多 50 个镜头和 20 分钟总时长。</p>
 </div></Modal>
}
