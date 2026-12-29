import { mkdirSync, readdirSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

export function registerBackup(app, db, dataDir) {
  const folder = join(dataDir, 'snapshots')
  const valid = /^store-\d{13}-[\da-f]{8}\.sqlite$/
  const files = () =>
    readdirSync(folder)
      .filter((n) => valid.test(n))
      .flatMap((name) => {
        const s = lstatSync(join(folder, name))
        return s.isFile()
          ? [{ name, created: new Date(Number(name.slice(6, 19))).toISOString(), size: s.size }]
          : []
      })
      .sort((a, b) => b.created.localeCompare(a.created))
  function prepare() {
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    if (!lstatSync(folder).isDirectory()) throw Error('Bad directory')
  }
  app.get('/api/backups', (_req, res) => {
    try {
      prepare()
      res.json({ files: files() })
    } catch {
      res.status(500).json({ error: '读取备份失败，请检查数据目录权限' })
    }
  })
  app.post('/api/backups', (_req, res) => {
    try {
      prepare()
      const name = 'store-' + Date.now() + '-' + randomUUID().slice(0, 8) + '.sqlite'
      const path = join(folder, name)
      // VACUUM INTO produces one coherent copy including committed WAL pages.
      db.prepare('VACUUM INTO ?').run(path)
      const copy = new DatabaseSync(path, { readOnly: true })
      try {
        if (copy.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw Error('Verification error')
      } finally {
        copy.close()
      }
      res.json({ name, files: files() })
    } catch {
      res.status(500).json({ error: '未能保存并核验备份，请检查可用空间和数据目录权限' })
    }
  })
}
