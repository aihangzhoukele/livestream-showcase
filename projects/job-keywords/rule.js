'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const [criteria, ...notes] = lines;
  const items = Array.from(new Set(criteria.split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)));
  if (!items.length) return [['请填写要求', '使用顿号或逗号分隔。']];
  const report = [['岗位关键词', items.join('、')]];
  for (const [index, note] of notes.entries()) {
    const present = [];
    const missing = [];
    for (const item of items) {
      const matched = note.toLowerCase().includes(item.toLowerCase());
      (matched ? present : missing).push(item);
    }
    const prompt = missing[0] || present[0];
    report.push(['材料 ' + (index + 1), [
      note, '提及　' + (present.join('、') || '暂无'),
      '待核　' + (missing.join('、') || '无'),
      `可追问　能否举一个涉及“${prompt}”的具体例子？`
    ].join('\n')]);
  }
  return report;
}
if (typeof module === 'object' && module.exports) module.exports = organize;
