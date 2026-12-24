import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readCsv } from '../src/csv.js';
import { findFacts, findCap } from '../src/facts.js';
import { roast, choices } from '../src/roast.js';

const people = Object.fromEntries(['kabir', 'divya', 'imran'].map((p) => [p, readCsv(fs.readFileSync(new URL(`../samples/${p}.csv`, import.meta.url), 'utf8'))]));
const broken = async () => { throw new Error('Sarvam is down'); };

test('all three invented months add up', () => {
  for (const [p, rows] of Object.entries(people)) for (let i = 1; i < rows.length; i++) assert.equal(rows[i - 1].balance + (rows[i].dir === 'in' ? 1 : -1) * rows[i].amount, rows[i].balance, `${p} ${i}`);
});

test('with the writer down, every idea still makes a true roast, for every person, in both languages', async () => {
  let made = 0;
  for (const rows of Object.values(people)) for (const language of ['hinglish', 'tamil']) {
    const all = choices(findFacts(rows), language);
    for (let i = 0; i < all.length; i++) {
      const seen = all.filter((_, k) => k !== i).map((c) => c.id);
      const r = await roast(rows, language, { seen, write: broken }); // throws if one of our own ideas fails the check
      assert.equal(r.id, all[i].id);
      assert.ok(r.rows.length);
      made++;
    }
  }
  assert.ok(made > 120, `${made} roasts`);
});

test('a draft that fails the check is never used', async () => {
  const r = await roast(people.kabir, 'hinglish', { write: async () => ({ lines: ['झूठ'], worry: '', cap: '', why: ['a lie'] }) });
  assert.equal(r.by, 'idea');
});

test('a clean month is told so', async () => {
  assert.equal(await roast([], 'tamil'), null);
});

test('the three people have different habits to cap', () => {
  assert.deepEqual(Object.values(people).map((r) => findCap(r).cat), ['food', 'shopping', 'quick']);
});
