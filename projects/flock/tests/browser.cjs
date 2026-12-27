'use strict';

// Optional browser tests. Use an existing Playwright and Chrome installation.
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const input = process.argv[2] ? resolve(process.argv[2]) : resolve(__dirname, '../index.html');
const url = pathToFileURL(input).href;

async function isolated(browser, run) {
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 }
  });
  const errors = [];
  try {
    await context.route(/^https?:/i, route => {
      errors.push('外部请求 ' + route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('pageerror', err => errors.push(err.stack || err.message));
    await page.goto(url);
    await ready(page, 0);
    await page.evaluate(async () => {
      const bg=getComputedStyle(document.querySelector('.meadow')).backgroundImage;
      const image=new Image();
      image.src=bg.slice(5,-2);
      await image.decode();
      if(!image.naturalWidth) throw Error('背景读取失败');
    });
    await page.locator('#volume[aria-pressed="true"]').click();
    await run(page);
    assert.deepEqual(errors, []);
  } catch (error) {
    if (errors.length) console.error(errors);
    throw error;
  } finally {
    await context.close();
  }
}

async function ready(page, level) {
  await page.locator('#dialog[open]').waitFor({state: 'detached'});
  await page.locator(`#board[data-level="${level}"][data-seed] .tile.free[data-id]`).first().waitFor();
}

async function selectLevel(page, level) {
  await page.locator('#level').click();
  await page.locator(`#dialog[open] [data-level="${level}"]`).click();
  await page.waitForFunction(() => !document.querySelector('#dialog[open]') ||
    document.querySelector('#dialog[open] [data-action="confirm"]') !== null);
  const confirm = page.locator('#dialog[open] [data-action="confirm"]');
  if (await confirm.count()) await confirm.click();
  await ready(page, level);
}

async function result(page, expected) {
  const title = page.locator('#dialog[open] #dialogTitle');
  await title.waitFor();
  const text = (await title.innerText()).trim();
  assert.ok(text.includes(expected), '结算标题错误 ' + text);
  return text;
}

async function nineWins(page) {
  for (let level = 0; level < 9; level++) {
    await selectLevel(page, level);
    const moves = await page.evaluate(() => {
      const board = document.querySelector('#board');
      const { level, seed } = board.dataset;
      const state = FlockEngine.create(Number(level), Number(seed));
      const route = FlockEngine.solution(state);
      if (!route || route.length !== board.querySelectorAll('.tile').length)
        throw Error('牌数与初始牌局不匹配');
      for (const [step, id] of route.entries()) {
        const tile = board.querySelector(`.tile.free[data-id="${id}"]`);
        if (!tile || tile.disabled) throw Error(`关卡 ${+level + 1} 第 ${step + 1} 步无法选择牌 ${id}`);
        tile.click();
        if (tile.isConnected) throw Error('未移除牌 ' + id);
      }
      return route.length;
    });
    const text = await result(page, '归队');
    assert.equal(await page.locator('#board .tile').count(), 0);
    assert.equal(await page.locator('#slots .stone').count(), 0);
    console.log(`PASS 第 ${level + 1} 关 · ${moves} 步 · ${text}`);
    if (level < 8) {
      await page.locator('#dialog[open] [data-action="next"]').click();
      await ready(page, level + 1);
    }
  }
}

function snapshot(page) {
  return page.evaluate(() => ({
    board: { ...document.querySelector('#board').dataset },
    tiles: Array.from(document.querySelectorAll('#board .tile'), el =>
      [Number(el.dataset.id), el.dataset.kind, el.disabled]).sort((a, b) => a[0] - b[0]),
    tray: Array.from(document.querySelectorAll('#slots > *'), el => el.getAttribute('aria-label')),
    progress: document.querySelector('#count').textContent,
    undo: Number(document.querySelector('#undo b').textContent)
  }));
}

async function loseUndoReload(page) {
  const moves = await page.evaluate(() => {
    const { level, seed } = document.querySelector('#board').dataset;
    const s = FlockEngine.create(+level, +seed);
    const ids = [];
    while (s.status === 'playing' && ids.length < 7) {
      const free = FlockEngine.available(s);
      const pick = free.find(t => !s.tray.includes(t.kind)) ||
        free.find(t => s.tray.filter(k => k === t.kind).length === 1);
      if (!pick || !FlockEngine.pick(s, pick.id)) throw Error('无法构造七格失败路径');
      ids.push(pick.id);
    }
    if (s.status !== 'lost') throw Error('预期七格未消除');
    return ids;
  });
  const clickTile = id => page.locator(`#board .tile.free[data-id="${id}"]`).evaluate(tile => tile.click());
  for (const id of moves.slice(0, 6)) await clickTile(id);
  assert.equal(await page.locator('#slots .stone').count(), 6);
  const before = await snapshot(page);
  await clickTile(moves[6]);
  const title = await result(page, '满');
  assert.equal(await page.locator('#slots .stone').count(), 7);
  await page.locator('#dialog[open] [data-action="undo"]').click();
  await ready(page, 0);
  const after = await snapshot(page);
  assert.deepEqual(after, { ...before, undo: before.undo - 1 });
  await page.reload();
  await ready(page, 0);
  assert.deepEqual(await snapshot(page), after);
  console.log(`PASS ${title} · 撤回恢复六格 · 刷新保留牌面、托盘、归队进度和撤回次数`);
}

(async () => {
  const browser = await chromium.launch({
    timeout: 120000, executablePath: process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, args: ['--disable-background-networking', '--mute-audio']
  });
  try {
    await isolated(browser, nineWins);
    await isolated(browser, loseUndoReload);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
