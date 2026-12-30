import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Play,Pause,SkipBack,SkipForward,MonitorPlay,Maximize,Volume2,VolumeX,Undo2,Redo2,Scissors,Trash2,Copy,SlidersHorizontal,ZoomIn,ZoomOut,Film,Type,Eye,EyeOff,Music2,Plus,ChevronRight,Sparkles,Layers3,BookOpen,Settings2,Video,Check,Expand,Repeat2,ImagePlus,WandSparkles} from 'lucide-react'
import {useStudio,Aspect,Mode,Modal,uid,clock,duration,transitions} from './common'
import type {Asset,Clip,Template} from './types'
import './editor.css'

function Assistant(){
 const {p,go,patch,modal,edit,useAI}=useStudio()
 const chosen=p.assetIds.map(i=>p.assets.find(a=>a.id===i)).filter(Boolean) as Asset[]
 const templates=p.templates.slice(0,3)
 const cur=p.templates.find(t=>t.id===p.templateId)
 if(cur&&!templates.includes(cur))templates[2]=cur
 const docs=p.docs.filter(d=>d.enabled).length
 return <section className="assistant">
  <div className="between assist-head"><h2 className="row"><Sparkles size={20} fill="currentColor"/>AI 剪辑助手</h2><Mode/></div>
  <div className="assist-field"><div className="between"><b>剪辑模板</b><button className="link" onClick={()=>go('templates')}>全部模板 <ChevronRight size={13}/></button></div>
  <div className="templateSet">{templates.map(t=><button key={t.id} title={t.description+' · '+durationTemplate(t)+' 秒'} onClick={()=>patch({templateId:t.id,transition:t.transition})} className={p.templateId===t.id?'picked':''}><div><img src={t.cover||'/demo/travel.jpg'}/>{p.templateId===t.id&&<span><Check size={10} strokeWidth={3.5}/></span>}</div><small>{t.name}</small></button>)}</div></div>
  <div className="assist-field assets-row"><div className="between"><b>剪辑素材</b><button className="link" onClick={()=>modal('selection')}>{chosen.length?'管理素材':'选择素材'}<ChevronRight size={13}/></button></div>
  <button className="miniAssets" onClick={()=>modal('selection')}><div>{chosen.slice(0,4).map(a=><img key={a.id} src={a.thumb}/>)}</div><span>{chosen.length?'已选 '+chosen.length+' 个素材':'添加照片或视频'}</span><i><Plus size={15}/></i></button></div>
  <div className="assist-field instructions"><div className="between"><b>剪辑要求</b><button className={'link kb'+(docs?' inUse':'')} onClick={()=>go('docs')} title="启用的文档会按相关性参与生成"><BookOpen size={13}/>知识库{docs?' · '+docs:''}</button></div>
  <div className="ask"><textarea aria-label="剪辑要求" maxLength={1200} value={p.brief} onChange={e=>patch({brief:e.target.value})} placeholder="描述你想要的节奏、风格和镜头顺序…"/></div></div>
  <button className="btn primary generate" title={(useAI?'调用模型':'按本地规则')+'生成，自动备份当前时间线'} onClick={()=>edit()}><WandSparkles size={18}/>一键生成剪辑</button>
 </section>
}
function durationTemplate(t:Template){return +t.durations.reduce((a,b)=>a+b,0).toFixed(1)}
function Tool({label,click,children,disabled,active}:{label:string,click:()=>void,children:ReactNode,disabled?:boolean,active?:boolean}){
 return <button type="button" className={'icon'+(active?' on':'')} disabled={disabled} aria-label={label} title={label} onClick={click}>{children}</button>
}
function Wave({url}:{url:string}){
 const [values,set]=useState<number[]>([])
 useEffect(()=>{
   let alive=true
   set([])
   if(!url)return
   const ctx=new OfflineAudioContext(1,8000,8000)
   fetch(url).then(async res=>{
     if(Number(res.headers.get('Content-Length'))>32e6)return
     const data=(await ctx.decodeAudioData(await res.arrayBuffer())).getChannelData(0)
     const step=Math.max(1,Math.floor(data.length/480)),peaks:number[]=[]
     for(let i=0;i<480;i++){
       let v=0
       for(let j=0;j<step;j+=Math.max(1,Math.floor(step/300)))v=Math.max(v,Math.abs(data[i*step+j]||0))
       peaks.push(v)
     }
     if(alive){const max=Math.max(.001,...peaks);set(peaks.map(v=>v/max))}
   }).catch(()=>{})
   return()=>{alive=false}
 },[url])
 return <svg className="wave" viewBox="0 0 1200 38" preserveAspectRatio="none"><path d={values.map((v,i)=>'M'+i*2.5+' '+(19-18*v)+'v'+Math.max(1,36*v)).join(' ')} fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
}
function Details({clip,close}:{clip:Clip,close:()=>void}){
 const {p,patch}=useStudio()
 const [draft,set]=useState(clip)
 const asset=p.assets.find(a=>a.id===draft.assetId)!
 const available=asset.kind==='video'?Math.max(0,asset.duration-draft.start):1200
 return <Modal title="编辑镜头" close={close}><form className="stack" onSubmit={e=>{e.preventDefault();patch({clips:p.clips.map(c=>c.id===clip.id?draft:c)});close()}}>
  <div className="row"><img style={{width:108,aspectRatio:'16/9',objectFit:'cover',borderRadius:6}} src={asset.thumb}/><select aria-label="替换素材" value={draft.assetId} onChange={e=>set({...draft,assetId:e.target.value,start:0})}>{p.assets.filter(a=>a.kind!=='audio').map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
  <div className="row"><label className="field">素材入点（秒）<input type="number" min="0" step="any" max={asset.duration-.05} disabled={asset.kind==='image'} value={draft.start} onChange={e=>set({...draft,start:+e.target.value})}/></label><label className="field">镜头时长（秒）<input type="number" required min=".1" max="1200" step="any" value={draft.duration||''} onChange={e=>set({...draft,duration:+e.target.value})}/></label></div>
  {draft.duration>available&&<span className="hint">超出原片的部分将定格在最后一帧。</span>}
  <label className="field">字幕<textarea rows={3} placeholder="输入字幕，留空则不显示" maxLength={160} value={draft.caption} onChange={e=>set({...draft,caption:e.target.value})}/></label>
  <button className="btn primary">应用修改</button></form></Modal>
}
function Sound({close}:{close:()=>void}){
 const {p,patch,go}=useStudio()
 return <Modal title="声音设置" close={close}><div className="stack">
  <label className="field">背景音轨<select value={p.audioId} onChange={e=>patch({audioId:e.target.value})}><option value="">无背景音</option>{p.assets.filter(a=>a.kind==='audio').map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
  <label className="field">背景音量 · {Math.round(p.audioVolume*100)}%<input type="range" min={0} max={1} step={.01} value={p.audioVolume} onChange={e=>patch({audioVolume:+e.target.value})}/></label>
  <label className="row"><input type="checkbox" checked={!p.muted} onChange={e=>patch({muted:!e.target.checked})}/>保留视频原声</label>
  <p className="hint">背景音会自动循环到片尾。可在素材库导入自己的音频。</p><div className="between"><button className="btn" onClick={()=>go('assets')}>打开素材库</button><button className="btn primary" onClick={close}>完成</button></div>
 </div></Modal>
}

export function Editor({paused}:{paused:boolean}){
 const {p,patch,undo,redo,canUndo,canRedo,go,notify,modal}=useStudio()
 const {clips}=p,total=duration(clips)
 const [time,seek]=useState(clips[1]?.assetId==='summit'?Math.min(5.6,total*.85):0),[playing,play]=useState(false)
 const [speed,rate]=useState(1),[quiet,mute]=useState(false),[zoom,scale]=useState(1),[loop,repeat]=useState(false)
 const [detail,details]=useState(''),[mix,sound]=useState(false)
 const video=useRef<HTMLVideoElement>(null),bed=useRef<HTMLAudioElement>(null),stage=useRef<HTMLDivElement>(null),track=useRef<HTMLDivElement>(null),line=useRef<HTMLDivElement>(null)
 const timeRef=useRef(time);timeRef.current=time
 const pos=clips.map((_,i)=>duration(clips.slice(0,i)))
 const index=Math.max(0,pos.findLastIndex(x=>x<=time+.00001)),clip=clips[index],asset=p.assets.find(a=>a.id===clip?.assetId),bg=p.assets.find(a=>a.id===p.audioId)
 const offset=time-pos[index]||0
 const toggle=()=>{if(!total)return;if(time>=total)seek(0);play(!playing)}
 const jump=(t:number)=>seek(Math.max(0,Math.min(total,t)))
 const step=(i:number)=>jump(i<0?0:(pos[i]??total))
 const split=()=>{
   if(!clip||offset<.1||offset>clip.duration-.1){notify('请将播放头移到镜头中间再分割');return}
   const next={...clip,id:uid(),duration:clip.duration-offset,start:clip.start+(asset?.kind==='image'?0:offset)}
   patch({clips:[...clips.slice(0,index),{...clip,duration:offset},next,...clips.slice(index+1)]})
 }
 const remove=()=>{if(!clip)return;patch({clips:clips.filter(c=>c!==clip)});seek(Math.min(pos[index],total-clip.duration))}
 const duplicate=()=>{if(!clip)return;const copy=[...clips];copy.splice(index+1,0,{...clip,id:uid()});patch({clips:copy});seek(pos[index]+clip.duration)}
 useEffect(()=>{if(paused||detail||mix)play(false)},[paused,detail,mix])
 useEffect(()=>{if(time>total)seek(total);if(!total)play(false)},[total,time])
 useEffect(()=>{
  if(!playing)return
  let last=performance.now(),raf=0
  const update=(now:number)=>{
   const next=timeRef.current+(now-last)*speed/1000;last=now
   if(next>=total){if(loop){seek(0)}else{seek(total);play(false);return}}
   else seek(next)
   raf=requestAnimationFrame(update)
  }
  raf=requestAnimationFrame(update);return()=>cancelAnimationFrame(raf)
 },[playing,speed,total,loop])
 useEffect(()=>{
  const sync=(el:HTMLMediaElement|null,target:number,volume:number)=>{
   if(!el)return
   el.volume=volume;el.playbackRate=speed
   const t=Math.max(0,Math.min(target,el.duration?el.duration-.035:target))
   if(Math.abs(el.currentTime-t)>(playing?.22:.016))el.currentTime=t
   if(!playing)el.pause()
   else if(el.paused&&!el.ended)el.play().catch(()=>{})
  }
  sync(video.current,(clip?.start||0)+offset,quiet||p.muted?0:1)
  sync(bed.current,bg?time%bg.duration:0,quiet?0:p.audioVolume)
  const el=track.current
  if(el&&zoom>1&&total){const px=el.scrollWidth*time/total;if(px>el.scrollLeft+el.clientWidth||px<el.scrollLeft)el.scrollLeft=Math.max(0,px-el.clientWidth*.25)}
 },[time,clip,asset,bg,speed,quiet,p.audioVolume,p.muted,playing,zoom])
 useEffect(()=>{
   const handle=(e:KeyboardEvent)=>{
    if(paused||detail||mix||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))return
    if(e.code==='Space'){e.preventDefault();toggle()}
    if(e.key==='ArrowLeft')jump(time-1/30)
    if(e.key==='ArrowRight')jump(time+1/30)
    if(e.key==='Backspace'||e.key==='Delete'){e.preventDefault();remove()}
    if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){e.preventDefault();e.shiftKey?redo():undo()}
    if((e.metaKey||e.ctrlKey)&&e.code==='KeyB'){e.preventDefault();split()}
   }
   window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle)
 })
 const scrub=(x:number)=>{const rect=line.current!.getBoundingClientRect();jump(total*(x-rect.left)/rect.width)}
 const expanded=()=>document.fullscreenElement?document.exitFullscreen():stage.current?.requestFullscreen()
 const move=(from:number,to:number)=>{if(from===to||!clips[from])return;const list=clips.slice();list.splice(to,0,...list.splice(from,1));patch({clips:list});seek(duration(list.slice(0,to)))}
 const range=Math.max(.5,(total||30)/zoom/8)
 const tick=[.5,1,2,3,5,10,15,20,30,45,60,90,120,180].find(n=>n>=range)||300
 const current=clips.find(c=>c.id===detail)
 const crop=p.ratio.replace(':','/')
 const fade=p.transition==='fade'?Math.min(1,index?offset/.2:1,index!==clips.length-1?(clip.duration-offset)/.2:1):1
 const prev=index>0?p.assets.find(a=>a.id===clips[index-1]?.assetId):null
 return <div className="editor">
 <div className="edit-top">
 <section className="viewer" ref={stage}>
  <div className="between viewer-title"><h3 className="row"><MonitorPlay size={17}/>画面预览</h3><div className="row"><Aspect value={p.ratio} change={ratio=>patch({ratio})}/></div></div>
  <div className="screen"><div className="picture" style={{aspectRatio:crop,width:p.ratio==='16:9'?'min(100cqw,177.778cqh)':p.ratio==='1:1'?'min(100cqw,100cqh)':'min(100cqw,56.25cqh)'}} onClick={toggle} onDoubleClick={expanded}>
   {asset?<><div className="picture-media" style={{opacity:Math.max(0,fade)}}>{asset.kind==='image'?<img src={asset.url} style={{transform:'scale('+(1+.06*offset/clip.duration)+')'}}/>:<video ref={video} src={asset.url} poster={asset.thumb} playsInline preload="auto" muted={quiet||p.muted} onError={()=>notify('预览解码失败，建议导入 H.264 MP4 格式')}/>}</div>
   {p.transition==='dissolve'&&prev&&offset<.33&&<img src={prev.thumb} className="ghost" style={{opacity:1-offset/.33}}/>}
   {p.showCaptions&&clip.caption&&<span className="sub">{clip.caption}</span>}</>:<button className="empty-screen stack" onClick={()=>p.assetIds.length?modal('selection'):go('assets')}><ImagePlus size={32}/>{p.assetIds.length?'已选 '+p.assetIds.length+' 个素材，点击一键生成剪辑':'导入照片或视频开始剪辑'}</button>}
  </div></div>
  {bg&&<audio ref={bed} src={bg.url} loop preload="auto"/>}
  <div className="transport between">
   <div className="time"><span>{clock(time,true)}</span> <i>/</i> {clock(total,true)}</div>
   <div className="row playback"><Tool label="上一镜" click={()=>step(index-1)}><SkipBack fill="currentColor"/></Tool><Tool label={playing?'暂停':'播放'} click={toggle} disabled={!total}>{playing?<Pause fill="currentColor" size={20}/>:<Play fill="currentColor" size={20}/>}</Tool><Tool label="下一镜" click={()=>step(index+1)}><SkipForward fill="currentColor"/></Tool></div>
   <div className="row viewer-tools"><button title="预览倍速" onClick={()=>rate(speed>=2?.5:speed+.5)}>{speed}×</button><Tool label={quiet?'开启预览声音':'预览静音'} click={()=>mute(!quiet)}>{quiet?<VolumeX/>:<Volume2/>}</Tool><Tool label="全屏预览" click={expanded}><Maximize/></Tool></div>
  </div>
 </section>
 <Assistant/>
 </div>
 <section className="timeline">
  <div className="tl-toolbar between">
   <div className="row"><h3>时间线</h3><span className="divider"/><Tool label="撤销" click={undo} disabled={!canUndo}><Undo2/></Tool><Tool label="重做" click={redo} disabled={!canRedo}><Redo2/></Tool>
   <span className="divider"/><Tool label="分割镜头 (⌘B)" disabled={!clip} click={split}><Scissors/></Tool><Tool label="复制镜头" click={duplicate} disabled={!clip}><Copy/></Tool><Tool label="删除镜头" click={remove} disabled={!clip}><Trash2/></Tool><Tool label="编辑当前镜头和字幕" click={()=>details(clip.id)} disabled={!clip}><SlidersHorizontal/></Tool>
   <label className="transitions"><Layers3 size={14}/><select aria-label="转场效果" value={p.transition} onChange={e=>patch({transition:e.target.value as Template['transition']})}>{Object.entries(transitions).map(([id,t])=><option key={id} value={id}>{t}</option>)}</select></label></div>
   <div className="row"><Tool label="循环播放" click={()=>repeat(!loop)} active={loop}><Repeat2/></Tool><span className="divider"/><Tool label="缩小" click={()=>scale(Math.max(1,zoom-.5))}><ZoomOut/></Tool><input aria-label="时间线缩放" type="range" min={1} max={5} step={.1} value={zoom} onChange={e=>scale(+e.target.value)}/><Tool label="放大" click={()=>scale(Math.min(5,zoom+.5))}><ZoomIn/></Tool><Tool label="适应时间线" click={()=>scale(1)}><Expand/></Tool></div>
  </div>
  <div className="tl-body">
    <div className="tl-labels lanes"><div className="ruler"><button title="添加剪辑素材" onClick={()=>go('assets')}><Plus size={15}/>添加</button></div>
     <div><Film/>视频<Tool label={p.muted?'开启原声':'关闭原声'} click={()=>patch({muted:!p.muted})}>{p.muted?<VolumeX/>:<Volume2/>}</Tool></div>
     <div><Type/>字幕<Tool label={p.showCaptions?'隐藏字幕':'显示字幕'} click={()=>patch({showCaptions:!p.showCaptions})}>{p.showCaptions?<Eye/>:<EyeOff/>}</Tool></div>
     <div><Music2/>音频<Tool label="设置背景音" click={()=>sound(true)}><Settings2/></Tool></div>
    </div>
    <div className="scroller" ref={track}><div className="lanes tracks" ref={line} style={{width:zoom*100+'%'}}>
     <div className="ruler ticks" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);scrub(e.clientX)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))scrub(e.clientX)}}>
       {Array.from({length:Math.floor((total||30)*5/tick)+1},(_,i)=><i className={i%5?'':'major'} key={i} style={{left:(i*tick/5/(total||30)*100)+'%'}}>{i%5===0&&<span>{clock(i*tick/5)}{tick<1&&i%10?'.5':''}</span>}</i>)}
     </div>
     <div className="videoLane">{!total&&<button className="addlane" onClick={()=>go('assets')}><Plus/>添加视频或图片</button>}
      {clips.map((c,i)=>{const a=p.assets.find(x=>x.id===c.assetId);return <button key={c.id} style={{width:c.duration/total*100+'%'}} className={i===index?'focused':''} title={a?.name+' · '+(+c.duration.toFixed(2))+' 秒，双击编辑，拖动排序'} draggable onDragStart={e=>{e.dataTransfer.setData('text/plain',String(i));play(false)}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(+e.dataTransfer.getData('text/plain'),i)}} onClick={e=>scrub(e.clientX)} onDoubleClick={()=>details(c.id)}>
       <div className="strip" style={{backgroundImage:'url("'+a?.thumb+'")'}}/><small><Video size={11}/>{+c.duration.toFixed(2)}s</small></button>})}
     </div>
     <div className="textLane" style={{opacity:p.showCaptions?1:.4}}>{clips.map((c,i)=><button title="点击编辑字幕" key={c.id} style={{width:c.duration/total*100+'%'}} onClick={()=>{step(i);details(c.id)}}>{c.caption||'＋ 字幕'}</button>)}</div>
     <div className="audioLane"><button className={bg?'bed':'addlane'} onClick={()=>sound(true)}>{bg?<><Wave url={bg.url}/><span><Music2 size={12}/>{bg.name}</span></>:<><Plus/>添加背景音</>}</button></div>
     {!!total&&<div className="playhead" style={{left:time/total*100+'%'}}><i/></div>}
    </div></div>
  </div>
 </section>
 {current&&<Details clip={current} close={()=>details('')}/>}{mix&&<Sound close={()=>sound(false)}/>}
 </div>
}
