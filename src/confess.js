// A roast without a statement: what a visitor taps becomes the same kind of facts a statement gives, so the writer, the check
// and the closing sums are the same. There are no payments behind it, and the page says so.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { capFor } from './facts.js';
import { choices, ideaOf } from './roast.js';
import { needed, close } from './writer.js';
import { check } from './check.js';

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
const n = (value, unit) => ({ value, unit });

/** c: from confession() in public/questions.js. The same bars as for a statement: a habit too small for one is too small here. */
export function factsOf(c) {
  const total = c.count * c.price;
  const facts = [];
  const add = (id, sting, say, numbers, slots, extra = {}) => facts.push({ id, sting, say, numbers, slots, shops: [], days: [], proof: [], confessed: true, ...extra });
  if (c.clock) add('late', 10, [`The latest order was placed at ${c.clock}, from ${c.shop}.`], [n(c.clock.split(' ')[0], 'clock')], { shop: c.shop, clock: c.clock }, { shops: [c.shop], night: true });
  if (c.saved && total >= 5 * c.saved) add('saving', 9, [`Put ${inr(c.saved)} into an investment.`, `Spent ${inr(total)} on ordering food.`], [n(c.saved, 'rupees'), n(total, 'rupees')], { saved: inr(c.saved), food: inr(total) }, { saving: true });
  if (c.burst) add('burst', 9, [`On one day, placed ${c.burst} separate quick-delivery orders.`], [n(c.burst, 'orders')], { burst: c.burst });
  else if (c.cat === 'quick') add('burst', 7, [`Placed ${c.count} quick-delivery orders.`], [n(c.count, 'orders')], { burst: c.count }); // true of a month of them as well
  if (c.back && total > 100 * c.back) add('cashback', 8, [`Earned ${inr(c.back)} cashback all month.`, `Spent ${inr(total)} on things they did not need.`], [n(c.back, 'rupees'), n(total, 'rupees')], { back: inr(c.back), fun: inr(total) });
  // The courier who knows their name is for six parcels or more, the empty account for anyone who spends this much.
  const often = c.count >= 6;
  if (c.cat === 'shopping' && (often || total >= 5000)) add('shopping', 8, [`Placed ${c.count} online shopping orders.`, `Online shopping cost ${inr(total)}.`], [n(c.count, 'orders'), n(total, 'rupees')], { ...(often && { orders: c.count }), total: inr(total) });
  if (c.subs) add('subs', 7, [`Paid for ${c.subs} subscriptions this month.`], [n(c.subs, 'subscriptions')], { subs: c.subs });
  if (c.cat === 'cab') add('cabs', 6, [`Took ${c.count} cab or bike rides.`, ...(c.least ? [`The cheapest ride was ${inr(c.least)}.`] : [])], [n(c.count, 'rides'), ...(c.least ? [n(c.least, 'rupees')] : [])], { rides: c.count, ...(c.least && { least: inr(c.least) }) });
  if (c.cat === 'food') add('food', 6, [`Placed ${c.count} food orders.`, `Food orders cost ${inr(total)}.`], [n(c.count, 'orders'), n(total, 'rupees')], { orders: c.count });
  return { facts, cap: capFor(c.cat, total * 100) };
}

/** The weakness they named comes first. Their subscriptions are for when every joke about it was heard, or there is none. */
export function leading(facts, language, seen) {
  const main = facts.filter((f) => f.id !== 'subs');
  return choices(main, language).some((c) => !seen.includes(c.id)) ? main : facts;
}

const IST_MS = 5.5 * 3600e3;

/** What the page shows beside the words: what was tapped, and the sum behind the cap. */
export function around(c, cap, { id, fact, joke }, now = Date.now()) {
  return {
    id, confessed: { said: c.said, count: c.count, price: c.price }, month: new Date(now + IST_MS).toISOString().slice(0, 7), rows: [], capRows: [],
    given: { facts: needed(fact, joke), joke }, habit: cap.name, spent: cap.spent, limit: cap.cap, saves: cap.saves, yearly: cap.yearly,
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Whether a roast that was spoken before is true, word for word, of this confession as well. Returns what around() needs, or null.
 *  The check compares figures, and two habits can cost the same. So the closing lines have to be the ones about this habit, and
 *  a kept roast has to stand on the very same facts: nine in a day is not nine in a month. */
export function fits({ id, language, lines, worry, cap: limit, facts: stoodOn }, facts, cap) {
  const choice = choices(facts, language).find((x) => x.id === id);
  if (!choice) return null;
  const idea = ideaOf(choice, cap, language);
  if (!same({ worry, cap: limit }, close(cap, language, idea))) return null;
  if (stoodOn && !same(stoodOn, needed(choice.fact, idea.joke))) return null;
  return check({ lines, worry, cap: limit }, [choice.fact], cap, language, idea).length ? null : { id, fact: choice.fact, joke: idea.joke };
}

/** Roasts spoken for a confession, kept for the next person with the same habit, so each is paid for once. Nothing in
 *  them says who confessed. The money limit bounds how many there can be. */
export function shelf(dir) {
  const read = (f) => { try { const { sound, ...r } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); return { ...r, sound: Buffer.from(sound, 'base64') }; } catch { return null; } };
  const all = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => f.endsWith('.json')).map(read).filter(Boolean);
  return {
    all,
    add({ id, language, speaker, lines, worry, cap, by, facts, sound }) {
      const r = { id, language, speaker, lines, worry, cap, by, facts };
      all.push({ ...r, sound });
      const name = crypto.createHash('sha256').update(JSON.stringify(r)).digest('hex').slice(0, 20);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${name}.part`), JSON.stringify({ ...r, sound: sound.toString('base64') }));
      fs.renameSync(path.join(dir, `${name}.part`), path.join(dir, `${name}.json`)); // never half a file
    },
  };
}
