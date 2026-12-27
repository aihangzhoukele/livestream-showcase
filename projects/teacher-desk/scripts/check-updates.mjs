import {readFileSync} from 'node:fs'
const {dependencies}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url)))
const modules=['pdfjs-dist','pptxgenjs','mammoth','read-excel-file','papaparse']
const rows=await Promise.all(modules.map(async name=>{
  const current=dependencies[name]
  try{
    const res=await fetch('https://registry.npmjs.org/'+name+'/latest',{signal:AbortSignal.timeout(15000)})
    if(!res.ok)throw new Error(String(res.status))
    const {version,repository}=await res.json()
    return {name,current,latest:version,action:version===current?'已匹配':version.split('.')[0]===current.split('.')[0]?'同主版本，可测试升级':'跨主版本，请检查兼容性',source:repository?.url?.replace(/^git\+/,'')}
  }catch{process.exitCode=1;return {name,current,action:'查询失败'}}
}))
console.table(rows)
