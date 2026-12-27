const assert = require('node:assert/strict');
const { summarize } = require('./summary.cjs');
const data = [
  {type:'income', date:'2024-01-01', amount:10.24},
  {type:'expense', date:'2024-01-02', amount:2.15},
  {type:'expense', date:'2024-01-03', amount:-1}
];
const report = summarize(data);
assert.equal(report.count, 2);
assert.equal(report.net, 8.09);
assert.equal(summarize([]).count, 0);
assert.equal(summarize(data, {end:'2024-01-01'}).count, 1);

assert.equal(summarize([{date:'2024-02-31',type:'income',amount:10}]).count, 0);
assert.equal(summarize(data, {department:'虚构部门'}).count, 0);
assert.equal(summarize([{...data[0], department:'示例组'}], {department:'示例组'}).income, 10.24);
assert.throws(() => summarize(data,{start:'bad-date'}), RangeError);
