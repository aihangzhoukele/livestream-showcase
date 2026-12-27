import {useId} from 'react'
import {BookMarked,BookOpen,CalendarDays,ClipboardCheck,FileSearch,History,LayoutDashboard,NotebookPen,Settings,Users} from 'lucide-react'
import type {Page} from './types'

export const pages:Record<Page,[string,typeof BookOpen,string,string]>={
  home:['工作台',LayoutDashboard,'#346BFF','#75b7ff'],
  paper:['论文审查',FileSearch,'#346BFF','#78bfff'],
  grade:['自动批卷',ClipboardCheck,'#10b587','#63dcbb'],
  plan:['智能备课',BookOpen,'#8050ed','#c598ff'],
  quiz:['自动出题',NotebookPen,'#ff8733','#ffbd55'],
  mistakes:['错题本',BookMarked,'#ee5262','#ff959b'],
  schedule:['班级课表',CalendarDays,'#3279ef','#6cceff'],
  students:['学生管理',Users,'#0aa690','#50d7c3'],
  history:['历史记录',History,'#5656d1','#a398ff'],
  settings:['系统设置',Settings,'#61708c','#9caac4']
}
export function ToolArt({page}:{page:Page}){
  const tag=useId().replace(/:/g,'')
  const [,Icon,main,second]=pages[page]
  const grad='url(#'+tag+'a)',paper='url(#'+tag+'b)',shine='url(#'+tag+'c)'
  const square=<rect x="12" y="9" width="38" height="47" rx="7" fill={grad}/>
  return <svg className="toolArt" aria-hidden viewBox="0 0 64 64" style={{filter:'drop-shadow(0 4px 4px '+main+'26)'}}>
    <defs>
      <linearGradient id={tag+'a'} x1="0" x2=".52" y1="0" y2="1"><stop stopColor={second}/><stop offset="1" stopColor={main}/></linearGradient>
      <linearGradient id={tag+'b'} x1="0" x2=".9" y1="0" y2="1"><stop stopColor="white"/><stop offset="1" stopColor={second}/></linearGradient>
      <linearGradient id={tag+'c'} x1=".1" x2=".4" y1="0" y2=".9"><stop stopColor="white" stopOpacity=".98"/><stop offset="1" stopColor="white" stopOpacity=".65"/></linearGradient>
    </defs>
    {page==='paper'?<>
      <g transform="rotate(-8 30 34)"><path d="M11 14Q11 7 18 7H37L49 20V48Q49 55 42 55H18Q11 55 11 48Z" fill={grad}/><path d="M36 7V15Q36 21 41 21H49Z" fill={shine}/>
      <path d="M19 23H29M19 30H36M19 37H26" stroke="white" strokeWidth="3.1" strokeLinecap="round"/></g>
      <path d="M50 47L57 55" stroke="#144fce" strokeLinecap="round" strokeWidth="6.5"/>
      <circle cx="43" cy="40" r="12" fill={paper} stroke="#f4fbff" strokeWidth="4.3"/>
      <path d="M37 39Q38 35 42 34" stroke="white" strokeLinecap="round" strokeWidth="2.6" fill="none"/>
    </>:page==='grade'?<>
      <g transform="rotate(6 31 32)">{square}<rect x="17" y="15" width="28" height="35" rx="4" fill={shine}/><rect x="22" y="6" width="18" height="11" rx="4" fill="#00a57e"/><path d="M26 11H36" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M22 25H38M22 32H31M22 39H29" stroke={second} strokeWidth="3.5" strokeLinecap="round"/></g>
      <circle cx="46" cy="44" r="14" fill={grad} stroke="white" strokeWidth="2"/><path d="M39.5 44L44 48.5 52 39.5" stroke="white" strokeWidth="3.7" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </>:page==='plan'?<>
      <path d="M4 17Q4 13 9 14Q22 13 32 20Q43 13 55 14Q60 14 60 18V50Q60 54 55 53Q43 52 32 57Q21 52 9 53Q4 53 4 49Z" fill="#7844ec"/>
      <path d="M7 12Q21 11 32 18Q45 10 57 12V49Q46 47 32 54Q20 47 7 49Z" fill={shine}/>
      <path d="M10 8Q22 8 32 16V52Q21 45 10 45Z" fill={grad}/>
      <path d="M32 16Q42 8 54 8V45Q42 45 32 52Z" fill={paper}/>
      <path d="M16 19L25 22M16 26L25 29" stroke="white" strokeOpacity=".9" strokeWidth="2.7" strokeLinecap="round"/>
      <path d="M45 27Q47 38 57 39Q47 41 45 51Q43 41 33 39Q43 37 45 27" fill="#8844ff" stroke="white" strokeWidth="1.3"/><path d="M56 18L58 24L63 26L58 28L56 34L54 28L49 26L54 24Z" fill="#ffb23d"/>
    </>:page==='quiz'?<>
      <g transform="rotate(-5 31 32)">{square}<rect x="17" y="14" width="28" height="36" rx="4" fill={shine}/>
      <path d="M23 22H37M23 29H32M23 36H29" stroke={main} strokeWidth="3.3" strokeLinecap="round"/></g>
      <g transform="rotate(35 46 36)"><path d="M40 18V50L46 59L52 50V18Q52 11 46 11Q40 11 40 18Z" fill={grad} stroke="#fff6e2" strokeWidth="1.7"/><path d="M40 48L46 58L52 48Z" fill="#ffe0a7"/><path d="M43 54L46 59L49 54Z" fill="#9e562c"/><path d="M40 22H52" stroke="white" strokeWidth="3.5"/><path d="M44 24V47" stroke="#ffe1b2" strokeWidth="2"/></g>
    </>:page==='mistakes'?<>
      <g transform="rotate(-5 30 32)"><rect x="12" y="9" width="41" height="47" rx="7" fill="#d53855"/><rect x="13" y="11" width="38" height="42" rx="5" fill="white"/><rect x="11" y="7" width="42" height="43" rx="6" fill={grad}/>
      <path d="M18 7V50" stroke="#cf3855" opacity=".55" strokeWidth="2.5"/><path d="M35 7V23L40 19L45 23V7" fill="#ffebbe"/>
      <path d="M24 27H39M24 34H33" stroke="white" strokeLinecap="round" strokeWidth="3"/></g>
      <circle cx="47" cy="44" r="13" fill="#fff4f5" stroke="white" strokeWidth="2"/><path d="M43 40L51 48M43 48L51 40" stroke={main} strokeLinecap="round" strokeWidth="3.7"/>
    </>:page==='schedule'?<>
      <g transform="rotate(5 32 31)"><rect x="8" y="12" width="49" height="44" rx="8" fill={grad}/><rect x="10" y="23" width="45" height="31" rx="6" fill={shine}/>
      <path d="M20 7V17M45 7V17" stroke="#2757c6" strokeWidth="5.5" strokeLinecap="round"/>
      {[0,1,2,3,4,5].map(i=><rect key={i} width="7.6" height="7" rx="2" x={17+i%3*12} y={30+Math.floor(i/3)*11} fill={i===1?'#ff9f42':main} opacity={i===1?1:.82}/>)}</g>
    </>:<>{square}<Icon x="17" y="18" width="28" height="28" color="#fff"/></>}
  </svg>
}
export function Avatar(){
 return <svg width="36" height="36" aria-hidden viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="20" fill="#dceaff"/><clipPath id="portrait"><circle cx="20" cy="20" r="20"/></clipPath>
  <g clipPath="url(#portrait)"><path fill="#303448" d="M7 35C11 29 6 12 13 8C24 1 34 11 31 21Q31 29 34 34Z"/>
  <path fill="#ffcfaa" d="M17 24H23V33H17Z"/><path fill="#fff" d="M15 29L20 32L25 29L29 41H11Z"/><path fill="#5072c5" d="M5 40Q6 31 16 29L20 41L24 29Q35 31 36 41Z"/>
  <ellipse cx="20" cy="18" rx="9" ry="10.5" fill="#ffdbbf"/><path d="M10 17Q17 16 22 10Q26 16 30 17L29 11L19 6L11 10Z" fill="#303448"/>
  <g fill="none" strokeWidth="1.1" stroke="#393653"><circle cx="16" cy="19" r="3.1"/><circle cx="24" cy="19" r="3.1"/><path d="M19 19H21M18 24Q20 26 22 24"/></g><circle cx="16" cy="19" r=".8"/><circle cx="24" cy="19" r=".8"/></g>
 </svg>
}
