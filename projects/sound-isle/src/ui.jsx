import React, { useRef, useEffect } from 'react'
import { X, ChevronDown, LoaderCircle } from 'lucide-react'
export function IconBtn({ icon: Icon, label, size = 18, className = '', ...props }) {
  return (
    <button type="button" className={'iconBtn ' + className} title={label} aria-label={label} {...props}>
      <Icon size={size} />
    </button>
  )
}
export function Button({ icon: Icon, loading, className = '', children, disabled, ...props }) {
  return (
    <button type="button" className={'btn ' + className} disabled={loading || disabled} {...props}>
      {loading ? <LoaderCircle className="spin" size={17} /> : Icon ? <Icon size={17} /> : null}
      {children}
    </button>
  )
}
export function Field({ label, children, className = '' }) {
  return (
    <label className={'field ' + className}>
      <span>{label}</span>
      {children}
    </label>
  )
}
export function Select({ options, onChange, icon: Icon, ...props }) {
  return (
    <span className={'select ' + (Icon ? 'withIcon' : '')}>
      {Icon && <Icon size={16} />}
      <select onChange={(e) => onChange(e.target.value)} {...props}>
        {options.map((v) =>
          Array.isArray(v) ? (
            <option key={v[0]} value={v[0]}>
              {v[1]}
            </option>
          ) : (
            <option key={v}>{v}</option>
          ),
        )}
      </select>
      <ChevronDown size={15} />
    </span>
  )
}
export function Range({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  label,
  color = 'var(--mint)',
  ...props
}) {
  return (
    <input
      aria-label={label}
      title={label + ' ' + value}
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => onChange(+e.target.value)}
      style={{ '--fill': ((value - min) * 100) / (max - min) + '%', '--bar': color }}
      {...props}
    />
  )
}
export function Panel({ icon: Icon, title, extra, children, className = '', count }) {
  return (
    <section className={'panel ' + className}>
      <div className="panelHead">
        <h2>
          {Icon && <Icon size={19} />}
          {title}
          {count != null && <span className="counter">{count}</span>}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
export function Dialog({ title, children, close, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="modalHead">
          <h2>{title}</h2>
          <IconBtn icon={X} label="关闭" onClick={close} />
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Toast({ text }) {
  return text ? (
    <div className="toast" role="status">
      {text}
    </div>
  ) : null
}
