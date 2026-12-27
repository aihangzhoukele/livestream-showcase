/* 羊群归队 · 每层由上至下绘制草图，偶数宽的层在两个轴上都错开半格。 */
(function (root, make) {
  'use strict';
  const engine = make();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.FlockEngine = engine;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const capacity = 7;
  const kinds = [8, 8, 9, 9, 10, 10, 11, 11, 12];
  const beds = [
    [ // 蝴蝶
      '##...##/#.#.#.#/.#####./##.#.##/.##.##.',
      '######/######/.####./#.##.#'
    ],
    [ // 心形花圃
      '.##.##./##.#.##/#######/.##.##./..###..',
      '######/######/.####./..##..',
      '......./...#.../..###../..###../.......'
    ],
    [ // 榆树
      '..###../.##.##./##.#.##/..###../##.#.##',
      '.####./######/.####./######',
      '...#.../..###../.#####./.##.##./...#...'
    ],
    [ // 拱桥
      '..###../.##.##./##...##/#..#..#/##.#.##',
      '.####./######/##..##/######',
      '.#####./.##.##./##...##/.##.##./##...##'
    ],
    [ // 星芒
      '...#.../.##.##./###.###/.##.##./..#.#..',
      '.####./######/######/.####.',
      '..###../.#####./#######/.#####./.##.##.',
      '..##../.#..#./..##../.#..#.'
    ],
    [ // 弯曲的小径
      '.##.##./##...##/.####../#..#.##/.#####.',
      '######/#####./.#####/######',
      '.#####./##..###/.#####./###..##/.##.##.',
      '.##.../..##../..##../...##.'
    ],
    [ // 沙漏
      '#######/.##.##./..###../.##.##./#######',
      '######/.####./.####./######',
      '.#####./.#####./..###../.#####./.#####.',
      '.####./.####./.####./.####.'
    ],
    [ // 双峰
      '.#...#./###.###/#.#.#.#/.##.##./###.###',
      '##..##/######/######/######',
      '.#...#./###.###/##.#.##/#######/##...##',
      '##..##/.####./######/.####.',
      '......./......./.#...#./..#.#../.......'
    ],
    [ // 花冠
      '#..#..#/##.#.##/.##.##./###.###/.#####.',
      '#.##.#/######/######/######',
      '#..#..#/#######/.#####./#######/.##.##.',
      '#.##.#/######/######/.####.',
      '......./..#.#../.#...#./..###../...#...'
    ]
  ];

  function layout(level) {
    const tiles = [];
    const layers = beds[level];
    // 从下往上存放，绘制时直接遍历即可。
    for (let z = 0; z < layers.length; z++) {
      const lines = layers[layers.length - z - 1].split('/');
      const offset = lines.length === 4 ? 0.5 : 0;
      lines.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === '#') tiles.push({id: tiles.length, x: x + offset, y: y + offset, z, kind: 0});
        }
      });
    }
    return tiles;
  }

  function randomSource(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let v = Math.imul(a ^ (a >>> 15), 1 | a);
      v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mix(list, rand) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function covers(a, b) {
    return a.z > b.z && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
  }

  function available(s) {
    if (s.status !== 'playing') return [];
    return s.tiles.filter(t => !s.tiles.some(other => covers(other, t)));
  }

  // 先随机选定一条合法揭牌路线，再沿路线安放图案。
  function route(tiles, rand) {
    const nodes = tiles.map(tile => ({tile, count: 0, below: []}));
    for (const a of nodes) {
      for (const b of nodes) {
        if (covers(a.tile, b.tile)) {
          a.below.push(b);
          b.count++;
        }
      }
    }
    const open = nodes.filter(n => !n.count);
    const path = [];
    while (open.length) {
      const index = Math.floor(rand() * open.length);
      const n = open.splice(index, 1)[0];
      path.push(n.tile);
      for (const other of n.below) if (--other.count === 0) open.push(other);
    }
    return path;
  }

  // 每轮交织若干组，限制同时留在托盘的牌数。达到上限后优先完成一组。
  function weave(groups, level, rand) {
    const width = [2, 2, 3, 4, 4, 5, 6, 7, 8][level];
    const limit = [3, 4, 4, 5, 5, 5, 6, 6, 6][level];
    const result = [];
    while (groups.length) {
      const round = groups.splice(0, width);
      const active = [...new Set(round)];
      const remaining = active.map(k => round.filter(v => v === k).length * 3);
      let held = 0;
      while (remaining.some(Boolean)) {
        const choices = [];
        for (let i = 0; i < active.length; i++) {
          if (!remaining[i]) continue;
          // 若还没有一对，最后一个空位必须留给第二张。
          const progress = (3 - remaining[i] % 3) % 3;
          if (held === limit && progress !== 2) continue;
          if (held === limit - 1 && !progress && !remaining.some(n => n % 3 === 1)) continue;
          choices.push(i);
        }
        const i = choices[Math.floor(rand() * choices.length)];
        result.push(active[i]);
        remaining[i]--;
        held += remaining[i] % 3 === 0 ? -2 : 1;
      }
    }
    return result;
  }

  function create(level, seed) {
    if (!Number.isInteger(level) || level < 0 || level >= beds.length) throw new RangeError('level must be 0..8');
    if (!Number.isInteger(seed) || seed < 0) throw new RangeError('seed must be a nonnegative integer');
    const rand = randomSource(seed ^ Math.imul(level + 1, 0x9e3779b1));
    const tiles = layout(level);
    const path = route(tiles, rand);
    const total = tiles.length / 3;
    const groups = [];
    while (groups.length < total) {
      const deck = mix(Array.from({length: kinds[level]}, (_, i) => i), rand);
      groups.push(...deck.slice(0, total - groups.length));
    }
    const symbols = weave(groups, level, rand);
    path.forEach((tile, i) => { tile.kind = symbols[i]; });
    return {level, seed, tiles, tray: [], matched: 0, total, status: 'playing',
      _route: path.map(t => t.id), _mix: 0};
  }

  // 先把相同图案放在一起，第三张到达即归队，再判断第七格是否被占用。
  function put(tray, kind) {
    const at = tray.indexOf(kind);
    if (at < 0) tray.push(kind);
    else if (tray[at + 1] === kind) {
      tray.splice(at, 2);
      return true;
    } else tray.splice(at + 1, 0, kind);
    return false;
  }

  function pick(s, id) {
    if (s.status !== 'playing') return false;
    const index = s.tiles.findIndex(t => t.id === id);
    if (index < 0 || s.tiles.some(t => covers(t, s.tiles[index]))) return false;
    const tile = s.tiles.splice(index, 1)[0];
    if (put(s.tray, tile.kind)) s.matched++;
    if (s._route) s._route = s._route.filter(v => v !== id);
    if (!s.tiles.length && !s.tray.length) s.status = 'won';
    else if (s.tray.length >= capacity) s.status = 'lost';
    return true;
  }

  // 从合法路线中任意删掉已选牌，不会破坏遮挡顺序，但仍要复核托盘容量。
  function fits(order, tray) {
    const copy = tray.slice();
    for (const tile of order) {
      put(copy, tile.kind);
      if (copy.length >= capacity) return false;
    }
    return copy.length === 0;
  }

  function solution(s) {
    if (s.status === 'won') return [];
    if (s.status !== 'playing' || !s._route || s._route.length !== s.tiles.length) return null;
    const byId = new Map(s.tiles.map(t => [t.id, t]));
    const order = s._route.map(id => byId.get(id));
    if (!order.every(Boolean) || !fits(order, s.tray)) return null;
    return s._route.slice();
  }

  function hint(s) {
    const open = available(s);
    if (!open.length) return null;
    const plan = solution(s);
    const counts = new Map();
    for (const k of s.tray) counts.set(k, (counts.get(k) || 0) + 1);
    const pairs = open.filter(t => counts.get(t.kind) === 2);
    if (plan) {
      if (pairs.length) {
        const byId = new Map(s.tiles.map(t => [t.id, t]));
        for (const t of pairs) {
          const rest = plan.filter(id => id !== t.id).map(id => byId.get(id));
          if (fits([t, ...rest], s.tray)) return t.id;
        }
      }
      return plan[0];
    }
    if (pairs.length) return pairs[0].id;
    // 偏离路线后，优先凑齐可见的三张，再考虑能揭开几张底牌。
    const faces = new Map(counts);
    for (const t of open) faces.set(t.kind, (faces.get(t.kind) || 0) + 1);
    let best = open[0], high = -Infinity;
    for (const tile of open) {
      const exposed = s.tiles.filter(t => covers(tile, t) &&
        !s.tiles.some(a => a !== tile && covers(a, t))).length;
      const held = counts.get(tile.kind) || 0;
      const canFinish = faces.get(tile.kind) >= 3 && s.tray.length + 2 - held < capacity;
      const score = (canFinish ? 100 : 0) + 10 * held + 3 * exposed + faces.get(tile.kind);
      if (score > high) { best = tile; high = score; }
    }
    return best.id;
  }

  function shuffle(s) {
    if (s.status !== 'playing' || new Set(s.tiles.map(t => t.kind)).size < 2) return false;
    const pool = new Map();
    for (const t of s.tiles) pool.set(t.kind, (pool.get(t.kind) || 0) + 1);
    const held = new Map();
    for (const k of s.tray) held.set(k, (held.get(k) || 0) + 1);
    const first = [], groups = [];
    // 已有对子先归队。有六种单张占位时，任何重排都无法立即消除。
    for (const [k, count] of [...held].sort((a, b) => b[1] - a[1])) {
      const need = 3 - count;
      if ((pool.get(k) || 0) < need) return false;
      pool.set(k, pool.get(k) - need);
      for (let i = 0; i < need; i++) first.push(k);
    }
    for (const [k, count] of pool) {
      if (count % 3) return false;
      for (let i = 0; i < count; i += 3) groups.push(k);
    }
    const next = (s._mix || 0) + 1;
    const rand = randomSource(s.seed ^ Math.imul(next, 0x85ebca6b) ^ s.tiles.length);
    for (let i = 0; i < 12; i++) {
      const path = route(s.tiles, rand);
      const symbols = first.concat(weave(mix(groups.slice(), rand), s.level || 0, rand));
      if (!path.some((t, j) => t.kind !== symbols[j])) {
        // 末局可能只剩一条揭牌路线。交换相邻的不同图案，保留可走通的排列。
        let changed = false;
        for (let j = 1; j < symbols.length; j++) {
          if (symbols[j - 1] === symbols[j]) continue;
          [symbols[j - 1], symbols[j]] = [symbols[j], symbols[j - 1]];
          if (fits(symbols.map(kind => ({kind})), s.tray)) {
            changed = true;
            break;
          }
          [symbols[j - 1], symbols[j]] = [symbols[j], symbols[j - 1]];
        }
        if (!changed) continue;
      }
      if (!fits(symbols.map(kind => ({kind})), s.tray)) return false;
      path.forEach((t, j) => { t.kind = symbols[j]; });
      s._route = path.map(t => t.id);
      s._mix = next;
      return true;
    }
    return false;
  }

  return {create, available, pick, hint, shuffle, solution};
});
