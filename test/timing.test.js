import test from 'node:test';
import assert from 'node:assert/strict';
import { pauses, timeWords, weight, figure } from '../public/timing.js';
import { around } from '../public/picture.js';

const RATE = 8000;
/** A made-up voice: [[seconds, loud or not], ...]. */
const sound = (parts) => Float32Array.from(parts.flatMap(([s, on]) => Array.from({ length: Math.round(s * RATE) }, (_, i) => (on ? Math.sin(i / 3) * 0.5 : 0.0005))));

test('each line starts where the voice starts again after its pause', () => {
  const lines = ['Swiggy से 3:07 AM का order।', 'कोई तुझे message नहीं करता।', 'बस, ₹8,100 और नहीं।'];
  const at = timeWords(lines, pauses(sound([[0.1, 0], [2.2, 1], [0.5, 0], [1.4, 1], [0.5, 0], [0.4, 1], [0.2, 0], [1.9, 1], [0.2, 0]]), RATE));
  assert.deepEqual(at.map((l) => l.length), [6, 5, 4]);
  for (const [l, want] of [[0, 0.1], [1, 2.8], [2, 4.7]]) assert.ok(Math.abs(at[l][0].from - want) < 0.05, `line ${l} at ${at[l][0].from}`);
  const all = at.flat();
  for (let i = 1; i < all.length; i++) assert.ok(all[i].from >= all[i - 1].to - 1e-9 && all[i].to > all[i].from);
});

test('silence, no pauses, or a clip that could not be read still give every word a time in order', () => {
  for (const s of [pauses(new Float32Array(RATE), RATE), pauses(new Float32Array(0), RATE), { start: 0, end: 20, found: [] }]) {
    const all = timeWords(['ஒரு order.', '34 orders. போதும்.'], s).flat();
    assert.equal(all.length, 5);
    assert.ok(all.every((w) => Number.isFinite(w.from) && w.to >= w.from));
  }
});

test('a figure read out in full weighs more than a short word', () => {
  assert.ok(weight('₹16,331') > 3 * weight('order'));
  assert.ok(weight('₹1,95,000') > weight('34'));
});

test('the figure the room turns into is the biggest sum, then the hour, then the count, and goes before the next words', () => {
  const of = (lines) => { const words = timeWords(lines, { start: 0, end: 12, found: [] }); return { ...figure(lines, words), words }; };
  assert.equal(of(['₹14 cashback कमाया।', '₹49,346 उड़ाए।']).text, '₹49,346');
  assert.equal(of(['Food ₹16,331-க்கு food.']).text, '₹16,331');
  assert.equal(of(['61 payments.', 'एक चुभी नहीं।']).text, '61 payments');
  assert.equal(of(['Food-ல 34 orders.', 'x']).text, '34 orders');
  assert.equal(of(['34 बार तूने उसी दुकान से मँगाया।', 'x']).text, '34');
  const late = of(['Swiggy से 3:07 AM का order।', 'कोई नहीं।']);
  assert.equal(late.text, '3:07 AM');
  assert.equal(late.from, late.words[0][2].from);
  assert.ok(late.to <= late.words[0][4].from && late.to >= late.words[0][3].to);
  assert.equal(figure(['कुछ नहीं।'], timeWords(['कुछ नहीं।'], { start: 0, end: 2, found: [] })), null);
});

test('the picture reads in the order the voice speaks, with the figure once', () => {
  assert.deepEqual(around(['₹16,331 का खाना।', 'x'], '₹16,331'), [[], ['का खाना।', 'x']]);
  assert.deepEqual(around(['சாப்பாடு ₹16,331.', 'x'], '₹16,331'), [['சாப்பாடு'], ['x']]);
  assert.deepEqual(around(['₹14 cashback कमाया।', '₹49,346 उड़ाए।', 'x'], '₹49,346'), [['₹14 cashback कमाया।'], ['उड़ाए।', 'x']]);
  assert.deepEqual(around(['कुछ नहीं।'], null), [[], ['कुछ नहीं।']]);
});

test('letters that never come are waited for so long and no longer, and a font that fails is no fault', async (t) => {
  const { letters } = await import('../public/picture.js');
  t.after(() => { delete globalThis.document; });
  for (const load of [() => new Promise(() => {}), async () => { throw new Error('no font'); }, () => { throw new Error('no such thing here'); }]) {
    globalThis.document = { fonts: { load } };
    const from = Date.now();
    await letters(['a', 'b'], 'x', 40);
    assert.ok(Date.now() - from < 1000);
  }
});
