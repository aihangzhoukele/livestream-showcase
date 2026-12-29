import React, { useEffect, useRef, useState } from 'react'
import { Upload, Download, Sparkles, ExternalLink, ArrowRight } from 'lucide-react'
import { api, uid, download } from './data'
import { Empty, Modal, Segments, Select } from './ui'

const palettes = [
  ['暖杏', '#f5efe6', '#47372a', '#b76e38'],
  ['松石', '#e3f1e9', '#193d32', '#23715c'],
  ['雾蓝', '#edf0fc', '#252e53', '#4c55ac'],
  ['纯白', '#ffffff', '#202127', '#202127'],
]
function draw(canvas, src, pic, title, points, price, theme, mode, done) {
  const img = new Image()
  let cancelled = false
  img.onload = () => {
    if (cancelled) return
    const ctx = canvas.getContext('2d'),
      [_, bg, fg, brand] = palettes[theme]
    canvas.width = 1080
    canvas.height = mode ? 1920 : 1080
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 1080, canvas.height)
    const text = (str, x, y, size, color, width = 960, weight = 600) => {
      ctx.fillStyle = color
      ctx.font = weight + ' ' + size + 'px "PingFang SC",sans-serif'
      ctx.fillText(str, x, y, width)
    }
    const photo = (x, y, w, h) => {
      const width = img.width / (pic == null ? 1 : 4),
        height = img.height / (pic == null ? 1 : 4)
      const scale = Math.min(w / width, h / height)
      const dw = width * scale,
        dh = height * scale,
        dx = x + (w - dw) / 2,
        dy = y + (h - dh) / 2
      const trim = pic == null ? 0 : 1.35
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(dx, dy, dw, dh, 20)
      ctx.clip()
      ctx.drawImage(
        img,
        (pic == null ? 0 : (pic % 4) * width) + trim,
        (pic == null ? 0 : Math.floor(pic / 4) * height) + trim,
        width - trim * 2,
        height - trim * 2,
        dx,
        dy,
        dw,
        dh,
      )
      ctx.restore()
    }
    if (mode) {
      text(title, 62, 156, 78, fg)
      text(points[0] || '', 64, 241, 39, brand, 938, 500)
      photo(60, 306, 960, 960)
      let y = 1375
      for (const [i, line] of points.slice(0, 3).entries()) {
        text('0' + (i + 1), 64, y, 38, brand)
        text(line, 165, y, 46, fg, 830, 500)
        ctx.fillStyle = fg + '25'
        ctx.fillRect(60, y + 35, 960, 2)
        y += 126
      }
      if (price) text('¥' + price, 60, 1830, 76, brand)
    } else {
      photo(45, 39, 990, 770)
      ctx.textAlign = 'center'
      text(title, 540, 914, 70, fg, 959)
      ctx.textAlign = 'left'
      if (!price) ctx.textAlign = 'center'
      text(points.slice(0, 3).join('  /  '), price ? 72 : 540, 1009, 37, brand, price ? 665 : 928, 500)
      if (price) {
        ctx.textAlign = 'right'
        text('¥' + price, 1008, 1012, 62, brand, 263)
        ctx.textAlign = 'left'
      }
    }
    done(true)
  }
  img.onerror = () => {
    if (!cancelled) done(false)
  }
  img.src = src
  return () => {
    cancelled = true
  }
}
export default function Studio({ c }) {
  const goods = c.products
  const init = c.creation || goods[0]
  const [id, setId] = useState(init ? uid(init) : ''),
    [name, title] = useState(init?.name || ''),
    [price, cost] = useState(init?.price || ''),
    [points, write] = useState(init?.points || '')
  const [pic, selectPic] = useState(init?.pic),
    [src, setSrc] = useState(init?.pic != null ? '/catalog.png' : '')
  const [theme, themeSet] = useState(0),
    [mode, set] = useState(0),
    [ok, setOk] = useState(false),
    [busy, wait] = useState(false),
    [output, show] = useState(''),
    [prompt, describe] = useState(''),
    [confirm, open] = useState(false)
  const canvas = useRef(),
    file = useRef()
  function choose(val) {
    const p = goods.find((p) => uid(p) === val)
    setId(val)
    title(p?.name || '')
    cost(p?.price || '')
    write(p?.points || '')
    selectPic(p?.pic)
    setSrc(p?.pic != null ? '/catalog.png' : '')
    show('')
    c.make(p || null)
  }
  const parts = points
    .split(/[\n·|]/)
    .map((l) => l.trim())
    .filter(Boolean)
  useEffect(() => {
    setOk(false)
    if (!src) return
    return draw(canvas.current, src, pic, name.trim() || '商品名称', parts, price, theme, mode, setOk)
  }, [src, name, points, price, theme, mode, pic])
  async function upload(f) {
    if (!f) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 15e6)
      return c.notify('请上传 15 MB 内的 JPG、PNG 或 WebP')
    const reader = new FileReader()
    reader.onload = () => {
      selectPic(null)
      setSrc(reader.result)
    }
    reader.readAsDataURL(f)
  }
  const full =
    '为「' +
    name +
    '」拍摄电商产品场景图。' +
    points +
    '。' +
    palettes[theme][0] +
    '色调，柔和自然光，商品居中，背景整洁，不加任何文字、价格、水印或虚构认证。' +
    prompt
  async function run() {
    open(false)
    wait(true)
    show('')
    try {
      const { image } = await api('image', { prompt: full, size: '1024x1024' })
      if (image.startsWith('data:')) {
        selectPic(null)
        setSrc(image)
        c.notify('新图片已用于排版')
      } else show(image)
    } catch (e) {
      c.notify(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="studio grid2">
      <section className="panel pad stack">
        <h2>商品素材</h2>
        <label>
          选择商品
          <Select
            aria="选择商品"
            value={id}
            options={[
              ['', '手动填写商品'],
              ...(init && !goods.some((p) => uid(p) === uid(init)) ? [[uid(init), init.name]] : []),
              ...goods.map((p) => [uid(p), p.name]),
            ]}
            onChange={choose}
          />
        </label>
        <div className="grid2" style={{ gridTemplateColumns: '2fr 1fr' }}>
          <label>
            商品名称
            <input maxLength={32} value={name} onChange={(e) => title(e.target.value)} />
          </label>
          <label>
            价格（元，可留空）
            <input type="number" min="0" value={price} onChange={(e) => cost(e.target.value)} />
          </label>
        </div>
        <label>
          商品卖点 · 每行一条，最多展示三条
          <textarea
            rows={3}
            value={points}
            placeholder="填写已核实的卖点"
            maxLength={200}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>配色</label>
        <div className="row flexwrap">
          {palettes.map(([label, bg, fg, accent], i) => (
            <button
              key={i}
              className={'btn swatch ' + (theme === i ? 'selected' : '')}
              onClick={() => themeSet(i)}
            >
              <span style={{ background: accent }} />
              {label}
            </button>
          ))}
        </div>
        <input
          hidden
          type="file"
          ref={file}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            upload(e.target.files[0])
            e.target.value = ''
          }}
        />
        <button className="btn upload" onClick={() => file.current.click()}>
          <Upload size={16} />
          上传实拍商品图
        </button>
        <hr />
        <h3 className="row">
          <Sparkles size={17} className="brand" />
          AI 场景图
        </h3>
        {c.brain.config.enabled && c.brain.config.imageModel ? (
          <>
            <textarea
              value={prompt}
              rows={2}
              placeholder="补充场景要求，例如清晨阳光下的客厅"
              onChange={(e) => describe(e.target.value)}
            />
            <button disabled={busy || !name} onClick={() => open(true)} className="btn primary">
              {busy ? '图片生成中，请留在此页…' : '使用模型生成场景图'}
            </button>
          </>
        ) : (
          <p className="muted">
            本地排版可直接导出。要用文字生成新图片，请先
            <button className="link" onClick={() => c.go('model')}>
              配置图片模型 <ArrowRight size={14} />
            </button>
          </p>
        )}
        {output && (
          <div className="notice">
            <a href={output} target="_blank" rel="noreferrer" className="link">
              打开生成结果 <ExternalLink size={14} />
            </a>{' '}
            保存原图后可上传到左侧排版。
          </div>
        )}
      </section>
      <section className="panel pad stack">
        <div className="spread">
          <h2>效果预览</h2>
          <Segments values={['商品主图', '详情长图']} index={mode} set={set} />
        </div>
        <div className="stage">
          {!src ? <Empty>上传实拍图或生成场景图</Empty> : null}
          <canvas
            ref={canvas}
            style={{ display: src ? 'block' : 'none', width: mode ? 'min(100%, 290px)' : 'min(100%, 465px)' }}
          />
        </div>
        <div className="spread flexwrap">
          <span className="muted small">PNG · 1080 × {mode ? '1920' : '1080'} px</span>
          <button
            className="btn primary"
            disabled={!ok || !name.trim() || Number(price) < 0}
            onClick={() =>
              canvas.current.toBlob((blob) => {
                const url = URL.createObjectURL(blob)
                download(url, name + (mode ? '详情页' : '主图') + '.png')
                setTimeout(() => URL.revokeObjectURL(url), 3000)
              })
            }
          >
            <Download size={16} />
            导出{mode ? '详情页' : '主图'}
          </button>
        </div>
        <p className="muted small">示例图片仅供试排版。发布前请用真实商品素材核对材质、规格、卖点和价格。</p>
      </section>
      {confirm && (
        <Modal title="确认生成场景图" close={() => open(false)}>
          <div className="stack">
            <p>
              以下描述将发至 {c.brain.config.imageModel}
              ，可能产生费用。文字生成不保证和实物一致，上传的照片仅用于本地排版。
            </p>
            <p className="notice">{full}</p>
            <button className="btn primary" onClick={run}>
              确认调用图片模型
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
