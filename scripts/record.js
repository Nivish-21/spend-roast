// Records one roast for an invented person, so the page can play it at once and without a key.
// node scripts/record.js <kabir|divya|imran> <hinglish|tamil> <joke id> <voice>, or without a joke id to list them.
import fs from 'node:fs';
import { PEOPLE } from '../src/people.js';
import { roast, choices } from '../src/roast.js';
import { findFacts } from '../src/facts.js';
import { say } from '../src/voice.js';
import { spent } from '../src/sarvam.js';

const [person, language, id, speaker] = process.argv.slice(2);
const { rows } = PEOPLE[person];
const all = choices(findFacts(rows), language);
if (!id) {
  for (const c of all) console.log(c.id, '|', c.idea.joke.replace(/\{(\w+)\}/g, (_, k) => c.fact.slots[k]), '|', c.idea.worry, '|', c.idea.cap);
  process.exit();
}
const { lines, worry, cap, by } = await roast(rows, language, { seen: all.map((c) => c.id).filter((x) => x !== id) });
const sound = await say({ lines, worry, cap }, language, speaker, true);
const clip = `${person}-${language}-${id}.mp3`;
const book = new URL('../samples/recorded.json', import.meta.url);
fs.writeFileSync(new URL(`../samples/clips/${clip}`, import.meta.url), sound);
const kept = JSON.parse(fs.readFileSync(book, 'utf8')).filter((r) => r.clip !== clip);
fs.writeFileSync(book, `${JSON.stringify([...kept, { person, id, language, speaker, by, lines, worry, cap, clip }], null, 2)}\n`);
console.log('Now write its English by hand in samples/recorded.json, "english": one line for each line below. The tests ask for it.');
console.log(by, [...lines, worry, cap].join('\n'), '\nRs', spent().toFixed(2));
