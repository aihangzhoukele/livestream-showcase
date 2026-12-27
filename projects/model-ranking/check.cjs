const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "样本甲 | 88\n样本乙 | 88\n样本丙 | 70";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("18.00 分"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.match(result[0][1], /^1　样本甲.*\n1　样本乙.*\n3　样本丙/);
