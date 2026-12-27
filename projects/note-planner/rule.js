'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const [cover, ...pages] = lines;
  const plan = pages.map((content, index) => `第 ${index + 2} 页　${content}`);
  const numbered = pages.map((content, index) => `${index + 1}. ${content}`);
  return [['封面标题', cover], [`正文页 · ${pages.length}`, plan.join('\n') || '请补充图文页'],
          ['笔记草案', numbered.join('\n') || '暂无正文']];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
