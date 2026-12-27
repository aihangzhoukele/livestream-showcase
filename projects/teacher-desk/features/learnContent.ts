export type Step = {title:string; body:string}
export type Plan = {
  goals:string; focus:string; steps:Step[]; homework:string; cards:Step[]
}
export type Question = {question:string; answer:string; explanation:string}
export type Practice = {questions:Question[]; approaches:Step[]}
export const defaultTopic = '一次函数的图像与性质'

const linear:Plan = {
  goals:'能用两点法画出一次函数的图像，并根据 k 的正负判断增减性。给出一条直线时，能读出它与 y 轴的交点。',
  focus:'区分斜率 k 和截距 b 的作用。学生容易把“截距为负”误读成“函数值随 x 增大而减小”。',
  steps:[
    {title:'情境导入',body:'一支蜡烛长 16 厘米，每分钟燃烧 2 厘米。请同桌列出前 3 分钟的剩余长度，写出长度 y 与时间 x 的关系式。'},
    {title:'动手描点',body:'在同一坐标系画出 y = 2x − 3 与 y = −2x − 3。先取 x = 0 和 x = 2 描点连线，再用 x = 1 验证。两条直线在哪一点相交？'},
    {title:'对比探究',body:'固定 k = 2，把 b 从 −3 改成 1。请描述直线怎样移动。接着固定 b = 1，把 k 改成 −2，解释图像的变化。'},
    {title:'随堂检验',body:'写出一条经过 (0, −3) 且从左向右上升的直线。交换答案，用两个不同的 x 值检验同桌的结论。'},
  ],
  homework:'画出 y = −2x + 16 在 0 ≤ x ≤ 8 的图像，并解释为什么蜡烛问题中只保留一段线段。',
  cards:[
    {title:'两点法',body:'一次函数 y = kx + b（k ≠ 0）的图像是直线。取两个不同的 x 值，算出对应的 y 值，描出两点后连成直线。'},
    {title:'斜率与增减性',body:'k > 0 时，y 随 x 增大而增大。k < 0 时，y 随 x 增大而减小。判断时应从左向右看。'},
    {title:'截距与平移',body:'令 x = 0 得 y = b，图像与 y 轴交于 (0, b)。保持 k 不变，b 增大 4 时图像整体上移 4 个单位。'},
  ],
}
const triangle:Plan = {
  goals:'在直角三角形中准确指出斜边，能根据两条已知边长求出第三边的长度。',
  focus:'先确认直角，再辨认斜边。求直角边时应先做平方差，再取正平方根。',
  steps:[
    {title:'情境导入',body:'长 4 米、宽 3 米的长方形草坪，对角线有多长？请先估计，再在方格纸上按比例画图。'},
    {title:'拼图探究',body:'四个全等直角三角形围成一个边长为 a + b 的正方形，中间留出边长为 c 的正方形。写出两种面积表达式。'},
    {title:'推导公式',body:'化简 (a + b)² = 4 × ab ÷ 2 + c²，得到 a² + b² = c²。回到草坪问题，验证对角线长为 5 米。'},
    {title:'随堂检验',body:'一架长 13 米的梯子靠在竖直墙面上，梯脚距墙 5 米。画图标出斜边，再计算梯顶离地高度。'},
  ],
  homework:'测量自己课桌桌面的长和宽，计算对角线长度。用尺子复测，说说两次结果产生差异的可能原因。',
  cards:[
    {title:'找斜边',body:'直角三角形中，直角所对的边是斜边，斜边最长。把斜边标为 c，另外两边标为 a 和 b。'},
    {title:'求斜边',body:'已知两条直角边长 a、b，先算 a² + b²，再取正平方根。例如 a = 6，b = 8 时，c = 10。'},
    {title:'求直角边',body:'已知斜边长 c 和直角边长 a，由 b² = c² − a² 得 b = √(c² − a²)。最后检查 b 是否小于 c。'},
  ],
}
export function localPlan(topic:string) {
  if (/^(勾股定理|勾股定理的应用)$/.test(topic)) return triangle
  if (/^(一次函数|一次函数的图像与性质)$/.test(topic)) return linear
}
export function localPractice(topic:string, count:number, difficulty:string, type:string, seed:number, variants=false): Practice | undefined {
  const geometry = /勾股定理/.test(topic)
  if (!geometry && !/^(一次函数|一次函数的图像与性质|一次函数的应用|一次函数求值)$/.test(topic)) return
  const questions:Question[]=[]
  const triples = [[3,4,5],[5,12,13],[8,15,17],[7,24,25],[9,12,15],[9,40,41],[12,16,20],[20,21,29],[12,35,37],[10,24,26]]
  for(let i=0; i<count; i++){
    const index=(i+seed)%10
    const level=variants ? i : ['基础','进阶','挑战'].indexOf(difficulty)
    let question:string, value:number, explanation:string
    if(geometry){
      const [a,b,c]=triples[index]
      if(level===0){
        question=`直角三角形的两条直角边长为 ${a} 和 ${b}，求斜边长。`
        value=c
        explanation=`由勾股定理，斜边长的平方为 ${a}² + ${b}² = ${c*c}，所以斜边长为 ${c}。`
      }else if(level===1){
        question=`直角三角形的斜边长为 ${c}，其中一条直角边长为 ${a}，另一条直角边长是多少？`
        value=b
        explanation=`设另一条直角边长为 x，x² = ${c}² − ${a}² = ${b*b}。边长为正，得 x = ${b}。`
      }else{
        question=`一块长 ${b} 米、宽 ${a} 米的长方形草地。从一个角到对角，沿对角线走比沿相邻两边走少几米？`
        value=a+b-c
        explanation=`对角线长 √(${a}² + ${b}²) = ${c} 米，沿边走 ${a+b} 米，相差 ${value} 米。`
      }
    }else{
      const k=2+index%4, x=2+index, b=1+index, y=k*x-b
      if(level===0){
        question=`在一次函数 y = ${k}x − ${b} 中，当 x = ${x} 时，求 y 的值。`
        value=y
        explanation=`把 ${x} 代入 x，得到 y = ${k} × ${x} − ${b} = ${y}。注意保留常数项的负号。`
      }else if(level===1){
        question=`已知点 (m, ${y}) 在直线 y = ${k}x − ${b} 上，求 m 的值。`
        value=x
        explanation=`代入点的坐标，得 ${k}m − ${b} = ${y}。两边加 ${b} 再除以 ${k}，得 m = ${x}。`
      }else{
        question=`直线经过 (0, −${b}) 和 (${x}, ${y})，求它在 x = ${x+2} 时对应的函数值。`
        value=y+2*k
        explanation=`斜率为 (${y} + ${b}) ÷ ${x} = ${k}，截距为 −${b}。代入 y = ${k}x − ${b}，得 y = ${value}。`
      }
    }
    let answer=String(value)
    if(type==='选择题'){
      const options=[value+2,value-1,value+3]
      const correct=(seed+3*i)%4
      options.splice(correct,0,value)
      question+='\n'+options.map((v,j)=>'ABCD'[j]+'. '+v).join('　　 ')
      answer='ABCD'[correct]+'（'+value+'）'
    }else if(type==='填空题') question+='  __________'
    questions.push({question,answer,explanation})
  }
  return {questions, approaches:geometry ? [
    {title:'列式求解',body:'先标直角和斜边。若求斜边，用两条直角边的平方和开方。若求直角边，用斜边与已知直角边的平方差开方。'},
    {title:'借助相似三角形',body:'遇到 6、8 这样的直角边长，可先约成 3、4。与边长 3、4、5 的直角三角形相比，两条直角边都扩大 2 倍，所以斜边也是 5 的 2 倍。'},
  ] : [
    {title:'直接代入',body:'在 y = kx + b 中圈出带符号的常数项 b。代入 x 后先做乘法，再加上 b。'},
    {title:'从图像看变化',body:'从纵轴上的点 (0, b) 出发，x 每增加 1，纵坐标就变化 k。沿直线逐步移动到目标横坐标，可用来检验代入结果。'},
  ]}
}

function readText(value: unknown) {
  if(typeof value==='number') return String(value)
  if(typeof value!=='string'|| !value.trim()) throw Error('模型返回的内容不完整，请重新生成。')
  return value.trim()
}
function readSteps(value: unknown, min:number):Step[] {
  if(!Array.isArray(value) || value.length<min || value.length>8) throw Error('模型返回的内容不完整，请重新生成。')
  return value.map(s=>({title:readText(s?.title), body:readText(s?.body)}))
}
export function readPlan(raw: string):Plan {
  const p=JSON.parse(raw)
  return {goals:readText(p.goals),focus:readText(p.focus),steps:readSteps(p.steps,2),homework:readText(p.homework),cards:readSteps(p.cards,2)}
}
export function readPractice(raw:string, count:number, variants:boolean):Practice {
  const p=JSON.parse(raw)
  if(!Array.isArray(p.questions)||p.questions.length!==count) throw Error('模型返回的题数有误，请重新出题。')
  return {
    questions:p.questions.map((q:Question)=>({question:readText(q?.question),answer:readText(q?.answer),explanation:readText(q?.explanation)})),
    approaches:variants?readSteps(p.approaches,2):[]
  }
}
export const questionPrompt = '只返回 JSON 对象。questions 是题目数组，每项包含 question（完整题干，如有选项请写在题干里）、answer（参考答案）、explanation（推理步骤），字段值均为中文纯文本字符串，使用 Unicode 数学符号，不写 LaTeX、Markdown 或编号。验算确保答案正确且题目互不重复。'
export const planPrompt = '请设计一份可直接授课的教案，包含具体的师生活动、例题与易错提醒。只返回 JSON 对象。goals、focus、homework 分别为学习目标、重难点、课后作业。steps 为四个课堂环节的数组，cards 为三张关键知识卡片的数组。两个数组每项均为 {"title":"小标题","body":"详细内容"}。字段值均为中文纯文本字符串，每项不超过 110 字，使用 Unicode 数学符号，不写 LaTeX、Markdown 或编号。'
export function formatQuestions(questions:Question[],show:boolean){
  return questions.map((q,i)=>(i+1)+'. '+q.question+(show?'\n答案　'+q.answer+'\n解析　'+q.explanation:'\n\n')).join('\n\n')
}
export function formatSteps(steps:Step[]){
  return steps.map(s=>s.title+'\n'+s.body).join('\n\n')
}
export function sections(plan:Plan,minutes:number):Step[] {
  const weights=plan.steps.length===4?[.15,.35,.3,.2]:plan.steps.map(()=>1/plan.steps.length)
  let used=0
  return [
    {title:'学习目标',body:plan.goals},
    {title:'教学重难点',body:plan.focus},
    ...plan.steps.map((s,i)=>{
      const duration=i===plan.steps.length-1?minutes-used:Math.round(minutes*weights[i])
      used+=duration
      return {title:s.title+' · '+duration+' 分钟',body:s.body}
    }),
    {title:'课后作业',body:plan.homework},
  ]
}
