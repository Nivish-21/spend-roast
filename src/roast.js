// A month of rows in, one roast out. The model gets a few tries; if none passes the check, the idea itself, filled
// with this person's own figures, is said as it stands. So there is always a roast, and it is always true.
import { findFacts, findCap, tag } from './facts.js';
import { IDEAS, draft, close, fill, needed } from './writer.js';
import { check } from './check.js';
import { lastFullMonth } from './month.js';

const TRIES = 3;
const WAIT_MS = 10_000; // after this the joke is said as it was written, and nobody waits longer
const LEADS = 5; // how many of the strongest facts are in the draw

// A joke about a SIP is only for someone whose statement says SIP.
const canFill = (idea, slots) => [...Object.values(idea).join(' ').matchAll(/\{(\w+)\}/g)].every(([, k]) => k in slots);

/** Every joke this month can carry, strongest facts first. Who only confessed has no statement to be teased about. */
export function choices(facts, language) {
  return facts.flatMap((f) => (IDEAS[language][f.id] ?? []).map((idea, k) => ({ id: `${f.id}-${k}`, fact: f, idea })).filter(({ idea }) => canFill(idea, f.slots) && !(f.confessed && /statement/i.test(Object.values(idea).join(' ')))));
}

function draw(facts, language, seen, random) {
  const all = choices(facts.slice(0, LEADS), language);
  const fresh = all.filter((c) => !seen.includes(c.id));
  const rest = choices(facts, language).filter((c) => !seen.includes(c.id));
  const from = fresh.length ? fresh : rest.length ? rest : all;
  return from[Math.floor(random() * from.length)];
}

/** { good }: the first draft that passed the check, as soon as there is one. Otherwise { reason }: 'refused' when Sarvam
 *  answered and nothing could be used, 'silent' when it was asked and no answer came: too slow, refused or out of reach, 'unasked' when nothing was sent. */
function firstGood(drafts, waitMs) {
  let clock;
  let answered = false;
  const sorry = () => ({ reason: answered ? 'refused' : 'silent' });
  const late = new Promise((yes) => { clock = setTimeout(() => yes(sorry()), waitMs); });
  const good = Promise.any(drafts.map(async (d) => { const r = await d; answered = true; if (!r || r.why.length) throw new Error('not used'); return r; }))
    .then((r) => ({ good: r }), (e) => (e.errors.every((x) => x?.unsent) ? { reason: 'unasked' } : sorry()));
  return Promise.race([good, late]).finally(() => clearTimeout(clock));
}

function asWritten(fact, idea, cap, language) {
  const its = Object.fromEntries(['joke', 'worry', 'cap'].map((k) => [k, fill(idea[k], fact.slots)]));
  const lines = its.joke.split(/(?<=[.!?।]["']?)\s+/);
  return { lines, ...close(cap, language, its), idea: its };
}

/** A joke with this person's figures in it, and its own endings. */
export const ideaOf = ({ fact, idea }, cap, language) => asWritten(fact, idea, cap, language).idea;

// What the screen shows beside the words: the payments that prove them, and the sums behind the cap. main: the very
// payment the joke names, by its price or its hour, when it is about one and not about all of them. given: all that
// Sarvam's writer is told about this person, word for word.
function around(rows, id, fact, cap, lines, joke) {
  const said = lines.join(' ').replace(/,/g, '').match(/₹\d+|\d+:\d+/g) ?? [];
  const clock = (t) => t && `${Number(t.slice(0, 2)) % 12 || 12}${t.slice(2)}`;
  const tagged = tag(rows);
  const shown = (proof) => tagged.filter((r) => proof.includes(r.i)).map((({ date, time, payee, shop, amount }) => ({ date, time, payee: shop ?? payee, amount })));
  const proof = tagged.filter((r) => fact.proof.includes(r.i)).map(({ date, time, payee, shop, amount }) => ({ date, time, payee: shop ?? payee, amount, main: said.includes(`₹${Math.floor(amount / 100)}`) || said.includes(clock(time)) }));
  return { id, month: rows[0].date.slice(0, 7), payments: rows.length, rows: proof, given: { facts: needed(fact, joke), joke },  habit: cap.name, spent: cap.spent, limit: cap.cap, saves: cap.saves, yearly: cap.yearly, capRows: shown(cap.proof) };
}

/** A roast written earlier for one of the invented people, with its proof worked out again from their month and its words
 *  checked again. Throws if it is no longer true of them. */
export function again(all, { id, language, lines, worry, cap: limit, by }) {
  const rows = lastFullMonth(all);
  const cap = findCap(rows);
  const choice = choices(findFacts(rows), language).find((c) => c.id === id);
  if (!choice) throw new Error(`no fact for the kept roast ${id} (${language})`);
  const { idea } = asWritten(choice.fact, choice.idea, cap, language);
  const why = check({ lines, worry, cap: limit }, [choice.fact], cap, language, idea);
  if (why.length) throw new Error(`the kept roast ${id} (${language}) fails the check: ${why.join('; ')}`);
  return { ...around(rows, id, choice.fact, cap, lines, idea.joke), lines, worry, cap: limit, by };
}

/** { id, lines, worry, cap, rows, by } or null when the month is too clean to roast. */
export async function roast(all, language, options) {
  const rows = lastFullMonth(all); // three months in one file are not "this month"
  const cap = findCap(rows);
  const told = await tell(findFacts(rows), cap, language, options);
  if (!told) return null;
  const { id, fact, joke, ...said } = told;
  return { ...around(rows, id, fact, cap, said.lines, joke), ...said };
}

/** The words alone, for facts from anywhere: { id, fact, joke, lines, worry, cap, by } or null when there is nothing to say. */
export async function tell(facts, cap, language, { seen = [], random = Math.random, write = draft, onFault = report, waitMs = WAIT_MS } = {}) {
  if (!facts.length || !cap) return null;
  const passed = [...seen];
  for (let left = choices(facts, language).length; left > 0; left--) {
    const { id, fact, idea } = draw(facts, language, passed, random);
    const plain = asWritten(fact, idea, cap, language);
    if (check(plain, [fact], cap, language, plain.idea).length) {
      onFault(id, language);
      passed.push(id);
      continue; // this joke does not fit this person; there are others
    }
    const { good, reason } = await firstGood(Array.from({ length: TRIES }, () => write({ facts: [fact], cap, language, idea, temperature: 0.5 })), waitMs);
    const { lines, worry, cap: limit } = good ?? plain;
    return { id, fact, joke: plain.idea.joke, lines, worry, cap: limit, by: good ? 'sarvam-105b' : 'idea', ...(reason && { reason }) };
  }
  return null;
}

// Only the joke's own name goes to the log, never a word of the person's.
const report = (id, language) => console.error(`idea ${id} (${language}) did not pass its own check`);
