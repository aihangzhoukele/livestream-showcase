'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const scores = [];
  for (const row of new Set(lines)) {
    const [name, mark, extra] = row.split(/[|｜\t]/).map(part => part.trim());
    if (extra === undefined && name && mark && Number.isFinite(Number(mark))) {
      scores.push({ name, value: Number(mark) });
    }
  }
  if (!scores.length) return [['格式提示', '每行输入名称、竖线和分数。']];
  scores.sort((left, right) => right.value - left.value);
  const positions = new Map();
  const listing = scores.map(({name, value}, index) => {
    if (!positions.has(value)) positions.set(value, index + 1);
    return [positions.get(value), name, value].join('　');
  });
  const spread = scores[0].value - scores.at(-1).value;
  return [['同口径排名', listing.join('\n')], ['最大分差', spread.toFixed(2) + ' 分'],
          ['计入数量', `${scores.length} 条。重复行和无效行已略过。`]];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
