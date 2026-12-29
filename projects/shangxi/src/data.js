import Papa from 'papaparse'
export const day = (offset = 0, from = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10)) =>
  new Date(Date.parse(from) + offset * 864e5).toISOString().slice(0, 10)
export const number = (v, digits = 0) =>
  v == null || !Number.isFinite(Number(v))
    ? '—'
    : Number(v).toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const yuan = (v, precision = 2) => (v == null ? '—' : '¥' + number(v, precision))
export const compact = (v) => (v >= 1e4 ? number(v / 1e4, 1) + '万' : number(v))
export const sign = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + number(v, 1) + '%')
export const stamp = (t) =>
  t
    ? new Date(t).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Shanghai',
      })
    : '—'
export const unique = (arr) => Array.from(new Set(arr.filter(Boolean)))
export const sum = (arr, k) => arr.reduce((s, p) => s + (typeof k === 'function' ? k(p) : p[k]), 0)
export const uid = (p) => [p.sourceId, p.id].join(':')
export const defaults = { units: 1000, growth: 30, searches: 5000, sellers: 50 }
export const isHot = (p, r = defaults) => p.units >= r.units && p.growth >= r.growth
export const isBlue = (p, r = defaults) =>
  p.searches != null && p.sellers != null && p.searches >= r.searches && p.sellers <= r.sellers && p.growth > 0
export const income = (p) => Math.round(p.price * p.commission + 1e-8) / 100
export const ratio = (p) => (p.searches != null && p.sellers > 0 ? p.searches / p.sellers : null)
export const latest = (rows) => {
  const byId = new Map()
  for (const p of rows) if (!byId.has(uid(p)) || byId.get(uid(p)).date < p.date) byId.set(uid(p), p)
  return [...byId.values()]
}
const samples = [
  [
    '抽屉式透明收纳箱',
    '收纳整理',
    '简物家居旗舰店',
    39.9,
    18650,
    128.6,
    45,
    87,
    62000,
    '透明抽屉 · 叠放收纳 · 一目了然',
  ],
  [
    '大容量吸管保温杯',
    '厨房餐饮',
    '山野生活馆',
    59.9,
    15321,
    96.2,
    38,
    109,
    42360,
    '大口径 · 轻松握持 · 随行吸管',
  ],
  [
    '柔软加厚纯棉毛巾',
    '家纺布艺',
    '棉语家纺',
    29.9,
    12432,
    67.4,
    40,
    78,
    25960,
    '柔软触感 · 撞色搭配 · 浴室日常',
  ],
  [
    '免手洗平板拖把套装',
    '清洁用品',
    '轻松家清专营店',
    69.9,
    10852,
    81.2,
    35,
    68,
    32000,
    '直立收纳 · 干湿两用 · 轻松挤水',
  ],
  [
    '奶油风蘑菇氛围灯',
    '家居装饰',
    '暮光家居',
    89,
    9321,
    165.8,
    36,
    31,
    22810,
    '琥珀暖光 · 氛围点缀 · 床头好搭档',
  ],
  [
    '双层厨房调料置物架',
    '收纳整理',
    '简物家居旗舰店',
    49.9,
    8574,
    53.7,
    32,
    44,
    21435,
    '小空间 · 双层分区 · 台面整洁',
  ],
  [
    '水洗棉轻柔夏凉被',
    '家纺布艺',
    '棉语家纺',
    109,
    6428,
    12.8,
    26,
    148,
    17890,
    '轻柔贴身 · 清爽配色 · 卧室好物',
  ],
  ['耐热玻璃冷水壶', '厨房餐饮', '青禾厨具', 36.8, 4510, 46.7, 30, 60, 9650, '通透玻璃 · 便捷握把 · 清爽冷泡'],
  ['藤编大容量脏衣篮', '收纳整理', '木里生活', 85, 2896, 37.2, 28, 20, 8530, '自然藤编 · 柔软内衬 · 卧室收纳'],
  [
    '双面去污洗碗海绵',
    '清洁用品',
    '清新日用',
    12.9,
    22800,
    21.3,
    50,
    190,
    15930,
    '双面材质 · 海绵起泡 · 贴合手心',
  ],
  ['全棉蓬松酒店枕芯', '家纺布艺', '棉语家纺', 58, 3562, -7.6, 22, 83, 7500, '蓬松饱满 · 柔软承托 · 安睡时光'],
  ['珐琅铸铁炖锅', '厨房餐饮', '青禾厨具', 169, 1820, 61.2, 24, 65, 15220, '温暖橘色 · 一锅上桌 · 慢炖时光'],
  [
    '木质调无火藤条香薰',
    '家居装饰',
    '暮光家居',
    46,
    826,
    98.4,
    42,
    14,
    14820,
    '藤条扩香 · 木质香调 · 温暖角落',
  ],
  ['绒感条纹浴室地垫', '家纺布艺', '木里生活', 33.8, 725, 72.6, 35, 12, 9540, '绒感条纹 · 温柔配色 · 柔软脚感'],
  [
    '可叠放密封保鲜盒',
    '厨房餐饮',
    '山野生活馆',
    29.8,
    654,
    55.2,
    33,
    25,
    11880,
    '透明可见 · 分类储存 · 叠放整齐',
  ],
  [
    '便携式滚筒粘毛器',
    '清洁用品',
    '轻松家清专营店',
    18.8,
    945,
    43.3,
    46,
    22,
    8210,
    '轻便握持 · 一滚即粘 · 随手清洁',
  ],
]
const shops = ['抖音小店', '淘宝天猫', '京东', '拼多多']
const titles = [
  '衣柜这样收纳，小户型也能多出一倍空间',
  '每天喝够水的秘密，全靠这个随行杯',
  '用了一个月，才知道毛巾还能这么软',
  '拖地不用手洗，看看我家的清洁搭档',
  '开灯的瞬间，卧室氛围感就有了',
  '厨房台面总是乱？把调料分两层放',
  '夏天的卧室，换上这一抹浅蓝',
  '在家复刻咖啡店同款冷泡茶',
  '给换洗衣服找个好看的家',
  '刷锅洗碗到底哪一面更好用',
  '分享我的卧室睡眠好物',
  '下班一人食，一锅热乎乎的炖菜',
  '推开门就是喜欢的木质香',
  '租房浴室低成本改造日记',
  '一周备菜，两层冰箱也够用',
  '养猫人出门前必做的一件事',
]
const creators = [
  '小鹿的理想家',
  '一颗桃子呀',
  '阿宁的家',
  '大橙子爱生活',
  '小满的房间',
  '有家研究所',
  '安然好物',
  '清风日记',
]
const fixed = [0.74, 1.01, 0.88, 1.32, 1.14, 1.29, 1.59, 0.55, 0.71, 0.93, 0.74, 1.04, 0.87, 1.21]
export function demoData(today = day()) {
  const products = samples.map(
    ([name, category, shop, price, units, growth, commission, sellers, searches, points], pic) => ({
      id: 'P' + (100 + pic),
      name,
      category,
      shop,
      price,
      units,
      growth,
      commission,
      sellers,
      searches,
      points,
      pic,
      date: today,
      platform: ['精选联盟', '精选联盟', '精选联盟', '抖音电商', '精选联盟', '淘宝联盟', '京东联盟'][pic % 7],
      sourceId: 'demo',
      source: '家居日用演示库',
    }),
  )
  const videos = products.map(({ pic, category, name }, i) => {
    const views = Math.round((i === 0 ? 1286500 : 1082000 / (1 + i * 0.38)) * (i % 2 ? 0.95 : 1)),
      orders = Math.round(views * (0.0015 + 0.0002 * (i % 6)))
    return {
      id: 'V' + (100 + i),
      pic,
      date: today,
      category,
      product: name,
      platform: i === 9 || i === 10 ? '快手' : '抖音',
      title: titles[i],
      creator: creators[i % 8],
      views,
      likes: Math.round(views * (0.042 + 0.014 * (i % 4))),
      orders,
      gmv: orders * products[i].price,
      growth: [268.5, 195.2, 163.8, 124.6, 113.5, 86.4, 72.1, 61.3, 41.2, 55, 11, -3, 38, 34, 29, 26][i],
      sourceId: 'demo',
      source: '模拟监测',
    }
  })
  const sales = []
  for (let a = 0; a < 90; a++)
    for (let i = 0; i < 16; i++) {
      const p = products[i],
        phase = 89 - a,
        platform = shops[i % 4]
      const scale =
        a < 14
          ? fixed[(a < 7 ? 6 : 20) - a]
          : 0.88 + 0.18 * Math.sin(phase * 1.3) + 0.055 * Math.cos(phase * 2.1)
      const promo = [0.92, 0.74, 1.38, 1.06, 0.83, 1.25, 0.86][a % 7]
      const units = Math.round(
        (52 - i * 1.82) *
          [1.52, 0.97, 0.61, 0.39][i % 4] *
          scale *
          (1 + 0.29 * Math.cos(i * 14.3 + phase * 1.9)) *
          (p.price < 55 ? promo : 1),
      )
      const commission = +(p.commission * [0.95, 0.84, 1.12, 0.9, 1.06, 1, 0.93][a % 7]).toFixed(1)
      const gmv = +(units * p.price * (0.92 + (0.07 * ((a + i) % 4)) / 3)).toFixed(2)
      sales.push({
        date: day(-a, today),
        id: p.id,
        category: p.category,
        name: p.name,
        price: p.price,
        pic: i,
        platform,
        units,
        orders: Math.max(
          1,
          Math.round(units * (0.66 + ((a + i) % 6) * 0.03) * [0.97, 1.2, 0.77, 1.04, 1.15, 0.97, 0.85][a % 7]),
        ),
        gmv,
        commission,
        refund: +(gmv * 0.01 * ((a + i) % 5)).toFixed(2),
        sourceId: 'demo',
        source: '模拟店铺',
      })
    }
  // 商品与作品每天记录一份独立快照，上一期数值用来核对本期增幅。
  const history = (list, key) =>
    list.flatMap((item, i) =>
      Array.from({ length: 8 }, (_, a) => {
        if (!a) return item
        const previous = item[key] / (1 + item.growth / 100)
        const actual = Math.round(
          (previous + (item[key] - previous) * (1 - a / 7)) *
            (1 + (a === 7 ? 0 : 0.054 * Math.sin(i * 7 + a * 4.9))),
        )
        const r = {
          ...item,
          date: day(-a, today),
          [key]: actual,
          growth: +(item.growth * (0.7 + 0.21 * Math.cos(i + a))).toFixed(1),
        }
        if (key === 'views') {
          r.likes = Math.round((actual * item.likes) / item.views)
          r.orders = Math.round((actual * item.orders) / item.views)
          r.gmv = +(r.orders * products[i].price).toFixed(2)
        }
        return r
      }),
    )
  return { sales, products: history(products, 'units'), videos: history(videos, 'views') }
}
export const metrics = ['gmv', 'orders', 'units', 'fee']
export const metricLabels = ['销售额', '成交订单', '商品销量', '预估佣金']
export const metricText = (v, i) => (i % 3 === 0 ? yuan(v) : number(v))
export function summary(sales, end, count) {
  const dates = Array.from({ length: count * 2 }, (_, i) => day(1 - count * 2 + i, end))
  const bucket = new Map(dates.map((d) => [d, []]))
  for (const r of sales) bucket.get(r.date)?.push(r)
  const groups = [...bucket.values()]
  const rows = groups.slice(count).flat(),
    prior = groups.slice(0, count).flat()
  const values = groups.map((a) =>
    a.length
      ? [sum(a, 'gmv'), sum(a, 'orders'), sum(a, 'units'), sum(a, (p) => (p.gmv * p.commission) / 100)]
      : [null, null, null, null],
  )
  const data = metrics.map((k, i) => {
    const now = values.slice(count).map((a) => a[i]),
      prev = values.slice(0, count).map((a) => a[i])
    const total = rows.length ? sum(now, (n) => n) : null,
      old = prior.length ? sum(prev, (n) => n) : null
    return {
      k,
      label: metricLabels[i],
      now,
      prev,
      total,
      growth: old > 0 && !prev.includes(null) && !now.includes(null) ? ((total - old) * 100) / old : null,
    }
  })
  const byShop = unique(rows.map((r) => r.platform))
    .map((name) => ({
      name,
      value: sum(
        rows.filter((p) => p.platform === name),
        'gmv',
      ),
    }))
    .sort((a, b) => b.value - a.value)
  return { rows, dates: dates.slice(count), previousDates: dates.slice(0, count), data, byShop }
}
export async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
  let res
  try {
    res = await fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Workbench': 'shangxi' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw Error('本地服务无法连接，请重新启动工作台')
  }
  const result = await res.json().catch(() => null)
  if (!res.ok || !result) throw Error(result?.error || '请求失败，请检查本机服务')
  return result
}
export const fields = {
  sales: {
    id: '商品ID',
    date: '日期',
    name: '商品名称',
    category: '类目',
    platform: '平台',
    price: '单价',
    units: '销量',
    orders: '订单量',
    gmv: '销售额',
    commission: '佣金率',
    refund: '退款金额',
  },
  products: {
    id: '商品ID',
    date: '日期',
    name: '商品名称',
    category: '类目',
    platform: '平台',
    shop: '店铺',
    price: '单价',
    units: '近7日销量',
    growth: '销量增幅',
    commission: '佣金率',
    sellers: '同款商家数',
    searches: '搜索量',
    url: '商品链接',
    image: '图片链接',
  },
  videos: {
    id: '视频ID',
    date: '日期',
    title: '视频标题',
    creator: '达人',
    platform: '平台',
    category: '类目',
    views: '播放量',
    likes: '点赞量',
    orders: '订单量',
    gmv: '销售额',
    growth: '播放增幅',
    product: '关联商品',
    url: '视频链接',
    image: '图片链接',
  },
}
export function download(href, name) {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
}
export function csv(name, rows, headers) {
  const fields = Object.values(headers),
    data = rows.map((r) =>
      Object.keys(headers).map((k) => {
        const v = r[k] ?? ''
        return typeof v === 'string' && /^[=+@\-\t\r]/.test(v) ? "'" + v : v
      }),
    )
  const href = URL.createObjectURL(
    new Blob(['\ufeff', Papa.unparse({ fields, data })], { type: 'text/csv;charset=utf-8' }),
  )
  download(href, name + '.csv')
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}
export async function parseFile(file, type) {
  if (file.size > 10e6) throw Error('单个文件请控制在 10 MB 内')
  let matrix
  if (/\.xlsx$/i.test(file.name)) matrix = await (await import('read-excel-file')).default(file)
  else if (/\.csv$/i.test(file.name)) {
    const result = Papa.parse(await file.text(), { skipEmptyLines: 'greedy' })
    if (result.errors.length) throw Error('CSV 分隔符或引号错误，请使用模板检查')
    matrix = result.data
  } else throw Error('请上传 .xlsx 或 .csv 文件')
  if (!matrix?.length || matrix.length < 2) throw Error('文件中没有数据行')
  const [head, ...rows] = matrix,
    dict = fields[type]
  const names = head.map((k) =>
    Object.keys(dict).find((x) => x === String(k).trim() || dict[x] === String(k).trim()),
  )
  if (!names.includes('id') || !names.includes('date')) throw Error('请按模板填写 ID 和日期列')
  if (unique(names).length !== names.filter(Boolean).length) throw Error('有重复表头，请核对')
  if (rows.length > 10000) throw Error('请分批导入，每批最多 10000 行')
  return rows.map((row, i) => {
    if (row.length > head.length) throw Error('第 ' + (i + 2) + ' 行列数过多')
    const record = {}
    names.forEach((k, j) => {
      if (!k) return
      const v = row[j]
      if (v == null || v === '') return
      if (k === 'date' && v instanceof Date) record[k] = v.toISOString().slice(0, 10)
      else if (k === 'commission' || k === 'growth') record[k] = String(v).replace(/%$/, '')
      else record[k] = String(v).trim()
    })
    return record
  })
}
