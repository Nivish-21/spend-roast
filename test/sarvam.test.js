import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-test-'));
process.env.SPEND_LIMIT_RS = '3';
process.env.SARVAM_API_KEY = 'not-a-key';
const { speak, spent, SpendLimit } = await import('../src/sarvam.js');
test.after(() => fs.rmSync(process.env.DATA_DIR, { recursive: true }));

const say = (text, keep = true) => speak({ keep, text, speaker: 'x', language: 'hi-IN' });
const answer = () => new Response(JSON.stringify({ audios: [Buffer.from('mp3').toString('base64')] }));

test('the same words are paid for once', async () => {
  let calls = 0;
  globalThis.fetch = async () => (calls++, answer());
  assert.deepEqual(await say('a'.repeat(100)), await say('a'.repeat(100)));
  assert.equal(calls, 1);
  assert.ok(Math.abs(spent() - 0.236) < 1e-9); // 100 letters at Rs 2 a thousand, with 18% tax
});

test('reading pages is counted once the job is taken, even when it fails, and not when it is refused', async () => {
  const { parsePages } = await import('../src/sarvam.js');
  const page = [{ bytes: Buffer.from('x'), name: 'page-1.png', type: 'image/png', pages: 1 }];
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
  const start = spent();
  globalThis.fetch = async () => json({ error: { message: 'no' } }, 400);
  await assert.rejects(parsePages(page));
  assert.equal(spent(), start);
  const asked = [];
  globalThis.fetch = async (url, o) => {
    asked.push([o.method, String(url).replace('https://api.sarvam.ai', '')]);
    return json(url.endsWith('/parse') ? { job_id: 'j1' } : { status: 'failed' });
  };
  await assert.rejects(parsePages(page), { billed: true });
  assert.ok(Math.abs(spent() - start - 0.59) < 1e-9);
  assert.deepEqual(asked, [['POST', '/doc-ai/v1/job/parse'], ['GET', '/doc-ai/v1/job/j1/status']]);
});

test('many calls at once cannot pass the limit together', async () => {
  globalThis.fetch = async () => (await new Promise((r) => setTimeout(r, 5)), answer());
  const all = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => say(String(i).repeat(200))));
  assert.ok(all.some((r) => r.reason instanceof SpendLimit));
  assert.ok(spent() <= 3, `spent ${spent()}`);
});

test('a call that never answered is counted as paid', async () => {
  const before = spent();
  globalThis.fetch = async () => { throw new TypeError('network'); };
  await assert.rejects(say('z'));
  assert.ok(spent() > before);
});

test('a real person\'s roast is never written to disk', async () => {
  globalThis.fetch = async () => answer();
  const files = () => fs.readdirSync(process.env.DATA_DIR, { recursive: true }).filter((f) => f.endsWith('.mp3')).length;
  const before = files();
  assert.equal(String(await say('q', false)), 'mp3');
  assert.equal(files(), before);
});

test('after three failures in a row Sarvam is left alone, and the next call is refused at once and not counted', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new TypeError('network'); };
  for (let i = 0; i < 3; i++) await assert.rejects(say(`f${i}`));
  const [before, asked] = [spent(), calls];
  await assert.rejects(say('g'), { status: 503 });
  assert.deepEqual([spent(), calls], [before, asked]);
});

test('after the minute one more failure is a rest again, and one good answer ends it', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 120_000 });
  const down = async () => { throw new TypeError('network'); };
  globalThis.fetch = down;
  await assert.rejects(say('h'), { name: 'TypeError' }); // asked again, and it failed
  await assert.rejects(say('i'), { unsent: true });
  t.mock.timers.tick(61_000);
  globalThis.fetch = async () => answer();
  assert.ok(await say('j'));
  globalThis.fetch = down;
  await assert.rejects(say('k'), { name: 'TypeError' });
  await assert.rejects(say('l'), { name: 'TypeError' }); // one failure after a good answer is not a rest
});
