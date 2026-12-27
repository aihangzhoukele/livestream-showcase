import Papa from 'papaparse'
import type {Student} from './types'

export async function readMaterial(file: File) {
  if (file.size > 10 * 1024 * 1024) throw new Error('请使用不超过 10 MB 的文件。')
  const data = await file.arrayBuffer()
  if (/\.docx$/i.test(file.name)) {
    const mammoth = (await import('mammoth/mammoth.browser.min.js')).default
    return (await mammoth.extractRawText({arrayBuffer: data})).value.trim()
  }
  if (/\.pdf$/i.test(file.name)) {
    const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
    if (typeof window !== 'undefined') pdf.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
    const job = pdf.getDocument({data, isEvalSupported:false})
    try {
      const doc = await job.promise
      if (doc.numPages > 100) throw new Error('请拆分为 100 页以内的文档再审查。')
      const pages = []
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const {items} = await page.getTextContent()
        pages.push(items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join(''))
        page.cleanup()
      }
      return pages.join('\n').trim()
    } finally { await job.destroy() }
  }
  if (!/\.(txt|csv|md|tsv)$/i.test(file.name)) throw new Error('不支持该文件格式。')
  try { return new TextDecoder('utf-8',{fatal:true}).decode(data).trim() }
  catch { return new TextDecoder('gb18030').decode(data).trim() }
}

export function saveText(filename:string, text:string, isCSV = false) {
  const url = URL.createObjectURL(new Blob(['\ufeff',text], {type:isCSV ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8'}))
  const link = document.createElement('a')
  link.download = filename.replace(/[\\/:*?"<>|]/g, '_')
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function toCSV(input:(string|number)[][]) {
  return Papa.unparse(input, {escapeFormulae:true})
}

export const checks = ['结构与论证','数据与方法','引文规范','语言表达']
export type Finding = {title:string; detail:string; advice:string}

export function inspect(text:string): Finding[] {
  const markers = [
    ['摘要',/摘\s*要|abstract/i], ['关键词',/关\s*键\s*词|keywords/i],
    ['研究方法',/方\s*法|实验设计|研究设计|methods/i], ['结论',/结\s*论|小\s*结|总\s*结|conclusion/i],
  ] as const
  const missing = markers.filter(([,m])=>!m.test(text)).map(([name])=>name)
  const statements = text.split(/(?<=[。！？；\n])/).map(t=>t.trim()).filter(Boolean)
  const longest = statements.reduce((a,b)=>a.length>b.length?a:b,'')
  const claim = statements.find(t=>/证明了?|一定|必然|显著|导致|均能|均可/.test(t))
  const stats = text.match(/\d+(?:\.\d+)?[%％]/g) ?? []
  const references = text.split(/参考文献|references/i)
  const numberTags = (value:string)=>Array.from(value.matchAll(/[\[［【](\d+)[\]］】]/g),m=>m[1])
  const cited = Array.from(new Set(numberTags(references[0])))
  const listed = numberTags(references.slice(1).join(''))
  const absent = cited.filter(n=>!listed.includes(n))
  return [
    {title:checks[0], detail:missing.length ? '尚未识别到这些结构标记：'+missing.join('、')+'。' : '已识别摘要、关键词、研究方法和结论等结构标记。',
      advice:missing.length ? '根据作业要求，补齐必要部分，摘要中简述研究问题、方法和主要发现。' : '逐条对照引言中的研究问题和结论，确认结论都有正文证据支撑。'},
    {title:checks[1], detail:stats.length ? '发现 '+stats.length+' 处百分比，包括 '+stats.slice(0,3).join('、')+'。' : '未发现用百分号标记的比例数据。',
      advice:stats.length ? '为每个比例标明样本数与总人数。若分组比较，请说明分组依据和其他变量如何控制。' : '实证研究可补充样本来源、时间和测量方法。理论研究可逐项写明前提和推导依据。'},
    {title:checks[2],detail:'识别到 '+cited.length+' 个正文单编号引用和 '+listed.length+' 个文末编号。'+(absent.length ? '文末未匹配 '+absent.slice(0,8).map(n=>'['+n+']').join('、')+'。':''),
      advice:references.length<2 ? '若使用了外部资料，请在对应论据后标注来源，并在文末列出参考文献。' : '对照原始文献核实作者、年份、出版信息及引文页码。作者年份制和合并编号请手动核对。'},
    {title:checks[3], detail:claim ? '留意强判断表述：“'+claim.slice(0,72)+(claim.length>72?'…':'')+'”' : '按中文句末标点与换行粗分，最长一句约 '+longest.length+' 字。',
      advice:claim ? '若只有观察性数据，可以改为“在本次样本中观察到……”，并写明仍需验证的因素。' : longest.length>65 ? '建议拆分“'+longest.slice(0,28)+'…”一段，分别说明事实和推论。' : '检查专业术语是否前后一致，确保首次出现的缩写有解释。'}
  ]
}

const normalize = (v:string)=>v.normalize('NFKC').trim().toUpperCase()
function splitAnswers(value:string) {
  const s = normalize(value)
  if (/[,、;\t]/.test(s)) return s.split(/[,、;\t]/).map(a=>a.trim())
  if (/^[A-H]{2,}$/.test(s)) return s.split('')
  return s.split(/\s+/)
}

export type MarkRow = {student:Student; answers:string[]; wrong:number[]; score:number}
export type MarkSheet = {title:string; key:string[]; questions:string[]; rows:MarkRow[]}

export function markSheet(students:Student[], title:string, reference:string, content:string, stems:string):MarkSheet {
  const key=splitAnswers(reference)
  if (key.some(k=>!k)) throw new Error('请为每题填写正确答案，不能留空。')
  if (key.length>150) throw new Error('一次最多批改 150 道题。')
  if (!content.trim()) throw new Error('请导入或填写学生答卷。')
  const questions = stems.split('\n').map(q=>q.trim())
  if (stems.trim() && questions.length > key.length) throw new Error('题干行数超过了标准答案数量，请核对。')
  const raw = content.trim().replace(/，/g,',')
  const csv = Papa.parse<string[]>(raw, {delimiter:raw.split(/\r?\n/)[0].includes('\t') ? '\t' : ',',skipEmptyLines:'greedy'})
  if (csv.errors.length) throw new Error('表格格式有误，请检查引号或重新下载模板。')
  const rows = csv.data.map(line=>line.map(v=>v.trim()))
  const header = /^(学号|姓名|学生姓名|学生|编号|学号或姓名)$/.test(rows[0]?.[0]) ? rows.shift() : null
  if (!rows.length) throw new Error('未读到学生答卷，请检查表格内容。')
  const seen = new Set<string>()
  const results = rows.map((row, i) => {
    const at = '第 '+(i+(header?2:1))+' 行'
    const entry = row[0] || ''
    const isNumber = /^\d+$/.test(entry)
    const exact = students.filter(s=>s.number===entry)
    const matches = exact.length ? exact : students.filter(s=>s.name===entry || (isNumber && s.number.replace(/^0+(?=\d)/,'')===entry.replace(/^0+(?=\d)/,'')))
    if (!entry || !matches.length) throw new Error(at+'的“'+entry+'”不在当前名单中，请检查班级或先登记学生。')
    if (matches.length>1) throw new Error(at+'的姓名或编号重复，请改用完整学号。')
    const student = matches[0]
    if (seen.has(student.id)) throw new Error(at+'重复提交了 '+student.name+' 的答卷。')
    seen.add(student.id)
    const withName = header ? /^(学生姓名|姓名)$/.test(header[1]) : row[1]===student.name && row.length===key.length+2
    if (withName && row[1]!==student.name) throw new Error(at+'的学号与姓名不一致，请检查。')
    const data = row.slice(withName?2:1)
    const answers = data.length===1 && key.length>1 ? splitAnswers(data[0]) : data
    if (answers.length!==key.length) throw new Error(at+'有 '+answers.length+' 个答案，应为 '+key.length+' 个。缺答请保留空列。')
    const wrong = key.map((k,j)=>normalize(answers[j])===k ? -1 : j).filter(j=>j>=0)
    return {student, answers, wrong, score:Math.round(1000*(key.length-wrong.length)/key.length)/10}
  })
  return {title:title.trim() || '客观题测验', key, questions, rows:results}
}

export function stemAt(sheet:MarkSheet,index:number) {
  return sheet.questions[index] || sheet.title+' · 第 '+(index+1)+' 题（待补充题干）'
}

export function gradeCSV(sheet:MarkSheet) {
  return toCSV([
    ['学号','姓名','百分制得分','错题题号',...sheet.key.map((a,i)=>'第'+(i+1)+'题（参考 '+a+'）')],
    ...sheet.rows.map(r=>[r.student.number,r.student.name,r.score,r.wrong.map(i=>i+1).join('、'),...r.answers])
  ])
}
