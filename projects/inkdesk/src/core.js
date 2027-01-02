import { marked } from 'marked'
import DOMPurify from 'dompurify'

export const uid = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export const displayDate = (date, time = false) =>
  new Date(date).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
export const wordCount = (s) =>
  (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[a-zA-Z0-9À-ž]+/gu) || []).length
export const fonts = [
  '默认黑体',
  '宋体',
  '楷体',
  '仿宋',
  '黑体',
  '苹方',
  '微软雅黑',
  '思源宋体',
  'Times New Roman',
  'Arial',
  'Georgia',
]
export function family(f) {
  const mac = {
    宋体: 'Songti SC, SimSun, STSong, serif',
    楷体: 'Kaiti SC, KaiTi, STKaiti, serif',
    仿宋: 'STFangsong, FangSong, serif',
    苹方: 'PingFang SC, sans-serif',
    黑体: 'Heiti SC, SimHei, sans-serif',
    微软雅黑: 'Microsoft YaHei, sans-serif',
    思源宋体: 'Source Han Serif SC, Noto Serif CJK SC, Songti SC, serif',
    默认黑体: '-apple-system, BlinkMacSystemFont, PingFang SC, Microsoft YaHei, sans-serif',
  }
  return mac[f] || f
}
export const styles = { title: '文章标题', h1: '一级标题', h2: '二级标题', body: '正文' }
const base = { font: '默认黑体', align: 'left', bold: true, color: '#202437', line: 1.55, indent: 0 }
export const samples = [
  {
    id: 'paper',
    name: '学术论文',
    rules: '摘要、关键词、引言、分节论述与结论。引用以 [1] 标注，文末按出现顺序列出参考文献。',
    title: { ...base, size: 28 },
    h1: { ...base, size: 21 },
    h2: { ...base, size: 18 },
    body: { ...base, bold: false, size: 16, line: 2, color: '#353a4a' },
  },
  {
    id: 'journal',
    name: '中文期刊',
    rules: '题名、摘要、关键词、正文和参考文献。正文用一、（一）分级。',
    title: { ...base, size: 29, font: '黑体', align: 'center' },
    h1: { ...base, size: 21, font: '黑体' },
    h2: { ...base, size: 18, font: '楷体' },
    body: { ...base, font: '宋体', bold: false, size: 16, line: 1.8, indent: 2 },
  },
  {
    id: 'essay',
    name: '专栏随笔',
    rules: '以具体场景开头，分节展开，短段落叙述，结尾回到开篇。',
    title: { ...base, size: 32, font: '宋体', color: '#27395a' },
    h1: { ...base, size: 23, color: '#5367ab' },
    h2: { ...base, size: 19, color: '#5367ab' },
    body: { ...base, font: '宋体', bold: false, size: 18, line: 2.1, color: '#333747' },
  },
]
export function fmtVars(fmt) {
  const vars = {}
  for (const key of Object.keys(styles)) {
    let f = fmt[key]
    Object.assign(vars, {
      [key + '-font']: family(f.font),
      [key + '-size']: f.size + 'px',
      [key + '-weight']: f.bold ? 700 : 400,
      [key + '-color']: f.color,
      [key + '-align']: f.align,
      [key + '-line']: f.line,
      [key + '-indent']: f.indent + 'em',
    })
  }
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => ['--' + k, v]))
}
export function plain(html) {
  const node = document.createElement('div')
  node.innerHTML = DOMPurify.sanitize(
    html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|h\d|li|blockquote)>/gi, '$&\n'),
  )
  return node.textContent.replace(/\n{3,}/g, '\n\n').trim()
}
export function escape(s) {
  const el = document.createElement('span')
  el.textContent = s
  return el.innerHTML
}
export const paragraphs = (s) =>
  s
    .trim()
    .split(/\n+/g)
    .map((p) => '<p>' + escape(p) + '</p>')
    .join('')
export const rich = (s) =>
  DOMPurify.sanitize(marked.parse(s, { breaks: true }), {
    ALLOWED_TAGS: ['h1', 'h2', 'h3', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote', 'p', 'br', 'hr', 's'],
  }).replace(/<(\/?)h3>/g, '<$1h2>')
export function cleanFormat(html) {
  const node = document.createElement('div')
  node.innerHTML = DOMPurify.sanitize(html)
  for (const el of node.querySelectorAll('[style]')) el.removeAttribute('style')
  return node.innerHTML
}
export function download(content, type, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2500)
}
export async function api(route, body = {}) {
  let res
  try {
    res = await fetch('/api/' + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw Error('无法连接本机服务，请检查工作台是否已启动。')
  }
  const result = await res.json()
  if (!res.ok) throw Object.assign(Error(result.error || '请求失败'), { status: res.status })
  return result
}

export function newDoc(title = '', html = '<p></p>', format = samples[0]) {
  return { id: uid(), title, html, format, updatedAt: now(), createdAt: now(), voice: 'academic' }
}
export function seed() {
  const doc = newDoc(
    '生成式人工智能与高等教育变革',
    `
<p><strong>摘要：</strong>生成式人工智能的兴起，正在改变高等教育中知识生产、传播与应用的方式。本文从教学模式、学习体验与评价体系三个维度，探讨生成式人工智能对高等教育的影响，并进一步讨论技术应用中的伦理边界与治理路径。</p>
<p><strong>关键词：</strong>生成式人工智能；高等教育；教学创新；教育评价</p>
<h1>一、引言</h1>
<p>当学生可以在几秒钟内获得一篇结构完整的论文时，大学课堂究竟应该教什么？这个问题将我们带回到高等教育的起点，重新审视知识获取与能力培养之间的关系。</p>
<p>以大语言模型为代表的生成式人工智能，正逐步进入课程设计、课堂互动和学术研究等环节。与以往的教育技术相比，它能够根据学习者提出的问题，生成具有情境针对性的内容，并在多轮对话中调整反馈。</p>
<h1>二、教学模式的重构</h1>
<h2>（一）从知识传授到协同探究</h2>
<p>在传统课堂中，教师通常承担着知识组织与传递的主要职责。引入生成式人工智能后，教师可以把更多课堂时间留给问题的提出、证据的辨析以及不同观点之间的讨论。</p>
<p>以一门城市研究课程为例，学生可以先让模型针对同一街区提出几种更新方案，再带着方案来到现场。街巷的尺度、商户的意见、居民的出行习惯，都可能成为修订方案的依据。课堂讨论由此转向一个更具体的问题：哪些判断得到了现场材料的支持？</p>
<h2>（二）反馈如何进入学习过程</h2>
<p>即时反馈的价值取决于学生能否理解并检验建议。教师可以要求学生保留初稿，标记每一次修改的依据，并解释自己拒绝某条建议的理由。借助这一过程，原本隐藏在终稿背后的判断得以呈现。</p>
<h1>三、学习体验与评价方式的变化</h1>
<p>若评价仅仅围绕最终作业展开，教师很难区分学生的独立贡献与工具的生成结果。将问题清单、资料笔记、修改记录和口头答辩纳入评价，可以帮助教师理解学生如何形成判断。</p>
<p>评价方案仍需通过课堂研究来检验。后续研究可以比较不同反馈条件下学生的修订行为，结合访谈、学习日志与迁移任务，观察其是否能在新情境中独立运用已有知识。</p>
<h1>四、结语</h1>
<p>回到开篇的问题，当答案变得容易获得，课堂需要为追问、核验和讨论留出空间。大学教育的重要任务之一，是让学习者能够说明自己为什么相信一个答案，又愿意依据什么证据改变它。</p>`,
  )
  doc.example = true
  const second = newDoc(
    '数字化转型中的教师角色',
    '<h1>研究笔记</h1><p>教师在课堂中何时提供提示，何时留出独立思考的时间？可从课堂观察、教案与学生访谈三个角度整理证据。</p>',
  )
  const third = newDoc(
    '人工智能时代的学习评价',
    '<h1>问题与思路</h1><p>如何从作业的多次修改记录中识别学生的判断过程？尝试对照原始草稿、修改依据及课堂答辩。</p>',
  )
  second.example = third.example = true
  return {
    schema: 1,
    docs: [doc, second, third],
    current: doc.id,
    formats: samples,
    voices: [
      {
        id: 'academic',
        name: '学术严谨',
        rules: '界定问题和适用范围，再结合证据展开论证。用词准确、克制，区分发现与推测，保留引文与不确定性。',
        samples: [],
      },
      {
        id: 'brief',
        name: '简洁清晰',
        rules: '先交代核心观点，每段围绕一个问题展开。多用短句和动词，删去空泛铺垫与重复修饰。',
        samples: [],
      },
      {
        id: 'essay',
        name: '叙事随笔',
        rules: '从一个可感知的细节切入，以具体人物或情境串联思考。长短句交错，收尾呼应开篇。',
        samples: [],
      },
    ],
    quotes: [
      {
        id: uid(),
        text: '当答案变得容易获得，课堂需要为追问、核验和讨论留出空间。',
        source: '示例 · ' + doc.title,
        tag: '教育',
      },
      {
        id: uid(),
        text: '好的问题，往往藏在两份证据相互抵触的地方。',
        source: '示例 · 研究札记',
        tag: '研究',
      },
      {
        id: uid(),
        text: '初稿记录的是我想说什么，修改留下的是我为什么这样说。',
        source: '示例 · 写作札记',
        tag: '写作',
      },
    ],
    library: [],
  }
}
