'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const [title, ...paragraphs] = lines;
  const text = paragraphs.join('\n\n');
  const preview = Array.from(paragraphs.join('')).slice(0, 85).join('');
  return [['文章题目', title], ['摘要草稿', preview || '请补充正文'],
          ['正文草稿', text || '暂无段落']];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
