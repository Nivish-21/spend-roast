import test from 'node:test';
import assert from 'node:assert/strict';
import { trail } from '../public/trail.js';

/** A browser's history as far as one page can see it. -1 is outside the site. */
function browser() {
  const steps = [null];
  let at = 0;
  let heard;
  const go = (n) => { at = Math.min(at + n, steps.length - 1); if (at >= 0) heard(); };
  return {
    addEventListener: (_, f) => { heard = f; },
    history: { get state() { return steps[at]; }, pushState(s) { steps.splice(at + 1); steps.push(s); at++; }, back: () => go(-1) },
    back: () => go(-1), forward: () => go(1), inside: () => at >= 0,
  };
}
const open = () => {
  const b = browser();
  const seen = [];
  return { b, seen, t: trail(b, { front: () => seen.push('front'), again: () => seen.push('again') }) };
};

test('Back from a roast stops at the front page, Forward returns to the roast, and a second Back leaves', () => {
  const { b, seen, t } = open();
  for (let i = 0; i < 5; i++) t.leave(); // reading, writing, the roast, its end, another one
  b.back();
  assert.deepEqual([seen, b.inside()], [['front'], true]);
  b.forward();
  b.back();
  assert.deepEqual(seen, ['front', 'again', 'front']);
  b.back();
  assert.equal(b.inside(), false);
});

test('going home by the button uses the step up, so Back is never pressed for nothing', () => {
  const { b, seen, t } = open();
  t.leave();
  t.home();
  assert.deepEqual(seen, ['front']);
  t.home(); // already there
  assert.equal(b.inside(), true);
  b.back();
  assert.equal(b.inside(), false);
});
