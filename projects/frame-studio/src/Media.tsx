import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, Check, ChevronRight, CloudUpload, FileText, Film, Image, Images, ListVideo, Minus, Play, Plus, ScanText, Search, Sparkles, Trash2, X } from 'lucide-react'
import { useStudio, api, Modal, Page, Upload, clock, duration, uid } from './common'
import { searchAssets } from './engine'
import type { Asset, Project } from './types'
import './media.css'

const labels = { all: '全部', video: '视频', image: '图片', audio: '音频' }
type Filter = keyof typeof labels
const unique = (items: string[]) => [...new Set(items)]
const splitTags = (text: string) => unique(text.split(/[、,，;；#]+/u).map(tag=>tag.trim()).filter(Boolean))
const visual = (a:Asset) => a.kind !== 'audio'

function timeCue(line:string) {
  const sampled = line.match(/^\[画面约 ([\d.]+) 秒\]/)
  if (sampled) return Number(sampled[1])
  const cue = line.match(/^\[?(?:(\d+):)?(\d{1,2}):(\d{2}(?:[.,]\d+)?)/)
  return cue ? Number(cue[1] || 0)*3600 + Number(cue[2])*60 + Number(cue[3].replace(',', '.')) : undefined
}

function matchInfo(asset: Asset, query: string) {
  const needle = query.trim().toLowerCase()
  if (!needle) return
  let time: number | undefined
  for (const line of [...asset.transcript.split(/\r?\n/), asset.description]) {
    time = line === asset.description ? undefined : timeCue(line) ?? time
    const index = line.toLowerCase().indexOf(needle)
    if (index < 0) continue
    const start = Math.max(0, index - 8)
    return { time, content: <>{start > 0 ? '…' : ''}{line.slice(start, index)}<mark>{line.slice(index, index+needle.length)}</mark>{line.slice(index+needle.length)}</> }
  }
}

function Thumbnail({asset, index}: {asset:Asset, index?:number}) {
  const [preview, setPreview] = useState(false)
  const timeout = useRef(0)
  useEffect(() => () => clearTimeout(timeout.current), [])
  const playable = asset.kind === 'video'
  const Icon = playable ? Film : asset.kind === 'image' ? Image : AudioLines
  return <div className={'ml-thumb ml-' + asset.kind}
    onPointerEnter={e => {
      if (playable && e.pointerType === 'mouse' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        clearTimeout(timeout.current)
        timeout.current = window.setTimeout(() => setPreview(true), 260)
      }
    }}
    onPointerLeave={() => { clearTimeout(timeout.current); setPreview(false) }}>
    {asset.thumb ? <img src={asset.thumb} alt="" draggable={false} loading="lazy" /> : <AudioLines className="ml-note" size={46}/>}
    {preview && <video muted playsInline loop autoPlay src={asset.url} onPlaying={e=>e.currentTarget.classList.add('ml-ready')} />}
    <span className="ml-icon"><Icon size={14} /></span>
    {asset.duration > 0 && <span className="ml-length">{clock(asset.duration)}</span>}
    {index != null && <span className={'ml-tick'+(index >= 0 ? ' ml-selected' : '')}>{index >= 0 && index+1}</span>}
  </div>
}

function useTimeline() {
  const { p, patch, notify } = useStudio()
  function label(a:Asset) {
    if (visual(a)) return '加入时间线'
    return p.audioId === a.id ? '取消背景音' : p.audioId ? '替换背景音' : '设为背景音'
  }
  function place(a:Asset, extra:Partial<Project> = {}) {
    if (a.kind === 'audio') {
      patch({ ...extra, audioId: p.audioId === a.id ? '' : a.id })
      notify(p.audioId === a.id ? '已取消背景音' : '已设为背景音')
      return true
    }
    const length = a.kind === 'image' ? 4 : Math.max(0.1, Math.min(a.duration, 5))
    if (p.clips.length >= 50 || duration(p.clips) + length > 1200) {
      notify('时间线最多 50 个镜头、20 分钟，请先精简片段')
      return false
    }
    const clip = {id:uid(), assetId:a.id, start:0, duration:length, caption:''}
    patch({ ...extra, clips:[...p.clips, clip], assetIds:unique([...p.assetIds, a.id]) })
    notify('已加入时间线 · 第 ' + (p.clips.length+1) + ' 镜，' + (+length.toFixed(2)) + ' 秒')
    return true
  }
  return { label, place }
}

function Details({ asset, seek, close }: {asset:Asset, seek?:number, close:()=>void}) {
  const {p, patch, notify, run, setImageId, imageId, go, settings, modal} = useStudio()
  const {label, place} = useTimeline()
  const [draft, setDraft] = useState(asset)
  const [tagText, setTags] = useState(asset.tags.join('、'))
  const [confirm, setConfirm] = useState<'remove'|'discard'|'index'|''>('')
  const player = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const audio = asset.kind === 'audio'
  const video = asset.kind === 'video'
  const marks = useMemo(() => draft.transcript.split(/\r?\n/).filter(line => line.startsWith('[画面约 '))
    .map(line => ({line, time: timeCue(line)})).filter(item => item.time !== undefined), [draft.transcript])
  const dirty = draft !== asset || tagText !== asset.tags.join('、')
  const edited = {...draft, name:draft.name.trim(), tags:splitTags(tagText)}
  const update = dirty ? {assets:p.assets.map(a=>a.id===asset.id ? edited : a)} : {}
  const safeClose = () => dirty ? setConfirm('discard') : close()
  const usage = p.clips.filter(c=>c.assetId===asset.id).length
  const lock = usage ? '时间线正在使用此素材，请先替换或移除相关镜头。'
    : p.audioId===asset.id ? '请先取消背景音，再移除此素材。'
    : p.scene.images.some(id => [asset.id, asset.url, asset.thumb].includes(id)) ? '场景三视图正在使用此素材，请先替换相关图片。' : ''

  function remove() {
    if (lock) return
    patch({assets:p.assets.filter(a=>a.id!==asset.id), assetIds:p.assetIds.filter(id=>id!==asset.id)})
    if (imageId===asset.id) setImageId('')
    notify('已从当前项目移除素材，本地文件保留')
    close()
  }
  function readSubtitles(files: File[]) {
    const file = files[0]
    if (!file) return
    run('正在读取字幕', async()=>{
      if (file.size > 500_000) throw Error('单个字幕文件不能超过 500 KB')
      const text = (await file.text()).trim()
      if (!text || text.includes('�') || text.includes('\0')) throw Error('请导入有效的 UTF-8 字幕或文本文件')
      setDraft(prev=>({...prev,transcript:[prev.transcript.trim(),text].filter(Boolean).join('\n')}))
      notify('字幕已追加，确认内容后请保存')
    })
  }
  function analyze() {
    setConfirm('')
    run('正在提取视频画面并生成检索文字', async()=>{
      const result = await api<Pick<Asset,'description'|'tags'|'transcript'>>('/api/describe', {url:asset.url})
      setTags(prev=>unique([...splitTags(prev), ...result.tags]).join('、'))
      // Keep imported subtitle cues, repeated dialogue and blank separators intact.
      setDraft(prev=>{
        const existing = new Set(prev.transcript.split(/\r?\n/))
        const sampled = result.transcript.split('\n').filter(line=>line && !existing.has(line)).join('\n')
        return {
          ...prev,
          description:prev.description.includes(result.description) ? prev.description : [prev.description,result.description].filter(Boolean).join('\n'),
          transcript:[prev.transcript,sampled].filter(Boolean).join('\n\n')
        }
      })
      notify('识别结果已填入，确认后点击保存')
    })
  }
  function jump(time:number, play=false) {
    const el = player.current
    if (!el || !Number.isFinite(time)) return
    el.currentTime = Math.min(Math.max(0, time), Math.max(0, asset.duration - 0.05))
    if (play) void el.play().catch(()=>{})
  }
  const configure = !settings.hasKey || !settings.textModel
  return <Modal title="素材详情" close={safeClose} width={930}>
    <div className="mediaLib stack">
      <div className="ml-details">
        <section className="ml-left stack">
          <div className={'ml-player' + (audio ? ' ml-audio' : '')}>
            {video ? <video controls playsInline poster={seek == null ? asset.thumb : undefined} preload="auto" ref={el=>{player.current=el}}
              src={asset.url} onLoadedMetadata={()=>{if (seek != null) jump(seek)}} />
            : audio ? <><AudioLines size={46}/><audio controls ref={el=>{player.current=el}} src={asset.url} onLoadedMetadata={()=>{if(seek!=null)jump(seek)}}/></>
            : <img alt={asset.name} src={asset.url}/>}
          </div>
          <div className="between hint">
            <span>{[labels[asset.kind], !audio && asset.width+' × '+asset.height, asset.duration>0 && +asset.duration.toFixed(2)+' 秒'].filter(Boolean).join('  ·  ')}</span>
            {usage>0 && <span>用于 {usage} 个镜头</span>}
          </div>
          <div className="row ml-wrap">
            <button className="btn" disabled={!edited.name} onClick={()=>{ if(place(asset,update))close() }}>
              {audio ? <AudioLines/> : <ListVideo/>}{label(asset)}
            </button>
            {asset.kind==='image' && <button className="btn" disabled={!edited.name} onClick={()=>{
              if (dirty) patch(update)
              setImageId(asset.id); close(); go('video')
            }}><Film/>图生视频</button>}
            {video && <button className="btn ml-ai" onClick={()=>setConfirm(confirm==='index'?'':'index')}><ScanText/>AI 识别画面</button>}
          </div>
          {confirm==='index' && <div className="ml-index">
            <span className="hint">{configure ? '请先配置支持图片输入的语言模型。' :
              '将向 '+settings.textModel+' 发送 4 至 5 张采样图，识别画面和可见文字。仅调用一次，可能计费。不会发送原视频或音频。'}</span>
            <div className="row">
              <button className="btn" onClick={()=>setConfirm('')}>取消</button>
              {configure ? <button disabled={!edited.name} className="btn primary" onClick={()=>{
                if (dirty) patch(update)
                close(); modal('settings')
              }}>{dirty?'保存并配置模型':'配置模型'}</button> :
              <button className="btn primary" onClick={analyze}><Sparkles/>开始识别</button>}
            </div>
          </div>}
          {video && marks.length>0 && <div className="row ml-marks ml-wrap">
            <span className="hint">定位画面</span>
            {marks.slice(0,12).map(({time,line},i)=><button key={i} title={line} onClick={()=>jump(time!,true)}><Play size={11}/>{time}s</button>)}
          </div>}
        </section>
        <section className="stack">
          <label className="field">素材名称
            <input value={draft.name} maxLength={128} onChange={e=>setDraft({...draft,name:e.target.value})}/>
          </label>
          <label className="field">标签
            <input value={tagText} placeholder="多个标签用顿号或逗号分隔" maxLength={800} onChange={e=>setTags(e.target.value)}/>
          </label>
          <label className="field">{audio ? '声音描述' : '画面描述'}
            <textarea rows={3} value={draft.description} placeholder={audio?'音色、情绪、使用场景…':'人物、地点、动作、景别和画面文字…'} onChange={e=>setDraft({...draft,description:e.target.value})}/>
          </label>
          {asset.kind!=='image' && <div className="field">
            <div className="between">
              <label htmlFor="ml-subtitles">{video?'字幕与画面索引':'字幕与文字稿'}</label>
              <Upload cls="row ml-sub" multiple={false} onFiles={readSubtitles} accept=".srt,.vtt,.txt"><FileText size={14}/>导入字幕</Upload>
            </div>
            <textarea id="ml-subtitles" rows={5} value={draft.transcript} placeholder="粘贴文字，或导入 SRT、VTT、TXT 文件" onChange={e=>setDraft({...draft,transcript:e.target.value})}/>
          </div>}
        </section>
      </div>
      <div className="between ml-foot ml-wrap">
        {confirm==='discard' ? <>
          <span>有未保存的修改，确定放弃吗？</span>
          <div className="row"><button className="btn" onClick={()=>setConfirm('')}>继续编辑</button><button className="btn danger" onClick={close}>放弃修改</button></div>
        </> : confirm==='remove' ? <>
          <span className="hint">{lock || '从当前项目移除素材和相关描述？本地源文件不会删除。'}</span>
          <div className="row"><button className="btn" onClick={()=>setConfirm('')}>{lock?'知道了':'取消'}</button>
            {!lock && <button className="btn danger" onClick={remove}>确认移除</button>}</div>
        </> : <>
          <button className="row danger" onClick={()=>setConfirm('remove')}><Trash2/>移除素材</button>
          <div className="row"><button className="btn" onClick={safeClose}>取消</button>
            <button className="btn primary" disabled={!edited.name} onClick={()=>{if(dirty)patch(update); close(); notify('素材信息已保存')}}>保存</button></div>
        </>}
      </div>
    </div>
  </Modal>
}

export function MediaLibrary({selection=false, close}: {selection?:boolean, close?:()=>void}) {
  const {p,patch,run,notify,progress} = useStudio()
  const {label,place} = useTimeline()
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState<Filter>('all')
  const [dragging,setDragging] = useState(false)
  const [details,setDetails] = useState<{asset:Asset, seek?:number}>()
  const [picked,setPicked] = useState(()=>unique(p.assetIds.filter(id=>p.assets.some(a=>a.id===id&&visual(a)))))
  const kinds:Filter[] = selection ? ['all','video','image'] : ['all','video','image','audio']
  const matches = useMemo(()=>searchAssets(selection?p.assets.filter(visual):p.assets,query),[p.assets,selection,query])
  const shown = filter==='all' ? matches : matches.filter(a=>a.kind===filter)
  const shownIds = new Set(shown.map(a=>a.id))
  const all = shown.length>0 && shown.every(a=>picked.includes(a.id))
  const toggle = (id:string) => setPicked(prev=>prev.includes(id)?prev.filter(i=>i!==id):[...prev,id])
  const reset = () => {setFilter('all');setQuery('')}

  function importFiles(files:File[]) {
    if (!files.length) return
    run('准备导入素材', async()=>{
      const added: Asset[] = [], errors:string[]=[]
      for (const [i,file] of files.entries()) {
        progress('正在导入素材 '+(i+1)+' / '+files.length)
        try {
          if (file.size > 1024**3) throw Error('单个文件不能超过 1 GB')
          if (selection && (/^audio\//.test(file.type)||/\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name))) throw Error('请选择视频或图片')
          const data=new FormData()
          data.set('file',file)
          const asset=await api<Asset>('/api/upload',data)
          if (selection && !visual(asset)) throw Error('请选择视频或图片')
          added.push(asset)
        } catch(e) { errors.push(file.name+' · '+(e instanceof Error?e.message:'导入失败')) }
      }
      if (added.length) {
        const ids=added.filter(visual).map(a=>a.id)
        patch({assets:[...added,...p.assets],...(!selection?{assetIds:unique([...p.assetIds,...ids])}:{})})
        if (selection) setPicked(prev=>unique([...prev,...ids]))
        reset()
        if (!errors.length) notify('已导入 '+added.length+' 项素材')
      }
      if(errors.length) throw Error((added.length?'已保留 '+added.length+' 项成功导入的素材。':'')+errors.length+' 项未导入。'+errors.slice(0,3).join('；'))
    })
  }
  const uploader=<Upload cls={selection?'btn':'btn primary'} onFiles={importFiles}
    accept={selection?'video/*,image/*':'video/*,image/*,audio/*'}><CloudUpload/>导入素材</Upload>
  const body=<div className={'mediaLib ml-library'+(selection?' ml-picker':'')+(dragging?' ml-drag':'')}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')) {e.preventDefault();setDragging(true)}}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node | null))setDragging(false)}}
    onDrop={e=>{e.preventDefault();setDragging(false);importFiles(Array.from(e.dataTransfer.files))}}>
    <div className="ml-tools">
      <div className="ml-tabs" role="group" aria-label="素材分类">
        {kinds.map(kind=><button key={kind} aria-pressed={kind===filter} onClick={()=>setFilter(kind)}>
          {labels[kind]} <span>{kind==='all'?matches.length:matches.filter(a=>a.kind===kind).length}</span>
        </button>)}
      </div>
      <div className="ml-search">
        <Search size={17}/><input aria-label="搜索素材" placeholder="搜索名称、画面、标签或字幕" value={query} onChange={e=>setQuery(e.target.value)}/>
        {query && <button className="icon" aria-label="清空搜索" onClick={()=>setQuery('')}><X/></button>}
      </div>
      {selection && uploader}
    </div>
    <div className="ml-grid">
      {shown.map(a=>{
        const index=picked.indexOf(a.id)
        const match=matchInfo(a,query)
        const open=()=>selection ? toggle(a.id) : setDetails({asset:a,seek:match?.time})
        const inUse=p.audioId===a.id
        return <article key={a.id} className={'ml-item'+(selection&&index>=0?' ml-picked':'')}>
          <button className="ml-main" aria-label={(selection?'选择':'查看')+a.name} onClick={open} aria-pressed={selection?index>=0:undefined}>
            <Thumbnail asset={a} index={selection?index:undefined}/>
            <span className="ml-name" title={a.name}>{a.name}</span>
          </button>
          {!selection && <button className={'icon ml-place'+(inUse?' ml-inuse':'')} onClick={()=>place(a)}
            title={label(a)} aria-label={a.name+' · '+label(a)}>{inUse?<Minus size={15}/>:<Plus size={16}/>}</button>}
          {match ? <button className="ml-match" onClick={open} title={match.time!=null?'定位到 '+match.time+' 秒':'查看详情'}>{match.content}</button>
          : !selection && <div className="ml-tags">
            {a.tags.length ? a.tags.slice(0,4).map((tag,i)=><button key={i} onClick={()=>setQuery(query===tag?'':tag)} title={tag}>{tag}</button>) :
              <button className="ml-add-tag" onClick={open}><Plus size={12}/>添加标签</button>}
          </div>}
        </article>
      })}
      {!shown.length && <div className="ml-empty">
        {query||filter!=='all' ? <><Search size={34}/><b>没有匹配的素材</b><button className="btn" onClick={reset}>清空筛选</button></>
          : <><Images size={36}/><b>把素材拖到这里</b><span className="hint">{selection?'支持视频和图片':'支持视频、图片和音频'}，单个文件最大 1 GB</span>{uploader}</>}
      </div>}
    </div>
    {selection && <div className="between ml-foot ml-wrap">
      <div className="row">
        <button disabled={!shown.length} className="row ml-all" aria-pressed={all} onClick={()=>setPicked(all?picked.filter(id=>!shownIds.has(id)):unique([...picked,...shownIds]))}>
          <span className={'ml-tick'+(all?' ml-selected':'')}>{all?<Check size={13}/>:picked.some(id=>shownIds.has(id))?<Minus size={12}/>:null}</span>
          {query||filter!=='all'?'全选当前结果':'全选'}
        </button>
        <span className="hint">已选 {picked.length} 项</span>
      </div>
      <div className="row"><button className="btn" onClick={close}>取消</button><button className="btn primary" onClick={()=>{
        if(picked.join('|')!==p.assetIds.join('|'))patch({assetIds:picked})
        close?.()
      }}>确认选择<ChevronRight/></button></div>
    </div>}
  </div>
  if (selection) return <Modal title="选择剪辑素材" width={930} close={()=>close?.()}>{body}</Modal>
  return <Page title="素材库" sub="拖入视频、图片或音频。点击视频可识别画面，建立文字索引。" actions={uploader}>
    {body}
    {details && <Details {...details} close={()=>setDetails(undefined)}/>}
  </Page>
}
