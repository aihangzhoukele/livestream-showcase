const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "折纸小船 | 800 | 90 | 30 | 1\n纸桥挑战 | 900 | 200 | 40 | 2\n过期样本 | 700 | 200 | 10 | 9";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("5.0 倍"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(!result[0][1].includes('过期样本'));
