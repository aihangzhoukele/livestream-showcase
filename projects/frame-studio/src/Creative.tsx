import {useState} from 'react'
import {ArrowRight,ArrowUp,ArrowDown,BookOpen,Check,ChevronRight,Clapperboard,Clock3,Copy,Download,Film,ImagePlus,Images,Plus,ScanLine,Scissors,Sparkles,Trash2,Video} from 'lucide-react'
import {useStudio,uid,api,Page,Mode,Modal,job} from './common'
import {localPlan,planMessages,parsePlan,retrieve,shotPrompt} from './engine'
import type {Shot,CreativeInput,Asset,Plan} from './types'
import './creative.css'

function copy(text:string,notify:(s:string)=>void){
 navigator.clipboard.writeText(text).then(()=>notify('已复制到剪贴板')).catch(()=>notify('浏览器禁用了复制，请手动复制'))
}
const len=(s:Shot[])=>+s.reduce((a,b)=>a+b.duration,0).toFixed(2)
function FileLink({value,name}:{value:string,name:string}){
 return <a className="btn" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(value)} download={name+'.txt'}><Download/>下载文本</a>
}
const serialize=(s:Shot[])=>s.map((shot,i)=>'镜头 '+(i+1)+' · '+shot.duration+' 秒\n'+shotPrompt(shot)+'\n'+(shot.line||'（无台词）')).join('\n\n')
export function Director({mode}:{mode:CreativeInput['mode']}){
 const {p,patch,go,run,useAI,notify,edit,settings}=useStudio()
 const drama=mode==='drama',key=drama?'dramaBrief':'directorBrief',brief=p[key]
 const styles=drama?['悬疑反转','都市情感','轻喜剧','亲情治愈','科幻冒险']:['旅行纪实','电影叙事','产品广告','知识科普','生活随拍']
 const [style,select]=useState(styles[0]),[duration,seconds]=useState(30),[view,tab]=useState(0),[confirm,ask]=useState(false)
 const input={mode,brief,style,duration,docs:p.docs},docs=retrieve(p.docs,brief)
 const result=p.plans[mode]
 const example=localPlan({...input,brief:drama?'山顶的无人小屋里，登山者收到一封来自十年后的信。':'一名登山者从黎明出发，去雪山上看云海。',docs:[]})
 const plan=result||example
 const save=(draft:Plan)=>patch({plans:{...p.plans,[mode]:draft}})
 const generate=()=>run(useAI?'正在撰写剧本与分镜':'正在编排本地脚本',async()=>{
   if(!brief.trim())throw Error('请填写创作主题')
   const res=useAI?parsePlan((await api('/api/chat',{messages:planMessages(input)})).text,input):localPlan(input)
   save(res);tab(0);notify('已生成 '+res.shots.length+' 个镜头，方案已保存至项目')
 })
 const send=()=>{patch({boards:plan.shots});go('shots')}
 return <Page title={drama?'短剧创作':'AI 编导'} sub={drama?'把故事梗概写成带对白的短剧，并按场次拆分镜头。':'从一个主题出发，生成旁白脚本和可拍摄的分镜。'} actions={<Mode/>}>
 <div className="creativeGrid">
 <section className="panel stack brief-panel">
  <h2 className="row"><Clapperboard size={19}/>{drama?'故事设定':'创作需求'}</h2>
  <label className="field">{drama?'人物、情境与冲突':'拍摄主题与内容'}<textarea rows={6} maxLength={6000} value={brief} onChange={e=>patch({[key]:e.target.value})} placeholder={drama?'写下故事梗概，也可以每行输入一句「角色：对白」':'描述主题，或按「1. 画面 | 旁白」逐行输入镜头'}/></label>
  <div className="field">{drama?'短剧类型':'影片风格'}<div className="chips">{styles.map(s=><button key={s} className={s===style?'chosen':''} onClick={()=>select(s)}>{s}</button>)}</div></div>
  <div className="field">目标时长<div className="chips times">{[15,30,60,90,120].map(i=><button key={i} className={i===duration?'chosen':''} onClick={()=>seconds(i)}>{i}s</button>)}</div></div>
  <div className="field"><button className="between sourceLink" onClick={()=>go('docs')}><span className="row"><BookOpen/>知识库</span><span className="row hint">匹配 {docs.length} 篇<ChevronRight size={14}/></span></button>{docs.length>0&&<div className="hint">{docs.map(d=>d.title).join('、')}</div>}</div>
  <button className="btn primary" disabled={!brief.trim()} onClick={generate}><Sparkles/>{result?'重新生成':drama?'生成短剧':'生成方案'}</button>
  <p className="hint">{useAI?'将向 '+settings.textModel+' 发送创作要求和匹配的知识片段。':drama?'本地模式按故事框架编排，可逐行输入角色对白。接入模型后支持自由创作。':'本地模式按预设结构编排。可用「1. 画面 | 旁白」逐行指定镜头。'}</p>
 </section>
 <section className="panel result-panel">
  <div className="scriptHero" style={{backgroundImage:'linear-gradient(95deg,#101018eb,#1a142b20),url(/demo/'+(drama?'story':'summit')+'.jpg)'}}>
   <div className="hint">{result?'项目方案':'示例方案'}　/　{drama?'短剧':'短片'}</div><h2>{plan.title}</h2>
   <div className="row"><Film/>{plan.shots.length} 镜　<Clock3/>{len(plan.shots)} 秒</div>
  </div>
  <div className="scriptBody stack">
   <div className="between"><div className="row scriptTabs">{[drama?'分场剧本':'旁白脚本','分镜清单'].map((s,i)=><button key={i} onClick={()=>tab(i)} className={view===i?'active':''}>{s}</button>)}</div>
   <button className="icon" title="复制文本" onClick={()=>copy(view?serialize(plan.shots):plan.script,notify)}><Copy/></button></div>
   {result&&<div className="hint">{plan.summary}</div>}
   <div className="storyList">{view===0?<pre>{plan.script}</pre>:plan.shots.map((s,i)=><div key={s.id} className="storyLine"><b>{String(i+1).padStart(2,'0')}</b><div><strong>{s.scene}</strong><p className="hint">{s.size} · {s.angle} · {s.motion} · {s.duration}s</p>{s.line&&<p>{s.line}</p>}</div></div>)}</div>
   <div className="between scriptActions"><FileLink name={plan.title} value={plan.title+'\n\n'+plan.script+'\n\n'+serialize(plan.shots)}/><div className="row"><button className="btn" onClick={()=>p.boards.length?ask(true):send()}><ScanLine/>编辑分镜</button><button className="btn primary" onClick={()=>edit(plan.shots)}><Scissors/>生成粗剪</button></div></div>
  </div>
 </section>
 </div>
 {confirm&&<Modal close={()=>ask(false)} title="替换镜头设计"><div className="stack"><p className="note">用这套方案替换镜头设计里的 {p.boards.length} 个镜头？原方案仍保存在编导或短剧页。</p><button className="btn primary" onClick={send}>替换并打开</button></div></Modal>}
 </Page>
}

const options={
 size:['大远景','远景','全景','中景','近景','特写','大特写'],
 angle:['平视','仰拍','俯拍','侧面平视','背面平视','低机位仰拍','高空俯拍','过肩','主观视角','荷兰角'],
 motion:['固定','缓慢推进','缓慢拉远','横移','跟拍','环绕','缓摇','向前航拍','升降','手持']
}
const blank=():Shot=>({id:uid(),scene:'',line:'',size:'中景',angle:'平视',motion:'固定',duration:4,prompt:''})
function Batch({close,list}:{close:()=>void,list:Shot[]}){
 const {p,patch,settings,modal,run,progress,notify,go,save,id}=useStudio()
 const [video,set]=useState(false),[reference,link]=useState(true)
 const configured=settings.hasKey&&settings.imageModel&&(!video||settings.videoModel)
 const execute=()=>{
   if(!configured){close();modal('settings');return}
   close()
   run('准备生成',async()=>{
    const additions:Asset[]=[],results:Asset[]=[]
    function store(){return {assets:[...p.assets,...additions],assetIds:[...p.assetIds,...additions.map(a=>a.id)]}}
    await save()
    await api('/api/projects/'+id+'/history',{message:'批量生成分镜前'})
    for(const [i,s] of list.entries()){
     const report=(label:string)=>(n:number)=>progress(label+' '+(i+1)+' / '+list.length+' · '+n+'%')
     const prompt=shotPrompt(s)
     const img=await job<Asset>('/api/generate',{kind:'image',prompt,ratio:p.ratio,reference:reference?additions[0]?.url:undefined},report('生成图像'))
     img.tags=['AI 文生图',s.size,'分镜 '+(i+1)];img.name='镜头 '+(i+1)+' · '+s.scene.slice(0,28)
     additions.push(img);patch(store())
     if(video){
       const v=await job<Asset>('/api/generate',{kind:'video',prompt,ratio:p.ratio,url:img.url},report('生成视频'))
       v.tags=['AI 图生视频',s.motion,'分镜 '+(i+1)];v.name=img.name
       additions.push(v);results.push(v);patch(store())
     }else results.push(img)
    }
    patch({...store(),clips:results.map((a,i)=>({id:uid(),assetId:a.id,start:0,duration:a.kind==='image'?list[i].duration:Math.min(list[i].duration,a.duration),caption:list[i].line}))})
    go('edit');notify('已将生成的分镜送入时间线')
   })
 }
 return <Modal title="批量生成分镜" close={close}>
  <div className="stack"><div className="chips"><button className={!video?'chosen':''} onClick={()=>set(false)}><Images/>图片粗剪</button><button className={video?'chosen':''} onClick={()=>set(true)}><Video/>图片转视频</button></div>
  <label className="row"><input type="checkbox" checked={reference} onChange={e=>link(e.target.checked)}/>后续镜头沿用首张图作为视觉参考</label>
  <div className="note">将按 {p.ratio} 画幅提交 <b>{list.length} 次生图{video?'和 '+list.length+' 次视频生成':''}</b> 请求。模型服务可能收费。任务完成后，自动备份的原时间线可在版本管理中找回。{video?'视频时长不足时按生成片段长度剪辑。':''}</div>
  <p className="hint">请保持页面开启。若某个镜头失败，先前完成的素材仍会保留在素材库。</p>
  <button className="btn primary" onClick={execute}>{configured?'确认调用并生成':'先配置模型'}</button>
  </div></Modal>
}
export function Shots(){
 const {p,patch,setPrompt,go,notify,edit}=useStudio()
 const [selected,choose]=useState(''),[batch,show]=useState(false)
 const [demo]=useState<Shot>(()=>({...blank(),scene:p.assets.some(a=>a.id==='summit')?'穿橙色冲锋衣的登山者站在山脊上，望向日出的雪峰':'',angle:'背面平视',motion:'缓慢推进',prompt:'暖色侧逆光，云雾掠过远山，电影感写实摄影'}))
 const list=p.boards.length?p.boards:[demo],s=list.find(v=>v.id===selected)||list[0],index=list.indexOf(s)
 const update=(v:Partial<Shot>)=>patch({boards:list.map(a=>a===s?{...s,...v}:a)})
 const append=()=>{const next=blank();patch({boards:[...list,next]});choose(next.id)}
 const change=(n:number)=>{const next=list.slice();next.splice(index,1);next.splice(index+n,0,s);patch({boards:next});choose(s.id)}
 const prompt=shotPrompt(s),invalid=list.some(a=>!a.scene.trim()||a.duration<.1||a.duration>1200)
 return <Page title="镜头设计" sub="调整景别、拍摄角度与运镜，组合成可复用的镜头提示词。" actions={<><FileLink value={serialize(list)} name={p.name+'分镜'}/><button className="btn" onClick={()=>show(true)} disabled={invalid}><Images/>批量生成</button><button className="btn primary" disabled={invalid} onClick={()=>edit(list)}><Scissors/>匹配素材粗剪</button></>}>
 <div className="boardGrid">
  <section className="panel shotList stack">
    <div className="between"><h3>分镜列表</h3><span className="hint">{list.length} 镜 · {len(list)} 秒</span></div>
    <div className="tiles">{list.map((a,i)=><button key={a.id} className={s===a?'active':''} onClick={()=>choose(a.id)}><b>{String(i+1).padStart(2,'0')}</b><div><strong>{a.scene||'未命名镜头'}</strong><p className="hint">{a.size} · {a.angle} · {a.duration}s</p></div></button>)}</div>
    <button className="btn" onClick={append} disabled={list.length>=50}><Plus/>添加镜头</button>
    <button className="sourceLink between" onClick={()=>go('director')}>用 AI 编导编排分镜<ArrowRight/></button>
  </section>
  <section className="panel stack shotForm">
   <div className="between"><h2>镜头 {String(index+1).padStart(2,'0')}</h2><div className="row">
    <button className="icon" title="上移" onClick={()=>change(-1)} disabled={!index}><ArrowUp/></button>
    <button className="icon" title="下移" onClick={()=>change(1)} disabled={index===list.length-1}><ArrowDown/></button>
    <button className="icon" title="删除镜头" onClick={()=>patch({boards:list.length===1?[blank()]:list.filter(a=>a!==s)})}><Trash2/></button></div></div>
   <div className="row"><label className="field">画面内容<input value={s.scene} placeholder="主体、地点、动作" onChange={e=>update({scene:e.target.value})}/></label><label className="field" style={{maxWidth:96}}>时长（秒）<input min=".1" type="number" step=".1" value={s.duration||''} onChange={e=>update({duration:+e.target.value})}/></label></div>
   {(['size','angle','motion'] as const).map((k,i)=><div className="field" key={k}>{['景别','拍摄角度','运镜方式'][i]}<div className="chips">{Array.from(new Set([...options[k],s[k]])).map(n=><button key={n} className={s[k]===n?'chosen':''} onClick={()=>update({[k]:n})}>{n}</button>)}</div></div>)}
   <label className="field">光影、构图与细节<input value={s.prompt} onChange={e=>update({prompt:e.target.value})}/></label>
   <label className="field">台词与字幕<input value={s.line} onChange={e=>update({line:e.target.value})} placeholder="可留空"/></label>
   <div className="promptBox stack"><div className="between"><h3 className="row"><Sparkles/>镜头提示词</h3><button onClick={()=>copy(prompt,notify)}><Copy/>复制</button></div><p>{prompt}</p><button className="btn primary" disabled={!s.scene.trim()} onClick={()=>{setPrompt(prompt);go('image')}}><ImagePlus/>带入文生图</button></div>
   {invalid&&<p className="hint">请补齐所有镜头的画面内容与时长，时长范围为 0.1 至 1200 秒。</p>}
  </section>
 </div>
 {batch&&<Batch close={()=>show(false)} list={list}/>}
 </Page>
}
