'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../engine.js');

const seeds = [0, 1, 2, 17, 42, 20261227, 0x7fffffff, 0xffffffff];
const groups = [14, 16, 18, 20, 23, 25, 28, 30, 33];
const variety = [8, 8, 9, 9, 10, 10, 11, 11, 12];
const saveLoad = s => JSON.parse(JSON.stringify(s));
const sorted = xs => [...xs].sort((a, b) => a - b);
const ids = s => sorted(engine.available(s).map(t => t.id));
const overlap = (a, b) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;

function board(kinds) {
  return {
    level: 0, seed: 0, total: kinds.length / 3, matched: 0, status: 'playing', tray: [],
    tiles: kinds.map((kind, id) => ({ id, kind, x: id % 7, y: Math.floor(id / 7), z: 0 }))
  };
}

function rejectPick(s, id) {
  const previous = saveLoad(s);
  assert.equal(engine.pick(s, id), false);
  assert.deepEqual(s, previous);
}

function checkBoard(s, level, seed) {
  assert.equal(s.level, level);
  assert.equal(s.seed, seed);
  assert.equal(s.status, 'playing');
  assert.deepEqual(s.tray, []);
  assert.equal(s.matched, 0);
  assert.equal(s.total, groups[level]);
  assert.equal(s.tiles.length, s.total * 3);
  assert.equal(new Set(s.tiles.map(t => t.id)).size, s.tiles.length);
  const counts = Array(12).fill(0);
  for (const t of s.tiles) {
    assert.ok(Number.isInteger(t.id));
    assert.ok(Number.isInteger(t.kind) && t.kind >= 0 && t.kind < 12);
    assert.ok(Number.isFinite(t.x) && t.x >= 0 && t.x <= 6);
    assert.ok(Number.isFinite(t.y) && t.y >= 0 && t.y <= 4);
    assert.ok(Number.isInteger(t.z) && t.z >= 0);
    assert.ok(!s.tiles.some(u => u.id !== t.id && u.z === t.z && overlap(t, u)));
    counts[t.kind]++;
  }
  assert.ok(counts.every(n => n % 3 === 0));
  assert.equal(counts.filter(Boolean).length, variety[level]);
  const open = s.tiles.filter(t => !s.tiles.some(u => u.z > t.z && overlap(t, u)));
  assert.deepEqual(ids(s), sorted(open.map(t => t.id)));
}

function playToWin(s, route) {
  assert.ok(Array.isArray(route), '未得到通关路线');
  assert.equal(route.length, s.tiles.length);
  for (const id of [...route]) {
    const tile = s.tiles.find(t => t.id === id);
    assert.ok(tile && !s.tiles.some(u => u.z > tile.z && overlap(tile, u)), '路线选到了被遮挡或不存在的牌');
    assert.equal(engine.pick(s, id), true);
    assert.equal(s.tiles.length + s.tray.length, (s.total - s.matched) * 3);
    assert.ok(s.tray.length < 7);
    assert.equal(s.status, s.tiles.length ? 'playing' : 'won');
  }
  assert.equal(s.matched, s.total);
  assert.deepEqual(s.tray, []);
  assert.deepEqual(s.tiles, []);
}

for (let level = 0; level < 9; level++) {
  test(`第 ${level + 1} 关的 ${seeds.length} 个种子均可复现，牌面合法，路线能逐步通关`, () => {
    for (const seed of seeds) {
      const s = engine.create(level, seed);
      checkBoard(s, level, seed);
      assert.deepEqual(s, engine.create(level, seed));
      const before = saveLoad(s);
      const route = engine.solution(s);
      assert.deepEqual(s, before);
      playToWin(s, route);
    }
  });
}

test('跨层局部遮挡、边缘接触、移开后解锁，非法选择不改变状态', () => {
  const s = board([0, 0, 0, 1, 1, 1]);
  Object.assign(s.tiles[2], { x: 0.5, y: 0.5, z: 1 });
  Object.assign(s.tiles[3], { x: 1.5, y: 0.5 });
  Object.assign(s.tiles[4], { x: 0.5, y: 0.5, z: 2 });
  // 3 号牌只与上层牌边缘接触，且须避开同层的 1 号牌。
  s.tiles[1].y = 1.5;
  assert.deepEqual(ids(s), [1, 3, 4, 5]);
  for (const id of [-1, 9999, 0, 2]) rejectPick(s, id);
  assert.equal(engine.pick(s, 4), true);
  rejectPick(s, 4);
  assert.deepEqual(ids(s), [1, 2, 3, 5]);
  rejectPick(s, 0);
  assert.equal(engine.pick(s, 2), true);
  assert.deepEqual(ids(s), [0, 1, 3, 5]);
});

test('同类相邻，第七张先结算三消，清空后胜利', () => {
  const s = board([0, 1, 2, 0, 1, 2, 0, 1, 2]);
  for (let id = 0; id < 6; id++) assert.equal(engine.pick(s, id), true);
  assert.deepEqual(sorted(s.tray), [0, 0, 1, 1, 2, 2]);
  for (const kind of [0, 1, 2]) assert.equal(s.tray.lastIndexOf(kind) - s.tray.indexOf(kind), 1);
  assert.equal(engine.pick(s, 6), true);
  assert.deepEqual(sorted(s.tray), [1, 1, 2, 2]);
  assert.equal(s.matched, 1);
  assert.equal(s.status, 'playing');
  playToWin(s, [7, 8]);
  rejectPick(s, 8);
});

test('实际关卡可以走到满七格且未消除的失败局面，之后不能再点牌', () => {
  for (const seed of seeds) {
    const s = engine.create(8, seed);
    for (let n = 0; n < 7; n++) {
      const open = engine.available(s);
      const tile = open.find(t => !s.tray.includes(t.kind))
        || open.find(t => s.tray.filter(k => k === t.kind).length === 1);
      if (!tile) break;
      assert.equal(s.status, 'playing');
      assert.equal(engine.pick(s, tile.id), true);
      assert.equal(s.tray.length, n + 1);
    }
    if (s.tray.length !== 7) continue;
    assert.equal(s.status, 'lost');
    assert.equal(s.matched, 0);
    rejectPick(s, s.tiles[0].id);
    return;
  }
  assert.fail('没有在第九关找到可达的失败局面');
});

test('提示可直接凑满三张，查询不代替玩家选牌', () => {
  const s = board([0, 0, 1, 1, 1, 0]);
  engine.pick(s, 0);
  engine.pick(s, 1);
  const before = saveLoad(s);
  assert.equal(engine.hint(s), 5);
  assert.deepEqual(s, before);
});

test('洗牌保持牌位、图案数量、托盘与进度，存档恢复后提示合法', () => {
  const layout = s => s.tiles.map(({ id, x, y, z }) => [id, x, y, z]).sort((a, b) => a[0] - b[0]);
  const kinds = s => sorted(s.tiles.map(t => t.kind));
  const changes = (s, old) => s.tiles.some(t => old.tiles.find(u => u.id === t.id).kind !== t.kind);
  let changed = 0;
  for (let level = 0; level < 9; level++) {
    const s = engine.create(level, 42);
    const route = [...engine.solution(s)];
    for (const id of route.slice(0, 5)) assert.equal(engine.pick(s, id), true);
    const before = saveLoad(s);
    const restored = saveLoad(s);
    playToWin(restored, route.slice(5));
    const ok = engine.shuffle(s);
    assert.equal(typeof ok, 'boolean');
    assert.deepEqual(layout(s), layout(before));
    assert.deepEqual(kinds(s), kinds(before));
    for (const key of ['tray', 'matched', 'level', 'total', 'status']) assert.deepEqual(s[key], before[key]);
    if (changes(s, before)) {
      assert.equal(ok, true);
      changed++;
    }
    const loaded = saveLoad(s);
    assert.ok(ids(loaded).includes(engine.hint(loaded)));
    if (ok) playToWin(loaded, engine.solution(loaded));
  }
  assert.ok(changed > 0, '九关都没有改变任何图案位置');
});
