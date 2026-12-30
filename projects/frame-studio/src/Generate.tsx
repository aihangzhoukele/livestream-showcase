import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Box, ChevronRight, Copy, Download, Expand, Film, FolderOpen, ImagePlus, Images, MoveRight, Settings2, Sparkles, UploadCloud, Video } from 'lucide-react'
import { job, Modal, Page, uid, Upload, useStudio } from './common'
import { scenePrompts } from './engine'
import { drawScene } from './layout'
import type { Asset, Ratio } from './types'
import './generate.css'

const examples:Asset[] = [
  ['summit','向山而行','一名身穿橙色冲锋衣、背着黑色背包的登山者背对镜头，站在山脊上。远处雪山被日出照亮，金色的光穿过云海，广角远景。'],
  ['valley','穿越河谷','清晨的山谷里，蓝绿色河流蜿蜒穿过高山和草甸，薄雾贴着山脚。垂直俯拍，河道形成画面的引导线。'],
  ['boots','跋涉','登山靴踏过山路上的薄雪，细小的碎石散落在脚边，低机位近景，侧逆光突出鞋面与地面的纹理。'],
  ['lake','山湖余晖','平静的高山湖泊映出雪峰与天空，金色余晖轻轻掠过湖面，岸边岩石作为前景，水平构图。'],
  ['sunset','云海之上','登山者站在山巅远眺，橙红色的晚霞照亮茫茫云海。人物剪影，逆光，大远景，辽阔而安静。'],
].map(([key,name,description])=>({
  id:'example-'+key, name, description, kind:'image', tags:['示例图片'], url:'/demo/'+key+'.jpg', thumb:'/demo/'+key+'.jpg',
  width:1280,height:720,duration:0,hasAudio:false,transcript:'',
}))
const looks:Record<string,string> = {
  原始描述:'',电影写实:'电影写实，自然侧光，细腻的胶片颗粒，克制的色彩',纪实摄影:'纪实摄影，真实自然光，保留环境细节',
  水彩插画:'透明水彩，纸张纹理，清透柔和的笔触',复古胶片:'复古彩色负片，暖色高光、褪色暗部，柔和反差',黏土定格:'手工黏土造型，微缩布景，柔和的棚拍光线',
}
const movements:Record<string,string> = {
  自由运镜:'',缓慢推进:'镜头平稳缓慢地向主体推进，保持构图稳定',逐渐拉远:'镜头从主体缓慢拉远，逐渐交代周围环境',
  横向跟拍:'镜头从左向右横向跟拍，保持主体清晰，前后景形成视差',环绕主体:'镜头围绕主体小幅度弧线移动，主体始终居中',固定机位:'固定相机与焦距，仅场景内元素自然运动',
}
const vidExample='风吹动衣角，远处的云雾缓慢流过山脊，晨光渐渐照亮雪峰。保持人物服饰和山形一致，动作自然流畅。'
const viewNames=['正视图','右视图','俯视图'] as const
const viewNotes=[
  '从南向北平视，左西右东。观察主体正面和周围物体的高度关系。',
  '从东向西平视，左南右北。对照物体的前后位置和场景纵深。',
  '相机垂直向下，上北下南、左西右东。移去屋顶，查看空间布局。',
]
const views=[0,1,2] as const
const ratios:Ratio[]=['16:9','9:16','1:1']
const imageFile=(a:Asset)=>a.kind==='image'
const nativeFrame=(a:Asset)=>/\.(png|jpe?g|webp)$/i.test(a.url)

function ModelButton({video=false}:{video?:boolean}) {
  const {settings,modal}=useStudio()
  const name=video?settings.videoModel:settings.imageModel
  return <button className="btn gen-model" onClick={()=>modal('settings')} title="模型设置"><Settings2/>
    <span>{settings.hasKey && name ? name : '配置'+(video?'视频':'图像')+'模型'}</span><ChevronRight/>
  </button>
}

function CopyButton({value,label='复制提示词'}:{value:string,label?:string}) {
  const {notify}=useStudio()
  return <button className="gen-link" disabled={!value} onClick={async()=>{
    try { await navigator.clipboard.writeText(value); notify('已复制提示词') }
    catch { notify('剪贴板不可用，请手动选择提示词复制') }
  }}><Copy size={14}/>{label}</button>
}

function FramePicker({choose,close}:{choose:(a:Asset)=>void,close:()=>void}) {
  const {p}=useStudio()
  const images=p.assets.filter(imageFile)
  return <Modal title="选择视频首帧" close={close} width={720}>
    <div className="stack">
      <h3>项目图片</h3>
      {images.length===0?<p className="hint">项目里还没有图片，可导入图片或选用示例。</p>:<div className="gen-pick">
        {images.map(a=><button key={a.id} onClick={()=>choose(a)}><img src={a.thumb} alt=""/><span>{a.name}</span></button>)}
      </div>}
      <h3>示例图片</h3>
      <div className="gen-pick">{examples.map(a=><button key={a.id} onClick={()=>choose(a)}><img src={a.url} alt=""/>{a.name}</button>)}</div>
    </div>
  </Modal>
}

export function Generate({kind}:{kind:'image'|'video'}) {
  const {p,patch,prompt,setPrompt,imageId,setImageId,settings,modal,run,progress,go,notify,upload}=useStudio()
  const video=kind==='video', tag=video?'AI 图生视频':'AI 文生图'
  const history=p.assets.filter(a=>a.kind===kind && a.tags.includes(tag)).reverse()
  const [ratio,setRatio]=useState<Ratio>(p.ratio)
  const [option,setOption]=useState(video?'自由运镜':'原始描述')
  const [picker,setPicker]=useState(false),[zoom,setZoom]=useState(false)
  const [sample,setSample]=useState(examples[0])
  const [resultId,setResult]=useState(!video && !prompt ? history[0]?.id : '')
  const [motion,setMotion]=useState('')
  const frame=p.assets.find(a=>a.id===imageId && imageFile(a)) || examples.find(a=>a.id===imageId) || p.assets.find(imageFile) || examples[0]
  const result=history.find(a=>a.id===resultId)
  const source=result || (video?frame:sample)
  const example=examples.some(a=>a.id===source.id)
  const model=video?settings.videoModel:settings.imageModel
  const configured=Boolean(settings.hasKey && model)
  const choices=video?movements:looks
  const value=video?motion:prompt, change=video?setMotion:setPrompt
  const full=[value.trim(),choices[option]].filter(Boolean).join('。').replace(/。+/g,'。')
  const frameUrl=nativeFrame(frame)?frame.url:frame.thumb
  const aspect=video&&!result?ratio.replace(':','/'):source.width+'/'+source.height
  const choose=(a:Asset)=>{setImageId(a.id);setPicker(false);setResult('')}
  const importFrame=(files:File[])=>run('导入首帧',async()=>{
    if(files[0].size>48*1024*1024) throw Error('首帧图片不能超过 48 MB')
    const [a]=await upload(files)
    if(!imageFile(a)) throw Error('请使用 PNG、JPEG 或 WebP 静态图片')
    patch({assets:[...p.assets,a],assetIds:[...p.assetIds,a.id]})
    choose(a)
  })
  function create() {
    if(!configured) return modal('settings')
    if(!full||(!video&&!value.trim())) return notify(video?'请描述运动或选择运镜方式':'请填写画面描述')
    run('正在提交生成任务',async()=>{
      const a=await job<Asset>('/api/generate',{kind,prompt:full,ratio,url:video?frameUrl:undefined},n=>progress('生成中 '+n+'%'))
      a.tags=[tag,option]
      patch({assets:[...p.assets,a],assetIds:[...p.assetIds,a.id]})
      setResult(a.id)
      notify('生成完成，已加入素材库和待剪素材')
    })
  }
  function sendToVideo() {
    setImageId(source.id)
    go('video')
  }
  function appendVideo() {
    if(!result) return
    if(p.clips.length>=50) return notify('时间轴已满，请先移除部分镜头')
    patch({clips:[...p.clips,{id:uid(),assetId:result.id,start:0,duration:result.duration,caption:''}]})
    go('edit')
    notify('已将视频追加到时间轴')
  }
  const renderMedia=(large=false)=>source.kind==='video'
    ? <video key={source.id} src={source.url} controls playsInline preload="metadata" className="gen-media"/>
    : <img src={video?frameUrl:source.url} alt={source.name} className="gen-media" style={{objectFit:video&&!large?'cover':'contain'}}/>
  return <Page title={video?'图生视频':'文生图'} sub={video?'选择一张首帧图片，描述主体动作和镜头运动。':'描述画面与风格，生成的图片可直接用作视频首帧。'} actions={<ModelButton video={video}/>}>
    <div className="gen-columns">
      <section className="panel stack gen-form">
        {video && <div className="field">
          <div className="between"><strong>视频首帧</strong><Upload cls="gen-link" multiple={false} accept="image/png,image/jpeg,image/webp" onFiles={importFrame}><UploadCloud size={15}/>导入图片</Upload></div>
          <button className="gen-selected-frame" onClick={()=>setPicker(true)}>
            <img src={frame.thumb} alt=""/><span><b>{frame.name}</b><small>{examples.some(a=>a.id===frame.id)?'示例图片':'项目图片'} · 点击更换</small></span><FolderOpen size={18}/>
          </button>
        </div>}
        <div className="field">
          <div className="between"><label htmlFor="gen-input">{video?'运动描述':'画面描述'}</label>
            <button className="gen-link" onClick={()=>change(video?vidExample:source.description)}><Sparkles size={14}/>{result&&!video?'复用提示词':'填入示例'}</button>
          </div>
          <textarea id="gen-input" rows={video?4:7} value={value} onChange={e=>change(e.target.value)}
            placeholder={video?'例如，风吹动衣角，云雾掠过山脊，主体保持清晰…':'写下主体、场景、构图与光线，或从镜头设计带入提示词…'}/>
        </div>
        <div className="field"><strong>{video?'运镜方式':'画面风格'}</strong>
          <div className="gen-options">{Object.keys(choices).map(k=><button key={k} title={choices[k]||k} onClick={()=>setOption(k)} aria-pressed={option===k}>{k}</button>)}</div>
        </div>
        <div className="field"><div className="between"><strong>输出画幅</strong>{video && <span className="hint">{settings.provider==='bailian'?'5 秒 · 720P':'4 秒'}</span>}</div>
          <div className="gen-options">{ratios.map(r=><button key={r} onClick={()=>setRatio(r)} aria-pressed={ratio===r}>
            <i style={{aspectRatio:r.replace(':','/'),[r==='16:9'?'width':'height']:16}}/>{r}
          </button>)}</div>
        </div>
        <div className="gen-footer stack">
          <div className="between"><span className="hint">{configured?'调用服务商 API，可能计费':'接入模型后可生成'}</span><CopyButton value={full}/></div>
          <button className="btn primary gen-cta" onClick={create} disabled={configured&&(!full||(!video&&!value.trim()))}>
            {configured?<Sparkles/>:<Settings2/>}{configured?'生成'+(video?'视频':'图片'):'接入'+(video?'视频':'图像')+'模型'}
          </button>
        </div>
      </section>
      <section className="panel stack gen-work">
        <div className="between"><h2 className="row">{video?<Film size={18}/>:<Images size={18}/>}{result?'生成结果':video?'首帧预览':'画面示例'}</h2>
          <div className="row">{result&&<a className="icon" title="下载结果" href={source.url} download={source.name+(video?'.mp4':'.png')}><Download size={17}/></a>}
            <button className="icon" title="放大查看" onClick={()=>setZoom(true)}><Expand size={17}/></button>
          </div>
        </div>
        <div className="gen-viewer">
          <div className="gen-preview" style={{aspectRatio:aspect,width:'min(100cqw, 100cqh * '+aspect+')'}}>{renderMedia()}</div>
          {example && <span className="gen-tag">示例图片</span>}
        </div>
        <div className="between gen-under">
          <div><strong>{source.name}</strong>
            <div className="hint">{video&&!result?(nativeFrame(frame)?'首帧':'使用 JPEG 预览图作为首帧，')+'居中裁切至 '+ratio:result?'已保存至素材库':source.description}</div>
          </div>
          {!video?<button className="btn" onClick={sendToVideo}><Video/>图生视频<ArrowRight/></button>
            :result?<button className="btn" onClick={appendVideo}><Film/>追加到时间轴</button>
            :<button className="btn" onClick={()=>go('image')}><ImagePlus/>文生图</button>}
        </div>
        <div className="gen-strip">
          <div className="between"><strong>{video?'可用首帧':'更多示例'}</strong>
            {video?<button className="gen-link" onClick={()=>setPicker(true)}>选择图片<ChevronRight size={15}/></button>
              :<button className="gen-link" onClick={()=>go('shots')}>镜头设计<ChevronRight size={15}/></button>}</div>
          <div className="gen-thumbs">
            {(video?[...p.assets.filter(imageFile).reverse(),...examples].slice(0,5):examples).map(a=><button key={a.id} title={a.name} aria-pressed={a.id===source.id}
              onClick={()=>{if(video) choose(a);else {setSample(a);setResult('')}}}><img src={a.thumb} alt={a.name}/></button>)}
          </div>
        </div>
        {history.length>0 && <div className="gen-strip">
          <div className="between"><strong>最近生成</strong><button className="gen-link" onClick={()=>go('assets')}>素材库<ChevronRight size={15}/></button></div>
          <div className="gen-thumbs">{history.slice(0,5).map(a=><button key={a.id} title={a.name} aria-pressed={a.id===result?.id} onClick={()=>setResult(a.id)}><img src={a.thumb} alt={a.name}/></button>)}</div>
        </div>}
      </section>
    </div>
    {picker && <FramePicker close={()=>setPicker(false)} choose={choose}/>}
    {zoom && <Modal title={source.name} close={()=>setZoom(false)} width={900}><div className="gen-large">{renderMedia(true)}</div></Modal>}
  </Page>
}

type View=typeof views[number]
function Sketch({brief,view}:{brief:string,view:View}) {
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{if(ref.current) drawScene(ref.current,brief,view)},[brief,view])
  return <canvas ref={ref} className="gen-sketch" aria-label={viewNames[view]+'简单草图'}/>
}
function sketchCanvas(brief:string,view:View) {
  const canvas=document.createElement('canvas')
  drawScene(canvas,brief,view)
  return canvas
}

export function Scene() {
  const {p,patch,settings,modal,run,progress,notify,setPrompt,setImageId,go,upload}=useStudio()
  const {scene}=p
  const [expanded,setExpanded]=useState<View>(),[ai,setAI]=useState(Boolean(scene.images.length))
  const prompts=scenePrompts(scene.brief,scene.style).map(text=>text.replace(/。+/g,'。'))
  const images=views.map(i=>p.assets.find(a=>a.id===scene.images[i]))
  const ready=settings.hasKey && settings.imageModel
  const hasImages=images.some(Boolean)
  const update=(change:Partial<typeof scene>)=>{patch({scene:{...scene,...change,images:[]}});setAI(false)}
  const download=(i:View)=>{
    const a=document.createElement('a')
    a.href=(ai && images[i]?.url) || sketchCanvas(scene.brief,i).toDataURL('image/png')
    a.download=viewNames[i]+'.png'
    a.click()
  }
  const sendPrompt=(i:View)=>{setPrompt(prompts[i]);go('image')}
  function saveSketches() {
    run('正在保存三视图',async()=>{
      const files=await Promise.all(views.map(i=>new Promise<File>((ok,fail)=>{
        sketchCanvas(scene.brief,i).toBlob(blob=>blob?ok(new File([blob],viewNames[i]+'.png',{type:'image/png'})):fail(Error('草图导出失败')))
      })))
      const items=(await upload(files)).map((a,i)=>({...a,description:prompts[i],tags:['场景草图',viewNames[i]]}))
      patch({assets:[...p.assets,...items],assetIds:[...p.assetIds,...items.map(a=>a.id)]})
      notify('三张草图已加入素材库和待剪素材')
    })
  }
  function generate() {
    if(!ready) return modal('settings')
    if(!scene.brief.trim()) return notify('请先填写场景描述')
    run('正在生成三视图',async()=>{
      const generated:Asset[]=[]
      for(const i of views) {
        progress('正在生成'+viewNames[i]+' · '+(i+1)+' / 3')
        const asset=await job<Asset>('/api/generate',{kind:'image',prompt:prompts[i],ratio:'16:9',reference:generated[0]?.url},
          n=>progress(viewNames[i]+' · '+(i+1)+' / 3 · '+n+'%'))
        generated.push({...asset,name:viewNames[i]+' · '+scene.brief.slice(0,15),tags:['AI 三视图',viewNames[i]]})
        // Preserve completed assets even if the service fails later in the sequence.
        const ids=generated.map(a=>a.id)
        patch({assets:[...p.assets,...generated],assetIds:[...p.assetIds,...ids],scene:{...scene,images:ids}})
        setAI(true)
      }
      notify('三视图已加入素材库和待剪素材')
    })
  }
  function visual(i:View) {
    const a=ai&&images[i]
    return a?<img className="gen-sketch" src={a.url} alt={viewNames[i]}/>:<Sketch brief={scene.brief} view={i}/>
  }
  return <Page title="场景三视图" sub="从同一个场景生成正面、右侧和俯视三个机位的空间参考。" actions={<ModelButton/>}>
    <div className="stack gen-scenes">
      <section className="panel gen-scene-form">
        <div className="field">
          <div className="between"><label htmlFor="gen-scene">场景描述</label><span className="hint">写明主体、方位与光线</span></div>
          <textarea id="gen-scene" rows={4} value={scene.brief} placeholder="例如，山间营地，木屋靠北，东侧有一棵松树，西侧是篝火。" onChange={e=>update({brief:e.target.value})}/>
        </div>
        <div className="stack gen-scene-controls">
          <label className="field">画面风格<select value={scene.style} onChange={e=>update({style:e.target.value})}>{Object.keys(looks).slice(1).map(s=><option key={s}>{s}</option>)}</select></label>
          <button className="btn primary gen-cta" onClick={generate} disabled={!scene.brief.trim()}><Sparkles/>{ready?'AI 生成三视图':'接入模型生成三视图'}</button>
          <span className="hint">共 3 次生图，后两张参考正视图。服务商可能计费。</span>
        </div>
      </section>
      <div className="between gen-section-head">
        <div className="row"><h2 className="row"><Box size={18}/>空间预演</h2>
          {hasImages && <div className="gen-toggle">{['规则草图','AI 设定图'].map((name,i)=><button key={name} aria-pressed={ai===!!i} onClick={()=>setAI(!!i)}>{name}</button>)}</div>}
        </div>
        {!ai && <button className="btn" onClick={saveSketches}><FolderOpen/>保存草图到素材库</button>}
      </div>
      <div className="gen-grid">
        {views.map(i=><section key={i} className="panel gen-card">
          <div className="between"><h3 className="row"><span>0{i+1}</span>{viewNames[i]}</h3>
            <button className="icon" title={'下载'+viewNames[i]} onClick={()=>download(i)}><Download size={17}/></button></div>
          <button className="gen-drawing" onClick={()=>setExpanded(i)} aria-label={'放大'+viewNames[i]}>{visual(i)}<span><Expand size={16}/></span></button>
          <div className="gen-card-base"><div className="between"><strong>{ai&&images[i]?'AI 设定图':'本地规则草图'}</strong><CopyButton value={prompts[i]}/></div>
            <p>{viewNotes[i]}</p>
            {ai&&images[i]?<button className="gen-link" onClick={()=>{setImageId(images[i]!.id);go('video')}}>图生视频<MoveRight size={15}/></button>
              :<button className="gen-link" onClick={()=>sendPrompt(i)}>带到文生图<MoveRight size={15}/></button>}
          </div>
        </section>)}
      </div>
      <div className="between gen-footnote"><span className="hint">草图按关键词示意最多 3 个物体及其相对方位，随描述实时更新。AI 设定图的细节可能因视角而异。</span>
        <CopyButton label="复制全部提示词" value={prompts.join('\n\n')}/></div>
    </div>
    {expanded!==undefined && <Modal title={viewNames[expanded]} close={()=>setExpanded(undefined)} width={840}>
      <div className="stack"><div className="gen-large">{visual(expanded)}</div>
        <p className="hint">{prompts[expanded]}</p>
        <div className="between"><CopyButton value={prompts[expanded]}/><button className="btn" onClick={()=>download(expanded)}><Download/>下载图片</button></div></div>
    </Modal>}
  </Page>
}
