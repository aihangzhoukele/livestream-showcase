'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const fields = new Map();
  for (const line of lines) {
    const entry = line.match(/^([^:：\s]+)[:：\s]+(.*)$/);
    if (entry) fields.set(entry[1], entry[2].trim());
  }
  const incomplete = [];
  const ready = [];
  for (const item of ['标题','封面','开场','证据','字幕','预览','授权']) {
    const value = fields.get(item);
    if (!value || /^(无|未|待|缺|尚未|未知|不明)/.test(value)) {
      incomplete.push(item + ' · ' + (value || '未填写'));
    } else ready.push(item + ' · ' + value);
  }
  return [[`待核对 · ${incomplete.length}`, incomplete.join('\n') || '请再看一遍成片'],
          [`有记录 · ${ready.length}`, ready.join('\n') || '暂无材料']];
}
if (typeof module === 'object' && module.exports) module.exports = organize;
