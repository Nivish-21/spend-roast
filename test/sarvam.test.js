import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-test-'));
process.env.SPEND_LIMIT_RS = '1';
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

test('ten calls at once cannot pass the limit together', async () => {
  globalThis.fetch = async () => (await new Promise((r) => setTimeout(r, 5)), answer());
  const all = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => say(String(i).repeat(100))));
  assert.ok(all.some((r) => r.reason instanceof SpendLimit));
  assert.ok(spent() <= 1, `spent ${spent()}`);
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
