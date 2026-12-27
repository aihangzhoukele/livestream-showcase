import test from 'node:test'
import assert from 'node:assert/strict'
import { screen } from '../src/screen.mjs'

const lot = { title: '青花碗', category: '明代青花', image: 'front.jpg', provenance: '虚构示例收藏' }
const check = (description) => screen({ ...lot, description })
const titles = (result) => result.signals.map((s) => s.title)

test('preserves catalogue evidence and separates mark from manufacture', () => {
  const result = check('Bearing an APOCRYPHAL six-character Chenghua mark. Rim repaired.')
  assert.equal(result.level, '重点复核')
  assert.deepEqual(titles(result), ['寄托款或后加款', '修复与补绘'])
  assert.match(result.signals[0].evidence, /APOCRYPHAL/)
  assert.match(result.signals[0].reason, /不足以认定作伪/)
  assert.deepEqual(titles(check('寄託款，頸部修補。')), titles(result))
  assert.deepEqual(titles(check('Marque apocryphe de Xuande')), ['寄托款或后加款'])
})

test('later-style terminology and qualifications stay distinct from an explicit copy', () => {
  assert.deepEqual(titles(check('In the style of Xuande, possibly Ming or later.')), [
    '仿古风格',
    '断代或窑口待核',
  ])
  assert.equal(check('清康熙仿永乐青花').level, '建议复核')
  for (const phrase of ['人工做旧', '现代仿品', '后仿', 'Modern copy', 'a replica', '仿製品']) {
    assert.equal(check(phrase).level, '重点复核', phrase)
  }
})

test('modern transfer printing cannot be inferred from historic relief decoration', () => {
  assert.equal(check('南宋龙泉窑模印贴花双鱼洗，釉面开片。').level, '常规核验')
  for (const phrase of ['纸转印', 'transfer-printed decoration', 'transfer printing']) {
    assert.deepEqual(titles(check(phrase)), ['转印工艺待核'])
  }
})

test('repairs, later parts and attribution caveats are distinct', () => {
  const result = check('Ming or later. Associated cover. Rim restored, repainted.')
  assert.equal(result.level, '建议复核')
  assert.deepEqual(titles(result), ['断代或窑口待核', '后配或改制', '修复与补绘'])
  assert.deepEqual(titles(check('后配盖、口沿补釉。')), ['后配或改制', '修复与补绘'])
})

test('avoids common negation and image rights false positives', () => {
  for (const phrase of [
    'Xuande mark and period',
    '未见明显修复',
    '并非现代仿品',
    '未经修复',
    '无人工做旧',
    '非寄托款',
    'No chips, cracks or restoration.',
    'Not a modern copy.',
    'Without any signs of repair.',
    'No evidence of earlier restoration',
    'Restoration not detected.',
    'Reproduction of this image is prohibited.',
  ]) {
    assert.deepEqual(check(phrase).signals, [], phrase)
  }
  assert.match(check('无修复。盖曾修复。').signals[0].evidence, /曾修复/)
})

test('handles sparse records without treating a missing field as proof of forgery', () => {
  const sparse = screen({ ...lot, provenance: '' })
  assert.deepEqual(titles(sparse), ['来源待补'])
  assert.equal(sparse.level, '常规核验')
  assert.deepEqual(
    titles(screen({ ...lot, provenance: '', description: 'A private collection in London.' })),
    [],
  )
  assert.deepEqual(titles(screen({ ...lot, provenance: 'unknown' })), ['来源待核'])
  assert.deepEqual(titles(screen({ ...lot, provenance: '', description: '來源不詳' })), ['来源待核'])
  assert.deepEqual(titles(screen({})), ['来源待补', '缺少图片', '缺少描述'])
})

test('every category has a relevant reference and three inspectable items', () => {
  for (const [category, match] of [
    ['明代青花', /青花/],
    ['高古瓷', /定窑/],
    ['龙泉窑', /龙泉/],
    ['其他', /指南/],
    ['toString', /指南/],
  ]) {
    const result = screen({ ...lot, category })
    assert.match(result.source.name, match)
    assert.equal(new URL(result.source.url).protocol, 'https:')
    assert.equal(result.checklist.length, 3)
  }
})

test('batch screening is deterministic regardless of list order', () => {
  const a = Object.freeze({ ...lot, titleEn: 'later copy', condition: 'Repaired neck' })
  const b = Object.freeze({ ...lot, originalTitle: 'Longquan-style', period: 'Ming or later' })
  const batch = [a, b, lot].map(screen)
  assert.deepEqual(batch, [lot, b, a].map(screen).reverse())
  assert.deepEqual(
    batch.map((r) => r.level),
    ['重点复核', '建议复核', '常规核验'],
  )
})

test('distinguishes separate reigns, broad centuries and period marks', () => {
  for (const phrase of ['Xuande six-character mark, Wanli', '成化款，明万历', 'Chenghua mark but Wanli']) {
    assert.deepEqual(titles(check(phrase)), ['款识与断代不同'], phrase)
    assert.equal(check(phrase).level, '重点复核')
  }
  for (const phrase of [
    'Xuande six-character mark and of the period',
    'Xuande mark, Xuande period',
    '宣德款，明宣德',
    '萬曆款，明万历',
  ]) {
    assert.deepEqual(titles(check(phrase)), [], phrase)
  }
  assert.deepEqual(titles(check('Xuande six-character mark, late 15th/early 16th Century')), [
    '年款与年代分列',
  ])
  assert.equal(check('Qianlong seal mark and possibly of the period').level, '建议复核')
  assert.equal(check('Song Dynasty and later').level, '建议复核')
  assert.equal(check('Song Dynasty, possibly Linru kiln').level, '建议复核')
})
