'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const found = [];
  const missing = [];
  const seen = new Set();
  for (const entry of lines) {
    if (seen.has(entry)) continue;
    seen.add(entry);
    const destination = /https?:\/\/\S+/i.test(entry) ? found : missing;
    destination.push(entry);
  }
  return [
    ['附有链接', found.join('\n') || '暂无链接'],
    ['来源待补', missing.join('\n') || '暂无缺项'],
    ['合并结果', `已移除 ${lines.length - seen.size} 条重复文本，保留 ${seen.size} 条。`]
  ];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
