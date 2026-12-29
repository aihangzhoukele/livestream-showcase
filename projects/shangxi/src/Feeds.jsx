import React, { useRef, useState } from 'react'
import {
  Database,
  Plus,
  ShoppingBag,
  Boxes,
  Video,
  UploadCloud,
  FileDown,
  FileSpreadsheet,
  Pause,
  Play,
  Pencil,
  RefreshCw,
  Trash2,
  CircleCheck,
  CircleAlert,
  ShieldCheck,
} from 'lucide-react'
import { api, stamp, fields, parseFile, csv, download, number } from './data.js'
import { Modal, Empty, Pages } from './ui.jsx'

const types = {
  sales: {
    title: '每日销售',
    Icon: ShoppingBag,
    optional: ['refund'],
    hint: '按店铺、商品和日期汇总。销量、订单量填当日累计值。',
  },
  products: {
    title: '同行商品',
    Icon: Boxes,
    optional: ['sellers', 'searches', 'url', 'image'],
    hint: '按近 7 天销量和上期增幅筛选爆品。蓝海分析还需同款商家数和搜索量。',
  },
  videos: {
    title: '带货视频',
    Icon: Video,
    optional: ['url', 'image'],
    hint: '填写视频播放和归因销售数据。播放增幅 25% 请填数字 25。',
  },
}
const wrap = { flexWrap: 'wrap' }
const scroll = { overflowX: 'auto', minWidth: 0 }
const accent = '#5b50e8'
const danger = '#bd3844'
const tableCell = { whiteSpace: 'nowrap', padding: '12px 14px', textAlign: 'left' }
const headerCell = { ...tableCell, fontWeight: 500, color: '#667286', background: '#f7f8fc' }

// A blank workbook keeps its business IDs and dates as text. No user input goes into the XML.
async function excelTemplate(type) {
  const { strToU8, zipSync } = await import('fflate')
  const { title, optional } = types[type]
  const headers = Object.entries(fields[type])
  const ns = 'http://schemas.openxmlformats.org/'
  const sheet = ns + 'spreadsheetml/2006/main'
  const rel = ns + 'officeDocument/2006/relationships'
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const xml = (s) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s)
  const relations = (entries) =>
    xml(
      `<Relationships xmlns="${ns}package/2006/relationships">${entries
        .map(([role, path], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${role}" Target="${path}"/>`)
        .join('')}</Relationships>`,
    )
  const cols = headers
    .map(
      ([k], i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${['id', 'name', 'title', 'product'].includes(k) ? 27 : 17}" customWidth="1" style="${['id', 'date'].includes(k) ? 3 : 0}"/>`,
    )
    .join('')
  const header = headers
    .map(
      ([key, label], i) =>
        `<c r="${String.fromCharCode(65 + i)}1" t="inlineStr" s="${optional.includes(key) ? 2 : 1}"><is><t>${label}</t></is></c>`,
    )
    .join('')
  const zip = zipSync({
    '[Content_Types].xml': xml(`<Types xmlns="${ns}package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/></Types>`),
    '_rels/.rels': relations([['officeDocument', 'xl/workbook.xml']]),
    'xl/_rels/workbook.xml.rels': relations([
      ['worksheet', 'worksheets/sheet1.xml'],
      ['styles', 'styles.xml'],
    ]),
    'xl/workbook.xml': xml(
      `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="${title}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    'xl/styles.xml': xml(`<styleSheet xmlns="${sheet}">
      <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
      <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FF5345D8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF778199"/></patternFill></fill></fills>
      <borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
      ${[2, 3].map((n) => `<xf fontId="1" fillId="${n}" borderId="0" numFmtId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`).join('')}
      <xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
      </styleSheet>`),
    'xl/worksheets/sheet1.xml':
      xml(`<worksheet xmlns="${sheet}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
      <cols>${cols}</cols><sheetData><row r="1" ht="28" customHeight="1">${header}</row></sheetData></worksheet>`),
  })
  const href = URL.createObjectURL(new Blob([zip], { type: mime + 'sheet' }))
  download(href, title + '导入模板.xlsx')
  setTimeout(() => URL.revokeObjectURL(href), 2000)
}

function Preview({ preview, busy, close, submit, error }) {
  const { type, file, count, updates, sample } = preview
  const columns = Object.keys(fields[type])
  return (
    <Modal wide title={'导入预览 · ' + types[type].title} close={close}>
      <div className="stack" style={{ minWidth: 0 }}>
        <div className="row" style={wrap}>
          <CircleCheck size={18} color="#10956b" />
          <b style={{ overflowWrap: 'anywhere' }}>{file}</b>
          <span className="muted">
            共 {number(count)} 条，新增 {number(count - updates)} 条，更新 {number(updates)} 条
          </span>
        </div>
        <div style={scroll}>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead>
              <tr>
                {columns.map((k) => (
                  <th key={k} style={headerCell}>
                    {fields[type][k]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sample.map((r, i) => (
                <tr key={i}>
                  {columns.map((k) => (
                    <td
                      style={{ ...tableCell, maxWidth: 250, textOverflow: 'ellipsis', overflow: 'hidden' }}
                      key={k}
                      title={String(r[k] ?? '')}
                    >
                      {r[k] ?? '—'}
                      {r[k] != null && ['commission', 'growth'].includes(k) ? '%' : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="notice">
          {count > 5 ? '仅预览前 5 条。' : ''}确认后写入真实数据并切换工作区。同类型手动导入的相同 ID
          和日期将整行更新，未填的选填项也会覆盖原值。
        </div>
        {error && (
          <div role="alert" style={{ color: danger }}>
            {error}
          </div>
        )}
        <div className="row" style={{ justifyContent: 'flex-end', ...wrap }}>
          <button className="btn" disabled={busy} onClick={close}>
            取消
          </button>
          <button className="btn primary" disabled={busy} onClick={submit}>
            {busy ? '正在导入…' : '确认导入 ' + number(count) + ' 条'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function AddSource({ type, onSave, close, busy, error, current }) {
  const [kind, setKind] = useState(type)
  const [daily, setDaily] = useState(current ? !!current.dailyTime : type === 'sales')
  function submit(e) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    onSave({
      ...(!current && { type: kind, name: data.get('name').trim(), url: data.get('url').trim() }),
      token: data.get('token').trim(),
      minutes: daily ? null : Number(data.get('minutes')),
      dailyTime: daily ? data.get('dailyTime') : null,
    })
  }
  return (
    <Modal title={current ? '编辑数据源' : '添加授权数据源'} close={close}>
      <form className="stack" onSubmit={submit} autoComplete="off">
        {current ? (
          <div className="muted" style={{ overflowWrap: 'anywhere' }}>
            {current.name} · {types[kind].title} · {current.url}
          </div>
        ) : (
          <>
            <div className="grid2">
              <label>
                数据源名称
                <input data-focus required maxLength={64} name="name" placeholder="例如 抖店日报" />
              </label>
              <label>
                数据类型
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {Object.entries(types).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              HTTPS 接口地址
              <input
                required
                type="url"
                name="url"
                maxLength={4096}
                placeholder="https://…"
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
          </>
        )}
        <label>
          Bearer 令牌（选填）
          <input
            type="password"
            name="token"
            autoComplete="new-password"
            maxLength={4096}
            placeholder={current?.hasToken ? '留空沿用原令牌' : '粘贴令牌，无需 Bearer 前缀'}
          />
        </label>
        <div className="grid2">
          <label>
            采集方式
            <select value={daily ? 'daily' : 'minutes'} onChange={(e) => setDaily(e.target.value === 'daily')}>
              <option value="daily">每天定时</option>
              <option value="minutes">间隔轮询</option>
            </select>
          </label>
          {daily ? (
            <label>
              执行时间（北京）
              <input type="time" name="dailyTime" required defaultValue={current?.dailyTime || '01:00'} />
            </label>
          ) : (
            <label>
              间隔（分钟）
              <input
                type="number"
                name="minutes"
                min="1"
                max="525600"
                required
                defaultValue={current?.minutes || 15}
              />
            </label>
          )}
        </div>
        <details className="small">
          <summary style={{ cursor: 'pointer', color: accent }}>查看 {types[kind].title} 接口字段</summary>
          <div className="muted" style={{ marginTop: 8, lineHeight: 1.9 }}>
            {Object.entries(fields[kind]).map(([k, v]) => (
              <span key={k} style={{ display: 'inline-block', marginRight: 14 }}>
                {v} <code>{k}</code>
                {types[kind].optional.includes(k) ? '（选填）' : ''}
              </span>
            ))}
          </div>
        </details>
        {current ? (
          <div className="notice">
            保存后保留原数据源编号和启停状态，重新计算下次采集时间。令牌留空可沿用已保存的令牌。
          </div>
        ) : (
          <div className="notice">
            接口需支持公网 HTTPS GET 并返回标准 JSON 数组。每批最多 10,000 条、5
            MiB。地址与令牌在本机加密保存。保存后按计划采集，也可立即手动运行。
          </div>
        )}
        {error && (
          <div role="alert" style={{ color: danger }}>
            {error}
          </div>
        )}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" disabled={busy} onClick={close}>
            取消
          </button>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? '正在保存…' : current ? '保存修改' : '保存并启用'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Sources({ feeds, open, busy, run, toggle, remove, edit }) {
  return (
    <section className="panel pad stack" style={{ minWidth: 0 }}>
      <div className="spread" style={wrap}>
        <div className="row">
          <h2>自动采集</h2>
          <span className="tag">{feeds.filter((f) => f.enabled).length} 个启用</span>
        </div>
        <button className="btn primary" onClick={open} disabled={!!busy}>
          <Plus size={16} />
          添加数据源
        </button>
      </div>
      {feeds.length > 0 && (
        <Pages rows={feeds} limit={5}>
          {(group) => (
            <div className="stack">
              {group.map((f) => {
                const running = f.running || busy === 'run' + f.id
                return (
                  <div key={f.id} style={{ borderTop: '1px solid #edf0f6', paddingTop: 14 }}>
                    <div className="spread" style={{ ...wrap, gap: 12 }}>
                      <div style={{ minWidth: 0, flex: '1 1 300px' }}>
                        <div className="row" style={wrap}>
                          <b style={{ overflowWrap: 'anywhere' }}>{f.name}</b>
                          <span className="tag">{types[f.type].title}</span>
                          <span
                            className="small"
                            style={{
                              color: running
                                ? accent
                                : !f.enabled
                                  ? '#788297'
                                  : f.lastError
                                    ? danger
                                    : '#068460',
                            }}
                          >
                            {running ? '采集中' : !f.enabled ? '已暂停' : f.lastError ? '上次失败' : '已启用'}
                          </span>
                        </div>
                        <div
                          className="muted small"
                          style={{ marginTop: 6, lineHeight: 1.7, overflowWrap: 'anywhere' }}
                        >
                          {f.url} · {f.hasToken ? '已存令牌' : '无令牌'} ·{' '}
                          {f.dailyTime ? '每天 ' + f.dailyTime : '每 ' + f.minutes + ' 分钟'}
                          <br />
                          上次执行 {stamp(f.lastRun)}　下次计划 {stamp(f.nextRun)}
                        </div>
                      </div>
                      <div className="row" style={{ ...wrap, gap: 8 }}>
                        <button className="btn mini" disabled={!!busy || running} onClick={() => run(f)}>
                          <RefreshCw size={14} />
                          {running ? '运行中' : '立即采集'}
                        </button>
                        <button className="btn mini" disabled={!!busy || running} onClick={() => toggle(f)}>
                          {f.enabled ? <Pause size={14} /> : <Play size={14} />}
                          {f.enabled ? '暂停' : '启用'}
                        </button>
                        <button
                          className="btn mini"
                          disabled={!!busy || running}
                          aria-label={'编辑 ' + f.name}
                          title="编辑数据源"
                          onClick={() => edit(f)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn mini danger"
                          disabled={!!busy || running}
                          aria-label={'删除 ' + f.name}
                          title="删除数据源"
                          onClick={() => remove(f)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {f.lastError && (
                      <div className="small" style={{ marginTop: 6, color: danger }}>
                        {f.lastError}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </Pages>
      )}
      <div className="notice">
        <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
          <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            抖音、精选联盟等平台需先获得数据授权，再由服务商或自有接口转换为标准字段。服务运行期间可按北京时间每日采集，或每分钟轮询。数据时效取决于上游更新频率。
          </span>
        </div>
      </div>
    </section>
  )
}

function Logs({ logs }) {
  return (
    <section className="panel pad stack" style={{ minWidth: 0 }}>
      <div className="spread" style={wrap}>
        <h2>采集日志</h2>
        <span className="small muted">北京时间 · 最多展示最近 100 条</span>
      </div>
      {logs.length ? (
        <Pages rows={logs} limit={6}>
          {(group) => (
            <div style={scroll}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['执行时间', '来源', '数据类型', '状态', '结果'].map((t) => (
                      <th key={t} style={headerCell}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {group.map((l) => (
                    <tr key={l.id}>
                      <td style={tableCell} className="muted">
                        {stamp(l.at)}
                      </td>
                      <td
                        style={{ ...tableCell, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}
                        title={l.name}
                      >
                        {l.name}
                      </td>
                      <td style={tableCell}>{types[l.type]?.title}</td>
                      <td style={tableCell}>
                        <span className="row" style={{ color: l.ok ? '#078461' : danger, gap: 5 }}>
                          {l.ok ? <CircleCheck size={14} /> : <CircleAlert size={14} />}
                          {l.ok ? '成功' : '失败'}
                        </span>
                      </td>
                      <td style={{ ...tableCell, whiteSpace: 'normal', minWidth: 150 }}>{l.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Pages>
      ) : (
        <Empty>导入报表或运行数据源后，在这里查看采集结果</Empty>
      )}
    </section>
  )
}

export default function Feeds({ real, refresh, notify, setDemo }) {
  const [type, setType] = useState('sales')
  const [preview, setPreview] = useState(null)
  const [add, setAdd] = useState(false)
  const [remove, setRemove] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const file = useRef(null)
  const lock = useRef('')
  const chosen = types[type]
  const feeds = real?.feeds || []
  const logs = real?.logs || []
  function close() {
    if (lock.current) return
    setError('')
    setPreview(null)
    setAdd(false)
    setRemove(null)
  }
  async function action(name, task, modal = false) {
    if (lock.current) return
    lock.current = name
    setBusy(name)
    setError('')
    try {
      await task()
    } catch (e) {
      if (modal || name === 'preview') setError(e.message)
      else notify(e.message)
    } finally {
      lock.current = ''
      setBusy('')
      if (name !== 'preview' && name !== 'excel') {
        try {
          await refresh()
        } catch {
          notify('刷新暂时失败，请稍后重试')
        }
      }
    }
  }
  function read(files) {
    setDrag(false)
    if (!files?.length || lock.current) return
    if (files.length !== 1) {
      setError('每次请选择一个文件')
      return
    }
    const source = files[0]
    action('preview', async () => {
      const records = await parseFile(source, type)
      const result = await api('import/preview', { type, records })
      setPreview({ ...result, type, records, file: source.name })
    })
  }
  function commit() {
    action(
      'import',
      async () => {
        const { count } = await api('import', { type: preview.type, records: preview.records })
        setPreview(null)
        setDemo(false)
        notify('已导入 ' + number(count) + ' 条' + types[preview.type].title + '记录，已切换到真实数据')
      },
      true,
    )
  }
  function save(payload) {
    action(
      'create',
      async () => {
        if (add.id) await api('feeds/' + add.id, payload, 'PUT')
        else await api('feeds', payload)
        setAdd(false)
        notify(add.id ? '已更新采集配置' : '已添加数据源，可点击立即采集')
      },
      true,
    )
  }
  function run(f) {
    action('run' + f.id, async () => {
      const { count } = await api('feeds/' + f.id + '/run', {})
      if (count) setDemo(false)
      notify(count ? '已同步 ' + number(count) + ' 条记录，已切换到真实数据' : '采集完成，上游返回 0 条')
    })
  }
  function toggle(f) {
    action('toggle', async () => {
      await api('feeds/' + f.id, { enabled: !f.enabled }, 'PATCH')
      notify(f.enabled ? '已暂停定时采集' : '已恢复定时采集')
    })
  }
  function confirmRemove() {
    action(
      'remove',
      async () => {
        await api('feeds/' + remove.id, undefined, 'DELETE')
        setRemove(null)
        notify('数据源已删除，历史数据已保留')
      },
      true,
    )
  }
  return (
    <div className="stack" style={{ minWidth: 0 }}>
      <section className="panel pad stack" style={{ minWidth: 0 }}>
        <div className="spread" style={wrap}>
          <h2>报表导入</h2>
          <div className="row muted small" style={{ gap: 6 }}>
            <Database size={14} />
            下方数量为本机真实记录
          </div>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))',
            gap: 12,
          }}
        >
          {Object.entries(types).map(([key, { title, Icon }]) => {
            const active = type === key
            return (
              <button
                key={key}
                aria-pressed={active}
                disabled={!!busy}
                className="btn"
                onClick={() => {
                  setType(key)
                  setError('')
                }}
                style={{
                  height: 'auto',
                  padding: '15px 16px',
                  justifyContent: 'flex-start',
                  gap: 12,
                  borderRadius: 11,
                  ...(active ? { background: '#f5f4ff', borderColor: '#8a81f9', color: accent } : {}),
                }}
              >
                <Icon size={20} />
                <span style={{ textAlign: 'left', display: 'grid', gap: 5 }}>
                  <b>{title}</b>
                  <span className="muted small">{number(real?.[key]?.length || 0)} 条记录</span>
                </span>
                {active && <CircleCheck style={{ marginLeft: 'auto' }} size={17} />}
              </button>
            )
          })}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,290px),1fr))',
            gap: 20,
            alignItems: 'stretch',
          }}
        >
          <button
            type="button"
            className="btn"
            disabled={!!busy}
            onClick={() => file.current?.click()}
            onDragEnter={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragOver={(e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false)
            }}
            onDrop={(e) => {
              e.preventDefault()
              read(e.dataTransfer.files)
            }}
            style={{
              display: 'flex',
              height: 'auto',
              minHeight: 163,
              padding: 18,
              flexDirection: 'column',
              borderRadius: 12,
              whiteSpace: 'normal',
              gap: 10,
              border: '1px dashed ' + (drag ? accent : '#b9bfda'),
              background: drag ? '#f2f0ff' : undefined,
            }}
          >
            <UploadCloud color={accent} size={28} strokeWidth={1.7} />
            <span>
              {busy === 'preview' ? (
                '正在校验文件…'
              ) : (
                <>
                  拖入{chosen.title}报表，或<span style={{ color: accent }}>选择文件</span>
                </>
              )}
            </span>
            <span className="muted small">CSV / XLSX · 10 MB 以内 · 每批最多 10,000 行</span>
          </button>
          <input
            type="file"
            hidden
            style={{ display: 'none' }}
            ref={file}
            accept=".csv,.xlsx"
            onChange={(e) => {
              read(e.target.files)
              e.target.value = ''
            }}
          />
          <div className="stack" style={{ justifyContent: 'center', gap: 10 }}>
            <div className="row" style={{ ...wrap, gap: 8 }}>
              <button
                className="btn mini"
                disabled={!!busy}
                onClick={() => csv(chosen.title + '导入模板', [], fields[type])}
              >
                <FileDown size={15} />
                CSV 模板
              </button>
              <button
                className="btn mini"
                disabled={!!busy}
                onClick={() => action('excel', () => excelTemplate(type))}
              >
                <FileSpreadsheet size={15} />
                Excel 模板
              </button>
            </div>
            <div style={{ lineHeight: 1.8 }}>
              {chosen.hint}
              <div className="muted small">
                日期填 YYYY-MM-DD，ID 用文本格式。{type !== 'videos' ? '佣金率 25% 请填数字 25。' : ''}Excel
                请勿使用百分比格式。
              </div>
              <div className="muted small">
                选填项为{chosen.optional.map((k) => fields[type][k]).join('、')}，其他列必填。
              </div>
            </div>
          </div>
        </div>
        {error && !preview && !add && !remove && (
          <div role="alert" className="row" style={{ color: danger }}>
            <CircleAlert size={16} />
            {error}
          </div>
        )}
      </section>
      <Sources
        feeds={feeds}
        busy={busy}
        run={run}
        toggle={toggle}
        open={() => {
          setError('')
          setAdd(true)
        }}
        edit={(f) => {
          setError('')
          setAdd(f)
        }}
        remove={(f) => {
          setError('')
          setRemove(f)
        }}
      />
      <Logs logs={logs} />
      {preview && <Preview preview={preview} busy={!!busy} close={close} submit={commit} error={error} />}
      {add && (
        <AddSource
          type={add.type || type}
          current={add.id ? add : null}
          busy={!!busy}
          close={close}
          onSave={save}
          error={error}
        />
      )}
      {remove && (
        <Modal title="删除数据源" close={close}>
          <div className="stack">
            <div style={{ overflowWrap: 'anywhere' }}>
              删除「{remove.name}」后将停止采集并移除接口配置。已采集的历史数据和日志会保留。
            </div>
            {error && (
              <div role="alert" style={{ color: danger }}>
                {error}
              </div>
            )}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" disabled={!!busy} onClick={close}>
                取消
              </button>
              <button className="btn danger" disabled={!!busy} onClick={confirmRemove}>
                {busy ? '正在删除…' : '确认删除'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
