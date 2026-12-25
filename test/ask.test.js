import test from 'node:test';
import assert from 'node:assert/strict';
import { ask, Trouble, statementForm } from '../public/ask.js';

const answer = (chunks, status = 200) => async () => new Response(new ReadableStream({ start(c) { for (const x of chunks) c.enqueue(new TextEncoder().encode(x)); c.close(); } }), { status });
const all = async (reply) => { globalThis.fetch = reply; const got = []; for await (const x of ask('/x')) got.push(x); return got; };

test('the two halves arrive whole however the network cuts them', async () => {
  const whole = `${JSON.stringify({ type: 'roast', lines: ['₹38 का order।'] })}\n${JSON.stringify({ type: 'voice', audio: 'a' })}\n`;
  assert.deepEqual((await all(answer([whole.slice(0, 20), whole.slice(20, 41), whole.slice(41)]))).map((x) => x.type), ['roast', 'voice']);
});

test('a voice that never arrives is said to be in writing, not left hanging', async () => {
  const got = await all(answer(['{"type":"roast","lines":[]}\n{"type":"vo']));
  assert.equal(got[1].audio, null);
  assert.ok(got[1].say);
});

test('every failure is a sentence, never a raw fault', async () => {
  const fails = [answer(['{"code":"needs-password","say":"This one is locked."}'], 422), answer(['<html>502 Bad Gateway nginx'], 502), answer(['']), answer(['not json\n']), async () => { throw new TypeError('Failed to fetch'); }];
  const said = [];
  for (const f of fails) await assert.rejects(all(f), (e) => (said.push([e.code, e.message]), e instanceof Trouble));
  assert.deepEqual(said.map(([c]) => c), ['needs-password', 'lost', 'lost', 'lost', 'offline']);
  assert.doesNotMatch(said.map(([, m]) => m).join(), /502|nginx|JSON|fetch|token/i);
  // The file may already have been read when a request fails, so no failure may say where it is.
  assert.doesNotMatch(said.map(([, m]) => m).join(), /never left|not sent|still on|this phone/i);
});

test('an answer that is not in our words is not repeated, and says what to do', async () => {
  for (const f of [answer(['<html>502 Bad Gateway nginx'], 502), answer(['Application failed to respond'], 502)]) {
    await assert.rejects(all(f), { code: 'lost', message: 'The roast did not come back. Check your connection and try again.' });
  }
});

test('a line of trouble half way is trouble, and being read is not yet a roast', async () => {
  await assert.rejects(all(answer(['{"type":"read","payments":3}\n{"type":"trouble","code":"too-clean","say":"Nothing to roast."}\n'])), { code: 'too-clean', message: 'Nothing to roast.' });
  await assert.rejects(all(answer(['{"type":"read","payments":3}\n'])), { code: 'lost' });
});

test('a statement is never sent under its own name, which often holds the account number', () => {
  const form = statementForm({ file: new File(['x'], '50100012345678_NOV.pdf'), language: 'tamil', seen: ['late-0'] });
  assert.equal(form.get('file').name, 'statement.pdf');
  assert.equal(form.get('password'), null);
});
