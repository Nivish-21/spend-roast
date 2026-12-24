import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readCsv } from '../src/csv.js';
import { findFacts, findCap } from '../src/facts.js';
import { SHOP_NAMES } from '../src/shops.js';
import { roast, choices } from '../src/roast.js';

const people = Object.fromEntries(['kabir', 'divya', 'imran'].map((p) => [p, readCsv(fs.readFileSync(new URL(`../samples/${p}.csv`, import.meta.url), 'utf8'))]));
const loud = (id, language) => { throw new Error(`our own idea ${id} ${language} fails our own check`); };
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
      const r = await roast(rows, language, { seen, write: broken, onFault: loud }); // throws if one of our own ideas fails the check
      assert.equal(r.id, all[i].id);
      assert.ok(r.rows.length);
      made++;
    }
  }
  assert.ok(made > 100, `${made} roasts`);
});

test('a draft that fails the check is never used', async () => {
  const r = await roast(people.kabir, 'hinglish', { write: async () => ({ lines: ['झूठ'], worry: '', cap: '', why: ['a lie'] }) });
  assert.equal(r.by, 'idea');
});

test('hospital, medicine and EMI money never makes a salary roast', async () => {
  const row = (d, payee, rs, dir = 'out') => ({ date: `2026-11-0${d}`, time: null, payee, amount: rs * 100, dir });
  const month = [row(1, 'SALARY ACME', 50000, 'in'), row(2, 'City Hospital', 24000), row(5, 'Bajaj Finance EMI', 9000), row(6, 'Apollo Pharmacy', 2500), ...Array.from({ length: 8 }, (_, i) => row(i + 1, 'Swiggy', 1150))];
  assert.ok(!findFacts(month).some((f) => f.id === 'salary'));
});

test('a clean month is told so', async () => {
  assert.equal(await roast([], 'tamil'), null);
});

test('the three people have different habits to cap', () => {
  assert.deepEqual(Object.values(people).map((r) => findCap(r).cat), ['food', 'shopping', 'quick']);
});

test('random months from a long list of real shop names always end in a roast', async () => {
  const names = ['Swiggy', 'Zomato', 'Burger King', 'Pizza Hut', 'Behrouz Biryani', 'Wow Momo', 'Bhai Bhai Hotel', 'KFC', '99 Tea Stall', '37 Juice Corner', 'EatClub', 'Ola Cabs', 'Amazon', 'Flipkart', 'Nykaa', 'Prime Video', 'Third Wave Coffee', 'Hotel 37', 'A2B Sweets', 'Star 9 Bakery', '99 Pancakes Cafe', 'Amma Mess', 'Sai Ram Sweets', '7 Eleven Store', 'Blinkit', 'Zepto', 'Swiggy Instamart', 'Uber', 'Rapido', 'Starbucks', 'Myntra', 'Zara Retail', 'Netflix', 'Spotify', 'Hotstar', 'Groww SIP', 'Fat Belly Kitchen', 'Sunday Bakery', "Domino's Pizza", 'Night Owl Cafe', 'Cult.fit', 'Apollo Pharmacy', 'City Hospital', 'Bajaj Finance EMI', 'Suresh'];
  let n = 7;
  const random = () => (n = (n * 48271) % 2147483647) / 2147483647; // the same months every run
  let made = 0;
  for (let k = 0; k < 400; k++) {
    const some = names.filter(() => random() < 0.4);
    const rows = Array.from({ length: 20 + Math.floor(random() * 80) }, () => ({ date: `2026-11-${String(1 + Math.floor(random() * 30)).padStart(2, '0')}`, time: random() < 0.8 ? `${String(Math.floor(random() * 24)).padStart(2, '0')}:${String(Math.floor(random() * 60)).padStart(2, '0')}` : null, payee: some[Math.floor(random() * some.length)] ?? 'Swiggy', amount: 100 * (20 + Math.floor(random() * 1500)), dir: 'out' }));
    const r = await roast(rows, k % 2 ? 'tamil' : 'hinglish', { random, write: broken, onFault: loud });
    if (!r) continue;
    made++;
    assert.ok(!r.rows.some((x) => /Apollo|Hospital|Bajaj|Suresh/.test(x.payee)), 'an off-limits row was shown as proof');
  }
  assert.ok(made > 300, `${made} roasts`);
});

test('an idea that cannot be used is passed over, and its name is all that is logged', async () => {
  const faults = [];
  const rows = people.kabir.map((r) => (/Tea Stall/.test(r.payee) ? { ...r, payee: 'क्ष Tea Stall' } : r));
  for (let k = 0; k < 30; k++) assert.ok(await roast(rows, 'tamil', { write: broken, onFault: (id) => faults.push(id) }));
  assert.ok(faults.every((id) => /^[a-z]+-\d$/.test(id)));
});

test('ten days at every shop on the list, and at places with no name: every joke is whole', async () => {
  const places = [...SHOP_NAMES.map((s) => s.shop), 'Swiggy Dineout', 'Zomato Dining', 'Zomato Pay', 'Anna Tea Stall', 'Punnullil Bakery'];
  for (const shop of places) {
    const rows = Array.from({ length: 20 }, (_, i) => ({ date: `2026-11-${String((i % 10) + 1).padStart(2, '0')}`, time: '01:15', payee: shop, amount: 25000 + i * 100, dir: 'out' }));
    for (const language of ['hinglish', 'tamil']) for (const c of choices(findFacts(rows), language)) {
      const seen = choices(findFacts(rows), language).map((x) => x.id).filter((id) => id !== c.id);
      const got = await roast(rows, language, { seen, write: broken, onFault: loud });
      if (got) assert.doesNotMatch([...got.lines, got.worry, got.cap].join(' '), /\bnull\b|undefined|NaN|[{}]/, shop);
    }
  }
});

test('one good draft is enough, and a writer that never answers is not waited for', async () => {
  const { lines, worry, cap } = await roast(people.kabir, 'hinglish', { write: broken, random: () => 0 });
  let k = 0;
  const started = Date.now();
  const r = await roast(people.kabir, 'hinglish', { random: () => 0, write: () => (k++ ? new Promise(() => {}) : Promise.resolve({ lines, worry, cap, why: [] })) });
  assert.equal(r.by, 'sarvam-105b');
  assert.equal((await roast(people.kabir, 'hinglish', { write: () => new Promise(() => {}), waitMs: 30 })).by, 'idea');
  assert.ok(Date.now() - started < 1000);
});
