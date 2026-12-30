import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../src/seed.ts'
import {
  searchAssets, retrieve, localPlan, planMessages, parsePlan,
  localEdit, editMessages, parseEdit, deriveTemplates, scenePrompts, shotPrompt
} from '../src/engine.ts'

const p = seed()
const disabled = {title:'通用',body:'隐私文档不发送',id:'private',enabled:false}
const input = {...p,docs:[...p.docs,disabled],template:p.templates[0]}
const director = {mode:'director',brief:p.directorBrief,style:'电影感',duration:30,docs:input.docs}

test('素材可按文件名、标签、描述、大小写和字幕搜索',()=>{
  const assets = [...p.assets,{...p.assets[0],id:'speech',name:'Take ３',transcript:'穿过松树林'}]
  assert.equal(searchAssets(assets,'take 3')[0].id,'speech')
  assert.equal(searchAssets(assets,'松树林')[0].id,'speech')
  assert.equal(searchAssets(assets,'特写 脚步')[0].id,'boots')
  assert.equal(searchAssets(assets,'橙色 背影')[0].id,'summit')
  assert.equal(searchAssets(assets,'月球表面').length,0)
  assert.equal(searchAssets(assets,'').length,assets.length)
})

test('检索只注入启用的相关文档，模型无需文件路径',()=>{
  assert.deepEqual(retrieve(input.docs,'旅行'),p.docs)
  assert.deepEqual(retrieve(input.docs,'咖啡豆'),[])
  for (const messages of [planMessages(director),editMessages(input)]) {
    const payload = JSON.stringify(messages)
    assert.match(payload,/下一座山/)
    assert.doesNotMatch(payload,/隐私文档不发送|\/demo\//)
  }
})

test('编导与短剧的分镜总时长吻合，镜头提示与三视图可用',()=>{
  for(const duration of [15,30,60,90,120]) {
    for(const mode of ['director','drama']) {
      const plan = localPlan({...director,duration,mode,brief:mode==='drama'?p.dramaBrief:p.directorBrief})
      assert.ok(Math.abs(plan.shots.reduce((a,s)=>a+s.duration,0)-duration)<0.01)
      assert.ok(plan.shots.every(s=>s.line.length<=16 && shotPrompt(s).includes(s.size) && shotPrompt(s).includes(s.angle)))
      if (mode==='drama') assert.match(plan.script,/十年后/)
      else assert.match(plan.script,/下一座山/)
    }
  }
  const views = scenePrompts(p.scene.brief,p.scene.style)
  assert.deepEqual(views.map(s=>s.includes('俯视图')),[false,false,true])
  assert.ok(views.every(s=>s.includes('木屋')))
})

test('明确的分镜与知识库约束优先于本地故事',()=>{
  const plan = localPlan({...director,brief:'镜头1：海边｜静听海风\n镜头2：夜空｜看见星星',docs:[
    {title:'全局',body:'片头文案：你好\n禁用词：星星',enabled:true,id:'rules'}
  ]})
  assert.deepEqual(plan.shots.map(s=>s.line),['你好','看见'])
  assert.deepEqual(plan.shots.map(s=>s.scene),['海边','夜空'])
})

test('本地剪辑覆盖模板时长、字幕和选中素材，排除音频并遵守长度',()=>{
  const clips = localEdit(input)
  assert.deepEqual(clips.map(c=>c.duration),input.template.durations)
  assert.equal(new Set(clips.map(c=>c.assetId)).size,7)
  assert.equal(clips[0].caption,'天还没亮，我们就出发了')
  assert.equal(clips.at(-1).caption,'下一座山，见')
  const audio = p.assets.find(a=>a.kind==='audio')
  assert.throws(()=>localEdit({...input,assets:[audio]}),/视频/)
  const brief = {...input,assets:[{...p.assets[0],duration:1.3},audio]}
  assert.ok(localEdit(brief).every(c=>c.start+c.duration<=1.3&&c.assetId===p.assets[0].id))
  const image = {...input,assets:[{...p.assets[0],duration:0,kind:'image'}]}
  assert.ok(localEdit(image).every(c=>c.start===0))
})

test('模型 JSON 可带 Markdown，异常格式、伪造素材和错位时间线被拒绝',()=>{
  const plan = localPlan(director)
  const parsed = parsePlan('```json\n'+JSON.stringify(plan)+'\n```',director)
  assert.equal(parsed.title,plan.title)
  assert.throws(()=>parsePlan('无法回答',director),/JSON/)
  assert.throws(()=>parsePlan('{"shots":[{}]}',director),/场景/)
  const clips = localEdit(input)
  assert.equal(parseEdit(JSON.stringify({clips}),input).length,clips.length)
  clips[0].assetId = 'invalid'
  assert.throws(()=>parseEdit(JSON.stringify(clips),input),/不存在/)
  assert.throws(()=>parseEdit('[{}]',input),/预期/)
})

test('多个成片节奏可归纳为三种模板，过滤重复、越界与无效切点',()=>{
  const ref = {name:'旅行.mp4',cover:'cover.jpg',cuts:[0,1,1,1.1,4,6,9,NaN],duration:6}
  assert.deepEqual(deriveTemplates([ref])[0].durations,[1,3,2])
  const variants = deriveTemplates([ref,{...ref,cuts:[2,5],duration:9}])
  assert.equal(variants.length,3)
  assert.deepEqual(variants[0].durations,[1.5,3,3])
  assert.ok(variants[1].durations.length>variants[2].durations.length)
  assert.ok(deriveTemplates([{...ref,duration:3600,cuts:[]}]).every(t=>t.durations.length<=50))
  assert.throws(()=>deriveTemplates([]),/参考视频/)
})

test('长文档末尾的相关规则可进入模型，截取长度有限',()=>{
  const doc = {id:'long',title:'通用',body:'开场要点'+'第一章'.repeat(1800)+'雪山徒步专用文案',enabled:true}
  const prompt = planMessages({...director,docs:[doc]})[1].content
  const body = JSON.parse(prompt).knowledge[0].body
  assert.match(body,/开场要点/)
  assert.match(body,/雪山徒步专用文案/)
  assert.ok(body.length<=2200)
})

test('分镜送剪辑时保留用户修改的字幕，使用分镜时长和主题',()=>{
  const {shots} = localPlan({...director,mode:'drama',brief:p.dramaBrief})
  shots[0].line='我写给过去的信'
  const board = {...input,shots}
  const clips = localEdit(board)
  assert.equal(clips[0].caption,shots[0].line)
  assert.equal(clips.at(-1).caption,shots.at(-1).line)
  assert.deepEqual(clips.map(c=>c.duration),shots.map(s=>s.duration))
  const editPrompt = JSON.parse(editMessages(board)[1].content)
  assert.ok(editPrompt.brief.includes(shots[0].line))
  clips[0].caption='不相关的字幕'
  assert.equal(parseEdit(JSON.stringify({clips}),board)[0].caption,shots[0].line)
})

test('时间线可按字幕时间或 AI 索引的画面时间选取片段',()=>{
  const footage = {...p.assets[0],duration:120,transcript:'1\n00:01:01,300 --> 00:01:04,120\n杭州夜景\n\n[画面约 80 秒] 演员挥手'}
  const one = {...input,assets:[footage],template:{...p.templates[0],durations:[4]}}
  assert.equal(localEdit({...one,brief:'杭州夜景'})[0].start,61.3)
  assert.equal(localEdit({...one,brief:'演员挥手'})[0].start,78)
})

test('新增通用规则优先于内置旅行示例的文案',()=>{
  const custom = {id:'custom',title:'通用文案',body:'片头文案：自定义开篇\n片尾文案：旅程继续',enabled:true}
  const docs = [...input.docs,custom]
  const clips = localEdit({...input,docs})
  assert.equal(clips[0].caption,'自定义开篇')
  assert.equal(clips.at(-1).caption,'旅程继续')
  assert.equal(JSON.parse(planMessages({...director,docs})[1].content).knowledge[0].title,custom.title)
})
