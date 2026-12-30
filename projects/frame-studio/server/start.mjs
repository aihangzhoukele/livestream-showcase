import express from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {createStore} from './store.mjs'
import {analyzeVideo,inspectMedia,renderVideo} from './media.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const home=process.env.STUDIO_HOME=path.resolve(process.env.STUDIO_HOME||path.join(root,'.studio'))
const media=path.join(home,'media')
fs.mkdirSync(media,{recursive:true,mode:0o700})
const models=await import('./models.mjs')
const store=createStore(home)
const port=Number(process.env.PORT||4137)
const app=express()
app.disable('x-powered-by')
app.use((req,res,next)=>{
 const valid=['127.0.0.1:'+port,'localhost:'+port]
 if(!valid.includes(req.get('host'))||(req.get('origin')&&!valid.includes(req.get('origin').replace(/^http:\/\//,'')))||(req.get('sec-fetch-site')==='cross-site'&&!(req.method==='GET'&&req.path==='/')))
   return res.status(403).end()
 res.set({'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"})
 if(req.path.startsWith('/api'))res.set('Cache-Control','no-store')
 next()
})
app.use(express.json({limit:'15mb'}))
app.use('/media',express.static(media,{immutable:true,maxAge:'1d'}))
app.get('/api/health',(req,res)=>res.json({app:'frame-studio',ok:true}))
app.get('/api/projects',(req,res)=>res.json(store.list()))
app.post('/api/projects',(req,res)=>res.json({id:store.create(req.body.name)}))
app.get('/api/projects/:id',(req,res)=>res.json(store.read(req.params.id)))
app.put('/api/projects/:id',(req,res)=>{store.write(req.params.id,req.body);res.json({ok:true})})
app.get('/api/projects/:id/history',(req,res)=>res.json(store.history(req.params.id)))
app.post('/api/projects/:id/history',(req,res)=>{store.commit(req.params.id,req.body.message,true);res.json(store.history(req.params.id))})
app.post('/api/projects/:id/restore',(req,res)=>res.json(store.restore(req.params.id,req.body.hash)))
app.get('/api/settings',async(req,res)=>res.json(await models.getSettings()))
app.post('/api/settings',async(req,res)=>res.json(await models.saveSettings(req.body)))
app.post('/api/test',async(req,res)=>res.json(await models.testConnection()))
app.post('/api/chat',async(req,res)=>res.json({text:await models.chat(req.body.messages)}))

const allowed=/^\.(mp4|m4v|webm|mov|mkv|avi|mpeg|jpg|jpeg|png|gif|webp|avif|mp3|wav|m4a|aac|ogg|flac)$/i
const upload=multer({storage:multer.diskStorage({destination:media,filename:(req,f,done)=>{
  const ext=path.extname(f.originalname).toLowerCase()
  if(!allowed.test(ext))return done(new Error('暂不支持该文件格式，请使用常见视频、图片或音频文件'))
  done(null,randomUUID()+ext)
}}),limits:{fileSize:1024*1024*1024,files:1}})
function source(url){
 if(typeof url!=='string'||!/^\/(media|demo)\/[\w-]+\.[a-z0-9]+$/.test(url)||!allowed.test(path.extname(url)))throw Error('找不到该素材')
 const input=path.join(url.startsWith('/demo/')?path.join(root,'public/demo'):media,path.basename(url))
 if(!fs.existsSync(input))throw Error('源文件不存在')
 return input
}
async function asset(file,name,description=''){
 const id=path.parse(file).name,thumb=id+'-cover.jpg'
 const metadata=await inspectMedia(file,path.join(media,thumb))
 return {id,name,description,transcript:'',tags:[],url:'/media/'+path.basename(file),thumb:'/media/'+thumb,...metadata}
}
app.post('/api/upload',upload.single('file'),async(req,res)=>{
 const f=req.file
 if(!f)throw Error('请选择素材')
 try{
   const name=Buffer.from(f.originalname,'latin1').toString('utf8')
   res.json(await asset(f.path,path.parse(name.includes('�')?f.originalname:name).name))
 }catch(e){fs.rmSync(f.path,{force:true});throw e}
})
app.post('/api/analyze',async(req,res)=>res.json(await analyzeVideo(source(req.body.url))))
app.post('/api/describe',async(req,res)=>{
 const inputPath=source(req.body.url), info=await inspectMedia(inputPath)
 if(info.kind!=='video')throw Error('请选择视频')
 res.json(await models.describeVideo({inputPath,duration:info.duration}))
})

const jobs=new Map()
function startJob(res,run){
 const id=randomUUID(),task={progress:0,status:'running'}
 jobs.set(id,task);res.json({id})
 Promise.resolve().then(()=>run(p=>{task.progress=Math.min(1,Math.max(0,p))})).then(result=>{
   Object.assign(task,{status:'done',progress:1,result})
 }).catch(e=>Object.assign(task,{status:'error',error:e.message})).finally(()=>setTimeout(()=>jobs.delete(id),3600000).unref())
}
app.get('/api/job/:id',(req,res)=>res.json(jobs.get(req.params.id)||{status:'error',error:'任务已过期'}))
app.post('/api/generate',(req,res)=>{
 const {kind,prompt,ratio,url,reference}=req.body
 if(!['video','image'].includes(kind)||!prompt?.trim())throw Error('请填写提示词')
 const outputPath=path.join(media,randomUUID()+(kind==='video'?'.mp4':'.png'))
 startJob(res,async onProgress=>{
   const params={prompt,ratio,outputPath,onProgress}
   if(kind==='video')await models.generateVideo({...params,inputPath:source(url)})
   else await models.generateImage({...params,referencePath:reference?source(reference):undefined})
   return asset(outputPath,prompt.slice(0,24),prompt)
 })
})
app.post('/api/export',(req,res)=>{
 const {project:p,resolution}=req.body
 const outputPath=path.join(media,randomUUID()+'.mp4')
 const find=id=>p.assets.find(a=>a.id===id)
 const clips=p.clips.map(c=>{
   const a=find(c.assetId)
   if(!a)throw Error('请先补齐缺失素材')
   return {path:source(a.url),kind:a.kind,hasAudio:a.hasAudio,start:c.start,duration:c.duration,caption:c.caption}
 })
 const audioPath=p.audioId?source(find(p.audioId)?.url):undefined
 startJob(res,async onProgress=>{
   await renderVideo({clips,ratio:p.ratio,resolution,muted:p.muted,showCaptions:p.showCaptions,transition:p.transition,audioPath,audioVolume:p.audioVolume,outputPath,onProgress})
   return {url:'/media/'+path.basename(outputPath)}
 })
})
app.use('/api',(req,res)=>res.status(404).json({error:'找不到接口'}))
app.use(express.static(path.join(root,'dist')))
app.use((err,req,res,next)=>{
 if(res.headersSent)return next(err)
 const message=err.code==='LIMIT_FILE_SIZE'?'单个文件不能超过 1 GB':err.message
 res.status(400).json({error:message||'操作失败'})
})
app.listen(port,'127.0.0.1',()=>console.log('帧序已启动 http://127.0.0.1:'+port))
