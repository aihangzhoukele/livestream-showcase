import React, { useEffect, useRef, useState } from 'react'
import {
  X,
  Inbox,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Package,
  Search,
  CalendarDays,
  Download,
  Check,
  ArrowUpRight,
  ArrowDownRight,
  Play,
} from 'lucide-react'
import { number, sign, day } from './data'

export function Modal({ title, close, children, wide, drawer = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const active = document.activeElement
    const key = (e) => {
      if (
        document.querySelectorAll('[role="dialog"]')[
          document.querySelectorAll('[role="dialog"]').length - 1
        ] !== ref.current
      )
        return
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        close()
      }
      if (e.key !== 'Tab') return
      const focusable = ref.current.querySelectorAll(
        'input:not([disabled]),textarea,select,a,button:not([disabled])',
      )
      if (e.shiftKey && document.activeElement === focusable[0]) {
        e.preventDefault()
        focusable[focusable.length - 1]?.focus()
      } else if (!e.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        e.preventDefault()
        focusable[0]?.focus()
      }
    }
    const focus = ref.current.querySelector('[data-focus]') || ref.current
    focus.focus()
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      active?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <div
      className={'overlay ' + (drawer ? 'drawer' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        tabIndex={-1}
        ref={ref}
        className={'modal ' + (wide ? 'wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : '详情'}
      >
        <div className="spread modalTop">
          <h2>{title}</h2>
          <button className="iconBtn" aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="modalBody">{children}</div>
      </section>
    </div>
  )
}
export const Empty = ({ children }) => (
  <div className="empty">
    <Inbox size={31} strokeWidth={1.4} />
    {children || '暂无匹配数据'}
  </div>
)
export function Pic({ p, size = 44, play = false }) {
  const [failed, set] = useState(false)
  const has = p.pic != null
  return (
    <span
      className="pic"
      style={{
        width: size,
        height: size,
        ...(has
          ? {
              backgroundImage: "url('/catalog.png')",
              backgroundPosition: ((p.pic % 4) * 100) / 3 + '% ' + (Math.floor(p.pic / 4) * 100) / 3 + '%',
              backgroundSize: '400%',
            }
          : {}),
      }}
    >
      {!has &&
        (p.image && !failed ? (
          <img src={p.image} loading="lazy" alt="" onError={() => set(true)} />
        ) : (
          <Package size={size * 0.45} />
        ))}
      {play && (
        <i>
          <Play size={12} fill="white" strokeWidth={1} />
        </i>
      )}
    </span>
  )
}
export function Change({ value, arrow = false }) {
  if (value == null) return <span className="muted">—</span>
  return (
    <span className={'change ' + (value < 0 ? 'down' : value === 0 ? 'flat' : '')}>
      {arrow && value !== 0 && (value > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />)}
      {arrow ? number(Math.abs(value), 1) + '%' : sign(value)}
    </span>
  )
}
export function Menu({ children, options = [], choose, position = '', label, className = 'btn', current }) {
  const [open, set] = useState(false),
    ref = useRef()
  useEffect(() => {
    if (!open) return
    const click = (e) => {
      if (!ref.current?.contains(e.target) || e.key === 'Escape') set(false)
    }
    document.addEventListener('pointerdown', click)
    document.addEventListener('keydown', click)
    return () => {
      document.removeEventListener('pointerdown', click)
      document.removeEventListener('keydown', click)
    }
  }, [open])
  return (
    <div className={'menu ' + position} ref={ref}>
      <button className={className} onClick={() => set(!open)} aria-expanded={open} aria-label={label}>
        {children}
      </button>
      {open && (
        <div className="pop">
          {options.map(([v, text, Icon]) => (
            <button
              className={current === v ? 'chosen' : ''}
              key={v}
              onClick={() => {
                set(false)
                choose(v)
              }}
            >
              {Icon && <Icon size={16} />} {text}
              {current === v && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
export const Select = ({ value, onChange, all, options, aria }) => (
  <div className="select">
    <select aria-label={aria || all} value={value} onChange={(e) => onChange(e.target.value)}>
      {all && <option value="">{all}</option>}
      {options.map((o) =>
        Array.isArray(o) ? (
          <option key={o[0]} value={o[0]}>
            {o[1]}
          </option>
        ) : (
          <option key={o}>{o}</option>
        ),
      )}
    </select>
    <ChevronDown size={15} />
  </div>
)
export function Segments({ values, index, set }) {
  return (
    <div className="segments">
      {values.map((v, i) => (
        <button
          key={v}
          className={i === index ? 'chosen' : ''}
          aria-pressed={i === index}
          onClick={() => set(i)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
export const More = ({ onClick, children }) => (
  <button className="more" onClick={onClick}>
    {children || '查看全部'} <ChevronRight size={14} />
  </button>
)
export const Export = ({ onClick, disabled, label = '导出数据' }) => (
  <button className="btn primary" disabled={disabled} onClick={onClick}>
    <Download size={16} />
    {label}
  </button>
)
export const Find = ({ q, set, placeholder = '搜索商品或店铺' }) => (
  <div className="find">
    <Search size={16} />
    <input value={q} placeholder={placeholder} onChange={(e) => set(e.target.value)} />
    {q && (
      <button onClick={() => set('')} aria-label="清空">
        <X size={14} />
      </button>
    )}
  </div>
)
export function Period({ period, setPeriod }) {
  const { end, count } = period
  const [edit, set] = useState(false),
    [dates, setDates] = useState([])
  const preset = !end && [7, 14, 30].includes(count)
  const from = day(1 - count, end || day()),
    to = end || day()
  const days = (Date.parse(dates[1]) - Date.parse(dates[0])) / 86400000 + 1
  return (
    <>
      <Menu
        options={[
          [7, '近 7 天'],
          [14, '近 14 天'],
          [30, '近 30 天'],
          [0, '自定义日期'],
        ]}
        current={preset ? count : 0}
        choose={(n) => {
          if (n) setPeriod({ count: n })
          else {
            setDates([from, to])
            set(true)
          }
        }}
      >
        <CalendarDays size={16} />
        {preset ? '近 ' + count + ' 天' : from.slice(5) + ' 至 ' + to.slice(5)} <ChevronDown size={14} />
      </Menu>
      {edit && (
        <Modal title="自定义统计日期" close={() => set(false)}>
          <div className="stack">
            <div className="grid2">
              {dates.map((d, i) => (
                <label key={i}>
                  {i ? '结束日期' : '开始日期'}
                  <input
                    type="date"
                    value={d}
                    max={day()}
                    onChange={(e) => setDates(dates.map((v, j) => (j === i ? e.target.value : v)))}
                  />
                </label>
              ))}
            </div>
            <p className="muted">支持 1 至 90 天，按北京时间统计。缺失日期不会计作零。</p>
            <button
              className="btn primary"
              disabled={!(days > 0 && days <= 90 && dates[1] <= day())}
              onClick={() => {
                setPeriod({ end: dates[1], count: days })
                set(false)
              }}
            >
              应用日期
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
export function Pages({ rows, children, limit = 10, reset }) {
  const [page, set] = useState(1)
  useEffect(() => set(1), [reset])
  const max = Math.ceil(rows.length / limit),
    cur = Math.min(page, max) || 1
  return (
    <>
      {rows.length ? (
        children(rows.slice((cur - 1) * limit, cur * limit), limit * (cur - 1))
      ) : (
        <Empty>没有符合条件的记录</Empty>
      )}
      {max > 1 && (
        <div className="spread pagination">
          <span>共 {rows.length} 条</span>
          <div className="row">
            <button className="btn mini" disabled={cur === 1} onClick={() => set(cur - 1)} aria-label="上一页">
              <ChevronLeft size={14} />
            </button>
            {cur} / {max}
            <button
              className="btn mini"
              disabled={cur === max}
              onClick={() => set(cur + 1)}
              aria-label="下一页"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
