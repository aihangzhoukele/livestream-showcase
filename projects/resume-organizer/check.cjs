const assert = require('node:assert/strict');
const organize = require('./rule.js');
const sample = "活动策划\n组织 3 次读书会\n待补 参与反馈";
const result = organize(sample);
assert.deepEqual(organize('  \n '), []);
assert.ok(result.flat().join('\n').includes("组织 3 次"));
assert.deepEqual(organize(sample.replaceAll('\n', '\r\n')), result);
assert.ok(!result[1][1].includes('待补'));
