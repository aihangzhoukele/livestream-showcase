const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "北区图书馆延时开放 https://example.org/library\n展览开放时间待确认\n北区图书馆延时开放 https://example.org/library";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("1 条重复文本"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(!result[1][1].includes('https'));
