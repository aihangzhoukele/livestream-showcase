const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "排版、校对\n负责展览手册排版\n整理活动清单";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("待核　校对"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(!result[1][1].includes('待核　排版'));
