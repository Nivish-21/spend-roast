// Sarvam over plain fetch. Every call is priced before it is sent and refused if it could pass the limit.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const API = 'https://api.sarvam.ai';
export const DATA = process.env.DATA_DIR || '.data';
const LIMIT_RS = Number(process.env.SPEND_LIMIT_RS || 50);
const DAY_LIMIT_RS = Number(process.env.DAY_LIMIT_RS || LIMIT_RS);
if (!(LIMIT_RS > 0 && DAY_LIMIT_RS > 0)) throw new Error('SPEND_LIMIT_RS and DAY_LIMIT_RS have to be numbers of rupees'); // NaN would switch the limit off
const GST = 1.18; // in case tax comes out of the credits
const PRICE = { ttsPerChar: 2 / 1000, inPerToken: 10 / 1e6, outPerToken: 25 / 1e6, parsePage: 0.5 };

// unsent: the call was refused here, so nothing left for Sarvam.
export class SpendLimit extends Error { unsent = true; }
export class SarvamError extends Error {
  constructor(message, status, billed = false, unsent = false) { super(message); this.status = status; this.billed = billed; this.unsent = unsent; }
}

const ledger = path.join(DATA, 'spend.jsonl');
const TORN_RS = 3; // a line cut off by a crash is counted as more than any one call may cost

/** Rupees spent since the ledger began, or since a moment written the way the ledger writes it. */
export function spent(since = '') {
  let text;
  try { text = fs.readFileSync(ledger, 'utf8'); } catch (e) { return e.code === 'ENOENT' ? 0 : Infinity; } // cannot tell what was spent: spend nothing
  const total = text.split('\n').filter(Boolean).reduce((t, line) => {
    let l = null;
    try { l = JSON.parse(line); } catch {}
    return Number.isFinite(l?.rs) ? t + (l.at >= since ? l.rs : 0) : t + TORN_RS;
  }, 0);
  return +total.toFixed(5);
}

function write(what, rs) {
  // On a line of its own even when the one before was cut off.
  try { fs.mkdirSync(DATA, { recursive: true }); fs.appendFileSync(ledger, `\n${JSON.stringify({ at: new Date().toISOString(), what, rs: +rs.toFixed(5) })}\n`); } catch (e) { throw new SpendLimit(`the ledger cannot be written: ${e.code}`); }
}

/** For the page that shows it. */
export function accounts() {
  const today = new Date().toISOString().slice(0, 10);
  return { spent: spent(), limit: LIMIT_RS, today: spent(today), dayLimit: DAY_LIMIT_RS };
}

/** Rupees that may still be spent: under the whole limit, and under today's, so one busy day cannot use up the rest. */
export function left() {
  const a = accounts();
  return Math.min(a.limit - a.spent, a.dayLimit - a.today);
}

/** The most a call can cost is written down before it is sent, and put right when its price is known. So calls at the same
 *  moment cannot pass the limit together, a crash half way leaves too much counted and never too little, and with no ledger
 *  to write in nothing is sent. */
async function paid(what, worstRs, run) {
  const worst = worstRs * GST;
  if (worst > left()) throw new SpendLimit(`Rs ${left().toFixed(2)} left under the limit, this call could cost Rs ${worst.toFixed(2)}`);
  write(what, worst);
  const putRight = (rs) => { try { if (rs !== worstRs) write(`${what}, put right`, rs * GST - worst); } catch {} }; // failing that, the most it could cost stays counted
  try {
    const { value, rs } = await run();
    putRight(rs);
    return value;
  } catch (e) {
    if (e instanceof SarvamError && !e.billed) putRight(0); // any other fault: no answer was heard, it may have been billed, so it stays counted
    throw e;
  }
}

// When Sarvam fails three times in a row it is left alone for a minute, and nobody is kept waiting for it. After that
// minute one more failure is enough.
const REST_MS = 60_000;
let failed = 0;
let restUntil = 0;

/** body: an object goes as JSON, a FormData as it is, nothing at all makes it a GET. timeoutMs covers every attempt together. */
async function call(url, body, timeoutMs, headers = {}) {
  if (Date.now() < restUntil) throw new SarvamError('Sarvam is being left alone for a minute', 503, false, true);
  try {
    const answer = await attempt(url, body, Date.now() + timeoutMs, headers);
    failed = 0;
    return answer;
  } catch (e) {
    if (e.status === 402) console.error(new Date().toISOString(), 'Sarvam says there is no credit left');
    if (!(e instanceof SarvamError) || e.status >= 500) failed++;
    if (failed >= 3) { failed = 2; restUntil = Date.now() + REST_MS; }
    throw e;
  }
}

async function attempt(url, body, until, headers) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new SarvamError('SARVAM_API_KEY is not set', 0, false, true);
  for (let tries = 0; ; tries++) {
    const res = await fetch(`${API}${url}`, {
      method: body ? 'POST' : 'GET', headers: { 'api-subscription-key': key, ...(body && !(body instanceof FormData) && { 'content-type': 'application/json' }), ...headers },
      body: body instanceof FormData ? body : body && JSON.stringify(body), signal: AbortSignal.timeout(Math.max(1, until - Date.now())),
    });
    if (res.ok) return res.json();
    const detail = await res.json().catch(() => ({}));
    const again = res.status === 429 || res.status >= 500;
    const pause = (Number(res.headers.get('retry-after')) || 4 ** tries) * 1000 + Math.random() * 500;
    if (!again || tries >= 3 || Date.now() + pause >= until) throw new SarvamError(detail.error?.message || `Sarvam answered ${res.status}`, res.status);
    await new Promise((r) => setTimeout(r, pause));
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
    }, 12_000);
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
    const r = await call('/text-to-speech', body, 20_000);
    const sound = Buffer.from(r.audios.join(''), 'base64');
    if (keep) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, sound);
    }
    return { value: sound, rs: text.length * PRICE.ttsPerChar };
  });
}

const PARSE_WAIT_MS = 90_000;

/** Sarvam's Document AI reads pages that have no text in them. files: [{ bytes, name, type, pages }]. Returns its pages of
 *  blocks as they come. Sarvam keeps what it is sent for as long as the account's owner set, so the person is asked first; see server.js. */
export function parsePages(files) {
  const pages = files.reduce((t, f) => t + f.pages, 0);
  return paid('document reading', pages * PRICE.parsePage, async () => {
    const form = new FormData();
    for (const f of files) form.append('file', new File([f.bytes], f.name, { type: f.type }));
    form.set('language', 'en-IN');
    form.set('output_format', 'json');
    // The key makes a retry the same job, so a lost answer is not paid for twice.
    const { job_id: id } = await call('/doc-ai/v1/job/parse', form, 60_000, { 'idempotency-key': crypto.randomUUID() });
    const until = Date.now() + PARSE_WAIT_MS;
    const at = `/doc-ai/v1/job/${encodeURIComponent(id)}`;
    try {
      for (let status = ''; !/^(completed|partially_completed)$/.test(status);) {
        if (/^(failed|rejected)$/.test(status)) throw new Error(`document reading ${status}`);
        if (Date.now() > until) throw new Error('document reading took too long');
        await new Promise((r) => setTimeout(r, 700));
        ({ status } = await call(`${at}/status`, null, 15_000));
      }
      const got = await call(`${at}/results`, null, 30_000);
      return { value: got.documents.flatMap((d) => d.pages ?? []), rs: pages * PRICE.parsePage };
    } catch (e) {
      throw new SarvamError(e.message, e.status ?? 0, true); // the job was taken, so it is counted
    }
  });
}
