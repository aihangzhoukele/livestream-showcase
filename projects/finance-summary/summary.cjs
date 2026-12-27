'use strict';
// AI杭州可乐 · 内存中的收支汇总。日期统一使用 YYYY-MM-DD。
function validDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(text + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text;
}
function extent(rows) {
  const dates = rows.map(row => row.date).filter(validDate).sort();
  return { start: dates[0] || '', end: dates.at(-1) || '' };
}
function summarize(rows, options = {}) {
  const bounds = extent(rows);
  const {start = bounds.start, end = bounds.end, department} = options;
  for (const date of [start, end]) {
    if (date !== '' && !validDate(date)) throw new RangeError('请使用有效的年月日');
  }
  let credits = 0;
  let debits = 0;
  let count = 0;
  for (const row of rows) {
    if (!validDate(row.date) || row.date < start || row.date > end) continue;
    if (department && row.department !== department) continue;
    if (!Number.isFinite(row.amount) || row.amount <= 0) continue;
    const cents = Math.round(row.amount * 100);
    if (!Number.isSafeInteger(cents)) throw new RangeError('单笔金额超出范围');
    if (row.type === 'income') credits += cents;
    else if (row.type === 'expense') debits += cents;
    else continue;
    if (![credits, debits].every(Number.isSafeInteger)) throw new RangeError('汇总金额超出范围');
    count += 1;
  }
  return { count, income: credits / 100, expense: debits / 100, net: (credits - debits) / 100 };
}
module.exports = {extent, summarize};
