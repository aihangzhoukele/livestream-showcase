'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const [role, ...records] = lines;
  const complete = [], incomplete = [];
  for (const record of records) {
    (/待补|待办|缺少/.test(record) ? incomplete : complete).push(record);
  }
  const metrics = complete.filter(record => /[0-9]/.test(record));
  return [['方向', role], ['经历草稿', complete.join('\n') || '请补充经历'],
          ['数字线索', metrics.join('\n') || '暂无数字线索'],
          ['待补清单', incomplete.join('\n') || '暂无待补项目']];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
