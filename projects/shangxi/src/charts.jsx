import React, { useRef, useEffect, useMemo } from 'react'
import * as echarts from 'echarts/core'
import { LineChart, PieChart } from 'echarts/charts'
import { TooltipComponent, GridComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { CircleDollarSign, ShoppingBag, Package, Wallet, Info } from 'lucide-react'
import { Change, Empty, Segments } from './ui'
import { number, compact, metricText } from './data'
echarts.use([LineChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer])
const colors = ['#5655ef', '#29beb2', '#ff9952', '#9670ef', '#4fa7ec', '#ec6b9c', '#7992aa']
const icons = [CircleDollarSign, ShoppingBag, Package, Wallet]
export function Chart({ option, className }) {
  const ref = useRef(),
    chart = useRef()
  useEffect(() => {
    const instance = echarts.init(ref.current, null, { renderer: 'canvas' })
    chart.current = instance
    const obs = new ResizeObserver(() => instance.resize())
    obs.observe(ref.current)
    return () => {
      obs.disconnect()
      instance.dispose()
    }
  }, [])
  useEffect(() => {
    chart.current.setOption(option, { notMerge: true })
  }, [option])
  return <div className={className} ref={ref} />
}
function Spark({ values, color, id }) {
  if (values.length <= 1 || values.includes(null)) return null
  const lo = Math.min(...values),
    hi = Math.max(...values),
    part = values.slice(-16)
  const points = part.map((v, i) => [2 + (100 * i) / (part.length - 1), 32 - (28 * (v - lo)) / (hi - lo || 1)])
  let path = 'M' + points[0].join(' ')
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [a, b] = points[i - 1],
      w = (x - a) * 0.44
    path += ' C' + [a + w, b, x - w, y, x, y].join(' ')
  }
  return (
    <svg className="spark" viewBox="0 0 104 42" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={'s' + id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".23" />
          <stop offset="100%" stopColor={color} stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={path + ' L102 42 L2 42 Z'} fill={'url(#s' + id + ')'} />
      <path
        d={path}
        stroke={color}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
export function Stats({ summary, setMetric }) {
  return (
    <div className="stats">
      {summary.data.map(({ label, now, total, growth, k }, i) => {
        const Icon = icons[i],
          color = colors[i],
          value = metricText(total, i)
        return (
          <button
            key={k}
            className="panel stat"
            onClick={() => setMetric(i)}
            title={i === 3 ? '按各行销售额 × 佣金率求和，未扣退款与平台费用' : '点击查看' + label + '趋势'}
          >
            <span className="statlabel">
              <span className="metricIcon" style={{ color, background: color + '17' }}>
                <Icon size={18} />
              </span>
              {label}
              {i === 0 ? ' (GMV)' : ''}
            </span>
            <strong style={{ fontSize: value.length > 12 ? 'clamp(19px,1.8vw,26px)' : undefined }}>
              {value}
            </strong>
            <span className="delta">
              较上期 <Change arrow value={growth} />
            </span>
            <Spark values={now} id={i} color={color} />
          </button>
        )
      })}
    </div>
  )
}
const base = {
  animationDuration: 550,
  textStyle: { fontFamily: 'Arial, PingFang SC, sans-serif', fontSize: 12 },
}
function Trend({ info, metric, setMetric }) {
  const { data, dates, previousDates } = info,
    m = data[metric]
  const date = (d) => d.slice(5).replace('-', '/')
  const option = useMemo(
    () => ({
      ...base,
      grid: { left: 4, right: 18, top: 15, bottom: 5, containLabel: true, outerBoundsMode: 'none' },
      xAxis: {
        type: 'category',
        data: dates.map(date),
        boundaryGap: dates.length < 2,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#8a92a9', margin: 15, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        splitNumber: 4,
        axisLabel: {
          color: '#8a92a9',
          margin: 14,
          formatter: (v) => (v >= 10000 ? +(v / 1e4).toFixed(2) + '万' : number(v, v % 1 === 0 ? 0 : 1)),
        },
        splitLine: { lineStyle: { color: '#e9edf4', type: 'dashed' } },
      },
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'line', lineStyle: { color: '#aaa7fb', type: 'dashed' } },
        backgroundColor: '#fff',
        borderWidth: 0,
        padding: [12, 16],
        extraCssText: 'border-radius:10px;box-shadow:0 6px 25px #27316622',
        formatter: (params) =>
          params
            .map(
              (a) =>
                a.marker +
                ' ' +
                a.seriesName +
                ' ' +
                date(a.seriesIndex ? previousDates[a.dataIndex] : dates[a.dataIndex]) +
                ' &nbsp; <b>' +
                metricText(a.value, metric) +
                '</b>',
            )
            .join('<br>'),
      },
      series: [m.now, m.prev].map((serie, i) => ({
        type: 'line',
        name: i ? '上期' : '本期',
        smooth: 0.33,
        data: serie,
        symbol: 'circle',
        showSymbol: dates.length <= 14,
        symbolSize: i ? 0 : 6,
        itemStyle: { color: i ? '#acb6d2' : '#5756ee', borderColor: '#fff', borderWidth: 1.5 },
        lineStyle: { color: i ? '#aeb9d3' : '#5756ee', width: i ? 2.2 : 3, type: i ? 'dashed' : 'solid' },
        emphasis: { scale: 1.55 },
        areaStyle: i
          ? undefined
          : {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#7876fe4d' },
                { offset: 1, color: '#8283ff05' },
              ]),
            },
      })),
    }),
    [info, metric],
  )
  return (
    <section className="panel chartPanel trend">
      <div className="spread">
        <h2>销售趋势</h2>
        <Segments index={metric} set={setMetric} values={['销售额', '订单量', '销量', '佣金']} />
      </div>
      <div className="legend">
        <span>
          <i />
          本期
        </span>
        <span>
          <i />
          上期
        </span>
        {m.now.includes(null) && <span>缺报 {m.now.filter((n) => n == null).length} 天</span>}
      </div>
      {m.total != null ? <Chart option={option} className="linechart" /> : <Empty>所选日期暂无销售记录</Empty>}
    </section>
  )
}
function Channels({ info }) {
  const total = info.data[0].total,
    b = info.byShop
  const list = useMemo(
    () =>
      b.length > 5
        ? [...b.slice(0, 4), { name: '其他渠道', value: b.slice(4).reduce((s, r) => s + r.value, 0) }]
        : b,
    [b],
  )
  const option = useMemo(
    () => ({
      ...base,
      color: colors,
      tooltip: {
        trigger: 'item',
        confine: true,
        renderMode: 'richText',
        formatter: (p) => p.name + '  ¥' + number(p.value, 2),
      },
      series: [
        {
          type: 'pie',
          radius: ['66%', '91%'],
          label: { show: false },
          padAngle: 2.2,
          itemStyle: { borderRadius: 3 },
          emphasis: { scaleSize: 4 },
          data: list,
        },
      ],
    }),
    [list],
  )
  return (
    <section className="panel chartPanel channels">
      <div className="spread">
        <h2>渠道销售占比</h2>
        <span className="muted small" title="各渠道销售额占本期总销售额的比例">
          <Info size={16} />
        </span>
      </div>
      {total > 0 ? (
        <div className="channelBody">
          <div className="donut">
            <Chart option={option} className="ring" />
            <div>
              <span>总销售额</span>
              <b>¥{compact(total)}</b>
            </div>
          </div>
          <div className="channelList">
            {list.map((r, i) => (
              <div key={i}>
                <i style={{ background: colors[i] }} />
                <span title={r.name}>{r.name}</span>
                <b>{number((r.value * 100) / total, 1)}%</b>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty>本期暂无渠道销售额</Empty>
      )}
    </section>
  )
}
export function Visuals({ summary, metric, setMetric }) {
  return (
    <div className="split">
      <Trend info={summary} metric={metric} setMetric={setMetric} />
      <Channels info={summary} />
    </div>
  )
}
