import React, { useState, useRef, useMemo, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Flame,
  BadgePercent,
  Waves,
  Bookmark,
  MonitorPlay,
  Image,
  BookOpen,
  Database,
  GitBranch,
  Settings2,
  PanelLeft,
  Store,
  ChevronDown,
  Bell,
  Search,
  Sparkles,
  RefreshCw,
  ChevronRight,
  Send,
  ArrowRight,
  Clapperboard,
  CloudDownload,
  CircleHelp,
} from 'lucide-react'
import {
  api,
  day,
  defaults,
  demoData,
  summary,
  uid,
  number,
  unique,
  latest,
  fields,
  csv,
  isHot,
  isBlue,
  income,
  yuan,
  stamp,
} from './data'
import { Modal, Menu, Pic, Period, Export, Empty } from './ui'
import { Overview, Sales, Products, Clips, Detail, byRate } from './Business'
import Studio from './Studio'
import Brain from './Brain'
import Feeds from './Feeds'
import Versions from './Versions'
import './style.css'

const sections = [
  [
    '经营分析',
    [
      ['home', '经营概览', LayoutDashboard],
      ['sales', '销售明细', ChartNoAxesCombined],
    ],
  ],
  [
    '商品选品',
    [
      ['peer', '同行爆品', Flame],
      ['high', '高佣选品', BadgePercent],
      ['ocean', '蓝海商品', Waves],
      ['saved', '选品收藏', Bookmark],
    ],
  ],
  [
    '内容运营',
    [
      ['videos', '短视频带货', Clapperboard],
      ['viral', '抖音爆款', MonitorPlay],
      ['studio', '商品图生成', Image],
    ],
  ],
  [
    '工作台管理',
    [
      ['knowledge', '企业知识库', BookOpen],
      ['feeds', '数据接入', Database],
      ['model', '模型设置', Settings2],
      ['git', '版本管理', GitBranch],
    ],
  ],
]
const nav = sections.flatMap((x) => x[1])
const blank = { products: [], sales: [], videos: [], logs: [], feeds: [] }
function useStore(key, initial) {
  const [value, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, set]
}
function useList(key, notify) {
  const [list, set] = useStore(key, [])
  return [
    list,
    (p) => {
      const k = uid(p),
        on = list.includes(k)
      set(on ? list.filter((i) => i !== k) : [k, ...list])
      notify(on ? '已取消' + (p.title ? '关注' : '收藏') : p.title ? '已关注该作品' : '已加入选品收藏')
    },
  ]
}
function getPage() {
  const id = location.hash.replace('#', '')
  return nav.find((v) => v[0] === id)?.[0] || 'home'
}
function SearchBox({ c, close }) {
  const [q, set] = useState('')
  const test = (s) => s.toLowerCase().includes(q.trim().toLowerCase())
  const matches = [
    ...nav
      .filter((n) => test(n[1]))
      .map(([id, label, Icon]) => ({ id, label, Icon, sub: '功能', run: () => c.go(id) })),
    ...[...c.products, ...c.videos]
      .filter((p) => test([p.title, p.name, p.creator, p.shop, p.product, p.category].join(' ')))
      .map((p) => ({
        id: uid(p),
        label: p.title || p.name,
        p,
        sub: p.shop || p.creator,
        run: () => {
          close()
          c.detail(p)
        },
      })),
  ].slice(0, 12)
  return (
    <Modal close={close} title="搜索工作台">
      <div className="stack">
        <input
          data-focus
          placeholder="搜索功能、商品、店铺、视频或达人"
          value={q}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter') matches[0]?.run()
          }}
        />
        <div className="suggestions">
          {matches.map(({ id, label, Icon, p, sub, run }) => (
            <button onClick={run} key={id + label}>
              {Icon ? <Icon size={17} /> : <Pic p={p} size={32} />}
              <span>{label}</span>
              <small>{sub}</small>
            </button>
          ))}
          {!matches.length && <Empty>没有匹配项</Empty>}
        </div>
      </div>
    </Modal>
  )
}
function Assistant({ c, close }) {
  const [q, set] = useState(c.question?.q || ''),
    [answer, reply] = useState(null),
    [busy, wait] = useState(false),
    [include, send] = useState(c.demo || !c.brain.config.enabled)
  const enable = c.brain.config.enabled
  const hot = c.products.filter((p) => isHot(p, c.rules)).sort(byRate)
  const blue = c.products.filter((p) => isBlue(p, c.rules))
  const subject = c.question?.p
  const brief = {
    空间: c.demo ? '家居日用演示，非真实行情' : '已接入数据',
    类目: c.category || '全部',
    统计期: [c.summary.dates[0], c.summary.dates.at(-1)],
    本期合计: Object.fromEntries(c.summary.data.map((r) => [r.label, r.total])),
    当前界面筛选标准: {
      近七日销量下限: c.rules.units,
      环比增长百分比下限: c.rules.growth,
      蓝海搜索量下限: c.rules.searches,
      蓝海商家数上限: c.rules.sellers,
      蓝海须销量增长: true,
    },
    爆品排名: hot.slice(0, 8).map((p) => [p.name, p.commission + '%', income(p) + '元/件', p.units + '件']),
    蓝海: blue.slice(0, 5).map((p) => p.name),
    当前对象: subject
      ? Object.fromEntries(
          Object.entries(subject).filter(([k]) => !['url', 'image', 'source', 'sourceId', 'id'].includes(k)),
        )
      : null,
  }
  async function ask(e) {
    e.preventDefault()
    if (!q.trim() || busy) return
    wait(true)
    reply(null)
    try {
      const result = await api('ask', { question: q, context: include ? brief : undefined })
      if (result.mode === 'local' && include && result.sources.length) {
        const insights = []
        if (/佣|爆品|爆款/.test(q) && hot.length) {
          const top = [...hot].sort((a, b) => income(b) - income(a))[0]
          insights.push(
            '按当前条件筛出 ' +
              hot.length +
              ' 款爆品。佣金率最高的是' +
              hot[0].name +
              '（' +
              hot[0].commission +
              '%），单件预估佣金最高的是' +
              top.name +
              '（' +
              yuan(income(top)) +
              '）。',
          )
        }
        if (/蓝海/.test(q) && blue.length)
          insights.push(
            '符合蓝海条件的有 ' +
              blue.length +
              ' 款，包括' +
              blue
                .slice(0, 3)
                .map((p) => p.name)
                .join('、') +
              '。',
          )
        if (/销售|经营/.test(q) && c.summary.rows.length)
          insights.push(
            '本期累计销售额 ' +
              yuan(c.summary.data[0].total) +
              '，订单 ' +
              number(c.summary.data[1].total) +
              ' 笔。',
          )
        if (subject?.title)
          insights.unshift(
            subject.title + '的订单量为 ' + number(subject.orders) + '，成交额为 ' + yuan(subject.gmv) + '。',
          )
        if (subject?.shop)
          insights.unshift(
            subject.name +
              '的佣金率为 ' +
              subject.commission +
              '%，预估单件佣金 ' +
              yuan(income(subject)) +
              '。',
          )
        if (Object.keys(defaults).some((k) => defaults[k] !== c.rules[k]))
          insights.push('当前筛选条件已自定义，请将本次结果和下方文档默认条件区分使用。')
        if (insights.length) result.summary = brief.空间 + '\n' + insights.join('\n')
      }
      reply(result)
    } catch (e) {
      c.notify(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <Modal title="AI 运营助手" close={close} drawer>
      <form className="stack" onSubmit={ask}>
        <div className="notice">
          {enable
            ? '当前模型为 ' + c.brain.config.model + '。发送时问题和可引用的匹配文档会交给模型，可能产生费用。'
            : '当前使用本地知识检索和指标计算。'}{' '}
          <button type="button" className="link" onClick={() => c.go('model')}>
            模型设置
          </button>
        </div>
        <h3>可以这样问</h3>
        <div className="suggestions">
          {[
            '哪些爆品佣金率最高，单件能赚多少？',
            '蓝海商品如何筛选？',
            '分析本期销售额和退款口径',
            '抖音短视频带货要看哪些指标？',
          ].map((t) => (
            <button key={t} type="button" onClick={() => set(t)}>
              <Sparkles size={15} />
              {t}
            </button>
          ))}
        </div>
        <textarea
          rows="3"
          data-focus
          required
          maxLength={3000}
          value={q}
          onChange={(e) => set(e.target.value)}
          placeholder="输入你的经营问题"
        />
        <label className="check">
          <input type="checkbox" checked={include} onChange={(e) => send(e.target.checked)} />
          附上当前经营摘要、入选商品及所选记录
        </label>
        {include && (
          <details>
            <summary>预览附加数据</summary>
            <pre>{JSON.stringify(brief, null, 2)}</pre>
          </details>
        )}
        <button className="btn primary" disabled={busy || !q.trim()}>
          <Send size={16} />
          {busy ? '正在查询…' : enable ? '发送给模型' : '查询知识库'}
        </button>
        {answer && (
          <div className="stack result">
            <h3>{answer.mode === 'local' ? '本地检索结果' : '模型分析'}</h3>
            {answer.summary && <p className="notice">{answer.summary}</p>}
            <p>{answer.answer}</p>
            {answer.sources.map((s, i) => (
              <details key={s.id}>
                <summary>
                  [{i + 1}] {s.title} · v{s.version}
                </summary>
                <p className="muted">{s.excerpt}</p>
              </details>
            ))}
          </div>
        )}
      </form>
    </Modal>
  )
}
function App() {
  const [page, navigate] = useState(getPage),
    [demo, setDemoState] = useStore('demo', true),
    [category, choose] = useState(''),
    [rules, setRules] = useStore('rules', defaults)
  const [real, realSet] = useState(blank),
    [brain, setBrain] = useState({ config: {}, docs: [], logs: [] }),
    [period, setPeriod] = useState({ count: 7 }),
    [creation, make] = useState(null)
  const [popup, show] = useState(''),
    [subject, detail] = useState(null),
    [question, askSet] = useState(null),
    [spin, loading] = useState(false),
    [offline, fail] = useState(false)
  const [mini, shrink] = useStore('sidebarMini', false),
    [side, openSide] = useState(false),
    [notice, toast] = useState(''),
    [last, update] = useState(new Date())
  const [read, mark] = useStore('read', '')
  const timer = useRef(),
    scroll = useRef()
  function notify(text) {
    clearTimeout(timer.current)
    toast(text)
    timer.current = setTimeout(() => toast(''), 3600)
  }
  const [saved, save] = useList('saved', notify),
    [watched, watch] = useList('watched', notify)
  const today = day(0, new Date(last.getTime() + 28800000).toISOString().slice(0, 10)),
    example = useMemo(() => demoData(today), [today])
  const raw = demo ? example : real
  const categories = useMemo(
    () => unique([...raw.products, ...raw.sales, ...raw.videos].map((r) => r.category)),
    [raw],
  )
  const work = useMemo(() => {
    const matches = (p) => !category || p.category === category
    return {
      products: latest(raw.products).filter(matches),
      videos: latest(raw.videos).filter(matches),
      summary: summary(raw.sales.filter(matches), period.end || today, period.count),
    }
  }, [raw, category, period, today])
  const title = nav.find((item) => item[0] === page)[1]
  const stampId = demo ? 'demo-' + today : real.logs[0]?.at || 'empty'
  async function refresh() {
    try {
      const [f, b] = await Promise.all([api('feeds'), api('brain')])
      realSet(f)
      setBrain(b)
      update(new Date())
      fail(false)
    } catch (e) {
      fail(true)
      throw e
    }
  }
  function setDemo(val) {
    setDemoState(val)
    choose('')
    make(null)
    setPeriod({ count: 7 })
  }
  function go(id) {
    show('')
    detail(null)
    openSide(false)
    navigate(id)
    if (location.hash !== '#' + id) location.hash = id
    scroll.current?.scrollTo(0, 0)
  }
  function ask(q = '', p) {
    askSet({ q, p })
    show('ask')
  }
  useEffect(() => {
    const onHash = () => {
      navigate(getPage())
      show('')
      detail(null)
      openSide(false)
      scroll.current?.scrollTo(0, 0)
    }
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!document.querySelector('[role=dialog]')) show('search')
      }
      if (e.key === 'Escape') openSide(false)
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('keydown', key)
    refresh().catch((e) => notify(e.message))
    const interval = setInterval(() => {
      if (!document.hidden)
        api('feeds')
          .then((f) => {
            realSet(f)
            update(new Date())
            fail(false)
          })
          .catch(() => fail(true))
    }, 30000)
    return () => {
      clearInterval(interval)
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    document.title = '商析台 · ' + title
  }, [title])
  const c = {
    demo,
    setDemo,
    raw,
    real,
    brain,
    page,
    title,
    go,
    ask,
    question,
    period,
    setPeriod,
    category,
    notify,
    refresh,
    detail,
    make,
    creation,
    rules,
    setRules,
    saved,
    save,
    watched,
    watch,
    ...work,
  }
  const overlay = () => show('')
  const datePages = page === 'sales' || page === 'home'
  const scope = [...['home', 'sales', 'peer', 'high', 'ocean', 'saved', 'videos', 'viral', 'studio']].includes(
    page,
  )
  const relevant = ['videos', 'viral'].includes(page) ? 'videos' : datePages ? 'sales' : 'products'
  const lastAt = demo ? null : real.logs.find((l) => l.ok && l.type === relevant && l.count > 0)?.at
  return (
    <div className={'shell ' + (mini ? 'miniNav ' : '') + (side ? 'sideOpen' : '')}>
      {side && <button aria-label="关闭导航" className="sideShade" onClick={() => openSide(false)} />}
      <aside>
        <button className="logo" onClick={() => go('home')}>
          <img src="/logo.svg" alt="" />
          <b>商析台</b>
        </button>
        <nav>
          {sections.map(([label, items]) => (
            <div className="navGroup" key={label}>
              <div className="groupName">{label}</div>
              {items.map(([id, text, Icon]) => (
                <button
                  key={id}
                  title={text}
                  aria-current={page === id ? 'page' : undefined}
                  className={'navBtn ' + (page === id ? 'active' : '')}
                  onClick={() => go(id)}
                >
                  <Icon size={18} />
                  <span>{text}</span>
                  {id === 'saved' &&
                    saved.filter((k) => k.startsWith(demo ? 'demo:' : '') && (demo || !k.startsWith('demo:')))
                      .length > 0 && <small>{c.products.filter((p) => saved.includes(uid(p))).length}</small>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <button className="foot" onClick={() => show('guide')} title="使用指南">
          <CircleHelp size={17} />
          <span>使用指南</span>
          <small>v1.0</small>
        </button>
      </aside>
      <div className="main">
        <header>
          <div className="row headerLeft">
            <button
              aria-label="切换侧栏"
              onClick={() => (window.innerWidth <= 850 ? openSide(!side) : shrink(!mini))}
              className="iconBtn"
            >
              <PanelLeft size={19} />
            </button>
            <i className="sep" />
            <Menu
              position="left"
              className="topbutton spaceBtn"
              options={[
                [true, '家居日用 · 演示', Store],
                [false, '我的真实数据', Database],
                ['setup', '管理数据源', CloudDownload],
              ]}
              current={demo}
              choose={(v) => {
                if (v === 'setup') go('feeds')
                else {
                  setDemo(v)
                  go('home')
                }
              }}
            >
              <Store size={18} />
              {demo ? '家居日用' : '我的店铺'}
              <ChevronDown size={14} />
            </Menu>
            <span className={'dataBadge ' + (demo ? '' : 'live')}>{demo ? '演示数据' : '真实空间'}</span>
          </div>
          <div className="row headerRight">
            <button className="searchBtn" onClick={() => show('search')} aria-label="搜索工作台">
              <Search size={16} />
              <span>搜索功能、商品</span>
              <kbd>⌘ K</kbd>
            </button>
            <button className="aiBtn" onClick={() => ask()}>
              <Sparkles size={16} fill="#7369fd" strokeWidth={1.5} />
              AI 助手
            </button>
            <i className="sep" />
            <button
              className="iconBtn bells"
              aria-label="消息中心"
              onClick={() => {
                mark(stampId)
                show('bell')
              }}
            >
              <Bell size={19} />
              {read !== stampId && <i />}
            </button>
            <Menu
              className="topbutton profile"
              options={[
                ['knowledge', '企业知识库', BookOpen],
                ['model', '模型设置', Settings2],
                ['git', '版本管理', GitBranch],
                ['guide', '使用指南', CircleHelp],
              ]}
              choose={(id) => (id === 'guide' ? show(id) : go(id))}
            >
              <span className="avatar">可</span>
              <span>可乐</span>
              <ChevronDown size={14} />
            </Menu>
          </div>
        </header>
        <main ref={scroll}>
          <div className="content">
            {offline && (
              <div className="notice error">本地服务连接失败，当前数据可能已过期。请重新启动工作台。</div>
            )}
            <div className="mainTitle spread flexwrap">
              <div className="row">
                <h1>{title}</h1>
                {scope && (
                  <span className="sync">
                    {demo
                      ? '演示快照 · ' + today.replaceAll('-', '/')
                      : lastAt
                        ? '最近采集 ' + stamp(lastAt)
                        : '暂无采集记录'}
                    <button
                      title="刷新本地记录"
                      aria-label="刷新本地记录"
                      disabled={spin}
                      onClick={async () => {
                        loading(true)
                        try {
                          await refresh()
                          notify(demo ? '已刷新演示数据' : '已重新读取本机数据')
                        } catch (e) {
                          notify(e.message)
                        } finally {
                          setTimeout(() => loading(false), 480)
                        }
                      }}
                    >
                      <RefreshCw size={14} className={spin ? 'spinning' : ''} />
                    </button>
                  </span>
                )}
              </div>
              <div className="row actions">
                {scope && page !== 'studio' && (
                  <Menu
                    current={category}
                    choose={choose}
                    options={[['', '全部类目'], ...categories.map((v) => [v, v])]}
                  >
                    {category || '全部类目'}
                    <ChevronDown size={14} />
                  </Menu>
                )}
                {datePages && <Period period={period} setPeriod={setPeriod} />}
                {page === 'home' && (
                  <Export
                    disabled={!c.summary.rows.length}
                    onClick={() =>
                      csv((demo ? '演示' : '') + '销售明细-' + c.summary.dates.at(-1), c.summary.rows, {
                        ...fields.sales,
                        source: '来源',
                      })
                    }
                  />
                )}
                {page === 'sales' && (
                  <button className="btn primary" onClick={() => go('feeds')}>
                    <CloudDownload size={16} />
                    导入数据
                  </button>
                )}
              </div>
            </div>
            {!demo &&
              scope &&
              page !== 'studio' &&
              !raw.sales.length &&
              !raw.products.length &&
              !raw.videos.length && (
                <div className="notice spread" style={{ marginBottom: 18 }}>
                  真实空间暂无数据，可导入表格或连接已授权接口。
                  <button className="link" onClick={() => go('feeds')}>
                    添加数据源 <ArrowRight size={15} />
                  </button>
                </div>
              )}
            {page === 'home' ? (
              <Overview c={c} />
            ) : page === 'sales' ? (
              <Sales c={c} />
            ) : ['peer', 'high', 'ocean', 'saved'].includes(page) ? (
              <Products c={c} key={page} />
            ) : ['videos', 'viral'].includes(page) ? (
              <Clips c={c} key={page} />
            ) : page === 'studio' ? (
              <Studio c={c} />
            ) : page === 'feeds' ? (
              <Feeds {...c} />
            ) : page === 'git' ? (
              <Versions notify={notify} />
            ) : (
              <Brain {...c} key={page} />
            )}
          </div>
        </main>
      </div>
      {subject && <Detail p={subject} c={c} />}
      {popup === 'search' && <SearchBox c={c} close={overlay} />}
      {popup === 'ask' && <Assistant c={c} close={overlay} />}
      {popup === 'bell' && (
        <Modal title="消息中心" close={overlay}>
          <div className="stack">
            {demo ? (
              <>
                <div className="notice">当前为演示空间，以下选品和视频信息均为模拟数据。</div>
                <button className="spread alert" onClick={() => go('high')}>
                  有 {c.products.filter((p) => isHot(p, rules)).length} 款商品满足当前爆品门槛{' '}
                  <ChevronRight size={16} />
                </button>
                <button className="spread alert" onClick={() => go('viral')}>
                  有 {c.videos.filter((p) => p.platform === '抖音' && p.growth > 100).length}{' '}
                  条抖音视频播放增幅超过 100% <ChevronRight size={16} />
                </button>
              </>
            ) : (
              real.logs.slice(0, 6).map((r) => (
                <p key={r.id}>
                  {r.name} · {stamp(r.at)}
                  <br />
                  {r.message}
                </p>
              ))
            )}
            <button className="btn" onClick={() => go('feeds')}>
              查看数据接入与日志
            </button>
          </div>
        </Modal>
      )}
      {popup === 'guide' && (
        <Modal title="商析台使用指南" close={overlay}>
          <div className="stack guide">
            <h3>01　查看经营数据</h3>
            <p>
              用顶栏店铺菜单切换演示与真实空间。在「数据接入」下载模板、导入表格或配置定时采集。仅在本机服务运行时采集。
            </p>
            <h3>02　挑选商品</h3>
            <p>
              用「同行爆品」和「蓝海商品」调整筛选标准。高佣选品可按佣金率、单件佣金排序。点击商品名可收藏或做图。概览日期只影响店铺指标和销售趋势，商品和视频榜使用最新快照。
            </p>
            <h3>03　启用助手</h3>
            <p>本机可直接查已发布的知识文档。需要调用外部对话或图片模型时，在「模型设置」启用并核对计费。</p>
            <h3>04　管理版本</h3>
            <p>
              更新源码前保存 Git 快照。业务数据、知识库和密钥单独存放在本地 data 目录，请在停止服务后另行备份。
            </p>
            <p className="small muted">
              开源参考　
              <a href="https://github.com/saleor/saleor-dashboard" target="_blank" rel="noreferrer">
                Saleor Dashboard
              </a>
              　
              <a href="https://github.com/apache/echarts" target="_blank" rel="noreferrer">
                Apache ECharts
              </a>
              　
              <a href="https://github.com/mholt/PapaParse" target="_blank" rel="noreferrer">
                Papa Parse
              </a>
            </p>
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
