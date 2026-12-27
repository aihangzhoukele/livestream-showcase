const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "一张纸也能搭桥\n把纸折成波浪形\n比较两次承重";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("第 3 页"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(result[1][0].endsWith('2'));
