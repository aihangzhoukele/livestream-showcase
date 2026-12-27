import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {sample,parseBackup} from '../features/workspace.ts'
import {Dashboard} from '../features/Dashboard.tsx'
import {arrange, getRules, parseText,recognize} from '../features/classUtils.ts'
import {gradeCSV,markSheet,inspect} from '../features/assessment.ts'
import {localPlan,localPractice,sections,readPractice,readPlan} from '../features/learnContent.ts'
import {teacherApi} from '../worker/teacher.ts'
const now=new Date(2026,11,27,21),desk=sample(+now),data=desk.classes[0]
test('首页包含六个快捷入口、复核计数及下个教学日',()=>{
  const demo=structuredClone(data)
  demo.tasks=[0,1].map(i=>({id:'test'+i,title:'示例任务',page:'grade',status:'待复核',createdAt:+now,text:''}))
  const html=renderToStaticMarkup(createElement(Dashboard,{desk,data:demo,now}))
  assert.equal(html.match(/class="toolCard"/g).length,6)
  assert.match(html,/2 份任务/)
  assert.match(html,/明天 · 12月28日/)
  assert.match(html,/08:00/)
})
test('备份保留课件且拒绝无效班级',async()=>{
  const d=structuredClone(desk)
  const plan=localPlan('一次函数')
  d.classes[0].tasks.push({id:'test',page:'plan',title:'示例备课',createdAt:+now,text:''})
  d.classes[0].tasks[0].deck={topic:'一次函数',parts:sections(plan,45),cards:plan.cards,meta:'一年级'}
  assert.deepEqual(await parseBackup(JSON.stringify(d)),d)
  await assert.rejects(parseBackup(JSON.stringify({...d,current:'missing'})))
})
test('登记时自动识别表头、忽略前导零判重并分配新学号',()=>{
  const rows=recognize(parseText('姓名,学号\n同学甲,01\n同学乙,1\n同学丙,'),[])
  assert.equal(rows[1].reason,'学号重复')
  assert.notEqual(Number(rows[2].student.number),1)
})
test('按课时排满五天且没有同一个时段重复占用',()=>{
  const rules=getRules([],desk.subject,desk.teacher,true)
  for(let i=0;i<50;i++){
    const list=arrange(rules,()=>crypto.randomUUID())
    assert.equal(list.length,40)
    assert.equal(new Set(list.map(x=>x.day+'-'+x.period)).size,40)
    for(const r of rules)assert.equal(list.filter(x=>x.subject===r.subject).length,r.count)
  }
})
test('批量判卷按学生匹配、空题计错、重复答卷报错',()=>{
  const grade=(csv)=>markSheet(data.students,'小测','B,C,A,D,B',csv,'')
  const result=grade('学号,1,2,3,4,5\n01,B,C,A,,B\n2,B,C,A,D,B')
  assert.deepEqual(result.rows.map(r=>r.score),[80,100])
  assert.deepEqual(result.rows[0].wrong,[3])
  assert.match(gradeCSV(result),/示例学生01/)
  assert.throws(()=>grade('1,BCADB\n01,BCADB'),/重复/)
  assert.throws(()=>grade('无此学生,BCADB'),/名单/)
})
test('论文规则能检查引文标记和未列参考条目',()=>{
  const out=inspect('研究证明有效[2]。\n参考文献\n[1] 示例')
  assert.equal(out.length,4)
  assert.match(JSON.stringify(out.find(x=>x.title==='引文规范')),/2/)
})
test('本地教案和变式题满足页面与模型共用的数据约束',()=>{
  for(const name of ['一次函数','勾股定理']){
    const plan=readPlan(JSON.stringify(localPlan(name)))
    assert.equal(plan.cards.length,3)
    assert.equal(sections(plan,45).slice(2,-1).reduce((n,s)=>n+Number(s.title.match(/(\d+) 分钟/)[1]),0),45)
    const practice=localPractice(name,3,'基础','解答题',2,true)
    assert.equal(readPractice(JSON.stringify(practice),3,true).questions.length,3)
    assert.throws(()=>readPractice(JSON.stringify(practice),4,false))
  }
})
test('接口不回显令牌，并拒绝跨域、缺失密钥和未允许的模型', async()=>{
  const env={DEEPSEEK_API_KEY:'test-only'}
  const url='https://desk.invalid/api/ai'
  const post=(origin='https://desk.invalid')=>new Request(url,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({prompt:'hi',model:'unsupported'})})
  assert.ok(!(await (await teacherApi(new Request(url),env)).text()).includes(env.DEEPSEEK_API_KEY))
  assert.equal((await teacherApi(post('https://other.invalid'),env)).status,403)
  assert.equal((await teacherApi(post(),{})).status,503)
  assert.equal((await teacherApi(post(),env)).status,400)
})

test('首次打开使用编号样例，无历史任务或错题',()=>{
  assert.deepEqual(data.students.map(s=>s.name),Array.from({length:32},(_,i)=>'示例学生'+String(i+1).padStart(2,'0')))
  assert.deepEqual(data.tasks,[])
  assert.deepEqual(data.mistakes,[])
})
