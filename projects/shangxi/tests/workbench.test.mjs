import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'
import { registerBackup } from '../server/snapshots.mjs'
import { day, summary, latest, demoData, isHot, isBlue, income, parseFile, ratio } from '../src/data.js'
test('演示数据跨周期独立，佣金率第一与单件佣金第一分别计算', () => {
  const d = '2026-01-02',
    data = demoData(d)
  assert.equal(day(-2, d), '2025-12-31')
  assert.equal(latest(data.products).length, 16)
  const hot = latest(data.products).filter((p) => isHot(p))
  assert.equal(hot.length, 9)
  assert.equal(hot.sort((a, b) => b.commission - a.commission)[0].name, '抽屉式透明收纳箱')
  const first = hot.sort((a, b) => income(b) - income(a))[0]
  assert.equal(income(first), 40.56)
  assert.equal(first.name, '珐琅铸铁炖锅')
  assert.equal(income({ price: 39.9, commission: 45 }), 17.96)
  assert.equal(
    data.sales.every((r) => r.orders <= r.units),
    true,
  )
})
test('爆品和蓝海检查边界，缺失商家数与零分母不混淆', () => {
  assert.ok(isHot({ growth: 30, units: 1000 }))
  assert.ok(!isHot({ growth: 29.99, units: 1000 }))
  assert.ok(isBlue({ growth: 0.1, sellers: 50, searches: 5000 }))
  assert.ok(!isBlue({ growth: 100, searches: 18000 }))
  assert.ok(!isBlue({ growth: 0, sellers: 3, searches: 18000 }))
  assert.equal(ratio({ searches: 10000, sellers: 0 }), null)
  assert.equal(ratio({ searches: 10000, sellers: 5 }), 2000)
})
test('零销量与未报日期分别统计，按行加权计佣金，基期不全不输出涨幅', () => {
  const row = { date: '2026-12-10', orders: 1, gmv: 100, units: 2, commission: 20, platform: '店铺' }
  const sales = [row, { ...row, gmv: 200, commission: 33 }, { ...row, date: '2026-12-08', gmv: 0 }]
  const result = summary(sales, row.date, 3)
  assert.deepEqual(result.data[0].now, [0, null, 300])
  assert.equal(result.data[3].total, 86)
  assert.equal(result.data[0].growth, null)
  assert.equal(result.byShop[0].value, 300)
  const more = summary([row, { ...row, gmv: 80, date: '2026-12-09' }], row.date, 1)
  assert.equal(more.data[0].growth, 25)
})
test('中文 CSV 解析保留开头为零的编号与含逗号的商品名', async () => {
  const csv = '商品ID,日期,商品名称,佣金率\r\n001,2026-09-01,"套装,短柄",22.5%'
  const rows = await parseFile(new File([csv], '每日销售.csv'), 'sales')
  assert.deepEqual(rows, [{ id: '001', date: '2026-09-01', name: '套装,短柄', commission: '22.5' }])
})
test('本地 SQLite 快照可离线打开，后续变更不影响备份', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'shangxi-copy-'))
  const app = express(),
    db = new DatabaseSync(join(folder, 'workspace.sqlite'))
  db.exec('pragma journal_mode=wal;create table counter(n integer);insert into counter values(17);')
  registerBackup(app, db, folder)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    db.close()
    rmSync(folder, { recursive: true, force: true })
  })
  const url = 'http://127.0.0.1:' + server.address().port + '/api/backups'
  const data = await (await fetch(url, { method: 'POST' })).json()
  assert.ok(data.name)
  db.exec('update counter set n=22')
  const old = new DatabaseSync(join(folder, 'snapshots', data.name), { readOnly: true })
  assert.equal(old.prepare('select * from counter').get().n, 17)
  old.close()
  assert.equal((await (await fetch(url)).json()).files.length, 1)
})
