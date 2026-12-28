import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-confess-'));
process.env.DATA_DIR = dir;
process.env.SARVAM_API_KEY = 'not-a-key';
const { WEAKNESS, questions, confession, shown } = await import('../public/questions.js');
const { factsOf, fits, shelf } = await import('../src/confess.js');
const { choices, ideaOf, tell } = await import('../src/roast.js');
const { makeServer, SAY } = await import('../src/server.js');
const { close, needed } = await import('../src/writer.js');
const { told, credit, confessedSum } = await import('../public/claims.js');
test.after(() => fs.rmSync(dir, { recursive: true }));

const LANGUAGES = ['hinglish', 'tamil'];
const broke = async () => { throw new Error('Sarvam is down'); };
const joke = (facts, cap, language, o) => tell(facts, cap, language, { write: broke, ...o });

/** Every confession there can be. */
function* every(picks = []) {
  const list = questions(picks);
  if (picks.length && picks.length === list.length) { yield picks; return; }
  for (let i = 0; i < list[picks.length].answers.length; i++) yield* every([...picks, i]);
}
/** The places of these answers, by what stands on the page. */
const taps = (...said) => said.reduce((p, s) => { const q = questions(p)[p.length]; const i = q.answers.findIndex((_, k) => shown(q, k).say === s); assert.ok(i >= 0, s); return [...p, i]; }, []);

test('every confession there can be gets a roast that passes the check, with figures that are the answers and their sums', async () => {
  let all = 0;
  const free = [];
  const done = new Set();
  const refused = [];
  for (const picks of every()) {
    all++;
    const c = confession(picks);
    const { facts, cap } = factsOf(c);
    if (!facts.length || !cap) { free.push(c); continue; }
    const total = c.count * c.price;
    assert.equal(cap.spent, total);
    assert.equal(cap.cap, Math.floor(total / 200) * 100);
    assert.ok(cap.yearly < total * 12 && cap.yearly >= total * 12 - 1000);
    const known = [...Object.values(c).filter(Number.isFinite), total].map(String).concat(String(c.clock).split(' ')[0]);
    for (const f of facts) for (const x of f.numbers) assert.ok(known.includes(String(x.value)), `${f.id} ${x.value}`);
    for (const language of LANGUAGES) for (const one of choices(facts, language)) {
      const key = JSON.stringify([language, one.id, one.fact.slots, cap.spent, cap.cat]);
      if (done.has(key)) continue;
      done.add(key);
      const r = await joke([one.fact], cap, language, { seen: choices([one.fact], language).map((x) => x.id).filter((x) => x !== one.id), onFault: (id, l) => refused.push(`${id} ${l}`) });
      assert.equal(r.id, one.id);
    }
  }
  assert.equal(all, 1280);
  assert.deepEqual(refused, []);
  // Only a few small parcels and nothing else gets away.
  assert.ok(free.length <= 6 && free.every((c) => c.cat === 'shopping' && c.count * c.price < 5000));
});

test('a kept roast is never played to somebody with another habit or other facts, whatever the figures', () => {
  // Every joke of every confession, as it would be kept, offered to every confession that has the same figures in it.
  const groups = new Map();
  for (const picks of every()) {
    const c = confession(picks);
    const { facts, cap } = factsOf(c);
    if (cap) for (const language of LANGUAGES) for (const x of choices(facts, language)) {
      const idea = ideaOf(x, cap, language);
      const on = needed(x.fact, idea.joke);
      const key = JSON.stringify([language, x.id, idea.joke, cap.cap, cap.yearly]);
      if (!groups.has(key)) groups.set(key, new Map());
      groups.get(key).set(`${c.cat} ${on}`, { cat: c.cat, on, facts, cap, kept: { id: x.id, language, lines: idea.joke.split(/(?<=[.!?।]["']?)\s+/), ...close(cap, language, idea), facts: on } });
    }
  }
  let mixed = 0;
  for (const group of groups.values()) for (const a of group.values()) for (const b of group.values()) {
    assert.equal(Boolean(fits(a.kept, b.facts, b.cap)), a === b, `${a.cat}, ${a.on} for ${b.cat}, ${b.on}`);
    if (a !== b) mixed++;
  }
  assert.ok(mixed > 10, 'there are such pairs, or this proves nothing');
});

test('anything that is not five answers to the five questions is nothing', () => {
  for (const bad of [[], [0], [0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [9, 0, 0, 0, 0], [0, 4, 0, 0, 0], [0, -1, 0, 0, 0], [0, 0.5, 0, 0, 0], [NaN], [0, 0, 0, 0, NaN]]) assert.equal(confession(bad), null);
  assert.ok(WEAKNESS.answers.every((a) => a.then.length === 4));
});

async function open(t, options = {}) {
  const heard = [];
  const server = makeServer({ tell: joke, voice: async (r) => { heard.push(r); return Buffer.from('mp3'); }, money: () => 50, kept: shelf(path.join(dir, t.name.replace(/\W/g, '').slice(0, 40))), ...options });
  await new Promise((go) => server.listen(0, '127.0.0.1', go));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const send = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/confession`, { method: 'POST', body: new URLSearchParams(body) });
  const confess = async (picks, language = 'tamil', seen = '') => (await (await send({ answers: picks.join('.'), language, seen })).text()).trim().split('\n').map((l) => JSON.parse(l));
  return { heard, send, confess };
}
const NIGHT = taps('Swiggy', '34', '₹480', '3:07 AM', 'Nothing');
const CABS = taps('Cabs', '26', '₹280', '₹45', 'Two at most');

test('a roast that was recorded is played when all of it is true of the answers, and nothing is paid', async (t) => {
  const { heard, confess } = await open(t);
  const [r, v] = await confess(NIGHT);
  assert.deepEqual([r.recorded, r.id, r.limit, heard.length], [true, 'late-3', 8100, 0]);
  assert.match(v.audio, /^data:audio/);
  assert.equal(r.english.length, r.lines.length + 2);
  assert.ok(!r.rows.length && !r.capRows.length && r.payments === undefined, 'no payments of an invented person are shown as theirs');
  const other = await confess(taps('Zomato', '34', '₹480', '3:07 AM', 'Nothing')); // the recording names Swiggy
  assert.notEqual(other[0].id === 'late-3' && other[0].recorded, true);
});

test('a new one is spoken once and kept for the next person, with nothing about who confessed, also after a restart', async (t) => {
  const folder = path.join(dir, 'kept');
  const first = await open(t, { kept: shelf(folder) });
  const [a, sound] = await first.confess(CABS);
  assert.equal(a.recorded, false);
  assert.ok(sound.audio);
  const again = await open(t, { kept: shelf(folder) });
  const [b] = await again.confess(CABS);
  assert.deepEqual([b.recorded, b.id, again.heard.length, first.heard.length], [true, a.id, 0, 1]);
  const [file] = fs.readdirSync(folder);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(folder, file)))).sort(), ['by', 'cap', 'facts', 'id', 'language', 'lines', 'sound', 'speaker', 'worry']);
  assert.equal((await again.confess(taps('Cabs', '50', '₹280', '₹45', 'Two at most')))[0].recorded, false, 'other figures, another roast');
});

test('one visitor gets as many new ones as from statements, and then writing or a kept one', async (t) => {
  const { heard, confess } = await open(t);
  const seen = [];
  let last;
  for (let i = 0; i < 6; i++) { last = await confess(taps('Quick delivery', '45', '₹450', '9', '8'), 'hinglish', seen.join()); seen.push(last[0].id); }
  assert.equal(heard.length, 4);
  assert.equal(last[0].recorded, true);
  const [r, v] = await confess(CABS, 'hinglish');
  assert.deepEqual([r.reason, r.unpaid, v.audio, v.say], ['unasked', true, null, SAY.quiet]);
  assert.match(told({ ...r, quiet: v.say }).writer, /our own joke/);
});

test('the weakness they named is roasted first, their subscriptions only when that is used up', async (t) => {
  const { confess } = await open(t);
  const picks = taps('Quick delivery', '45', '₹450', '9', '8');
  const heard = [];
  for (let i = 0; i < 4; i++) heard.push((await confess(picks, 'hinglish', heard.join()))[0].id);
  assert.match(heard.join(), /^burst-\d,burst-\d,burst-\d,subs-1$/);
  const [r] = await confess(picks, 'hinglish', heard.join());
  assert.deepEqual([r.recorded, r.id], [true, heard[0]], 'when all were heard the first comes back, and nothing is paid');
});

test('nonsense is refused, and somebody with nothing to confess is told so', async (t) => {
  const { send } = await open(t);
  for (const answers of ['', '0', '0.0.0.0.0.0', '99.0.0.0.0', 'a.b.c.d.e', '__proto__', '0..0.0.0', '0x1.0.0.0.0', '0.0.0.0.0.']) assert.equal((await send({ answers })).status, 400, answers);
  assert.equal((await send({ answers: '0.'.repeat(4000) })).status, 413);
  const res = await send({ answers: taps('Online shopping', '4', '₹450', 'None', 'Two at most').join('.') });
  assert.deepEqual(await res.json(), { code: 'too-honest', say: SAY['too-honest'] });
});

test('the page never says that a confession was read from payments', async (t) => {
  const { confess } = await open(t);
  for (const picks of [NIGHT, CABS]) {
    const [r, v] = await confess(picks);
    const { writer, facts, after } = told({ ...r, ...(!v.audio && { quiet: v.say }) }, null);
    const page = [writer, ...facts, after, credit(r), confessedSum(r)].join(' ');
    assert.match(page, /No statement was read/);
    assert.doesNotMatch(page, /payments|our own code\.$|statement itself/);
    assert.equal(facts.length > 0, !r.recorded, 'what Sarvam was told is listed only when it was told');
  }
  const [r] = await confess(NIGHT);
  assert.match(confessedSum(r), /^34 a month at ₹480 each is ₹16,320\./);
});
