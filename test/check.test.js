import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readCsv } from '../src/csv.js';
import { findFacts, findCap } from '../src/facts.js';
import { check } from '../src/check.js';
import { IDEAS } from '../src/ideas.js';

const rows = readCsv(fs.readFileSync(new URL('../samples/kabir.csv', import.meta.url), 'utf8'));
const facts = Object.fromEntries(findFacts(rows).map((f) => [f.id, f]));
const cap = findCap(rows);
const kept = JSON.parse(fs.readFileSync(new URL('../samples/kabir.roasts.json', import.meta.url), 'utf8'));
const judge = (r, lines = r.lines, more = {}) => check({ ...r, lines, ...more }, [facts[r.fact]], cap, r.language, r.idea);
const get = (language, id) => kept.find((r) => r.language === language && r.id === id);

test('all twenty-four kept roasts pass, twelve in each language', () => {
  for (const l of ['hinglish', 'tamil']) assert.equal(kept.filter((r) => r.language === l).length, 12);
  for (const r of kept) assert.deepEqual(judge(r), [], `${r.language} ${r.id}`);
});

// Each of these was really written by the model on 25 Dec 2026, or is one word away from a line that was.
const lies = [
  ['an invented total', 'saving-1', ['खाने के orders ₹19,000।', 'बचत ₹500।', 'इतना तो लोग tip में छोड़ देते हैं।'], /not in the facts/],
  ['the total as the price of one order', 'late-0', ['Swiggy पे 3:07 AM का order। वो भी ₹6,196 का।', 'सिर्फ़ Swiggy करता है: "your order is on the way".'], /hour beside the total/],
  ['a total pinned on one shop', 'saving-1', ['Zomato से ₹16,331।', 'बचत ₹500।', 'इतना तो लोग tip में छोड़ देते हैं।'], /shop not in the facts/],
  ['the wrong hour', 'late-2', ['Swiggy पे 4:07 AM।', 'भूख map पे rider को zoom करके नहीं देखती।'], /not in the facts/],
  ['the right hour, wrong half of the day', 'late-2', ['Swiggy पे 3:07 PM।', 'भूख map पे rider को zoom करके नहीं देखती।'], /not in the facts/],
  ['the wrong day', 'burst-3', ['सोमवार को 5 orders।', 'उसने बस पूछा, "अब क्या रह गया?"'], /day not in the facts/],
  ['a number as a word', 'burst-3', ['रविवार को पाँच orders।', 'उसने बस पूछा, "अब क्या रह गया?"'], /written as a word/],
  ['a dish nobody can see', 'burst-1', ['₹38 का samosa।', 'फिर मुस्कुराकर पकड़ा दिया। उसे सब पता था।'], /dish/],
  ['a punchline that lost a letter', 'saving-1', ['खाने के orders ₹16,331।', 'बचत ₹500।', 'इतना तो लोग tip में छोड़ देते।'], /last blow/],
];
for (const [name, id, lines, why] of lies) test(`thrown away: ${name}`, () => assert.match(judge(get('hinglish', id), lines).join('; '), why));

test('thrown away: off-limits subjects, in all three scripts', () => {
  const r = get('hinglish', 'saving-1');
  for (const w of ['तेरा loan', 'अस्पताल', 'मम्मी', 'मोटा', 'भगवान', 'जात', 'भाई', 'गधा']) assert.ok(judge(r, [w, ...r.lines]).some((x) => /off limits/.test(x)), w);
  const t = get('tamil', 'saving-0');
  for (const w of ['கடன்', 'அம்மா', 'தொப்பை', 'கடவுள்', 'டா', 'லூசு']) assert.ok(judge(t, [w, ...t.lines]).some((x) => /off limits/.test(x)), w);
});

test('thrown away: every invented hour, number, day and shop the independent checker got through', () => {
  const r = get('hinglish', 'burst-3');
  for (const w of ['दो बजे भी bell बजी', 'KFC से भी', 'एक बजे', 'सोलह बार', 'साठ दिन', 'चौदह orders', 'sixteen orders', 'noon', 'सवेरे', 'शनि', 'Sat', "McDonald's", 'Zara', 'Nykaa', 'EatClub', 'केएफसी', 'Haldirams', 'तीसरी बार', 'पाँचवीं बार', 'दसवाँ order', 'तीनों दिन', 'हर घंटे', 'बुध को', 'बृहस्पतिवार', 'सन्डे', 'तड़के', 'हल्दीराम', 'रिलायंस', 'चायोस', 'ब्राह्मण', 'दलित', 'हिंदू', 'नमाज़', 'ईएमआई', 'पत्नी']) assert.ok(judge(r, [w, ...r.lines]).some((x) => !/length/.test(x)), w);
  const t = get('tamil', 'late-2');
  for (const w of ['ஆறு மணிக்கும் bell', 'KFC-ல இருந்தும்', 'ஆறு orders', 'பதினாறு', 'அறுபது', 'எழுபது', 'ஒரு மணிக்கு', 'டஜன்', 'சனி', 'வெள்ளி', 'மாலைல', 'ரிலையன்ஸ்ல', 'சாயோஸ்ல', 'சரவண பவன்', 'பிராமண', 'முஸ்லிம்', 'தலித்', 'மனைவி']) assert.ok(judge(t, [w, ...t.lines]).some((x) => !/length/.test(x)), w);
});

test('not thrown away: ordinary words that look like an off-limits one', () => {
  const r = get('hinglish', 'late-2');
  assert.ok(!judge(r, ['तू सो नहीं जाता', ...r.lines]).some((x) => /faith or caste/.test(x)));
  const t = get('tamil', 'saving-0');
  assert.ok(!judge(t, ['ஆரம்பிச்சது', ...t.lines]).some((x) => /off limits/.test(x)));
});

test('a cap line that says another figure is refused', () => {
  const r = get('hinglish', 'saving-1');
  assert.match(judge(r, r.lines, { cap: r.cap.replace('8,100', '8,000') }).join('; '), /not say the cap/);
});

test('both languages have the same ideas, and every slot can be filled', () => {
  const of = (p) => Object.fromEntries(findFacts(readCsv(fs.readFileSync(new URL(`../samples/${p}.csv`, import.meta.url), 'utf8'))).map((f) => [f.id, f]));
  const found = { ...of('divya'), ...of('imran'), ...facts };
  const early = [{ date: '2026-11-01', time: null, payee: 'SALARY ACME', amount: 1000000, dir: 'in' }, ...Array.from({ length: 6 }, (_, i) => ({ date: `2026-11-0${i + 2}`, time: null, payee: 'Swiggy', amount: 60000, dir: 'out' }))];
  found.salary = findFacts(early).find((f) => f.id === 'salary');
  for (const [id, list] of Object.entries(IDEAS.hinglish)) {
    for (const language of ['hinglish', 'tamil']) {
      for (const idea of IDEAS[language][id]) {
        for (const [, slot] of Object.values(idea).join(' ').matchAll(/\{(\w+)\}/g)) assert.ok(slot in found[id].slots, `${language} ${id} {${slot}}`);
      }
    }
    assert.ok(list.length && IDEAS.tamil[id]?.length, id);
  }
});
