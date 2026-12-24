import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readCsv } from '../src/csv.js';
import { readStatement } from '../src/statement.js';
import { rowsFromScan } from '../src/scan.js';
import { PEOPLE } from '../src/people.js';

const rows = Object.fromEntries(['kabir', 'divya', 'imran'].map((p) => [p, readCsv(fs.readFileSync(new URL(`../samples/${p}.csv`, import.meta.url), 'utf8'))]));
const plain = (r) => [r.date, r.time, r.payee, r.amount, r.dir].join('|');
const table = (...trs) => [{ blocks: [{ reading_order: 1, text: `<table>${trs.map((t) => `<tr>${t.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>` }] }];
const HEAD = ['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance'];

test('the statements drawn for the three invented people read back row for row, hours too', async () => {
  for (const [p, want] of Object.entries(rows)) {
    const got = await readStatement(fs.readFileSync(new URL(`../samples/${p}.pdf`, import.meta.url)));
    assert.deepEqual([got.badPages, got.unread], [[], 0]);
    assert.deepEqual(got.rows.map(plain), want.map(plain), p);
  }
});

test('what Sarvam read off the pictures of the three statements is what they say, to the paisa', () => {
  for (const [p, want] of Object.entries(rows)) assert.deepEqual(PEOPLE[p].rows.map(plain), want.map(plain), p);
});

test('a bank table from a scan is read and proved by its balance', () => {
  const got = rowsFromScan(table(HEAD, ['01/11/26', 'UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-430000000001-PAY', '412.00', '', '8,802.00'], ['02/11/26', 'UPI-BLINKIT-B@YBL-YESB0YBLUPI-430000000002-PAY', '100.00', '', '8,702.00'], ['03/11/26', 'NEFT CR-TEST0000001-SALARY ACME-NOV', '', '50,000.00', '58,702.00']));
  assert.deepEqual(got.rows.map((r) => [r.payee, r.amount, r.dir]), [['SWIGGY', 41200, 'out'], ['BLINKIT', 10000, 'out'], ['NEFT CR-TEST0000001-SALARY ACME-NOV', 5000000, 'in']]);
});

test('a figure the scan got wrong is caught by the balance, left out, and its page is named', () => {
  const got = rowsFromScan(table(HEAD, ['01/11/26', 'UPI-SWIGGY-S@YBL-1', '412.00', '', '8,802.00'], ['02/11/26', 'UPI-ZOMATO-Z@YBL-2', '900.00', '', '8,702.00'], ['03/11/26', 'UPI-UBER-U@YBL-3', '102.00', '', '8,600.00']));
  assert.deepEqual(got.rows.map((r) => r.payee), ['SWIGGY', 'UBER']);
  assert.deepEqual(got.badPages, [1]);
});

test('odd markup is only ever text, and a page with no payments says so', () => {
  const got = rowsFromScan(table(HEAD, ['01/11/26', 'UPI-DOMINO&#39;S PIZZA-<b>x</b><script>alert(1)</script>-1', '412.00', '', '8,802.00']));
  assert.equal(got.rows[0].payee, "DOMINO'S PIZZA");
  for (const pages of [[], [{}], [{ blocks: [] }], [{ blocks: [{ text: 'A letter' }] }], [{ blocks: [{ text: null }] }], [{ blocks: [{ text: '<table><tr><td>&#99999999;' }] }]]) assert.throws(() => rowsFromScan(pages), { code: 'not-a-statement' });
});
