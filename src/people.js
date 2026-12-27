// The three invented people, their month as Sarvam's Document AI read it off pictures of their statements
// (scripts/read-samples.js), and the roasts recorded for them beforehand.
import fs from 'node:fs';
import { rowsFromScan } from './scan.js';
import { again } from './roast.js';
import { FIRST_VOICE } from './voice.js';

const at = (f) => new URL(`../samples/${f}`, import.meta.url);

const load = (id) => {
  const pages = JSON.parse(fs.readFileSync(at(`${id}.read.json`), 'utf8'));
  return { id, rows: rowsFromScan(pages).rows };
};
export const PEOPLE = Object.fromEntries([
  load('kabir'), load('divya'), load('imran'),
].map((p) => [p.id, p]));

// Every recorded roast is proved against its month once more as the server starts. A clip that no longer fits stops it.
export const RECORDED = JSON.parse(fs.readFileSync(at('recorded.json'), 'utf8')).map((r) => ({
  person: r.person, language: r.language, speaker: r.speaker, sound: fs.readFileSync(at(`clips/${r.clip}`)),
  roast: { ...again(PEOPLE[r.person].rows, r), english: r.english }, // our own English, one line for each line said; a live roast has none
}));

/** One recorded roast for this person: one they have not heard, or any when they have heard them all and repeats are allowed.
 *  The chosen voice goes first where it has one. */
export function recorded(person, language, seen = [], repeat = false, random = Math.random, first = FIRST_VOICE) {
  const theirs = RECORDED.filter((r) => r.person === person && r.language === language);
  const fresh = theirs.filter((r) => !seen.includes(r.roast.id));
  const from = fresh.length || !repeat ? fresh : theirs;
  return from.find((r) => r.speaker === first) ?? from[Math.floor(random() * from.length)] ?? null;
}
