import { execFile } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { mkdtemp, open, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { HttpError } from './http.mjs'

const run = promisify(execFile)
const maxVideo = 500 * 1024 ** 2
const maxMusic = 128 * 1024 ** 2
const videoFormats = 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi'
const inputArgs = (formats) => ['-protocol_whitelist', 'file', '-format_whitelist', formats]
const binaries = ['ffmpeg', 'ffprobe']
export const ffmpegAvailable = await Promise.all(
  binaries.map((name) => run(name, ['-version'], { timeout: 5000 })),
).then(
  () => true,
  () => false,
)

function parameter(query, name, fallback, max) {
  if (!query.has(name)) return fallback
  const value = Number(query.get(name))
  if (!query.get(name).trim() || !Number.isFinite(value) || value < 0 || value > max) {
    throw new HttpError(400, '请检查配乐起点及音量设置。')
  }
  return value
}

// The two adjacent parts may meet in the middle of any incoming chunk.
// Write each chunk directly to disk, awaiting writes to bound memory usage.
async function upload(req, dir, split) {
  const video = await open(join(dir, 'video'), 'wx', 0o600)
  try {
    const music = await open(join(dir, 'music.wav'), 'wx', 0o600)
    try {
      let received = 0
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        const cut = Math.min(Math.max(0, split - received), chunk.length)
        received += chunk.length
        if (received > split + maxMusic) throw new HttpError(413, '配乐 WAV 不能超过 128 MB。')
        if (cut) await video.writeFile(chunk.subarray(0, cut))
        if (cut < chunk.length) await music.writeFile(chunk.subarray(cut))
      }
      if (received <= split + 44) throw new HttpError(400, '视频或配乐数据不完整，请重新选择。')
    } finally {
      await music.close()
    }
  } finally {
    await video.close()
  }
}

async function probe(file, formats, options) {
  const { stdout } = await run(
    'ffprobe',
    [
      '-v',
      'error',
      ...inputArgs(formats),
      '-of',
      'json',
      '-show_entries',
      'stream=index,codec_type,codec_name,width,height,duration:stream_disposition=attached_pic:format=duration',
      file,
    ],
    { ...options, timeout: 15_000 },
  )
  return JSON.parse(stdout)
}

async function render({ original, music, offset }, options) {
  const source = await probe('video', videoFormats, options).catch(() => {
    throw new HttpError(422, '无法识别视频，请选择可播放的 MP4、MOV、MKV、WebM 或 AVI 文件。')
  })
  const picture = source.streams?.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
  if (!picture?.width || !picture.height) throw new HttpError(422, '文件中没有可用的视频画面。')
  if (Math.max(picture.width, picture.height) > 4096 || picture.width * picture.height > 4096 * 2160) {
    throw new HttpError(422, '请将视频缩小到 4K 或更低分辨率。')
  }
  const seconds = Number(picture.duration) || Number(source.format?.duration)
  if (!(seconds > 0)) throw new HttpError(422, '无法确认视频时长，请先把视频转成 MP4。')
  if (seconds > 600) throw new HttpError(413, '视频时长不能超过 10 分钟。')
  if (offset >= seconds) throw new HttpError(400, '配乐起点需要早于视频结尾。')
  const wav = await probe('music.wav', 'wav', options).catch(() => null)
  if (!wav?.streams?.[0]?.codec_name?.startsWith('pcm_') || !(Number(wav.format?.duration) > 0)) {
    throw new HttpError(422, '请先生成有效的 WAV 配乐。')
  }

  const includeSound = original > 0 && source.streams.some((s) => s.codec_type === 'audio')
  // Start with silence when music enters late. Concatenation avoids holding
  // several minutes of audio in a delay buffer. The WAV itself repeats.
  const stereo = 'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo'
  const filters = ['[1:a:0]' + stereo + ',asetpts=N/SR/TB,volume=' + music + '[score]']
  let track = '[score]'
  if (offset > 0) {
    filters.push(
      'anullsrc=r=48000:cl=stereo:d=' + offset.toFixed(6) + '[silence]',
      '[silence][score]concat=n=2:v=0:a=1[delayed]',
    )
    track = '[delayed]'
  }
  if (includeSound) {
    filters.push(
      '[0:a:0]aresample=48000:async=1:first_pts=0,' + stereo + ',volume=' + original + '[original]',
      track + '[original]amix=inputs=2:duration=first:normalize=0[mixed]',
    )
    track = '[mixed]'
  }
  filters.push(track + 'atrim=duration=' + seconds + ',alimiter=limit=0.96:level=0:latency=1[out]')
  const videoArgs =
    picture.codec_name === 'h264'
      ? ['-c:v', 'copy']
      : [
          '-vf',
          'pad=ceil(iw/2)*2:ceil(ih/2)*2',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-preset',
          'veryfast',
          '-crf',
          '19',
          '-maxrate',
          '12M',
          '-bufsize',
          '24M',
          '-threads',
          '4',
        ]
  await run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      ...inputArgs(videoFormats),
      '-threads',
      '4',
      '-i',
      'video',
      ...inputArgs('wav'),
      '-stream_loop',
      '-1',
      '-i',
      'music.wav',
      '-filter_complex',
      filters.join(';'),
      '-map',
      '0:' + picture.index,
      '-map',
      '[out]',
      '-map_metadata',
      '-1',
      '-map_chapters',
      '-1',
      ...videoArgs,
      '-t',
      String(seconds),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      'result.mp4',
    ],
    { ...options, timeout: 900_000 },
  )
}

let busy = false
export async function mix(req, res, query) {
  if (!ffmpegAvailable) throw new HttpError(503, '本机缺少 FFmpeg 或 FFprobe，请安装后重新启动工作台。')
  if (busy) throw new HttpError(429, '另一个视频正在合成，请完成后再试。')
  if (!/^application\/octet-stream(?:;|$)/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, '请同时上传视频与配乐。')
  }
  const split = Number(req.headers['x-video-size'])
  if (!Number.isSafeInteger(split) || split < 1) throw new HttpError(400, '视频大小无效。')
  if (split > maxVideo) throw new HttpError(413, '视频不能超过 500 MB。')
  if (Number(req.headers['content-length']) > split + maxMusic)
    throw new HttpError(413, '配乐 WAV 不能超过 128 MB。')
  const settings = {
    original: parameter(query, 'original', 0.85, 2),
    music: parameter(query, 'music', 0.45, 2),
    offset: parameter(query, 'offset', 0, 600),
  }
  busy = true
  const controller = new AbortController()
  const abort = () => controller.abort()
  res.once('close', abort)
  let dir
  try {
    dir = await mkdtemp(join(tmpdir(), 'studio-mix-'))
    await upload(req, dir, split)
    await render(settings, {
      cwd: dir,
      signal: controller.signal,
      killSignal: 'SIGKILL',
      maxBuffer: 256 * 1024,
    })
    // Finish encoding before sending headers, so a codec failure can still
    // return a JSON error instead of a partially playable download.
    const file = join(dir, 'result.mp4')
    const { size } = await stat(file)
    res.writeHead(200, {
      'Content-Type': 'video/mp4',
      'Content-Length': size,
      'Content-Disposition': 'attachment; filename="soundtrack.mp4"',
    })
    await pipeline(createReadStream(file), res)
  } catch (err) {
    if (err instanceof HttpError) throw err
    if (err.killed) throw new HttpError(504, '视频处理超时，请缩短视频后重试。')
    if (err.code === 'ENOSPC' || err.stderr?.includes('No space left')) {
      throw new HttpError(507, '本机临时存储空间不足，请腾出空间后再试。')
    }
    throw new HttpError(422, '合成失败，请检查视频是否完整，或改用 H.264 编码的 MP4。')
  } finally {
    busy = false
    res.off('close', abort)
    if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}
