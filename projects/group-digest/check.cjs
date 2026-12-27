const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "决定周五彩排\n道具组负责检查灯光\n场地延期\n场地延期";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("风险与待确认 · 1"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(result[2][1] === '场地延期');
