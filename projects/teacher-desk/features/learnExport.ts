import type {Step} from './learnContent'

function name(title:string){
  return title.replace(/[\\/:*?"<>|]/g,'_').slice(0,60)
}
export function saveText(title:string,content:string){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/plain;charset=utf-8'}))
  a.download=name(title)+'.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export function printText(title:string,content:string){
  // Use a separate document so the application navigation and the answer key stay off the worksheet.
  const frame=document.createElement('iframe')
  frame.title='打印预览'
  frame.style.cssText='position:fixed;left:-2000px;top:0;width:800px;height:1100px;border:0'
  document.body.appendChild(frame)
  const win=frame.contentWindow!
  const doc=win.document
  doc.title=title
  doc.documentElement.lang='zh-CN'
  const style=doc.createElement('style')
  style.textContent='@page{size:A4;margin:20mm} body{font:12pt/1.8 "PingFang SC","Microsoft YaHei",sans-serif;color:#12233b} h1{font-size:20pt}p{white-space:pre-wrap;break-inside:avoid;overflow-wrap:anywhere}'
  doc.head.appendChild(style)
  const heading=doc.createElement('h1')
  heading.textContent=title
  doc.body.appendChild(heading)
  for(const s of content.split('\n\n')){
    const p=doc.createElement('p')
    p.textContent=s||'　'
    doc.body.appendChild(p)
  }
  win.onafterprint=()=>frame.remove()
  win.focus()
  win.print()
  setTimeout(()=>frame.remove(),120000)
}
export async function saveDeck(title:string,meta:string,parts:Step[],cards:Step[]){
  const {default:PptxGenJS}=await import('pptxgenjs')
  const deck = new PptxGenJS()
  deck.layout='LAYOUT_WIDE'
  deck.title=title
  deck.author='教师工作台'
  deck.theme={headFontFace:'Microsoft YaHei',bodyFontFace:'Microsoft YaHei'}
  const base={fontFace:'Microsoft YaHei',margin:0,fit:'shrink' as const,wrap:true,lang:'zh-CN'}
  const pages = [
    {label:'课堂导入',title,body:meta},
    ...parts.slice(0,-1).map(p=>({...p,label:'课堂学习'})),
    ...cards.map(p=>({...p,label:'知识卡片'})),
    {...parts[parts.length-1],label:'课后练习'},
  ]
  pages.forEach((part,i)=>{
    const slide=deck.addSlide()
    const cover=i===0, card=part.label==='知识卡片'
    const ink=cover?'FFFFFF':'1A304F',accent=cover?'D2E8FF':card?'087B72':'3159BE'
    slide.background={color:cover?'284DAF':card?'EAF8F4':'F5F8FF'}
    slide.addText(part.label,{...base,x:.84,y:.68,w:4,h:.42,fontSize:17,bold:true,color:accent})
    slide.addText(part.title,{...base,x:.84,y:cover?2.2:1.5,w:11.65,h:cover?1.65:1.05,color:ink,fontSize:cover?48:35,bold:true})
    slide.addText(part.body,{...base,x:.84,y:cover?4.18:2.98,w:11.55,h:cover?1.3:3.12,color:cover?'E5EDFF':ink,fontSize:cover?23:26,valign:'top',paraSpaceAfter:10})
    if(!cover)slide.addText(title,{...base,x:.84,y:6.58,w:9.8,h:.42,fontSize:14,color:accent})
    slide.addText((i+1)+' / '+pages.length,{...base,x:10.86,y:6.58,w:1.55,h:.42,fontSize:14,color:accent,align:'right'})
  })
  await deck.writeFile({fileName:name(title)+'.pptx'})
}
