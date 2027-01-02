// macOS launcher. Keeping the Node service separate lets the terminal close safely.
import { execFileSync, spawn } from 'node:child_process'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  openSync,
  closeSync,
  rmSync,
} from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const dir = path.resolve(process.env.INKDESK_DATA || '.data')
const port = Number(process.env.PORT || 4387)
const endpoint = 'http://127.0.0.1:' + port
const service = path.resolve('server/index.mjs')
const runtime = path.join(dir, 'runtime-' + port + '.json')
mkdirSync(dir, { recursive: true, mode: 0o700 })
function version() {
  return JSON.parse(readFileSync('package.json', 'utf8')).version
}
function browser() {
  if (process.platform === 'darwin' && !process.env.INKDESK_NO_OPEN) execFileSync('/usr/bin/open', [endpoint])
  console.log('墨屿写作 v' + version() + ' 已启动。浏览器地址为 ' + endpoint + '。可以关闭此终端窗口。')
}
async function running() {
  let res
  try {
    res = await fetch(endpoint + '/health', { signal: AbortSignal.timeout(2200) })
  } catch (e) {
    if (e.cause?.code === 'ECONNREFUSED') return null
    throw Error('本机服务没有响应，请先等待正在执行的任务完成。')
  }
  const instance = res.headers.get('x-inkdesk-instance')
  if ((await res.text()) !== 'inkdesk-ready' || !instance || !existsSync(runtime))
    throw Error('此端口已有服务，请先将其关闭。')
  const file = JSON.parse(readFileSync(runtime, 'utf8'))
  if (file.instance !== instance || !(Number.isInteger(file.pid) && file.pid > 1))
    throw Error('当前端口由其他进程使用。')
  return file
}
async function stop() {
  const info = await running()
  if (!info) return
  const command = execFileSync('/bin/ps', ['-p', String(info.pid), '-o', 'command='], {
    encoding: 'utf8',
  }).trim()
  if (!command.endsWith(' ' + service)) throw Error('服务路径不匹配，已取消停止操作。')
  process.kill(info.pid, 'SIGTERM')
  for (let i = 0; i < 45; i++) {
    await delay(200)
    if (!(await running())) {
      rmSync(runtime, { force: true })
      console.log('本机服务已停止。')
      return
    }
  }
  throw Error('尚未完成关闭，请稍后再试。')
}
function build() {
  if (!existsSync('node_modules/vite/bin/vite.js'))
    execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { stdio: 'inherit' })
  console.log('正在准备工作台…')
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'], {
    stdio: 'inherit',
  })
}
async function start() {
  if (await running()) return browser()
  if (!existsSync('dist/index.html')) build()
  const instance = randomUUID()
  const fd = openSync(path.join(dir, 'service.log'), 'a', 0o600)
  const child = spawn(process.execPath, [service], {
    env: { ...process.env, INKDESK_INSTANCE: instance, PORT: String(port) },
    cwd: root,
    detached: true,
    stdio: ['ignore', fd, fd],
  })
  closeSync(fd)
  child.unref()
  writeFileSync(runtime, JSON.stringify({ instance, pid: child.pid }), { mode: 0o600 })
  for (let i = 0; i < 80; i++) {
    await delay(150)
    if (child.exitCode !== null) break
    if (await running()) return browser()
  }
  throw Error('未能启动，请查看 .data/service.log。')
}
try {
  if (process.argv[2] === 'stop') await stop()
  else await start()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
