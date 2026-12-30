import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, stat, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { inspectMedia, analyzeVideo, renderVideo } from '../server/media.mjs';

const ffmpeg = (...args) => execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-nostdin', '-v', 'error', ...args]);

test('参考成片切点、缩略图、字幕与音视频时间轴', async t => {
  const folder = await mkdtemp(join(tmpdir(), '剪辑 工作台-'));
  t.after(() => rm(folder, {recursive: true, force: true}));
  const video = join(folder, '参考.mp4'), image = join(folder, '首图.png'), audio = join(folder, '录音.wav');
  ffmpeg('-f', 'lavfi', '-i', 'color=black:s=320x180:r=25:d=1[a];color=white:s=320x180:r=25:d=1[b];color=blue:s=320x180:r=25:d=1[c];[a][b][c]concat=n=3:v=1:a=0',
    '-f', 'lavfi', '-i', 'sine=d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', video);
  ffmpeg('-f', 'lavfi', '-i', 'color=gray:s=320x180', '-frames:v', '1', image);
  ffmpeg('-f', 'lavfi', '-i', 'sine=d=0.35', audio);

  for (const [file, kind] of [[image, 'image'], [video, 'video'], [audio, 'audio']]) {
    const thumb = file + '.jpg';
    const meta = await inspectMedia(file, thumb);
    assert.equal(meta.kind, kind);
    assert.equal(meta.hasAudio, kind !== 'image');
    assert.equal(meta.width, kind !== 'audio' ? 320 : 0);
    assert.ok((await stat(thumb)).size > 0);
  }
  assert.deepEqual(await analyzeVideo(video), { duration: 3, cuts: [1, 2] });
  await assert.rejects(analyzeVideo(image), /视频/);

  const clips = [
    { path: video, kind:'video', start: 0.1, duration: 0.5, hasAudio: true, caption: '从这里出发，去找春天' },
    { path: image, kind:'image', duration: 0.6, caption: '第二幕：{美景}，路在脚下' },
    { path: video, kind:'video', start: 2.9, duration: 0.4, hasAudio: true },
  ];
  for (const [transition, ratio, width, height] of [
    ['cut', '16:9', 1280, 720], ['fade', '1:1', 720, 720], ['dissolve', '9:16', 720, 1280],
  ]) {
    const outputPath = join(folder, transition + '.mp4');
    const progress = [];
    await renderVideo({
      clips, transition, ratio, outputPath, muted: transition === 'fade',
      audioPath: transition === 'dissolve' ? audio : undefined,
      onProgress: x => progress.push(x),
    });
    assert.equal(progress[0], 0);
    assert.equal(progress.at(-1), 1);
    assert.deepEqual(await inspectMedia(outputPath), {kind:'video', width, height, hasAudio:true, duration:1.5});
    // Bright glyphs must be present in the lower margin of the otherwise black first shot.
    const caption = ffmpeg('-ss', '0.1', '-i', outputPath, '-frames:v', '1', '-vf', 'crop=iw:ih/5:0:ih*0.8,format=gray', '-f', 'rawvideo', '-');
    assert.ok(caption.some(v => v > 220));
    const samples = ffmpeg('-i', outputPath, '-vn', '-f', 's16le', '-');
    assert.equal(samples.some(v => v !== 0), transition !== 'fade');
  }
  assert.ok(!(await readdir(folder)).some(name => name.startsWith('.render-')));
});

test('拒绝错误输入，媒体探测不解析播放列表', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'studio-invalid-'));
  t.after(() => rm(folder, {recursive: true, force: true}));
  const file = join(folder, 'bad.mp4');
  await writeFile(file, '#EXTM3U\n#EXTINF:5,\nclip.ts\n');
  await assert.rejects(inspectMedia(file), /媒体处理失败/);
  await assert.rejects(renderVideo({ clips: [] }), /时间轴/);
  await assert.rejects(renderVideo({ clips: [{path:file, kind:'video', duration:-1}] }), /时长/);
  await assert.rejects(renderVideo({ clips: [{path:file, kind:'video', duration:1}], ratio:'3:4' }), /画幅/);
});
