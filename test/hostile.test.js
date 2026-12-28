// Somebody who wants to run up the bill. The real server, the real limits and the real ledger; only Sarvam is a stand-in that charges.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import settings from '../scripts/production.json' with { type: 'json' };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-hostile-'));
Object.assign(process.env, settings, { DATA_DIR: dir, SARVAM_API_KEY: 'not-a-key' });
const { makeServer, LIVE_ROAST_RS } = await import('../src/server.js');
const { spent, left, speak, SpendLimit } = await import('../src/sarvam.js');
const { PEOPLE, RECORDED } = await import('../src/people.js');
const { LIMITS } = await import('../src/limits.js');
const { books } = await import('../public/books.js');
const LIMIT = Number(settings.SPEND_LIMIT_RS);
const DAY = Number(settings.DAY_LIMIT_RS);
const ledger = path.join(dir, 'spend.jsonl');
test.after(() => fs.rmSync(dir, { recursive: true }));
test.beforeEach(() => fs.rmSync(ledger, { force: true }));

const real = globalThis.fetch;
let billed = 0; // what the stand-in for Sarvam has charged, tax included
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith('https://api.sarvam.ai')) return real(url, init);
  const body = JSON.parse(init.body);
  await new Promise((r) => { setTimeout(r, 1); });
  if (String(url).includes('chat')) {
    billed += (900 * 10 + 300 * 25) / 1e6 * 1.18;
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"plan":"x","lines":["x"]}' } }], usage: { prompt_tokens: 900, completion_tokens: 300 } }));
  }
  billed += body.text.length * 2 / 1000 * 1.18;
  return new Response(JSON.stringify({ audios: ['bXAz'] }));
};
test.after(() => { globalThis.fetch = real; });

async function open(t, more = {}) {
  const server = makeServer({ read: async () => ({ rows: PEOPLE.kabir.rows, badPages: [], unread: 0 }), now: () => Date.now(), ...more });
  await new Promise((go) => { server.listen(0, '127.0.0.1', go); });
  t.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}`;
}
const seen = RECORDED.map((r) => r.roast.id).join();
const attack = async (base, ip) => {
  const form = new FormData();
  form.set('file', new File(['%PDF-x'], 'x.pdf'));
  const headers = { 'x-real-ip': ip };
  const all = await Promise.all([
    fetch(`${base}/api/statement`, { method: 'POST', body: form, headers }),
    fetch(`${base}/api/sample?who=imran&language=tamil&seen=${seen}`, { method: 'POST', headers }), // claims to have heard every recording
  ]);
  return Promise.all(all.map((r) => r.text()));
};

test('one visitor cannot use up a day for everybody else', async (t) => {
  billed = 0;
  assert.ok(LIMITS.paid.at(-1)[0] * LIVE_ROAST_RS < DAY);
  const base = await open(t);
  for (let i = 0; i < 40; i++) await attack(base, '198.51.100.7');
  assert.ok(billed > 0 && billed < DAY / 2, `charged ${billed}`);
  assert.ok(left() > LIVE_ROAST_RS);
});

test('hundreds of addresses at once stop at the day\'s limit, and ten days of it at the whole one', async (t) => {
  billed = 0;
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-26T06:00:00Z') });
  const base = await open(t);
  let turn = 0;
  for (let day = 1; day <= 10; day++) {
    const before = billed;
    for (let wave = 0; wave < 6; wave++) await Promise.all(Array.from({ length: 25 }, () => attack(base, `10.${day}.${turn >> 8}.${turn++ & 255}`)));
    assert.ok(billed - before <= DAY, `day ${day} charged ${billed - before}`);
    if (day === 1) assert.ok(billed - before > DAY / 2, 'the attack reached Sarvam, or this proves nothing');
    t.mock.timers.tick(24 * 3_600_000);
  }
  assert.ok(billed <= LIMIT && billed > LIMIT * 0.8, `charged ${billed}`);
  assert.ok(spent() >= billed - 0.01, `the ledger says ${spent()}, Sarvam ${billed}`);
  // And the show goes on.
  const [statement, sample] = await attack(base, '192.0.2.1');
  assert.match(statement, /"type":"roast"/);
  assert.match(sample, /"recorded":true[^]*data:audio/);
  const page = books(await (await fetch(`${base}/api/spend`)).json());
  assert.equal(page.left.at(-1)[1], 'none, recordings play');
});

test('a server killed in the middle of a call has already counted it', async () => {
  let atSarvam;
  const mine = globalThis.fetch;
  globalThis.fetch = async (...a) => { atSarvam ??= spent(); return mine(...a); };
  await speak({ text: 'a'.repeat(100), speaker: 'x', language: 'hi-IN' });
  globalThis.fetch = mine;
  assert.ok(atSarvam >= 0.236, `${atSarvam}`);
  assert.equal(spent(), 0.236);
});

test('a line cut off by a crash is counted dear, and the next one is still read', async () => {
  fs.writeFileSync(ledger, '{"at":"2026-12-26T00:00:00Z","what":"x","rs":1}\n{"at":"2026-12-2');
  assert.equal(spent(), 4);
  await speak({ text: 'a'.repeat(100), speaker: 'x', language: 'hi-IN' });
  assert.equal(spent(), 4.236);
});

test('a ledger that cannot be read or written means nothing is sent, and the page says so and does not say zero', async (t) => {
  billed = 0;
  fs.mkdirSync(ledger); // a folder where the file should be
  t.after(() => fs.rmSync(ledger, { recursive: true, force: true }));
  await assert.rejects(speak({ text: 'hello', speaker: 'x', language: 'hi-IN' }), (e) => e instanceof SpendLimit && e.unsent);
  const base = await open(t);
  const [statement, sample] = await attack(base, '192.0.2.9');
  assert.match(statement, /"type":"roast"/);
  assert.match(sample, /"recorded":true/);
  assert.equal(billed, 0);
  const said = await (await fetch(`${base}/api/spend`)).json();
  assert.throws(() => books(said), /no count/);
  fs.rmSync(ledger, { recursive: true });
});

test('the spend page shows the limits the server keeps', async (t) => {
  const base = await open(t);
  assert.equal((await fetch(`${base}/spend`)).status, 200);
  const page = books(await (await fetch(`${base}/api/spend`)).json());
  assert.equal(page.spent, '₹0');
  assert.match(page.sum, /^of ₹40\./);
  assert.deepEqual(page.left, [['Spent today', '₹0 of ₹20'], ['New roasts left today', 'at least 16']]);
  assert.deepEqual(page.each.map((r) => r.map((s) => s.replaceAll('\u00a0', ' '))), [['Roasts that cost money', '4 an hour, 6 a day'], ['Statements read', '12 an hour, 40 a day']]);
});
