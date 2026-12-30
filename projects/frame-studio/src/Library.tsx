import { useRef, useState } from 'react'
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Clapperboard, CloudUpload,
  Copy, FileText, FolderOpen, ListVideo, Pencil, Plus, Search, Split, Trash2, Upload, WandSparkles
} from 'lucide-react'
import { useStudio, api, uid, Page, Modal, transitions as labels } from './common'
import { deriveTemplates, retrieve } from './engine'
import type { Doc, Template } from './types'
import './library.css'

const builtIn = (t:Template) => ['travel','beat','story'].includes(t.id)
const total = (d:number[]) => Number(d.reduce((a,b)=>a+b,0).toFixed(2))
function Rhythm({durations}:{durations:number[]}) {
  return <div className="rhythm" aria-label="镜头时长分布">
    {durations.map((d,i)=><span key={i} title={`第 ${i+1} 镜 · ${d} 秒`} style={{flex:d}}/>)}
  </div>
}

function TemplateForm({template,close}:{template:Template,close:()=>void}) {
  const {p,patch,notify,upload,run} = useStudio()
  const [draft,setDraft] = useState(template)
  const [timing,setTiming] = useState(template.durations.join('、'))
  const coverInput = useRef<HTMLInputElement>(null)
  const editing = p.templates.some(t=>t.id===template.id)
  const covers = Array.from(new Set([draft.cover,...p.templates.map(t=>t.cover),...p.assets.map(a=>a.thumb)]))
    .filter(url=>url&&!p.assets.some(a=>a.kind==='audio'&&a.thumb===url))
  const durations = timing.split(/[\s、,，;；]+/).filter(Boolean).map(v=>Number(Number(v).toFixed(2)))
  const valid = durations.length>0 && durations.length<=50 && durations.every(v=>Number.isFinite(v) && v>=0.1) && total(durations)<=1200
  const save = () => {
    if (!draft.name.trim() || !valid) return
    const next = {...draft,durations,name:draft.name.trim(),description:draft.description.trim() || draft.style.trim()}
    const templates = editing ? p.templates.map(t=>t.id===next.id ? next : t) : [next,...p.templates]
    patch({templates,...(p.templateId===next.id ? {transition:next.transition} : {})})
    notify(editing ? '模板已更新' : '已存入我的模板')
    close()
  }
  const setCover = (file:File) => run('正在处理封面', async()=>{
    const [asset] = await upload([file])
    if (asset?.kind!=='image') throw Error('请选择图片作为封面')
    patch({assets:[asset,...p.assets]})
    setDraft(d=>({...d,cover:asset.thumb||asset.url}))
  })
  return <Modal title={editing?'编辑模板':'保存新模板'} close={close} width={620}>
    <div className="tplPage stack">
      <div className="tplFields">
        <label className="field">模板名称<input autoFocus maxLength={55} placeholder="给模板起个名字" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
        <label className="field">转场<select value={draft.transition} onChange={e=>setDraft({...draft,transition:e.target.value as Template['transition']})}>
          {Object.entries(labels).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select></label>
      </div>
      <label className="field">剪辑风格<input placeholder="例如，克制、舒缓，以长镜头为主" value={draft.style} maxLength={180} onChange={e=>setDraft({...draft,style:e.target.value})}/></label>
      <label className="field">模板简介<input placeholder="适合什么题材，镜头怎么排？" value={draft.description} maxLength={100} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      <label className="field">每镜时长（秒）<input placeholder="4、2、3、2、5" value={timing} onChange={e=>setTiming(e.target.value)}/>
        {valid ? <><Rhythm durations={durations}/><span className="hint">{durations.length} 镜 · {total(durations)} 秒　用顿号、逗号或空格分隔</span></>
          : <span className="hint danger">填写 1 至 50 镜，每镜至少 0.1 秒，总长不超过 20 分钟</span>}
      </label>
      <div className="field"><div className="between"><span>封面</span>
        <input hidden ref={coverInput} type="file" accept=".png,.jpg,.jpeg,.webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file) void setCover(file)}}/>
        <button className="row" onClick={()=>coverInput.current?.click()}><Upload size={14}/>上传图片</button>
      </div>
      <div className="tplCovers">{covers.map((url,i)=><button aria-label={`封面 ${i+1}`} key={url} aria-pressed={draft.cover===url} onClick={()=>setDraft({...draft,cover:url})}>
        <img src={url} alt=""/></button>)}</div></div>
      <div className="row tplActions"><button className="btn" onClick={close}>取消</button>
        <button className="btn primary" disabled={!draft.name.trim()||!valid} onClick={save}>保存模板</button></div>
    </div>
  </Modal>
}

type Result = Parameters<typeof deriveTemplates>[0][number]
function Analyze({files,close}:{files:File[],close:()=>void}) {
  const {p,patch,run,notify,upload,progress} = useStudio()
  const fileInput = useRef<HTMLInputElement>(null)
  const [incoming,setIncoming] = useState(files)
  const [selected,setSelected] = useState<string[]>([])
  const [refs,setRefs] = useState<Result[]>([])
  const [variants,setVariants] = useState<Template[]>([])
  const [chosen,setChosen] = useState<string[]>([])
  const videos = p.assets.filter(a=>a.kind==='video')
  const count = incoming.length+selected.length
  function process(){
    void run(`正在分析 ${count} 支参考片的镜头切点`,async()=>{
      const added = incoming.length ? await upload(incoming) : []
      if (added.some(a=>a.kind!=='video')) throw Error('参考成片只支持视频')
      if (added.length) {
        patch({assets:[...added,...p.assets]})
        setIncoming([])
        setSelected([...added.map(a=>a.id),...selected])
      }
      const results:Result[] = []
      for(const a of [...added,...videos.filter(v=>selected.includes(v.id))]){
        progress(`正在分析镜头切点 ${results.length+1} / ${count}`)
        const timing = await api<{duration:number,cuts:number[]}>('/api/analyze',{url:a.url})
        results.push({name:a.name,cover:a.thumb,...timing})
      }
      const templates = deriveTemplates(results)
      setRefs(results)
      setVariants(templates)
      setChosen(templates.map(t=>t.id))
    })
  }
  function save() {
    const next = variants.filter(t=>chosen.includes(t.id))
    patch({templates:[...next,...p.templates]})
    notify(`已存入 ${next.length} 个剪辑模板`)
    close()
  }
  return <Modal title={variants.length?'选择要保存的模板':'分析参考片'} close={close} width={650}>
    <div className="tplPage stack">
      {!variants.length ? <>
        <input type="file" hidden multiple accept=".mp4,.mov,.m4v,.webm,.mkv,.avi,.mpeg" ref={fileInput} onChange={e=>{
          const files = Array.from(e.target.files||[])
          setIncoming(prev=>[...prev,...files])
          e.target.value=''
        }}/>
        <button className="tplDrop" onClick={()=>fileInput.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();setIncoming([...incoming,...Array.from(e.dataTransfer.files)])}}>
          <CloudUpload size={26}/><span>上传或拖入参考片<small>可同时选择多支视频，上传后也会加入素材库</small></span>
        </button>
        {(incoming.length>0 || videos.length>0) && <div className="tplRefList">
          {incoming.map((f,i)=><div key={f.name+i} className="between"><span className="row"><Clapperboard/>{f.name}</span>
            <button className="icon" aria-label="移除待上传视频" onClick={()=>setIncoming(incoming.filter((_,j)=>j!==i))}><Trash2/></button></div>)}
          {videos.length>0 && <p className="hint">从素材库选择</p>}
          {videos.map(a=><button className="tplRef" key={a.id} aria-pressed={selected.includes(a.id)}
            onClick={()=>setSelected(selected.includes(a.id)?selected.filter(v=>v!==a.id):[...selected,a.id])}>
            <img src={a.thumb} alt=""/><span>{a.name}</span><small>{+a.duration.toFixed(1)} 秒</small><CheckCircle2/>
          </button>)}
        </div>}
        <div className="between"><span className="hint">已选 {count} 支 · 本地分析，不调用模型</span>
          <button className="btn primary" disabled={!count} onClick={process}><WandSparkles/>生成 3 个模板</button>
        </div>
      </> : <>
        <p className="hint">分析了 {refs.length} 支视频，检测到 {refs.reduce((n,r)=>n+r.cuts.length,0)} 个切点。{refs.some(r=>!r.cuts.length) && '未检出切点的视频按约 4 秒一镜估算。'}</p>
        {variants.map(t=><button key={t.id} className="tplVariant" aria-pressed={chosen.includes(t.id)}
          onClick={()=>setChosen(chosen.includes(t.id)?chosen.filter(v=>v!==t.id):[...chosen,t.id])}>
          <div><strong>{t.name}</strong><p className="hint">{t.description}　{total(t.durations)} 秒 · {labels[t.transition]}</p><Rhythm durations={t.durations}/></div>
          <CheckCircle2/>
        </button>)}
        <div className="between"><button className="btn" onClick={()=>setVariants([])}>重新选择</button>
          <button className="btn primary" onClick={save} disabled={!chosen.length}>保存 {chosen.length} 个模板</button></div>
      </>}
    </div>
  </Modal>
}

export function Templates(){
  const {p,patch,go,notify} = useStudio()
  const [draft,setDraft] = useState<Template|null>(null)
  const [remove,setRemove] = useState<Template|null>(null)
  const [files,setFiles] = useState<File[]|null>(null)
  const [filter,setFilter] = useState('全部模板')
  const [query,setQuery] = useState('')
  const [drag,setDrag] = useState(false)
  function create(timeline:boolean){
    const first = p.assets.find(a=>a.id===p.clips[0]?.assetId)
    setDraft({
      id:uid(),name:timeline?p.name+' · 时间线':'',description:'',
      cover:(timeline && first?.thumb) || p.assets.find(a=>a.kind!=='audio'&&a.thumb)?.thumb || '/demo/travel.jpg',
      durations:timeline?p.clips.map(c=>c.duration):[4,3,2,3,4],transition:timeline?p.transition:'cut',
      style:timeline?p.templates.find(t=>t.id===p.templateId)?.style||'':''
    })
  }
  function apply(t:Template) {
    patch({templateId:t.id,transition:t.transition})
    go('edit')
    notify('已选用「'+t.name+'」，生成剪辑后应用到时间线')
  }
  function discard(){
    const templates = p.templates.filter(t=>t.id!==remove?.id)
    if(!templates.length)return
    patch({templates,...(remove?.id===p.templateId ? {templateId:templates[0].id,transition:templates[0].transition} : {})})
    setRemove(null)
    notify('已删除模板')
  }
  const shown = p.templates.filter(t=>(filter==='全部模板' || builtIn(t)===(filter==='内置模板')) &&
    [t.name,t.description,t.style].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <Page title="模板空间" sub="用一组镜头时长和转场，复用喜欢的剪辑节奏。" actions={<>
    <button className="btn" disabled={!p.clips.length} onClick={()=>create(true)}><ListVideo/>从时间线保存</button>
    <button className="btn" onClick={()=>create(false)}><Plus/>新建模板</button>
    <button className="btn primary" onClick={()=>setFiles([])}><WandSparkles/>分析参考片</button>
  </>}>
    <div className="tplPage stack">
      <div className="between tplTools">
        <div className="row tplTabs">{['全部模板','内置模板','我的模板'].map(tab=>
          <button key={tab} aria-pressed={tab===filter} onClick={()=>setFilter(tab)}>{tab}</button>)}</div>
        <label className="librarySearch"><Search/><input type="search" placeholder="搜索模板" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      </div>
      <div className="tplGrid">
        {shown.map(t=><article key={t.id} className={'tplCard'+(p.templateId===t.id?' active':'')}>
          <button className="tplHero" aria-label={'选用'+t.name} onClick={()=>apply(t)}>
            <img src={t.cover||'/demo/travel.jpg'} alt=""/>
            {p.templateId===t.id&&<span><Check size={13}/>已选用</span>}
            <b>{total(t.durations)} 秒</b>
            <Rhythm durations={t.durations}/>
          </button>
          <div className="tplBody">
            <div className="between">
              <strong title={t.name}>{t.name}</strong>
              <div className="row tplQuick">
                <button className="icon" title="编辑模板" onClick={()=>setDraft(t)}><Pencil/></button>
                <button className="icon" title="另存为新模板" onClick={()=>setDraft({...t,id:uid(),name:t.name+' · 副本'})}><Copy/></button>
                {!builtIn(t)&&<button className="icon danger" title="删除模板" onClick={()=>setRemove(t)}><Trash2/></button>}
              </div>
            </div>
            <p title={t.description||t.style}>{t.description||t.style||'自定义时长与转场'}</p>
            <div className="between">
              <span className="row hint"><Clapperboard/>{t.durations.length} 镜<Split/>{labels[t.transition]}</span>
              <button className="row tplApply" onClick={()=>apply(t)}>{p.templateId===t.id?'去剪辑':'选用'}<ArrowRight/></button>
            </div>
          </div>
        </article>)}
      </div>
      {!shown.length&&<div className="hint libraryEmpty">{query?'没有匹配的模板':'还没有自定义模板，试试保存当前时间线。'}</div>}
      <button className={'tplDrop'+(drag?' highlight':'')} onClick={()=>setFiles([])} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)}
        onDrop={e=>{e.preventDefault();setDrag(false);setFiles(Array.from(e.dataTransfer.files))}}>
        <CloudUpload size={26}/><span>拖入参考视频，提取剪辑节奏<small>分析一支或多支成片的切点，生成原片节奏、节奏快切和舒缓叙事三种模板</small></span>
      </button>
      {draft&&<TemplateForm template={draft} close={()=>{setDraft(null);setFilter('全部模板');setQuery('')}}/>}
      {files&&<Analyze files={files} close={()=>{setFiles(null);setFilter('全部模板');setQuery('')}}/>}
      {remove&&<Modal title="删除模板" close={()=>setRemove(null)} width={410}>
        <div className="tplPage stack">删除「{remove.name}」？现有时间线的片段会保留。
          <div className="row tplActions"><button className="btn" onClick={()=>setRemove(null)}>取消</button>
            <button className="btn danger" onClick={discard}>删除</button></div>
        </div>
      </Modal>}
    </div>
  </Page>
}

function Toggle({on,change}:{on:boolean,change:()=>void}) {
  return <button role="switch" aria-checked={on} onClick={change} className="docToggle">
    <i/>{on?'已启用':'未启用'}
  </button>
}

const sample = '片头文案：今天，从这里出发\n片尾文案：下一站，见\n禁用词：绝对、第一'
export function Knowledge() {
  const {p,patch,notify,run} = useStudio()
  const [query,setQuery] = useState('')
  const [current,setCurrent] = useState('')
  const [draft,setDraft] = useState<Doc|null>(null)
  const [remove,setRemove] = useState<Doc|null>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const entries = p.docs.filter(d=>(d.title+' '+d.body).toLowerCase().includes(query.trim().toLowerCase()))
  const doc = entries.find(d=>d.id===current)||entries[0]
  const enabled = p.docs.filter(d=>d.enabled).length
  const relevant = retrieve(p.docs,p.brief)
  function create(useExample=false) {
    setDraft({id:uid(),title:useExample?'通用文案规则':'',body:useExample?sample:'',enabled:true})
  }
  function save() {
    if (!draft?.title.trim() || !draft.body.trim()) return
    const next = {...draft,title:draft.title.trim(),body:draft.body.trim()}
    patch({docs:p.docs.some(d=>d.id===next.id)?p.docs.map(d=>d.id===next.id ? next : d):[next,...p.docs]})
    setQuery('')
    setCurrent(next.id)
    setDraft(null)
    notify('知识已保存')
  }
  function importText(files:File[]) {
    if (!files.length) return
    void run('正在读取文档',async()=>{
      const docs:Doc[] = []
      for(const f of files) {
        if (!/\.(txt|md|srt|vtt)$/i.test(f.name)) throw Error('请导入 TXT、Markdown、SRT 或 VTT 文本')
        if (f.size>1_000_000) throw Error('单篇文档过大，请拆分成 1 MB 以内的文本')
        const body = (await f.text()).trim()
        if (!body || body.includes('\0') || body.includes('�')) throw Error('请使用有内容的 UTF-8 文本')
        docs.push({id:uid(),title:f.name.replace(/\.[^.]+$/,''),body,enabled:false})
      }
      if([...docs,...p.docs].reduce((sum,d)=>sum+d.body.length,0)>2_000_000) throw Error('文档总长超出 200 万字，请精简后导入')
      patch({docs:[...docs,...p.docs]})
      setQuery('')
      setCurrent(docs[0].id)
      notify(`已导入 ${docs.length} 篇，请检查内容后启用`)
    })
  }
  return <Page title="知识库" sub="把品牌规范、创作经验和参考文案交给编导与剪辑助手。" actions={<>
    <input ref={importInput} hidden multiple type="file" accept=".txt,.md,.srt,.vtt" onChange={e=>{importText(Array.from(e.target.files||[]));e.target.value=''}}/>
    <button className="btn" onClick={()=>importInput.current?.click()} title="支持 TXT、Markdown、SRT 和 VTT"><Upload/>导入文本</button>
    <button className="btn primary" onClick={()=>create()}><Plus/>新建知识</button>
  </>}>
    <div className="docPage stack">
      <div className="docGrid">
        <section className="panel docList">
          <div className="between"><strong className="row"><BookOpen/>知识文档</strong><span className="hint">已启用 {enabled} / {p.docs.length}</span></div>
          <label className="librarySearch"><Search/><input value={query} type="search" placeholder="搜索标题或正文" onChange={e=>setQuery(e.target.value)}/></label>
          <div className="docRows">
            {entries.map(d=><button key={d.id} aria-pressed={doc?.id===d.id} onClick={()=>setCurrent(d.id)}>
              <div className="row"><FileText/><b>{d.title}</b><i title={d.enabled?'已启用':'未启用'} className={d.enabled?'enabled':''}/></div>
              <p>{d.body}</p>
            </button>)}
            {!entries.length && <div className="hint libraryEmpty">{query?'未找到相关文档':'还没有文档'}</div>}
          </div>
        </section>
        <article className="panel docReader">
          {doc ? <>
            <div className="between">
              <Toggle on={doc.enabled} change={()=>patch({docs:p.docs.map(d=>d.id===doc.id ? {...d,enabled:!d.enabled} : d)})}/>
              <div className="row">
                <button className="btn" onClick={()=>setDraft(doc)}><Pencil/>编辑</button>
                <button className="icon danger" title="删除文档" onClick={()=>setRemove(doc)}><Trash2/></button>
              </div>
            </div>
            <h2>{doc.title}</h2>
            <div className="hint">{doc.body.length.toLocaleString('zh-CN')} 字　·　{!doc.enabled?'未参与创作':relevant.includes(doc)?'匹配当前剪辑需求':'等待匹配相关主题'}</div>
            <div className="docContent">{doc.body}</div>
          </> : <div className="libraryEmpty">
            <FolderOpen size={30}/><p>{query?'换个关键词试试':'添加你的第一篇创作规范'}</p>
            <button className="btn" onClick={()=>create(true)}>使用规则示例</button>
          </div>}
        </article>
      </div>
      <section className="panel docHint">
        <div><strong>如何参与创作</strong><p>编导、短剧和自动剪辑会按需求检索已启用的文档。使用大模型时，最多发送 5 篇相关文档的摘录，每篇最多 2,200 字。</p></div>
        <div><div className="between"><strong>本地规则</strong><button className="row" onClick={()=>create(true)}>使用示例<ChevronRight/></button></div>
          <p>将“片头文案”“片尾文案”“禁用词”分行填写，用冒号连接内容。标题含“通用”的文档可跨主题匹配。</p>
        </div>
      </section>
      {draft&&<Modal title={p.docs.some(d=>d.id===draft.id)?'编辑知识':'新建知识'} width={620} close={()=>setDraft(null)}>
        <div className="docPage stack">
          <label className="field">标题<input autoFocus placeholder="例如，旅行短片旁白规范" maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          <label className="field">正文<textarea rows={11} placeholder={'描述创作偏好，或按以下格式写本地规则\n\n'+sample} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
          <div className="between"><Toggle on={draft.enabled} change={()=>setDraft({...draft,enabled:!draft.enabled})}/>
            <div className="row"><button className="btn" onClick={()=>setDraft(null)}>取消</button>
              <button className="btn primary" onClick={save} disabled={!draft.title.trim()||!draft.body.trim()}>保存知识</button></div>
          </div>
          <div className="hint">启用后，大模型模式会将匹配的内容发送至配置的服务商。</div>
        </div>
      </Modal>}
      {remove&&<Modal title="删除知识" close={()=>setRemove(null)} width={420}>
        <div className="docPage stack">确认从项目中删除「{remove.title}」？
          <div className="row tplActions"><button className="btn" onClick={()=>setRemove(null)}>取消</button>
            <button className="btn danger" onClick={()=>{patch({docs:p.docs.filter(d=>d.id!==remove.id)});setRemove(null);notify('已删除文档')}}>删除</button></div>
        </div>
      </Modal>}
    </div>
  </Page>
}
