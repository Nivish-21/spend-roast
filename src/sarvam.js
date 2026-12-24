// Sarvam over plain fetch. Every call is priced before it is sent and refused if it could pass the limit.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const API = 'https://api.sarvam.ai';
const DATA = process.env.DATA_DIR || '.data';
const LIMIT_RS = Number(process.env.SPEND_LIMIT_RS || 60);
if (!(LIMIT_RS > 0)) throw new Error('SPEND_LIMIT_RS has to be a number of rupees'); // NaN would switch the limit off
const GST = 1.18; // in case tax comes out of the credits
const PRICE = { ttsPerChar: 2 / 1000, inPerToken: 10 / 1e6, outPerToken: 25 / 1e6, parsePage: 0.5 };

export class SpendLimit extends Error {}
export class SarvamError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

const ledger = path.join(DATA, 'spend.jsonl');
let held = 0; // rupees promised to calls still in flight

export function spent() {
  if (!fs.existsSync(ledger)) return 0;
  return fs.readFileSync(ledger, 'utf8').split('\n').filter(Boolean).reduce((t, l) => t + JSON.parse(l).rs, 0);
}

async function paid(what, worstRs, run) {
  const worst = worstRs * GST;
  if (spent() + held + worst > LIMIT_RS) throw new SpendLimit(`Rs ${LIMIT_RS} limit: Rs ${spent().toFixed(2)} already spent, this call could cost Rs ${worst.toFixed(2)}`);
  held += worst;
  const count = (rs) => {
    fs.mkdirSync(DATA, { recursive: true });
    fs.appendFileSync(ledger, `${JSON.stringify({ at: new Date().toISOString(), what, rs: +(rs * GST).toFixed(5) })}\n`);
  };
  try {
    const { value, rs } = await run();
    count(rs);
    return value;
  } catch (e) {
    if (!(e instanceof SarvamError)) count(worstRs); // no answer heard: it may have been billed, so count it as if it was
    throw e;
  } finally {
    held -= worst;
  }
}

async function call(url, body, timeoutMs) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new SarvamError('SARVAM_API_KEY is not set', 0);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${url}`, {
      method: 'POST', headers: { 'api-subscription-key': key, 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) return res.json();
    const detail = await res.json().catch(() => ({}));
    const again = res.status === 429 || res.status >= 500;
    if (!again || attempt >= 3) throw new SarvamError(detail.error?.message || `Sarvam answered ${res.status}`, res.status);
    await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after')) || 4 ** attempt) * 1000 + Math.random() * 500));
  }
}

/** One answer from Sarvam 105B, shaped by a JSON schema. Thinking is off: on the starter plan it eats all 4,096 tokens and answers nothing. */
export function askJson({ system, user, name, schema, temperature = 0.8, maxTokens = 1200 }) {
  const worst = ((system.length + user.length) * PRICE.inPerToken) + maxTokens * PRICE.outPerToken;
  return paid(`chat ${name}`, worst, async () => {
    const r = await call('/v2/chat/completions', {
      model: 'sarvam-105b', temperature, reasoning_effort: null, max_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_schema', json_schema: { name, schema, strict: true } },
    }, 90_000);
    const rs = r.usage.prompt_tokens * PRICE.inPerToken + r.usage.completion_tokens * PRICE.outPerToken;
    if (process.env.SARVAM_DEBUG) console.error(r.choices[0].finish_reason, r.usage.completion_tokens, r.usage.completion_tokens_details?.reasoning_tokens);
    let value = null; // cut short or malformed: paid for all the same, so it is counted before it is refused
    try { value = JSON.parse(r.choices[0].message.content); } catch {}
    return { value, rs };
  });
}

/** Speaks text with Bulbul v4 Flash and returns the mp3 bytes. keep: only for the invented people, whose clips are
 *  saved and paid for once. A real person's roast is never written to disk. */
export async function speak({ keep = false, text, speaker, language, pace = 1, pitch = 0, loudness = 1, temperature = 0.6 }) {
  const body = {
    text, speaker, language_code: language, model: 'bulbul:v4-flash', pace, pitch, loudness, temperature,
    speech_sample_rate: 24000, output_audio_codec: 'mp3', enable_preprocessing: true,
  };
  const file = path.join(DATA, 'clips', `${crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 20)}.mp3`);
  if (keep && fs.existsSync(file)) return fs.readFileSync(file);
  return paid(`voice ${speaker}`, text.length * PRICE.ttsPerChar, async () => {
    const r = await call('/text-to-speech', body, 60_000);
    const sound = Buffer.from(r.audios.join(''), 'base64');
    if (keep) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, sound);
    }
    return { value: sound, rs: text.length * PRICE.ttsPerChar };
  });
}
