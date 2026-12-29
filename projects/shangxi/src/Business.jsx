import React, { useState } from 'react'
import {
  Flame,
  Bookmark,
  SlidersHorizontal,
  ExternalLink,
  ImagePlus,
  ArrowRight,
  Sparkles,
  Star,
  ChevronRight,
  Activity,
  RefreshCw,
  Music2,
  ArrowUpDown,
} from 'lucide-react'
import { Empty, Modal, Change, Pic, More, Select, Export, Find, Pages } from './ui'
import {
  uid,
  unique,
  number,
  sign,
  yuan,
  compact,
  stamp,
  day,
  fields,
  csv,
  ratio,
  income,
  isBlue,
  isHot,
  defaults,
  sum,
} from './data'
import { Stats, Visuals } from './charts'

const rowMatches = (q, ...values) => values.join(' ').toLowerCase().includes(q.trim().toLowerCase())
export const byRate = (a, b) => b.commission - a.commission || income(b) - income(a) || b.units - a.units
export const byGrowth = (a, b) => b.growth - a.growth || b.views - a.views
const Rank = ({ i }) => <span className={'rank rank' + i}>{i}</span>
function Item({ p, sub, click, size, play }) {
  return (
    <button className="item" onClick={click}>
      <Pic p={p} size={size} play={play} />
      <span>
        <b title={p.title || p.name}>{p.title || p.name}</b>
        <small>{sub || p.shop}</small>
      </span>
    </button>
  )
}
function ProductSave({ p, c }) {
  const on = c.saved.includes(uid(p))
  return (
    <button
      className={'iconBtn ' + (on ? 'saved' : '')}
      title={on ? '取消收藏' : '加入选品收藏'}
      onClick={() => c.save(p)}
    >
      <Bookmark size={17} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}
function ToFeed({ c, children }) {
  return (
    <Empty>
      {children}
      <button className="link" onClick={() => c.go('feeds')}>
        前往数据接入 <ArrowRight size={15} />
      </button>
    </Empty>
  )
}
export function Overview({ c }) {
  const [metric, setMetric] = useState(0)
  const hot = c.products
    .filter((p) => isHot(p, c.rules))
    .sort(byRate)
    .slice(0, 5)
  const videos = c.videos
    .filter((v) => v.platform.includes('抖音') && v.growth > 0)
    .sort(byGrowth)
    .slice(0, 5)
  return (
    <div className="stack overview">
      <Stats summary={c.summary} setMetric={setMetric} />
      <Visuals summary={c.summary} metric={metric} setMetric={setMetric} />
      <div className="split">
        <section className="panel lower">
          <div className="spread">
            <h2>
              <Flame size={19} className="fire" fill="#ff824a" />
              高佣爆品榜
            </h2>
            <More onClick={() => c.go('high')} />
          </div>
          {hot.length ? (
            <div className="scroll">
              <table className="compact productsTable">
                <thead>
                  <tr>
                    <th>排名</th>
                    <th>商品信息</th>
                    <th>近7日销量</th>
                    <th>佣金率</th>
                    <th>单件佣金</th>
                    <th>销量增幅</th>
                  </tr>
                </thead>
                <tbody>
                  {hot.map((p, i) => (
                    <tr key={uid(p)} onClick={() => c.detail(p)}>
                      <td>
                        <Rank i={i + 1} />
                      </td>
                      <td>
                        <Item
                          p={p}
                          sub={p.platform + ' · ' + yuan(p.price)}
                          size={40}
                          click={() => c.detail(p)}
                        />
                      </td>
                      <td>{number(p.units)}</td>
                      <td>
                        <strong className="brand">{number(p.commission, p.commission % 1 ? 1 : 0)}%</strong>
                      </td>
                      <td>{yuan(income(p))}</td>
                      <td>
                        <Change value={p.growth} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ToFeed c={c}>没有达到当前爆品标准的商品</ToFeed>
          )}
        </section>
        <section className="panel lower rightFeed">
          <div className="spread">
            <h2>
              <span className="dyIcon">
                <Music2 size={15} strokeWidth={3} />
              </span>
              抖音爆款速览
            </h2>
            <More onClick={() => c.go('viral')} />
          </div>
          {videos.length ? (
            <div className="feedList">
              {videos.map((v) => (
                <button className="clip" key={uid(v)} onClick={() => c.detail(v)}>
                  <Pic p={v} size={48} play />
                  <span className="clipInfo">
                    <b title={v.title}>{v.title}</b>
                    <small>
                      @{v.creator} <em /> {compact(v.views)} 播放
                    </small>
                  </span>
                  <span className="clipGain">
                    <Change value={v.growth} />
                    <small>播放增幅</small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <ToFeed c={c}>还没有播放量增长的抖音作品</ToFeed>
          )}
        </section>
      </div>
    </div>
  )
}
function Rules({ c, close }) {
  const [r, set] = useState(c.rules)
  const names = {
    units: '近 7 日销量下限（件）',
    growth: '销量环比增幅下限（%）',
    searches: '近 7 日搜索量下限（次）',
    sellers: '同款商家数上限（家）',
  }
  return (
    <Modal title="选品标准" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          c.setRules(r)
          close()
          c.notify('已保存选品标准')
        }}
      >
        <p>爆品入选条件</p>
        <div className="grid2">{['units', 'growth'].map(input)}</div>
        <p>蓝海入选条件</p>
        <div className="grid2">{['searches', 'sellers'].map(input)}</div>
        <div className="notice">
          蓝海候选还须销量正增长。选品条件保存在当前浏览器，调整后如需长期使用，请同步修订知识库中的标准文档。
        </div>
        <div className="spread">
          <button type="button" className="link" onClick={() => set(defaults)}>
            恢复默认值
          </button>
          <button className="btn primary">保存标准</button>
        </div>
      </form>
    </Modal>
  )
  function input(k) {
    return (
      <label key={k}>
        {names[k]}
        <input
          type="number"
          min="0"
          step={k === 'growth' ? 0.1 : 1}
          required
          value={r[k]}
          onChange={(e) => set({ ...r, [k]: e.target.value === '' ? '' : Number(e.target.value) })}
        />
      </label>
    )
  }
}
export function Products({ c }) {
  const { page, rules } = c,
    blue = page === 'ocean',
    high = page === 'high',
    saved = page === 'saved'
  const [q, query] = useState(''),
    [fresh, age] = useState(''),
    [platform, choose] = useState(''),
    [sort, sortBy] = useState(blue ? 'ratio' : high ? 'commission' : 'units'),
    [edit, open] = useState(false),
    [min, set] = useState('')
  const getVal = (p, k) => (k === 'ratio' ? (ratio(p) ?? -1) : k === 'income' ? income(p) : (p[k] ?? -1))
  const all = c.products.filter((p) =>
    blue ? isBlue(p, rules) : saved ? c.saved.includes(uid(p)) : isHot(p, rules),
  )
  const rows = all
    .filter(
      (p) =>
        rowMatches(q, p.name, p.shop, p.category) &&
        (!platform || p.platform === platform) &&
        p.commission >= Number(min) &&
        (!fresh || p.date >= day(1 - Number(fresh))),
    )
    .sort((a, b) => getVal(b, sort) - getVal(a, sort) || byRate(a, b))
  const filters = [
    ['units', '近7日销量'],
    ['growth', '销量增幅'],
    ['commission', '佣金率'],
    ['income', '单件佣金'],
    ...(blue
      ? [
          ['searches', '搜索量'],
          ['ratio', '每商家搜索量'],
        ]
      : []),
  ]
  const best = rows[0]
  return (
    <div className="stack">
      <div className="panel pad spread flexwrap">
        <div className="row">
          <span className="featureIcon">
            <SlidersHorizontal size={20} />
          </span>
          <div>
            <h3>{blue ? '蓝海机会筛选' : saved ? '已收藏的选品' : '当前爆品标准'}</h3>
            <p className="muted sub">
              {blue
                ? '近 7 日搜索量 ≥ ' +
                  number(rules.searches) +
                  ' 次，同款商家 ≤ ' +
                  number(rules.sellers) +
                  ' 家，销量环比增长 > 0%。'
                : saved
                  ? '按已收藏商品的最新记录展示。'
                  : '近 7 日销量 ≥ ' + number(rules.units) + ' 件，销量环比增幅 ≥ ' + rules.growth + '%。'}{' '}
              共 {rows.length} 款
            </p>
          </div>
        </div>
        <div className="row">
          {!saved && (
            <button className="btn" onClick={() => open(true)}>
              调整标准
            </button>
          )}
          <Export
            disabled={!rows.length}
            onClick={() =>
              csv(
                c.title,
                rows.map((p) => ({ ...p, fee: income(p) })),
                { ...fields.products, fee: '单件预估佣金', source: '数据来源' },
              )
            }
          />
        </div>
      </div>
      {high && best && (
        <div className="panel highlight spread flexwrap">
          <div className="row">
            <Pic p={best} size={70} />
            <div>
              <span className="brand small">当前排序第一名 · {best.platform}</span>
              <h2 className="sub">{best.name}</h2>
              <p className="sub muted">
                {best.shop} · 近 7 日售出 {number(best.units)} 件
              </p>
            </div>
          </div>
          <div className="row numbers">
            <div>
              佣金率<b>{best.commission}%</b>
            </div>
            <div>
              单件预计赚<b>{yuan(income(best))}</b>
            </div>
            <button className="btn primary" onClick={() => c.detail(best)}>
              查看详情
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
      <section className="panel">
        <div className="toolbar">
          <Find q={q} set={query} />
          <Select
            value={platform}
            onChange={choose}
            all="全部平台"
            options={unique(all.map((p) => p.platform))}
          />
          <Select
            value={min}
            onChange={set}
            all="不限佣金"
            options={[10, 20, 30, 40, 50].map((v) => [v, '佣金 ≥ ' + v + '%'])}
          />
          <Select
            value={fresh}
            onChange={age}
            all="全部快照"
            options={[
              [1, '今日快照'],
              [3, '近3日快照'],
              [7, '近7日快照'],
            ]}
          />
          <div className="push row">
            <ArrowUpDown size={15} className="muted" />
            <Select
              value={sort}
              onChange={sortBy}
              options={filters.map(([k, v]) => [k, v + '从高到低'])}
              aria="商品排序"
            />
          </div>
        </div>
        {all.length ? (
          <Pages rows={rows} reset={[q, platform, min, sort, fresh, c.category].join('|')}>
            {(list, offset) => (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>排名</th>
                      <th>商品 / 同行店铺</th>
                      <th>渠道</th>
                      <th>售价</th>
                      <th>近7日销量</th>
                      <th>销量增幅</th>
                      {blue ? (
                        <>
                          <th>搜索量</th>
                          <th>同款商家</th>
                          <th>搜索 / 商家</th>
                        </>
                      ) : null}
                      <th>佣金率</th>
                      <th>单件佣金</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p, i) => (
                      <tr key={uid(p)}>
                        <td>
                          <Rank i={i + offset + 1} />
                        </td>
                        <td>
                          <Item p={p} sub={p.shop + ' · ' + p.date.slice(5)} click={() => c.detail(p)} />
                        </td>
                        <td>{p.platform}</td>
                        <td>{yuan(p.price)}</td>
                        <td>{number(p.units)}</td>
                        <td>
                          <Change value={p.growth} />
                        </td>
                        {blue && (
                          <>
                            <td>{number(p.searches)}</td>
                            <td>{number(p.sellers)}</td>
                            <td>{number(ratio(p), 1)}</td>
                          </>
                        )}
                        <td className="brand">
                          <strong>{p.commission}%</strong>
                        </td>
                        <td>{yuan(income(p))}</td>
                        <td>
                          <div className="row">
                            <ProductSave p={p} c={c} />
                            <button className="link" onClick={() => c.detail(p)}>
                              分析
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Pages>
        ) : saved ? (
          <Empty>
            还没有收藏的商品
            <button className="link" onClick={() => c.go('high')}>
              去高佣选品
            </button>
          </Empty>
        ) : (
          <ToFeed c={c}>暂无达标商品，请检查条件及数据源</ToFeed>
        )}
      </section>
      <p className="muted small">
        按各来源的商品编号取最新快照，不合并跨平台同名商品。
        {blue
          ? '搜索量除以同款商家数仅用于比较需求与供给，商家数为 0 时不计算。'
          : '佣金以售价为基础估算，实际结算还受活动、退款和推广资格影响。'}
      </p>
      {edit && <Rules c={c} close={() => open(false)} />}
    </div>
  )
}
export function Sales({ c }) {
  const [q, set] = useState(''),
    [channel, choose] = useState(''),
    [sort, order] = useState('date')
  const list = c.summary.rows,
    rows = list
      .filter((r) => rowMatches(q, r.name, r.id) && (!channel || channel === r.platform))
      .sort((a, b) => (sort === 'date' ? b.date.localeCompare(a.date) : b[sort] - a[sort]) || b.gmv - a.gmv)
  return (
    <div className="stack">
      <section className="panel pad grid4">
        {[
          ['销售额', yuan(sum(rows, 'gmv'))],
          ['成交订单', number(sum(rows, 'orders'))],
          ['销量', number(sum(rows, 'units'))],
          ['退款金额', rows.some((r) => r.refund == null) ? '缺少记录' : yuan(sum(rows, 'refund'))],
        ].map(([k, v]) => (
          <div className="ministat" key={k}>
            <span>{k}</span>
            <b>{rows.length ? v : '—'}</b>
          </div>
        ))}
      </section>
      <section className="panel">
        <div className="toolbar">
          <Find q={q} set={set} placeholder="搜索商品或编号" />
          <Select
            value={channel}
            onChange={choose}
            all="全部平台"
            options={unique(list.map((r) => r.platform))}
          />
          <Select
            value={sort}
            aria="排序"
            onChange={order}
            options={[
              ['date', '日期从新到旧'],
              ['gmv', '销售额从高到低'],
              ['orders', '订单数从高到低'],
              ['units', '销量从高到低'],
            ]}
          />
          <div className="push">
            <Export
              disabled={!rows.length}
              label="导出明细"
              onClick={() => csv('销售明细', rows, { ...fields.sales, source: '来源' })}
            />
          </div>
        </div>
        <Pages rows={rows} reset={[q, channel, sort, c.category, c.period.count, c.period.end].join('|')}>
          {(data) => (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      '日期',
                      '商品 / 编号',
                      '平台',
                      '销量',
                      '订单量',
                      '销售额',
                      '退款金额',
                      '预估佣金',
                      '来源',
                    ].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.map((p) => (
                    <tr key={uid(p) + p.date}>
                      <td>{p.date}</td>
                      <td>
                        <Item p={p} sub={p.id} click={() => c.detail(p)} />
                      </td>
                      <td>{p.platform}</td>
                      <td>{number(p.units)}</td>
                      <td>{number(p.orders)}</td>
                      <td>{yuan(p.gmv)}</td>
                      <td>{yuan(p.refund)}</td>
                      <td>{yuan((p.gmv * p.commission) / 100)}</td>
                      <td>{p.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Pages>
      </section>
      <p className="muted small">
        预估佣金按商品销售额 × 佣金率汇总，未扣除退款。订单量按导入行累加，跨商品订单请在导入前分配口径。
      </p>
    </div>
  )
}
export function Clips({ c }) {
  const viral = c.page === 'viral'
  const [q, set] = useState(''),
    [fresh, age] = useState(''),
    [platform, setPlatform] = useState(''),
    [sort, order] = useState(viral ? 'growth' : 'gmv'),
    [min, change] = useState(''),
    [tracked, toggle] = useState(false)
  const rows = c.videos
    .filter(
      (v) =>
        (!viral || (v.platform.includes('抖音') && v.growth > 0)) &&
        (!platform || v.platform === platform) &&
        v.views >= Number(min) &&
        (!fresh || v.date >= day(1 - Number(fresh))) &&
        rowMatches(q, v.title, v.creator, v.product) &&
        (!tracked || c.watched.includes(uid(v))),
    )
    .sort((a, b) => b[sort] - a[sort])
  return (
    <div className="stack">
      <section className="panel pad spread flexwrap">
        <div className="row">
          <span className="featureIcon">
            <Activity size={21} />
          </span>
          <div>
            <h3>
              {viral ? '抖音播放增长榜' : '短视频带货表现'} · {rows.length} 条
            </h3>
            <p className="muted sub">
              {c.demo
                ? '演示快照，未连接实时平台。'
                : c.real.feeds.some((f) => f.type === 'videos' && f.enabled)
                  ? '按数据源计划采集，页面每 30 秒检查一次更新。'
                  : '当前使用已导入的记录，尚未启用视频采集。'}
              {viral ? '仅展示播放正增长的作品。' : '关注作品后可单独查看。'}
            </p>
          </div>
        </div>
        <button className="btn" onClick={() => c.go('feeds')}>
          <RefreshCw size={16} />
          采集设置
        </button>
      </section>
      <section className="panel">
        <div className="toolbar">
          <Find q={q} set={set} placeholder="搜索达人、视频或商品" />
          {!viral && (
            <Select
              value={platform}
              onChange={setPlatform}
              all="全部平台"
              options={unique(c.videos.map((v) => v.platform))}
            />
          )}
          <Select
            value={min}
            all="不限播放"
            onChange={change}
            options={[
              [10000, '1 万播放以上'],
              [100000, '10 万播放以上'],
              [500000, '50 万播放以上'],
            ]}
          />
          <Select
            value={fresh}
            onChange={age}
            all="全部快照"
            options={[
              [1, '今日快照'],
              [3, '近3日快照'],
              [7, '近7日快照'],
            ]}
          />
          <Select
            aria="排序"
            value={sort}
            onChange={order}
            options={[
              ['growth', '播放增幅优先'],
              ['views', '播放量优先'],
              ['orders', '订单量优先'],
              ['gmv', '成交额优先'],
              ['likes', '点赞量优先'],
            ]}
          />
          <button className={'btn ' + (tracked ? 'selected' : '')} onClick={() => toggle(!tracked)}>
            <Star size={15} />
            只看关注
          </button>
          <div className="push">
            <Export
              disabled={!rows.length}
              label="导出"
              onClick={() => csv(c.title, rows, { ...fields.videos, source: '来源' })}
            />
          </div>
        </div>
        <Pages rows={rows} reset={[q, platform, min, sort, fresh, tracked, c.category].join('|')}>
          {(data, offset) => (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      '排名',
                      '作品 / 达人',
                      '关联商品',
                      '播放量',
                      '播放增幅',
                      '点赞',
                      '订单',
                      '成交额',
                      '关注',
                    ].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.map((v, i) => (
                    <tr key={uid(v)}>
                      <td>
                        <Rank i={offset + i + 1} />
                      </td>
                      <td>
                        <Item
                          p={v}
                          sub={'@' + v.creator + ' · ' + v.platform + ' · ' + v.date.slice(5)}
                          play
                          click={() => c.detail(v)}
                        />
                      </td>
                      <td>{v.product}</td>
                      <td>{compact(v.views)}</td>
                      <td>
                        <Change value={v.growth} />
                      </td>
                      <td>{number(v.likes)}</td>
                      <td>{number(v.orders)}</td>
                      <td>{yuan(v.gmv)}</td>
                      <td>
                        <button
                          className="iconBtn"
                          title={c.watched.includes(uid(v)) ? '取消关注' : '关注作品'}
                          onClick={() => c.watch(v)}
                        >
                          <Star size={17} fill={c.watched.includes(uid(v)) ? '#ffbb48' : 'none'} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Pages>
      </section>
      <p className="small muted">
        展示每条视频的最新快照。播放增幅由数据源提供，比较前请核对统计窗口。订单和成交额使用平台归因数据，不能从点赞量推算。
      </p>
    </div>
  )
}
export function Detail({ c, p }) {
  const video = !!p.title,
    sales = !video && !p.shop,
    similar = c.raw[video ? 'videos' : sales ? 'sales' : 'products']
      .filter((x) => uid(x) === uid(p))
      .sort((a, b) => b.date.localeCompare(a.date))
  const pairs = video
    ? [
        ['播放量', number(p.views)],
        ['播放增幅', sign(p.growth)],
        ['点赞量', number(p.likes)],
        ['成交订单', number(p.orders)],
        ['成交额', yuan(p.gmv)],
        ['千次播放成交额', p.views ? yuan((p.gmv * 1000) / p.views) : '—'],
      ]
    : sales
      ? [
          ['当日销量', number(p.units)],
          ['成交订单', number(p.orders)],
          ['销售额', yuan(p.gmv)],
          ['退款金额', yuan(p.refund)],
          ['净销售额', p.refund == null ? '—' : yuan(p.gmv - p.refund)],
          ['预估佣金', yuan((p.gmv * p.commission) / 100)],
        ]
      : [
          ['近7日销量', number(p.units)],
          ['销量增幅', sign(p.growth)],
          ['商品售价', yuan(p.price)],
          ['佣金率', p.commission + '%'],
          ['单件预估佣金', yuan(income(p))],
          ['近7日搜索量', number(p.searches)],
          ['同款商家', number(p.sellers)],
          ['每商家搜索量', number(ratio(p), 1)],
        ]
  const insight = video
    ? '关联商品为「' +
      p.product +
      '」。' +
      (p.orders ? '平均每笔订单成交 ' + yuan(p.gmv / p.orders) + '。' : '暂无成交订单。')
    : sales
      ? '销售额按支付口径统计，退款数据缺失时不计算净销售额。'
      : (isHot(p, c.rules) ? '达到当前爆品门槛。' : '未达到当前爆品门槛。') +
        (isBlue(p, c.rules) ? ' 同时满足蓝海条件。' : '') +
        ' 同类目中，佣金率更高的达标商品有 ' +
        c.products.filter((r) => r.category === p.category && isHot(r, c.rules) && r.commission > p.commission)
          .length +
        ' 款。'
  return (
    <Modal
      title={video ? '短视频分析' : sales ? '商品销售详情' : '商品分析'}
      close={() => c.detail(null)}
      drawer
    >
      <div className="stack">
        <div className="row">
          <Pic p={p} size={84} />
          <div>
            <h2>{p.title || p.name}</h2>
            <p className="muted sub">
              {p.shop || p.creator || p.id} · {p.platform}
            </p>
            <p className="small muted sub">
              {p.category} · {p.date}
            </p>
          </div>
        </div>
        <div className="grid2 compactGrid">
          {pairs.map(([k, v]) => (
            <div className="ministat" key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
        <p className="notice">{insight}</p>
        <div className="row flexwrap">
          {video ? (
            <button className="btn primary" onClick={() => c.watch(p)}>
              <Star size={16} />
              {c.watched.includes(uid(p)) ? '取消关注' : '关注这条视频'}
            </button>
          ) : (
            <>
              <button
                className="btn primary"
                onClick={() => {
                  c.make(p)
                  c.go('studio')
                }}
              >
                <ImagePlus size={16} />
                制作商品图
              </button>
              {!sales && <ProductSave p={p} c={c} />}
            </>
          )}
          {p.url && (
            <a className="btn" href={p.url} target="_blank" rel="noreferrer">
              查看原链接
              <ExternalLink size={14} />
            </a>
          )}
          <button
            className="btn"
            onClick={() => {
              c.detail(null)
              c.ask(
                '分析「' +
                  (p.title || p.name) +
                  '」的' +
                  (video ? '带货表现' : '销售表现与佣金') +
                  '，给我下一步建议。',
                p,
              )
            }}
          >
            <Sparkles size={15} />
            问助手
          </button>
        </div>
        {!sales && similar.length > 1 && <History rows={similar.slice(0, 8).reverse()} video={video} />}
        {similar.length > 1 && (
          <>
            <h3>最近记录</h3>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>{video ? '播放量' : sales ? '销量' : '近7日销量'}</th>
                    <th>{sales ? '销售额' : video ? '订单量' : '佣金率'}</th>
                  </tr>
                </thead>
                <tbody>
                  {similar.slice(0, 10).map((v) => (
                    <tr key={v.date}>
                      <td>{v.date}</td>
                      <td>{number(video ? v.views : v.units)}</td>
                      <td>{sales ? yuan(v.gmv) : video ? number(v.orders) : v.commission + '%'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="muted small">
          来源 · {p.source}
          {p.syncedAt ? ' · ' + stamp(p.syncedAt) + ' 采集' : ''}
        </p>
      </div>
    </Modal>
  )
}

function History({ rows, video }) {
  const field = video ? 'views' : 'units'
  const high = Math.max(1, ...rows.map((p) => p[field]))
  return (
    <div className="historyBox">
      <h3>{video ? '播放量变化' : '近 7 日销量变化'}</h3>
      <div className="historyBars">
        {rows.map((p) => (
          <div key={p.date} title={p.date + ' · ' + number(p[field])}>
            <span>{compact(p[field])}</span>
            <i style={{ height: Math.max(1, (p[field] * 80) / high) }} />
            <small>{p.date.slice(5).replace('-', '/')}</small>
          </div>
        ))}
      </div>
    </div>
  )
}
