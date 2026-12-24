import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readCsv } from '../src/csv.js';
import { findFacts, findCap, tag } from '../src/facts.js';
import { shopOf } from '../src/shops.js';

const rows = readCsv(fs.readFileSync(new URL('../samples/kabir.csv', import.meta.url), 'utf8'));
const row = (date, payee, rupees, time = null, dir = 'out') => ({ date, time, payee, amount: rupees * 100, dir });
const day = (n) => `2026-11-${String(n).padStart(2, '0')}`;

test('the invented month adds up to the rupee', () => {
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    assert.equal(rows[i - 1].balance + (r.dir === 'in' ? r.amount : -r.amount), r.balance, `row ${i + 1}`);
  }
});

test('each fact says what a separate count of the file says', () => {
  const said = Object.fromEntries(findFacts(rows).map((f) => [f.id, f.numbers.map((x) => x.value)]));
  // Counted with awk from the CSV on 25 Dec 2026, not with this code.
  assert.deepEqual(said.food, [34, 16331]);
  assert.deepEqual(said.late, [15, 6196, '3:07', '12:00']);
  assert.deepEqual(said.regular, [23, 915]);
  assert.deepEqual(said.small, [33, 100, 1555]);
  assert.deepEqual(said.cashback, [11, 35000]);
  assert.deepEqual(said.burst, [5, 38]);
  assert.deepEqual(said.saving, [500, 16331]);
});

test('a statement without times can never prove a late night', () => {
  const ids = findFacts(rows.map((r) => ({ ...r, time: null }))).map((f) => f.id);
  assert.ok(!ids.includes('late'));
  assert.ok(ids.includes('food'));
});

test('nothing protected, and no named person, ever reaches a fact', () => {
  const off = ['Amazon Pay Later', 'Flipkart Pay Later', 'Ola Money Postpaid', 'City Drug Store', 'Dawa Store', 'MediMart Stores', 'Coffin Shop', 'Antim Yatra Stores', 'Annadanam Food Fund', 'Playschool Canteen', 'Jan Aushadhi Store', 'Optical Store', 'Unknown General Stores', 'Apollo Pharmacy', 'City Hospital', 'Bajaj Finance EMI', 'Temple Donation', 'St Marys School Fees', 'Suresh', 'Lakshmi', 'Dr Mehta', 'Dr. Rao Clinic', 'LIC Premium', 'Dream11'];
  for (const p of off) assert.ok(['protected', 'person'].includes(shopOf(p).cat), p);
  const month = off.flatMap((p) => Array.from({ length: 20 }, (_, i) => row(day(i + 1), p, 900, '01:30')));
  assert.deepEqual(findFacts(month), []);
  assert.equal(findCap(month), null);
});

test('one big purchase does not become a habit, a yearly figure or a cap', () => {
  const month = [...Array.from({ length: 6 }, (_, i) => row(day(i + 1), 'Amazon', 300)), row(day(9), 'Amazon', 24000), ...Array.from({ length: 7 }, (_, i) => row(day(i + 12), 'Swiggy', 400))];
  assert.ok(!findFacts(month).some((f) => f.id === 'shopping'));
  assert.equal(findCap(month).cat, 'food');
});

test('a clean month gives no facts rather than invented ones', () => {
  assert.deepEqual(findFacts([row(day(1), 'Swiggy', 300), row(day(9), 'Uber', 120), row(day(20), 'Netflix', 199)]), []);
  assert.deepEqual(findFacts([]), []);
  assert.equal(findCap([]), null);
});

test('every fact points at real rows and the cap is under what they spent', () => {
  const tagged = tag(rows);
  for (const f of findFacts(rows)) for (const i of f.proof) assert.ok(tagged[i], f.id);
  const cap = findCap(rows);
  assert.equal(cap.cap, 8100);
  assert.equal(cap.yearly, 195000);
  assert.ok(cap.yearly <= cap.spent * 12, '"more than" stays true');
});
