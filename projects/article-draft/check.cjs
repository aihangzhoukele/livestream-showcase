const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "一周观察手记\n第一天，窗边的豆苗刚刚发芽。\n第七天，两片新叶展开了。";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("第一天，窗边"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(result[1][1].length <= 85);
