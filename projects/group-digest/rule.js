'use strict';
// AI杭州可乐
function organize(input) {
  const lines = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const groups = [
    ['进度与决定', /完成|通过|确定|决定|结论|确认|定了/],
    ['待办', /跟进|需要|安排|负责|请|待办|提交|我来|交付/],
    ['风险与待确认', /卡住|风险|延期|延迟|待定|未到|阻塞|失败|缺少|异常|没到/],
    ['其他', /./]
  ];
  const buckets = groups.map(() => []);
  for (const entry of new Set(lines)) {
    const target = [2, 1, 0, 3].find(index => groups[index][1].test(entry));
    buckets[target].push(entry);
  }
  return groups.map(([label], i) => [
    label + ' · ' + buckets[i].length, buckets[i].join('\n') || '暂无'
  ]);
}
if (typeof module === 'object' && module.exports) module.exports = organize;
