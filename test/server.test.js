import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-server-'));
process.env.SARVAM_API_KEY = 'not-a-key';
const { makeServer, SAY } = await import('../src/server.js');
const { roast, choices } = await import('../src/roast.js');
const { fill } = await import('../src/writer.js');
const { say } = await import('../src/voice.js');
const { told, credit, gaps, capSum } = await import('../public/claims.js');
const { PEOPLE, RECORDED } = await import('../src/people.js');
const { findFacts } = await import('../src/facts.js');
const { limiter, gate, visitor } = await import('../src/limits.js');
const { readCsv } = await import('../src/csv.js');
const made = await import('./look-alikes.js');
test.after(() => fs.rmSync(process.env.DATA_DIR, { recursive: true }));

const broke = async () => { throw new Error('Sarvam is down: SECRET DETAIL'); };
const asIdea = (rows, language, o) => roast(rows, language, { ...o, write: broke });
const mp3 = async () => Buffer.from('mp3');

async function open(t, options = {}) {
  const server = makeServer({ write: asIdea, voice: mp3, money: () => 50, scans: true, ...options });
  await new Promise((go) => server.listen(0, '127.0.0.1', go));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}`;
}
const lines = async (res) => (await res.text()).trim().split('\n').map((l) => JSON.parse(l));
const upload = (base, file, fields = {}, headers = {}) => {
  const form = new FormData();
  if (file) form.set('file', new File([file], 'my statement.pdf', { type: 'application/pdf' }));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return fetch(`${base}/api/statement`, { method: 'POST', body: form, headers });
};
const csv = (p) => readCsv(fs.readFileSync(new URL(`../samples/${p}.csv`, import.meta.url), 'utf8'));
const pdf = made.hdfc(csv('kabir'));
const read = JSON.parse(fs.readFileSync(new URL('../samples/kabir.read.json', import.meta.url), 'utf8'));
const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex');
const pictures = (base, list, agreed) => {
  const form = new FormData();
  for (const p of list) form.append('page', new File([p], 'me.png'));
  if (agreed) form.set('agreed', agreed);
  return fetch(`${base}/api/statement`, { method: 'POST', body: form });
};

test('every recorded roast still passes the check against its month, and has a sound', () => {
  assert.ok(RECORDED.length >= 6);
  for (const r of RECORDED) assert.ok(r.sound.length > 50_000 && r.roast.rows.length, r.roast.id);
});

test('every recorded roast says in English what each line means, with the same figures', () => {
  const figures = (t) => (t.match(/\d[\d,:]*\d|\d/g) ?? []).sort();
  for (const { person, language, roast: r } of RECORDED) {
    const said = [...r.lines, r.worry, r.cap];
    assert.equal(r.english?.length, said.length, `${person} ${language} ${r.id}`);
    said.forEach((line, i) => {
      assert.deepEqual(figures(r.english[i]), figures(line), line);
      assert.match(r.english[i], /[a-z]/i);
      assert.doesNotMatch(r.english[i], /[\u0900-\u097F\u0B80-\u0BFF]/);
    });
  }
});

test('an invented person answers with a recorded roast at once, and nothing is paid', async (t) => {
  const base = await open(t, { voice: broke, write: broke });
  const [r, v] = await lines(await fetch(`${base}/api/sample?who=kabir&language=tamil`, { method: 'POST' }));
  assert.equal(r.recorded, true);
  assert.equal(r.english.length, r.lines.length + 2);
  assert.match(credit(r), /The English is our own/);
  assert.ok(r.rows.length && r.limit && r.month === '2026-11');
  assert.match(v.audio, /^data:audio\/mpeg;base64,/);
});

test('when the recorded ones are heard, a new one is written; with no money left, a recorded one plays again', async (t) => {
  const seen = RECORDED.filter((r) => r.person === 'kabir' && r.language === 'hinglish').map((r) => r.roast.id).join();
  const ask = async (base) => (await lines(await fetch(`${base}/api/sample?who=kabir&language=hinglish&seen=${seen}`, { method: 'POST' })))[0];
  const live = await ask(await open(t));
  assert.equal(live.recorded, false);
  assert.equal(live.english, undefined); // nobody has read a live one, so nobody says what it means
  assert.doesNotMatch(credit(live), /English/);
  assert.ok(!seen.split(',').includes(live.id));
  assert.equal((await ask(await open(t, { money: () => 0.5, voice: broke, write: broke }))).recorded, true);
});

test('a statement comes back as a roast with the payments that prove it, and then its voice', async (t) => {
  const base = await open(t);
  const [, r, v] = await lines(await upload(base, pdf, { language: 'tamil' }));
  assert.equal(r.recorded, false);
  assert.ok(r.rows.length > 0 && r.lines.length && r.worry && r.cap);
  assert.ok(v.audio);
});

test('with the money gone or the voice down, the roast still comes, in writing', async (t) => {
  for (const o of [{ money: () => 0 }, { voice: broke }]) {
    const [, r, v] = await lines(await upload(await open(t, o), pdf));
    assert.ok(r.lines.length);
    assert.equal(v.audio, null);
    assert.equal(v.say, SAY.quiet);
  }
});

test('a real person\'s voice is asked for without keeping it, and nothing of theirs is on disk or in the log', async (t) => {
  const logged = [];
  t.mock.method(console, 'error', (...a) => logged.push(a.join(' ')));
  const kept = [];
  const base = await open(t, { voice: async (_, __, ___, keep) => { kept.push(keep); throw new Error('KABIR INVENTED 9,214.00'); } });
  await lines(await upload(base, pdf, { password: 'hunter2' }));
  assert.deepEqual(kept, [false]);
  assert.deepEqual(fs.readdirSync(process.env.DATA_DIR), []);
  assert.ok(logged.length);
  assert.doesNotMatch(logged.join('\n'), /KABIR|INVENTED|9,214|hunter2|Swiggy|Users/i);
});

test('every wrong file gets a calm sentence, never a raw fault', async (t) => {
  const base = await open(t);
  const cases = [
    [Buffer.from('hello'), 'not-pdf'], [Buffer.from('%PDF-1.4 rubbish'), 'broken'], [Buffer.alloc(0), 'no-file'], [null, 'no-file'],
    [made.makePdf([[]]), 'picture'], [made.makePdf([[[40, 40, 'Dear customer, thank you for your letter.']]]), 'not-a-statement'],
    [Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(5 * 1024 * 1024)]), 'too-big'],
  ];
  for (const [file, code] of cases) {
    const res = await upload(base, file);
    const got = await res.json();
    assert.equal(got.code, code);
    assert.equal(got.say, SAY[code]);
    assert.ok(res.status >= 400 && res.status < 500, `${code} ${res.status}`);
  }
});

test('a picture goes to Sarvam only after a yes, and never under the name the visitor gave it', async (t) => {
  const sent = [];
  const scan = async (files) => (sent.push(...files), read);
  const base = await open(t, { scan });
  assert.equal((await (await pictures(base, [PNG])).json()).code, 'not-agreed');
  assert.equal((await (await pictures(base, [PNG], 'no')).json()).code, 'not-agreed');
  assert.equal((await (await pictures(base, [Buffer.from('GIF89a')], 'yes')).json()).code, 'not-a-picture');
  assert.equal((await (await pictures(base, Array(5).fill(PNG), 'yes')).json()).code, 'too-many-pictures');
  assert.equal(sent.length, 0);
  const [, r, v] = await lines(await pictures(base, [PNG, PNG], 'yes'));
  assert.ok(r.scanned && r.lines.length && v.audio);
  assert.deepEqual(sent.map((f) => f.name), ['page-1.png', 'page-2.png']);
});

test('scans stop before the money for roasts is touched, and a visitor gets three a day', async (t) => {
  t.mock.method(console, 'error', () => {});
  const code = async (base) => { const res = await pictures(base, [PNG], 'yes'); return res.status === 200 ? 'ok' : (await res.json()).code; };
  assert.equal(await code(await open(t, { money: () => 11, scan: async () => read })), 'no-scans');
  assert.equal(await code(await open(t, { scan: broke })), 'no-scans');
  let sent = 0;
  assert.equal(await code(await open(t, { scans: undefined, scan: async () => (sent++, read) })), 'no-scans'); // off unless switched on
  assert.equal(sent, 0);
  const base = await open(t, { scan: async () => read });
  assert.deepEqual([await code(base), await code(base), await code(base), await code(base)], ['ok', 'ok', 'ok', 'no-scans']);
});

test('while pictures are off, a PDF with no text is told so, with what to bring instead', async (t) => {
  const res = await upload(await open(t, { scans: false }), made.makePdf([[]]));
  assert.equal(res.status, 422);
  assert.deepEqual(await res.json(), { code: 'no-scans', say: SAY['no-scans'] });
  assert.match(SAY['no-scans'], /PDF straight from your bank/);
});

test('a fault nobody expected says only that it was ours', async (t) => {
  t.mock.method(console, 'error', () => {});
  const base = await open(t, { read: broke });
  const res = await upload(base, pdf);
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { code: 'lost', say: SAY.lost });
});

test('in a crowd everyone hears something in our words, also those who were still sending', async (t) => {
  const slow = async () => { await new Promise((r) => { setTimeout(r, 30); }); return { rows: PEOPLE.kabir.rows, badPages: [], unread: 0 }; };
  const base = await open(t, { read: slow, visitorHeader: 'x-real-ip' });
  const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(3 * 1024 * 1024)]);
  const codes = await Promise.all(Array.from({ length: 25 }, async (_, i) => { const res = await upload(base, big, {}, { 'x-real-ip': `10.0.0.${i}` }); const text = await res.text(); return res.ok ? 'roast' : JSON.parse(text).code; }));
  assert.deepEqual(new Set(codes), new Set(['roast', 'busy']));
});

test('a refusal waits until the browser has finished sending, or it would never be read', async (t) => {
  const base = new URL(await open(t));
  for (let i = 0; i < 12; i++) await fetch(new URL('/api/statement', base), { method: 'POST', body: new FormData() });
  let heard = '';
  const s = net.connect(base.port, base.hostname);
  s.on('data', (d) => { heard += d; });
  const rest = (ms) => new Promise((r) => { setTimeout(r, ms); });
  s.write(`POST /api/statement HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: 200000\r\n\r\n${'x'.repeat(100_000)}`);
  await rest(80);
  assert.equal(heard, '');
  s.write('x'.repeat(100_000));
  await rest(80);
  s.destroy();
  assert.match(heard, /^HTTP\/1\.1 429/);
  assert.ok(heard.includes(SAY.slow));
});

/** The status for a path no browser would send as it is. */
const raw = (base, path) => new Promise((yes, no) => { http.get({ port: new URL(base).port, path }, (res) => { res.resume(); yes(res.statusCode); }).on('error', no); });

test('odd requests are turned away and the server stays up', async (t) => {
  const base = await open(t);
  const post = (p, o) => fetch(base + p, { method: 'POST', ...o });
  assert.equal((await fetch(`${base}/../package.json`)).status, 404);
  assert.equal((await fetch(`${base}/%2e%2e/src/server.js`)).status, 404);
  assert.equal((await fetch(`${base}/%zz`)).status, 404);
  for (const path of ['//', '///x', '//evil.example/', 'http://evil.example/', '*']) assert.equal(await raw(base, path), 404, path);
  assert.equal((await post('/api/sample?who=__proto__')).status, 404);
  assert.equal((await post('/api/sample?who=constructor')).status, 404);
  assert.equal((await post('/api/statement', { body: 'x', headers: { 'content-type': 'multipart/form-data' } })).status, 400);
  assert.equal((await post('/api/statement', { body: '{}', headers: { 'content-type': 'application/json' } })).status, 400);
  assert.equal((await post('/api/sample?who=kabir', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await fetch(`${base}/api/statement`, { method: 'DELETE' })).status, 405);
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
});

test('one visitor runs out of turns, another does not', async (t) => {
  let voiced = 0;
  const base = await open(t, { visitorHeader: 'x-forwarded-for', read: async () => ({ rows: PEOPLE.kabir.rows, badPages: [], unread: 0 }), voice: async () => (voiced++, Buffer.from('mp3')) });
  const from = (ip) => upload(base, pdf, {}, { 'x-forwarded-for': `6.6.6.6, ${ip}` });
  for (let i = 0; i < 12; i++) assert.equal((await from('1.1.1.1')).status, 200);
  assert.equal(voiced, 4); // the rest came in writing
  assert.equal((await from('1.1.1.1')).status, 429);
  assert.equal((await from('2.2.2.2')).status, 200);
});

test('the limiter forgets after its time, and the gate lets a few in and tells the rest', async () => {
  let t = 0;
  const take = limiter([[2, 1000]], () => t);
  assert.deepEqual([take('a'), take('a'), take('a'), take('b')], [true, true, false, true]);
  t = 1001;
  assert.equal(take('a'), true);
  const pass = gate(1, 1);
  let most = 0; let on = 0;
  const work = async () => { on++; most = Math.max(most, on); await new Promise((r) => setTimeout(r, 5)); on--; return 1; };
  assert.deepEqual(await Promise.all([pass(work), pass(work), pass(work)]), [{ value: 1 }, { value: 1 }, { busy: true }]);
  await assert.rejects(pass(async () => { throw new Error('x'); }));
  assert.deepEqual(await pass(work), { value: 1 });
  assert.equal(most, 1);
});

test('a visitor cannot pick their own address', () => {
  const req = (xff, ip = '9.9.9.9') => ({ headers: { 'x-forwarded-for': xff }, socket: { remoteAddress: ip } });
  assert.equal(visitor(req('1.2.3.4'), undefined), '9.9.9.9');
  assert.equal(visitor(req('spoofed, 5.5.5.5:443'), 'x-forwarded-for'), '5.5.5.5');
  assert.equal(visitor(req('[2001:db8:1:2::1]:443'), 'x-forwarded-for'), visitor(req('[2001:db8:1:2::9]:80'), 'x-forwarded-for'));
  assert.equal(visitor(req(undefined, '::ffff:7.7.7.7'), 'x-forwarded-for'), '7.7.7.7');
  assert.equal(visitor(req('2001:db8:1:2:aaaa::1'), 'x-forwarded-for'), visitor(req('2001:db8:1:2:bbbb::2'), 'x-forwarded-for'));
});

test('a locked statement asks for its password, says when it is wrong, and opens with the right one', async (t) => {
  const locked = made.hdfc(csv('kabir'), 'KABI0101');
  const base = await open(t);
  assert.equal((await (await upload(base, locked)).json()).code, 'needs-password');
  assert.equal((await (await upload(base, locked, { password: 'kabi0101' })).json()).code, 'wrong-password');
  const [, r] = await lines(await upload(base, locked, { password: 'KABI0101' }));
  assert.equal(r.payments, 106);
});

test('what goes to Sarvam is the few facts of one joke: no name, no salary, no balance, no list of payments', async (t) => {
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  const sent = [];
  globalThis.fetch = async (url, o) => {
    if (!String(url).startsWith('https://api.sarvam.ai')) return real(url, o);
    sent.push([String(url), JSON.parse(o.body)]);
    return new Response(JSON.stringify(String(url).includes('chat') ? { choices: [{ message: { content: '{"plan":"x","lines":["x"]}' } }], usage: { prompt_tokens: 1, completion_tokens: 1 } } : { audios: ['bXAz'] }));
  };
  let hour = 0; // one an hour, or the visitor's paid turns run out
  const base = await open(t, { write: roast, voice: say, now: () => hour * 3_600_000 });
  const shown = [];
  for (let i = 0; i < 6; i++, hour++) shown.push((await lines(await upload(base, pdf, { language: i % 2 ? 'tamil' : 'hinglish' })))[1]);
  assert.equal(sent.length, 6 * 4); // three drafts and a voice, each time
  for (const r of shown) assert.ok(sent.some(([, b]) => b.messages?.at(-1).content === `Facts (all of them true, nothing else is known):\n${r.given.facts.map((f) => `- ${f}`).join('\n')}\n\nThe joke: ${r.given.joke}`), 'the page shows exactly what was sent');
  for (const [url, body] of sent) {
    const asked = url.includes('chat') ? body.messages.at(-1).content : body.text;
    assert.doesNotMatch(asked, /invented|salary credit|68,?000|suresh|apollo|bajaj|temple|greenview|\d{2}[/-]\d{2}[/-]\d{2,4}|\d{7,}|@/i);
    assert.ok(asked.length < 700, asked);
    if (url.includes('chat')) assert.ok(asked.split('\n').filter((l) => l.startsWith('- ')).length <= 2);
  }
  fs.rmSync(path.join(process.env.DATA_DIR, 'spend.jsonl'));
});

test('an upload that stops half way does no harm', async (t) => {
  const base = new URL(await open(t));
  await new Promise((done) => {
    const s = net.connect(base.port, base.hostname, () => {
      s.write('POST /api/statement HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=b\r\nContent-Length: 5000\r\n\r\n--b\r\n');
      setTimeout(() => s.destroy(), 30);
    });
    s.on('close', done);
  });
  assert.equal((await fetch(new URL('/healthz', base))).status, 200);
});

test('the payment a joke is about is marked in its proof', () => {
  const of = (id, language) => RECORDED.find((r) => r.person === 'kabir' && r.roast.id === id && r.language === language).roast.rows.filter((r) => r.main);
  assert.deepEqual(of('late-0', 'hinglish').map((r) => [r.time, r.payee]), [['03:07', 'Swiggy']]);
  assert.deepEqual(of('burst-1', 'hinglish').map((r) => r.amount), [3800]);
  assert.deepEqual(of('food-2', 'tamil'), []);
});

test('what the first screen says about the three people is in their months', async (t) => {
  const page = await (await fetch(await open(t))).text();
  const facts = (p) => findFacts(PEOPLE[p].rows).flatMap((f) => f.say).join(' ');
  for (const [who, about, proof] of [['kabir', 'Swiggy at 3:07 AM', /3:07 AM, from Swiggy/], ['divya', '17 online orders in a month', /Placed 17 online shopping orders/], ['imran', '6 deliveries on one Sunday', /On one Sunday, placed 6 separate quick-delivery orders/]]) {
    assert.match(page, new RegExp(`data-who="${who}"><b>\\w+</b><span>${about}<`));
    assert.match(facts(who), proof);
  }
});

test('each person has two recorded roasts in each language', () => {
  for (const p of Object.keys(PEOPLE)) for (const l of ['hinglish', 'tamil']) assert.ok(RECORDED.filter((r) => r.person === p && r.language === l).length >= 2, `${p} ${l}`);
});

test('the page hears that the statement was read before the roast is written, and a clean month is told so on the same answer', async (t) => {
  const got = await lines(await upload(await open(t), pdf));
  assert.deepEqual(got.map((x) => x.type), ['read', 'roast', 'voice']);
  assert.equal(got[0].payments, 106);
  const clean = await lines(await upload(await open(t, { read: async () => ({ rows: PEOPLE.kabir.rows.slice(0, 3), badPages: [], unread: 0 }) }), pdf));
  assert.deepEqual(clean.at(-1), { type: 'trouble', code: 'too-clean', say: SAY['too-clean'] });
});

test('when a new voice fails for an invented person, a recorded roast plays instead of a silent one', async (t) => {
  t.mock.method(console, 'error', () => {});
  const seen = RECORDED.map((r) => r.roast.id).join();
  const [r, v] = await lines(await fetch(`${await open(t, { voice: broke })}/api/sample?who=imran&language=tamil&seen=${seen}`, { method: 'POST' }));
  assert.equal(r.recorded, true);
  assert.ok(v.audio);
});

test('a mistyped address opens the page', async (t) => {
  const res = await fetch(`${await open(t)}/kabirr`, { headers: { accept: 'text/html' }, redirect: 'manual' });
  assert.deepEqual([res.status, res.headers.get('location')], [302, '/']);
});

test('a recorded roast says who wrote it, and that is true: our joke word for word is ours', () => {
  for (const { person, language, roast: r } of RECORDED) {
    const { fact, idea } = choices(findFacts(PEOPLE[person].rows), language).find((c) => c.id === r.id);
    const ours = fill(idea.joke, fact.slots).replace(/\s+/g, ' ') === r.lines.join(' ').replace(/\s+/g, ' ');
    assert.equal(r.by, ours ? 'idea' : 'sarvam-105b', `${person} ${language} ${r.id}`);
  }
});

test('the cap and the yearly figure can be worked out from the payments listed under them, for every joke', async () => {
  let n = 0;
  for (const { rows } of Object.values(PEOPLE)) for (const language of ['hinglish', 'tamil']) for (const c of choices(findFacts(rows), language)) {
    const seen = choices(findFacts(rows), language).map((x) => x.id).filter((x) => x !== c.id);
    const r = await roast(rows, language, { seen, write: broke });
    const total = r.capRows.reduce((s, x) => s + x.amount, 0) / 100;
    assert.equal(Math.floor(total), r.spent);
    assert.equal(Math.floor(total / 2 / 100) * 100, r.limit);
    assert.ok(r.yearly < total * 12 && r.yearly >= total * 12 - 1000);
    for (const figure of [r.limit, r.yearly]) assert.ok(`${r.worry} ${r.cap}`.includes(figure.toLocaleString('en-IN')));
    assert.ok(capSum(r).includes(r.spent.toLocaleString('en-IN')));
    n++;
  }
  assert.ok(n > 100);
});

// Every way a roast can come about, reached on the real server with Sarvam's side played by a stand-in, and what the page then
// says about it. chat and tts: what the stand-in does; asked and heard: what really reached it.
const WAYS = {
  'the writer is good and the voice comes': { chat: 'good', tts: 'ok', says: [/got only this about you. Our code checked/, /got the finished roast/], not: [/our own joke/] },
  'the writer answers with a lie': { chat: 'bad', tts: 'ok', says: [/did not use what it wrote back/, /got the finished roast/], not: [/Our code checked/] },
  'the writer answers with nonsense': { chat: 'junk', tts: 'ok', says: [/did not use what it wrote back/], not: [/Our code checked/] },
  'the writer never answers': { chat: 'hang', tts: 'ok', says: [/No usable answer came back/], not: [/wrote back/] },
  'Sarvam refuses, as it does with no credit left': { chat: 'fail', tts: 'fail', says: [/No usable answer came back/, /may have gone to the voice/], not: [/wrote back/, /in time/, /got the finished roast/] },
  'the voice fails': { chat: 'good', tts: 'fail', says: [/may have gone to the voice/], not: [/got the finished roast/] },
  'nothing may be spent': { money: 0, says: [/writer was not asked/, /voice was not asked/], not: [/wrote back/, /got only this/, /was sent/] },
  'there is no key': { key: false, says: [/writer was not asked/], not: [/wrote back/, /got only this/, /was sent/, /got the finished roast/] },
  // last, because it sends Sarvam into its minute of rest
  'nothing can be reached': { chat: 'down', tts: 'down', says: [/We asked the writer/, /No usable answer/, /may have gone/], not: [/was sent/, /got only this/, /got the finished roast/] },
};
for (const [way, o] of Object.entries(WAYS)) {
  test(`what the page says is true when ${way}`, async (t) => {
    t.mock.method(console, 'error', () => {});
    const real = globalThis.fetch;
    const key = process.env.SARVAM_API_KEY;
    if (o.key === false) delete process.env.SARVAM_API_KEY;
    t.after(() => { globalThis.fetch = real; process.env.SARVAM_API_KEY = key; });
    const good = await asIdea(csv('kabir').map((r) => ({ ...r, time: null })), 'hinglish', { random: () => 0 }); // a bank prints no hours
    const reached = { chat: [], tts: [] };
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith('https://api.sarvam.ai')) return real(url, init);
      const what = String(url).includes('chat') ? 'chat' : 'tts';
      const body = JSON.parse(init.body);
      reached[what].push(what === 'chat' ? body.messages.at(-1).content : body.text);
      const how = o[what];
      if (how === 'hang') return new Promise(() => {});
      if (how === 'fail') return new Response('{}', { status: 402 });
      if (how === 'down') throw new TypeError('fetch failed');
      if (what === 'tts') return new Response(JSON.stringify({ audios: ['bXAz'] }));
      const content = { good: JSON.stringify({ plan: 'x', lines: good.lines }), bad: JSON.stringify({ plan: 'x', lines: ['Zepto से 99 orders।'] }), junk: '{{{' }[how];
      return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }));
    };
    const base = await open(t, { write: (rows, l, more) => roast(rows, l, { ...more, random: () => 0, waitMs: 60 }), voice: say, money: () => o.money ?? 50 });
    const [, r, v] = await lines(await upload(base, pdf));
    if (!v.audio) r.quiet = v.say;
    const { writer, facts, after } = told(r, null);
    const page = [writer, after, credit(r)].join(' ');
    for (const re of o.says) assert.match(page, re);
    for (const re of o.not) assert.doesNotMatch(page, re);
    // And against what really happened.
    assert.equal(facts.length > 0, reached.chat.length > 0, 'facts are listed only when they were sent');
    for (const f of r.given.facts) if (facts.length) assert.ok(reached.chat[0].includes(f));
    if (/got the finished roast/.test(page)) assert.ok(reached.tts[0].includes(r.cap) && reached.tts[0].includes(r.worry));
    if (/not asked either/.test(page)) assert.equal(reached.tts.length, 0);
    fs.rmSync(path.join(process.env.DATA_DIR, 'spend.jsonl'), { force: true });
  });
}

test('a voice that never comes is waited for so long and no longer', async (t) => {
  t.mock.method(console, 'error', () => {});
  const never = () => new Promise(() => {});
  const started = Date.now();
  const [, r, v] = await lines(await upload(await open(t, { voice: never, voiceWaitMs: 50 }), pdf));
  assert.ok(r.lines.length);
  assert.equal(v.audio, null);
  assert.ok(Date.now() - started < 3000);
});

test('no sentence claims what nobody can know', async (t) => {
  const page = [...Object.values(SAY), ...['index.html', 'page.js', 'ask.js', 'claims.js'].map((f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'))].join('\n');
  assert.doesNotMatch(page, /never left|never leaves|nothing else about|no late-night|nothing is stored|every word is still/i);
  assert.equal(told({ by: 'idea', given: { facts: [], joke: '' } }, 'Kabir').after.includes('Document AI read the whole statement'), true);
  assert.equal(gaps({ unread: 1 }).includes('1'), false);
  assert.match(told({ by: 'idea', scanned: true, given: { facts: [], joke: '' } }, null).after, /Document AI read the pictures/);
});

test('a film can be asked for in parts, as an iPhone does, and nothing else can', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-film-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, 'a.mp4'), '0123456789');
  fs.writeFileSync(path.join(dir, 'a.txt'), '0123456789');
  const base = await open(t, { dir });
  const ask = async (range, file = 'a.mp4') => { const r = await fetch(`${base}/${file}`, { headers: range ? { range } : {} }); return [r.status, await r.text(), r.headers.get('content-range')]; };
  assert.deepEqual(await ask(), [200, '0123456789', null]);
  assert.deepEqual(await ask('bytes=0-1'), [206, '01', 'bytes 0-1/10']);
  assert.deepEqual(await ask('bytes=4-'), [206, '456789', 'bytes 4-9/10']);
  assert.deepEqual(await ask('bytes=-3'), [206, '789', 'bytes 7-9/10']);
  assert.deepEqual(await ask('bytes=8-99'), [206, '89', 'bytes 8-9/10']);
  assert.deepEqual(await ask('bytes=-99'), [206, '0123456789', 'bytes 0-9/10']);
  for (const beyond of ['bytes=10-', 'bytes=99-100', 'bytes=-0']) assert.deepEqual(await ask(beyond), [416, '', 'bytes */10'], beyond);
  for (const nonsense of ['bytes=5-2', 'bytes=-', 'bytes=a-b', 'bytes=0-1,3-4', 'lines=0-1']) assert.equal((await ask(nonsense))[0], 200, nonsense);
  assert.equal((await ask('bytes=0-1', 'a.txt'))[0], 200);
});
