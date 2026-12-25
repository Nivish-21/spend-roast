// Two things only the owner decides, and the page has to work whichever way they go: which voice goes first, and how long Sarvam keeps a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { VOICES, LANGUAGES, anyVoice } from '../src/voice.js';
import { PEOPLE, recorded } from '../src/people.js';
import { keeps } from '../src/server.js';

const withSetting = (env, code) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: new URL('..', import.meta.url), env: { PATH: process.env.PATH, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));

test('any of the six voices can go first, and nobody is left without a roast', () => {
  for (const first of Object.values(VOICES).flat()) for (const language of LANGUAGES) {
    const theirs = VOICES[language].includes(first);
    for (const random of [() => 0, () => 0.99]) {
      assert.equal(anyVoice(language, random, first) === first, theirs || VOICES[language].at(random() ? -1 : 0) === first);
      for (const who of Object.keys(PEOPLE)) assert.ok(recorded(who, language, [], false, random, first)?.sound);
    }
    if (theirs) assert.equal(recorded('kabir', language, [], false, () => 0.5, first).speaker, first); // all six are on Kabir
  }
});

test('the voice put first is heard once, and then the others', () => {
  const one = recorded('kabir', 'hinglish', [], false, () => 0, 'chirag_hi_social');
  const two = recorded('kabir', 'hinglish', [one.roast.id], false, () => 0, 'chirag_hi_social');
  assert.equal(one.speaker, 'chirag_hi_social');
  assert.notEqual(two.roast.id, one.roast.id);
});

test('the voice is a setting, and a misspelt one stops the start', () => {
  const code = "import { anyVoice } from './src/voice.js'; console.log(JSON.stringify(Array.from({ length: 20 }, () => anyVoice('tamil'))))";
  assert.deepEqual(new Set(withSetting({ FIRST_VOICE: 'gokul_ta_narration' }, code)), new Set(['gokul_ta_narration']));
  assert.throws(() => withSetting({ FIRST_VOICE: 'gokul' }, code));
});

test('however long Sarvam keeps pictures, a scanned statement is told what to bring, and no picture is taken, with the production limits', async () => {
  const code = `
    import settings from './scripts/production.json' with { type: 'json' };
    Object.assign(process.env, settings, { DATA_DIR: './.data/none' });
    const { makeServer } = await import('./src/server.js');
    const { makePdf } = await import('./test/look-alikes.js');
    let sent = 0;
    const { readStatement } = await import('./src/statement.js'); // not in its thread, which cannot start from code given on a command line
    const s = makeServer({ read: readStatement, scan: async () => { sent++; } });
    await new Promise((go) => s.listen(0, '127.0.0.1', go));
    const ask = async (field, bytes) => { const f = new FormData(); f.set(field, new File([bytes], 'x')); f.set('agreed', 'yes'); return (await (await fetch('http://127.0.0.1:' + s.address().port + '/api/statement', { method: 'POST', body: f })).json()).code; };
    console.log(JSON.stringify([await ask('file', makePdf([[]])), await ask('page', Buffer.from('89504e470d0a1a0a0000', 'hex')), sent]));
    process.exit();`;
  for (const days of ['', '1', '30', '45']) assert.deepEqual(withSetting({ SCANS_KEPT_DAYS: days }, code), ['no-scans', 'no-scans', 0], days);
});

test('every sentence about pictures says the number of days that is set, or none', () => {
  const code = "import { SAY } from './src/server.js'; console.log(JSON.stringify([SAY.picture, SAY['not-agreed']]))";
  for (const [days, said] of [['1', 'for up to a day'], ['30', 'for up to 30 days']]) for (const s of withSetting({ SCANS_KEPT_DAYS: days }, code)) assert.ok(s.includes(said), s);
  for (const days of ['', '0', '-3', 'on', 'forever']) for (const s of withSetting({ SCANS_KEPT_DAYS: days }, code)) assert.doesNotMatch(s, /\d|NaN|up to/);
  assert.equal(keeps(0), 'for a while');
});
