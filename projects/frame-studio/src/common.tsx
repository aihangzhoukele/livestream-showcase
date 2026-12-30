import {createContext,useContext,useEffect,type ReactNode,type Dispatch,type SetStateAction} from 'react'
import {createPortal} from 'react-dom'
import {X,Plus,Check,ChevronDown} from 'lucide-react'
import type {Asset,Project,Settings,Clip,Ratio,Shot} from './types'
export type Route='edit'|'director'|'drama'|'image'|'video'|'shots'|'scene'|'assets'|'templates'|'docs'
export type Dialog='settings'|'versions'|'projects'|'export'|'selection'|'help'|''
export interface Studio{
 p:Project;patch:(v:Partial<Project>)=>void;go:(page:Route)=>void;route:Route;
 run:(label:string,fn:()=>Promise<void>)=>Promise<void>;notify:(s:string)=>void;
 upload:(files:File[])=>Promise<Asset[]>;settings:Settings;setSettings:(s:Settings)=>void;
 modal:(s:Dialog)=>void;undo:()=>void;redo:()=>void;canUndo:boolean;canRedo:boolean;
 edit:(shots?:Shot[])=>void;save:()=>Promise<void>;id:string;
 switchTo:(id:string)=>void;restore:(hash:string)=>void;
 prompt:string;setPrompt:(s:string)=>void;imageId:string;setImageId:(s:string)=>void;
 useAI:boolean;setAI:Dispatch<SetStateAction<boolean>>;progress:(s:string)=>void;
}
export const StudioCtx=createContext<Studio>(null!)
export const useStudio=()=>useContext(StudioCtx)
export const uid=()=>crypto.randomUUID()
export const duration=(clips:Clip[])=>clips.reduce((s,c)=>s+c.duration,0)
const two=(n:number)=>String(Math.floor(n)).padStart(2,'0')
export const clock=(t:number,frames=false)=>two(t/60)+':'+two(t%60)+(frames?':'+two((t%1)*30+.0001):'')
export const sleep=(n:number)=>new Promise(r=>setTimeout(r,n))
export async function api<T=any>(url:string,data?:unknown,method?:string):Promise<T>{
 const multi=data instanceof FormData
 const r=await fetch(url,{method:method||(data!==undefined?'POST':'GET'),headers:multi?{}:{'Content-Type':'application/json'},body:multi?data:JSON.stringify(data)})
 if(!r.ok)throw Error((await r.json().catch(()=>null))?.error||'操作失败，请检查工作台服务')
 return r.json()
}
export async function job<T=any>(path:string,data:unknown,progress:(n:number)=>void):Promise<T>{
 const {id}=await api(path,data)
 while(true){
   await sleep(550)
   const state=await api('/api/job/'+id)
   if(state.status==='error')throw Error(state.error)
   if(state.status==='done')return state.result
   progress(Math.round(state.progress*100))
 }
}
export function Page({title,sub,actions,children}:{title:string,sub?:ReactNode,actions?:ReactNode,children:ReactNode}){
 return <div className="page"><div className="page-inner"><div className="between page-head"><div><h1>{title}</h1>{sub&&<div className="muted">{sub}</div>}</div><div className="row">{actions}</div></div>{children}</div></div>
}
export function Modal({title,close,width=530,children}:{title:string,close:()=>void,width?:number,children:ReactNode}){
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.querySelector('.busy')&&document.querySelectorAll('.modalwrap').length===1)close()};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[close])
 return createPortal(<div className="modalwrap" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section role="dialog" aria-modal="true" aria-label={title} className="modal" style={{width}}><header className="between"><h2>{title}</h2><button className="icon" aria-label="关闭" onClick={close}><X size={19}/></button></header>{children}</section></div>,document.body)
}
export function Upload({onFiles,accept='video/*,audio/*,image/*',children,cls='btn',multiple=true}:{onFiles:(files:File[])=>void,accept?:string,children?:ReactNode,cls?:string,multiple?:boolean}){
 return <label tabIndex={0} role="button" onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.querySelector('input')?.click()}} className={cls}><input hidden type="file" multiple={multiple} accept={accept} onChange={e=>{const files=Array.from(e.target.files||[]);if(files.length)onFiles(files);e.target.value=''}}/>{children||<><Plus/>导入素材</>}</label>
}
export function Aspect({value,change}:{value:Ratio,change:(r:Ratio)=>void}){
 return <label className="aspect"><i style={{aspectRatio:value.replace(':','/')}}/>{value}<ChevronDown size={13}/><select aria-label="画幅" value={value} onChange={e=>change(e.target.value as Ratio)}>{['16:9','9:16','1:1'].map(e=><option key={e}>{e}</option>)}</select></label>
}
export function Mode(){
 const {settings,modal,useAI,setAI}=useStudio()
 return <button className="mode row" onClick={()=>settings.hasKey?setAI(v=>!v):modal('settings')} title={settings.hasKey?'切换本地规则与大模型':'配置 API 接入大模型'}><i className={useAI?'online':''}/>{useAI?'大模型':'本地模式'}<ChevronDown size={12}/></button>
}
export function Choice({active}:{active:boolean}){return <span className={'choice '+(active?'checked':'')}>{active&&<Check size={12} strokeWidth={3}/>}</span>}
export const transitions={cut:'直接切换',fade:'淡入淡出',dissolve:'交叉叠化'}
