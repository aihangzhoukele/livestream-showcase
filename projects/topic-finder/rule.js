'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const eligible = [];
  for (const row of new Set(lines)) {
    const [title, ...values] = row.split(/[|｜\t]/).map(v => v.trim());
    if (!title || values.length !== 4 || values.some(v => !v || !Number.isFinite(+v) || +v < 0)) continue;
    const [fans, likes, baseline, days] = values.map(Number);
    if (fans > 30000 || days > 3 || baseline === 0) continue;
    eligible.push({title, ratio: likes / baseline});
  }
  eligible.sort((a, b) => b.ratio - a.ratio);
  const rows = eligible.slice(0, 3).map((entry, i) =>
    `${i + 1}. ${entry.title} · ${entry.ratio.toFixed(1)} 倍常态赞`);
  return [['优先回看', rows.join('\n') || '无符合条件的样本'],
          ['有效样本', `${eligible.length} 条入围。确认基准点赞量与样本口径一致。`]];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
