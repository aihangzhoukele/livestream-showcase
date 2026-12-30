// Local media processing. All input paths must come from the server's asset registry.
import { spawn } from 'node:child_process';
import { mkdtemp, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const fps = 30;
const sampleRate = 48000;
const imageFormats = /^(?:image2|image2pipe|(?:jpeg|png|webp|bmp|tiff|jxl|gif)_pipe|avif)$/;
// Disable remote protocols and playlist/script demuxers even when an upload has a misleading suffix.
const localInput = [
  '-protocol_whitelist', 'file',
  '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegts,flv,asf,ogg,wav,mp3,aac,flac,aiff,caf,opus,image2,image2pipe,jpeg_pipe,png_pipe,webp_pipe,bmp_pipe,tiff_pipe,gif,apng,avif',
];
const ffmpegFlags = ['-nostdin', '-hide_banner', '-v', 'error', '-y'];

function run(binary, args, { timeout = 60000, cwd, onData } = {}) {
  return new Promise((accept, reject) => {
    const executable = binary === 'ffmpeg' ? process.env.FFMPEG_PATH : process.env.FFPROBE_PATH;
    const child = spawn(executable || binary, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], timeout, killSignal: 'SIGKILL' });
    let stdout = '', stderr = '';
    child.on('error', err => reject(new Error(err.code === 'ENOENT'
      ? '找不到 ' + binary + '，请安装 FFmpeg 并检查启动环境。' : err.message)));
    child.stdout.setEncoding('utf8').on('data', data => {
      if (onData) onData(data);
      else stdout = (stdout + data).slice(-4 * 1024 * 1024);
    });
    child.stderr.setEncoding('utf8').on('data', data => { stderr = (stderr + data).slice(-4096); });
    child.on('close', (code, signal) => {
      if (code === 0) return accept(stdout);
      if (signal) return reject(new Error('处理超时或系统资源不足，请缩短素材后重试。'));
      if (/No such filter: .ass.|Filter not found.*ass/i.test(stderr)) {
        return reject(new Error('当前 FFmpeg 缺少 libass，请关闭字幕或安装支持 libass 的版本。'));
      }
      if (/No space left on device/i.test(stderr)) return reject(new Error('磁盘空间不足。'));
      reject(new Error('媒体处理失败，请确认文件可以解码且 FFmpeg 支持所选格式。', { cause: stderr }));
    });
  });
}

async function probe(file) {
  const info = JSON.parse(await run('ffprobe', [
    '-v', 'error', ...localInput, '-show_entries',
    'stream=codec_type,width,height,duration,nb_frames:stream_disposition=attached_pic:stream_side_data=rotation:format=format_name,duration:format_tags=major_brand',
    '-of', 'json', resolve(file),
  ], { timeout: 15000 }));
  const video = info.streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const hasAudio = info.streams.some(s => s.codec_type === 'audio');
  if (!video && !hasAudio) throw new Error('文件没有可用的视频、图像或音频轨道。');
  const fmt = info.format.format_name;
  const still = imageFormats.test(fmt) || info.format.tags?.major_brand === 'avif'
    || (['gif', 'apng'].includes(fmt) && video?.nb_frames === '1');
  const kind = !video ? 'audio' : still ? 'image' : 'video';
  const duration = still ? 0 : Number(video?.duration) || Number(info.format.duration);
  if (!still && !(Number.isFinite(duration) && duration > 0)) throw new Error('无法读取媒体时长。');
  if (video && !(video.width > 0 && video.height > 0 && video.width * video.height <= 50000000)) {
    throw new Error('无效或过大的画面尺寸，请将素材缩小至 5000 万像素以内。');
  }
  const rotated = video?.side_data_list?.some(d => Math.abs(d.rotation) % 180 === 90);
  return {
    kind, duration, hasAudio,
    width: video ? (rotated ? video.height : video.width) : 0,
    height: video ? (rotated ? video.width : video.height) : 0,
  };
}

export async function inspectMedia(inputPath, thumbPath) {
  const meta = await probe(inputPath);
  if (!thumbPath) return meta;
  const args = [...ffmpegFlags, ...localInput, '-threads', '2'];
  if (meta.kind === 'audio') args.push('-t', '90');
  args.push('-i', resolve(inputPath));
  if (meta.kind === 'audio') {
    args.push('-filter_complex', '[0:a:0]aresample=16000,showwavespic=s=640x360:colors=0x92d5eb:scale=sqrt:draw=full[wave]', '-map', '[wave]');
  } else {
    // A representative frame avoids the common all-black first frame.
    const filter = 'scale=800:800:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1';
    args.push('-map', '0:V:0', '-vf', filter + (meta.kind === 'video' ? ',thumbnail=18' : ''));
  }
  args.push('-frames:v', '1', '-q:v', '3', '-update', '1', '-f', 'image2', resolve(thumbPath));
  await run('ffmpeg', args);
  if (!(await stat(thumbPath).catch(() => null))?.size) throw new Error('无法为该素材生成预览图。');
  return meta;
}

export async function analyzeVideo(inputPath) {
  const { kind, duration } = await probe(inputPath);
  if (kind !== 'video') throw new Error('请上传可播放的视频作为参考成片。');
  if (duration > 3600) throw new Error('参考成片请控制在 60 分钟以内。');
  const result = await run('ffmpeg', [
    ...ffmpegFlags, ...localInput, '-threads', '3', '-i', resolve(inputPath), '-map', '0:V:0', '-an',
    '-vf', "fps=15,scale=320:320:force_original_aspect_ratio=decrease,format=rgb24,select='gt(scene,0.24)',metadata=mode=print:key=lavfi.scene_score:file=-",
    '-f', 'null', '-',
  ], { timeout: 300000 });
  const cuts = [];
  for (const match of result.matchAll(/pts_time:([\d.]+)/g)) {
    const t = Number(Number(match[1]).toFixed(3));
    if (t - (cuts.at(-1) || 0) >= 0.25 && duration - t >= 0.25) cuts.push(t);
  }
  return { duration, cuts };
}

// Quantize absolute boundaries once, avoiding a frame of drift per edit.
function timeline(clips) {
  if (!Array.isArray(clips) || !clips.length || clips.length > 50) throw new Error('时间轴需包含 1 到 50 个镜头。');
  let elapsed = 0;
  return clips.map(clip => {
    const start = Number(clip.start ?? 0), duration = Number(clip.duration);
    if (!['video', 'image'].includes(clip.kind) || !clip.path) throw new Error('镜头缺少视频或图片。');
    if (!(start >= 0 && start <= 86400 && duration >= 0.1 && duration <= 1200)) throw new Error('镜头起点或时长无效，最短为 0.1 秒。');
    const from = Math.round(elapsed * fps);
    elapsed += duration;
    if (elapsed > 1200.000001) throw new Error('单次导出的总时长不能超过 20 分钟。');
    const to = Math.round(elapsed * fps);
    return { ...clip, start, from, to, frames: to - from, caption: String(clip.caption || '').trim() };
  });
}

function stamp(frame) {
  const cs = Math.round(frame * 100 / fps);
  const two = n => String(Math.floor(n)).padStart(2, '0');
  return Math.floor(cs / 360000) + ':' + two(cs / 6000 % 60) + ':' + two(cs / 100 % 60) + '.' + two(cs % 100);
}

function wrap(text, limit) {
  // Keep user text out of both the filter graph and ASS override tags.
  const clean = text.replace(/\\/g, '＼').replaceAll('{', '｛').replaceAll('}', '｝').replace(/\s+/g, ' ');
  let line = '', size = 0;
  const rows = [];
  for (const char of Array.from(clean).slice(0, 160)) {
    const weight = char.codePointAt(0) > 255 ? 1 : 0.6;
    if (size + weight > limit) {
      rows.push(line.trim());
      size = 0;
      line = '';
    }
    line += char;
    size += weight;
  }
  rows.push(line.trim());
  return rows.join('\\N');
}

function subtitles(parts, width, height) {
  const font = process.platform === 'darwin' ? 'PingFang SC' : process.platform === 'win32' ? 'Microsoft YaHei' : 'Noto Sans CJK SC';
  const size = Math.min(width, height) * 0.045;
  const style = [font, Math.round(size * 1.17), '&H00FFFFFF', '&H00FFFFFF', '&H48000000', '&H96000000', -1, 0, 0, 0,
    100, 100, 0, 0, 1, (size * 0.064).toFixed(1), (size * 0.047).toFixed(1), 2, 0, 0, Math.round(height * 0.09), 1];
  const lines = [
    '[Script Info]', 'ScriptType: v4.00+', 'PlayResX: ' + width, 'PlayResY: ' + height,
    'ScaledBorderAndShadow: yes', 'WrapStyle: 2', '', '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Default,' + style.join(','), '', '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  for (const part of parts) if (part.caption) {
    lines.push('Dialogue: 0,' + stamp(part.from) + ',' + stamp(part.to) + ',Default,,0,0,0,,' + wrap(part.caption, width * 0.87 / size));
  }
  return lines.join('\n') + '\n';
}

const seconds = frames => (frames / fps).toFixed(6);
const audioFormat = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';

function buildGraph({ parts, width, height, transition, muted, captions, audioPath, audioVolume }) {
  const inputs = [], graph = [];
  const dissolves = transition === 'dissolve' && parts.length > 1;
  const fades = transition === 'fade' && parts.length > 1;
  const overlap = parts.map((p, i) => Math.min(10, Math.floor(Math.min(p.frames, parts[i + 1]?.frames || 0) / 3)));
  const total = seconds(parts.at(-1).to);

  parts.forEach((p, i) => {
    const image = p.kind === 'image';
    const samples = p.frames * sampleRate / fps;
    // Seek a little early. A requested cut close to EOF can otherwise decode zero frames.
    const preRoll = Math.min(p.start, 0.5);
    if (!image) inputs.push('-ss', String(p.start - preRoll), '-t', String(preRoll + p.frames / fps + 0.1));
    inputs.push(...localInput, '-threads', '2', '-i', resolve(p.path));

    const scale = image ? 2 : 1;
    const vf = [
      'scale=' + width * scale + ':' + height * scale + ':force_original_aspect_ratio=increase:force_divisible_by=2',
      'crop=' + width * scale + ':' + height * scale, 'setsar=1',
    ];
    if (image) {
      vf.push('format=yuv444p', "zoompan=z='1+0.06*on/" + (p.frames - 1) + "':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=" + p.frames + ':s=' + width + 'x' + height + ':fps=' + fps);
    } else {
      vf.unshift('setpts=PTS-STARTPTS', 'fps=' + fps, 'tpad=stop_mode=clone:stop=' + (p.frames + fps), 'trim=start_frame=' + Math.round(preRoll * fps) + ':end_frame=' + (Math.round(preRoll * fps) + p.frames));
    }
    vf.push('format=' + (dissolves ? 'yuv444p' : 'yuv420p'), 'settb=1/' + fps, 'setpts=N');
    if (fades) {
      const fade = Math.min(6, Math.floor(p.frames / 3));
      if (i > 0) vf.push('fade=t=in:s=0:n=' + fade);
      if (i < parts.length - 1) vf.push('fade=t=out:s=' + (p.frames - fade) + ':n=' + fade);
    }
    if (dissolves && overlap[i]) vf.push('tpad=stop_mode=clone:stop=' + overlap[i]);
    graph.push('[' + i + ':V:0]' + vf.join(',') + '[v' + i + ']');

    const audio = !image && !muted && p.hasAudio
      ? '[' + i + ':a:0]' + audioFormat + ',atrim=start_sample=' + Math.round(preRoll * sampleRate) + ',apad'
      : 'anullsrc=r=48000:cl=stereo';
    graph.push(audio + ',atrim=end_sample=' + samples + ',asetpts=N/SR/TB[a' + i + ']');
  });

  let picture = '[v0]';
  if (dissolves) {
    // Freeze only the outgoing tail so the overlap consumes no time on the edit timeline.
    for (let i = 1; i < parts.length; i++) {
      const out = '[join' + i + ']';
      graph.push(picture + '[v' + i + ']xfade=transition=fade:duration=' + seconds(overlap[i - 1]) + ':offset=' + seconds(parts[i].from) + out);
      picture = out;
    }
  } else if (parts.length > 1) {
    graph.push(parts.map((_, i) => '[v' + i + ']').join('') + 'concat=n=' + parts.length + ':v=1:a=0[whole]');
    picture = '[whole]';
  }
  graph.push(picture + 'format=yuv420p' + (captions ? ',ass=captions.ass' : '') + '[video]');
  graph.push(parts.map((_, i) => '[a' + i + ']').join('') + 'concat=n=' + parts.length + ':v=0:a=1[original]');
  let audio = '[original]';
  if (audioPath && audioVolume > 0) {
    inputs.push('-stream_loop', '-1', ...localInput, '-i', resolve(audioPath));
    graph.push('[' + parts.length + ':a:0]' + audioFormat + ',atrim=duration=' + total + ',asetpts=N/SR/TB,volume=' + audioVolume + '[bed]');
    graph.push('[original][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.97:level=false:latency=true[mix]');
    audio = '[mix]';
  }
  return [...inputs, '-filter_complex_threads', '4', '-filter_complex', graph.join(';'), '-map', '[video]', '-map', audio,
    '-r', String(fps), '-t', total, '-c:v', 'libx264', '-threads:v', '4', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-ar', String(sampleRate), '-movflags', '+faststart', '-f', 'mp4', 'video.mp4'];
}

export async function renderVideo({
  clips, ratio = '16:9', resolution = 720, transition = 'cut', muted = false, showCaptions = true,
  audioPath, audioVolume = 0.35, outputPath, onProgress = () => {},
}) {
  const parts = timeline(clips);
  const short = Number(resolution);
  if (![720, 1080].includes(short) || !['16:9', '9:16', '1:1'].includes(ratio)) throw new Error('画幅或分辨率无效。');
  if (!['cut', 'fade', 'dissolve'].includes(transition)) throw new Error('未知的转场方式。');
  const volume = Number(audioVolume);
  if (!(volume >= 0 && volume <= 1)) throw new Error('音量需在 0 到 1 之间。');
  const width = ratio === '16:9' ? short * 16 / 9 : short;
  const height = ratio === '9:16' ? short * 16 / 9 : short;
  const captions = showCaptions && parts.some(p => p.caption);
  const total = parts.at(-1).to / fps;
  const folder = await mkdtemp(join(dirname(resolve(outputPath)), '.render-'));
  try {
    onProgress(0);
    if (captions) await writeFile(join(folder, 'captions.ass'), subtitles(parts, width, height), 'utf8');
    const args = buildGraph({ parts, width, height, transition, muted, captions, audioPath, audioVolume: volume });
    let progress = 0;
    await run('ffmpeg', [...ffmpegFlags, '-progress', 'pipe:1', '-nostats', ...args], {
      cwd: folder, timeout: Math.max(120000, total * 6000),
      onData(data) {
        const time = data.match(/out_time_us=(\d+)/);
        if (!time) return;
        const next = Math.min(0.99, Number(time[1]) / 1e6 / total);
        if (next > progress) onProgress(progress = next);
      },
    });
    const file = join(folder, 'video.mp4');
    const result = await probe(file);
    if (result.kind !== 'video' || Math.abs(result.duration - total) > 1 / fps + 0.001) {
      throw new Error('部分镜头没有足够的视频帧，请检查入点和剪辑时长。');
    }
    await rename(file, resolve(outputPath));
    onProgress(1);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
