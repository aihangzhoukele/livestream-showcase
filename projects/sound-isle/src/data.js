import {
  Piano,
  Guitar,
  Drum,
  AudioLines,
  MicVocal,
  BellRing,
  Waves,
  Music2,
  BookOpenText,
  ScanSearch,
  SlidersVertical,
  FolderOpen,
  GitBranch,
  Settings,
  LayoutDashboard,
  MessageCircleMore,
  Clapperboard,
} from 'lucide-react'

export const menu = [
  ['studio', '作曲工作台', LayoutDashboard],
  ['video', '漫剧配乐', Clapperboard],
  ['lyrics', '歌词创作', BookOpenText],
  ['sounds', '音色工坊', SlidersVertical],
  ['compare', '歌曲查重', ScanSearch],
  ['library', '我的作品', FolderOpen],
  ['history', '版本历史', GitBranch],
  ['settings', '模型设置', Settings],
  ['chat', 'AI 创作助手', MessageCircleMore],
]
export const instruments = {
  piano: ['钢琴', Piano, '#61e6c0', '清亮的击弦声，适合主旋律与分解和弦'],
  strings: ['弦乐', Music2, '#b09aff', '带有起伏的长音，为旋律铺底'],
  bass: ['贝斯', Guitar, '#ffbd78', '稳定低频，勾勒和声的走向'],
  drums: ['鼓组', Drum, '#78b6ff', '用底鼓、军鼓和镲片搭起律动'],
  synth: ['合成器', AudioLines, '#f293c2', '有空气感的电子音色'],
  flute: ['长笛', Waves, '#96dba4', '轻柔的气声，适合悠远的旋律'],
  guitar: ['吉他', Guitar, '#ff8e80', '清脆的拨弦与节奏和弦'],
  bells: ['钟琴', BellRing, '#e5dd7c', '明亮的泛音和绵长的余韵'],
  choir: ['人声哼唱', MicVocal, '#90d8e7', '用元音合成和声，不包含歌词演唱'],
}
export const scenes = {
  都市夜景: [
    '氛围电子',
    92,
    'D',
    'minor',
    '少女在夜色中独自走过城市天桥，远处灯火闪烁，带一点孤独和希望。',
    'piano strings bass drums',
  ],
  奇幻冒险: [
    '电影感',
    114,
    'G',
    'major',
    '飞船穿过云层，一座发光的浮岛从雾里浮现。',
    'flute strings bells drums',
  ],
  温馨日常: [
    'Lo-Fi',
    82,
    'C',
    'major',
    '清晨的小厨房里，两个人分吃刚出炉的面包。',
    'piano guitar bass drums',
  ],
  紧张追逐: [
    '摇滚',
    144,
    'E',
    'minor',
    '雨夜的窄巷，脚步越来越近，主角冲进最后一班地铁。',
    'guitar synth bass drums',
  ],
  浪漫邂逅: [
    '流行',
    96,
    'A',
    'major',
    '落日洒在海边，两个陌生人在旧书摊前同时伸出手。',
    'piano guitar strings bass',
  ],
  离别回忆: [
    '古风',
    72,
    'A',
    'minor',
    '江边长亭，旧友的船渐渐消失在细雨里。',
    'flute piano strings bells',
  ],
}
export const styles = ['电影感', '氛围电子', '流行', '古风', 'Lo-Fi', '摇滚']
export const tonalities = ['C', 'D', 'E', 'F', 'G', 'A', 'B'].flatMap((k) => [k + ' 大调', k + ' 小调'])
export const keyLabel = (s) => s.key + ' ' + (s.mode === 'major' ? '大调' : '小调')
export const newTrack = (instrument) => ({
  instrument,
  volume: { piano: 0.82, strings: 0.68, drums: 0.63, bass: 0.76 }[instrument] || 0.72,
  solo: false,
  muted: false,
  tone: 0.5,
})
export function useScene(scene) {
  const [style, bpm, key, mode, prompt, list] = scenes[scene]
  return {
    scene,
    style,
    bpm,
    key,
    mode,
    prompt,
    tracks: list.split(' ').map(newTrack),
    energy: undefined,
    reverb: undefined,
  }
}
export const uid = () => crypto.randomUUID()
export const seed = () => Math.floor(Math.random() * 2147483647)
export const initialSong = {
  id: 'night-echo',
  title: '星夜回响',
  seed: 225,
  duration: 60,
  ...useScene('都市夜景'),
  lyrics: '',
  theme: '',
  hint: '',
}
export const fmt = (n) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((v) => String(v).padStart(2, '0')).join(':')
export const stamp = (date) =>
  new Date(date).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
export function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name.replace(/[\\/:*?"<>|]/g, '_')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('sound-isle:' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function write(key, v) {
  localStorage.setItem('sound-isle:' + key, JSON.stringify(v))
}
export async function api(path, body) {
  const res = await fetch(
    '/api/' + path,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {},
  )
  if (!res.ok)
    throw new Error((await res.json().catch(() => ({}))).error || '本地服务无响应，请重新启动工作台')
  return res.json()
}
export function audioId({ id, seed, bpm, key, mode, scene, style, duration, tracks, energy, reverb }) {
  return JSON.stringify({ id, seed, bpm, key, mode, scene, style, duration, tracks, energy, reverb })
}
export function interpret(song) {
  // Apply explicit directions in a changed description. Manual arrangement edits otherwise win.
  const prompt = song.prompt
  const result = { seed: seed(), hint: prompt }
  if (prompt === song.hint || prompt === scenes[song.scene][4]) return result
  const pace = prompt.match(/(\d{2,3})\s*bpm/i)
  if (pace) result.bpm = Math.max(40, Math.min(200, Number(pace[1])))
  else if (/急促|快节奏|疾驰|追逐|战斗|激烈/.test(prompt)) {
    result.energy = 0.92
    result.bpm = Math.max(128, song.bpm)
  } else if (/平静|慢速|缓慢|慢节奏|轻柔|宁静|舒缓/.test(prompt)) {
    result.energy = 0.28
    result.bpm = Math.min(78, song.bpm)
  }
  if (/忧伤|悲伤|孤独|伤感|小调/.test(prompt)) result.mode = 'minor'
  if (/欢快|明朗|大调|快乐/.test(prompt)) result.mode = 'major'
  const style = styles.find((s) => prompt.toLowerCase().includes(s.toLowerCase()))
  if (style) result.style = style
  let tracks = song.tracks.slice()
  for (const [id, [name]] of Object.entries(instruments)) {
    if (!prompt.includes(name)) continue
    if (['不要', '去掉', '移除'].some((v) => prompt.includes(v + name)))
      tracks = tracks.filter((t) => t.instrument !== id)
    else if (!tracks.some((t) => t.instrument === id)) tracks.push(newTrack(id))
  }
  if (tracks.length) result.tracks = tracks
  return result
}
