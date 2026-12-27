const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "标题：纸桥承重实验\n封面：桥面近景\n开场：摆上砝码\n证据：实拍全程\n字幕：已校对\n预览：待补\n授权：待补";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("待核对 · 2"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(result[1][0].endsWith('5'));
