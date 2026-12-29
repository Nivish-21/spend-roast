// The page and the three things it can ask for. Statements live in memory for as long as it takes to answer, and no longer.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { finished } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { readSafely as readStatement } from './reader.js';
import { MAX_BYTES } from './pdf.js';
import { roast as writeRoast, tell as writeConfession, choices } from './roast.js';
import { factsOf, leading, fits, around, shelf } from './confess.js';
import { confession } from '../public/questions.js';
import { lastFullMonth } from './month.js';
import { left, accounts, parsePages, DATA } from './sarvam.js';
import { rowsFromScan } from './scan.js';
import { PEOPLE, RECORDED, recorded } from './people.js';
import { LANGUAGES, FIRST_VOICE, anyVoice, say as sayAloud } from './voice.js';
import { limiter, gate, visitor, LIMITS } from './limits.js';

const LAST_ANSWERS_MS = 19_000; // a roast takes 18 seconds at the very worst; scripts/production.json allows 20 before it is cut off
const VOICE_WAIT_MS = 8000; // the default: a voice takes one or two seconds; past this the roast goes on in writing
export const LIVE_ROAST_RS = 1.2; // the most one written and spoken roast has cost, with room
const MAX_PICTURES = 4;
const SCAN_NEEDS_RS = 12; // reading a scan costs four roasts, so it stops first and leaves the rest for them
const FORM_ROOM = 64 * 1024; // the password, the language and the form's own wrapping
// The page has no way yet to choose a picture, cover a name on it and say yes. Until it has, pictures are closed whatever is set,
// or a visitor would be told to do what they cannot. Before this is true: one scan needs more money than a day has (SCAN_NEEDS_RS).
const PAGE_TAKES_PICTURES = false;
// How many days Sarvam keeps a picture, as its account's owner set it there. Until that is known they stay closed as well.
const KEPT_DAYS = Number(process.env.SCANS_KEPT_DAYS) > 0 ? Number(process.env.SCANS_KEPT_DAYS) : 0;

/** Said only when pictures are open, so with a number; without one it promises nothing. */
export const keeps = (days) => (days ? `for up to ${days === 1 ? 'a day' : `${days} days`}` : 'for a while');

// What a visitor reads when something does not work. Nothing else about a fault ever leaves the server.
export const SAY = {
  'not-pdf': 'That is not a PDF. Download the statement from your bank or UPI app as a PDF and drop that in.',
  'too-big': 'That file is too big to read here. One month is all this needs.',
  'too-many-pages': 'That is a very long statement. Download just last month and try again.',
  'needs-password': 'This one is locked. Type the password your bank gave you. It only opens this file and is never saved.',
  'wrong-password': 'That password did not open it. Banks often use your name and date of birth, or your customer ID.',
  broken: 'This PDF would not open. Download it again from your bank or UPI app and give it another go.',
  'too-slow': 'This one took too long to read. Download just last month and try again.',
  picture: `There is no text in this one, so it is a picture and Sarvam has to read it, and keeps it ${keeps(KEPT_DAYS)}. Cover your name and account number first.`,
  'not-agreed': `Sarvam keeps pictures ${keeps(KEPT_DAYS)}. Tick the box if that is all right, or use the PDF from your bank, which we read ourselves.`,
  'not-a-picture': 'Pictures have to be PNG or JPG.',
  'too-many-pictures': `Up to ${MAX_PICTURES} pages at a time. One month is all this needs.`,
  'no-scans': 'There is no text to read in this one. It may be a picture, and those are not open yet. The PDF straight from your bank or UPI app is what this needs.',
  'not-a-statement': 'No payments found in this one. It reads statements from HDFC, SBI, ICICI, PhonePe and Google Pay.',
  'does-not-add-up': 'The payments in this one do not add up to its own balance, and nobody gets roasted on wrong numbers. Try downloading it again.',
  'too-clean': 'Nothing here adds up to a habit worth roasting. Try another month.',
  'too-honest': 'Either you are a saint or you are lying. Your statement would know.',
  'no-file': 'Pick a statement first.',
  slow: 'That is a lot of roasting. Come back in a while.',
  busy: 'A few people are being roasted right now. Try again in a minute.',
  quiet: 'The voice is resting, so this one is in writing.',
  lost: 'That went wrong on our side, not yours. Try once more.',
  nowhere: 'There is nothing here.',
};

// Stands in for the writer when it may not be asked.
const unasked = async () => { throw Object.assign(new Error('not asked'), { unsent: true }); };

class Told extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8' };
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-opener-policy': 'same-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

// Read once when the server starts, so a request can only ever name a file that was already there.
function pageFiles(dir) {
  const files = new Map();
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }) : []) {
    const type = TYPES[path.extname(f.name)];
    if (!f.isFile() || !type) continue;
    const full = path.join(f.parentPath, f.name);
    const body = fs.readFileSync(full);
    const url = `/${path.relative(dir, full).split(path.sep).join('/')}`;
    files.set(url.replace(/(\/index)?\.html$/, '') || '/', { body, type, tag: `"${crypto.createHash('sha256').update(body).digest('hex').slice(0, 16)}"` });
  }
  return files;
}

/** The part of a film that was asked for, first and last byte. An iPhone plays no film from a server that cannot send one in parts.
 *  Nothing, when the whole is wanted or the wish cannot be read; first after last, when it lies outside. */
function part(range, size) {
  const [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(range ?? '') ?? [];
  if (!a && !b) return [];
  if (!a) return Number(b) ? [Math.max(0, size - Number(b)), size - 1] : [1, 0];
  const [from, to] = [Number(a), b ? Math.min(Number(b), size - 1) : size - 1];
  return b && Number(b) < from ? [] : from >= size ? [1, 0] : [from, to];
}

async function bodyOf(req, most) {
  if (Number(req.headers['content-length']) > most) throw new Told('too-big', 413);
  const parts = [];
  let size = 0;
  for await (const p of req) {
    size += p.length;
    if (size > most) throw new Told('too-big', 413);
    parts.push(p);
  }
  return Buffer.concat(parts);
}

async function formOf(req) {
  const type = String(req.headers['content-type'] ?? '');
  if (!type.startsWith('multipart/form-data')) throw new Told('no-file');
  const body = await bodyOf(req, MAX_BYTES + FORM_ROOM);
  const form = await new Response(body, { headers: { 'content-type': type } }).formData().catch(() => { throw new Told('no-file'); });
  const text = (k, most) => (typeof form.get(k) === 'string' ? form.get(k).slice(0, most) : '');
  const file = form.get('file');
  return { file: file instanceof File && file.size ? Buffer.from(await file.arrayBuffer()) : null, password: text('password', 200) || undefined, language: languageOf(text('language', 20)), seen: seenOf(text('seen', 2000)), agreed: text('agreed', 5) === 'yes', pictures: await Promise.all(form.getAll('page').filter((p) => p instanceof File).slice(0, MAX_PICTURES + 1).map(async (p) => Buffer.from(await p.arrayBuffer()))) };
}

/** What a picture is by its first bytes, whatever it says it is. */
const pictureType = (b) => (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'png' : b.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? 'jpeg' : null);

const languageOf = (s) => (LANGUAGES.includes(s) ? s : LANGUAGES[0]);
const seenOf = (s) => String(s ?? '').split(',').filter((x) => /^[a-z]+-\d$/.test(x)).slice(0, 100);

// Only the kind of fault and where in our code it was. The message may quote what the visitor sent, so it stays out.
const note = (where, e) => console.error(new Date().toISOString(), where, e?.name ?? 'Error', e?.status ?? '', String(e?.stack ?? '').split('\n').filter((l) => /^\s+at .*\/src\//.test(l)).slice(0, 2).map((l) => l.trim().replace(/\(?file:.*\/src\//, '(src/')).join(' < '));

/** Everything that touches the outside can be handed in, so the tests pay for nothing. */
export function makeServer({ dir = fileURLToPath(new URL('../public/', import.meta.url)), read = readStatement, write = writeRoast, voice = sayAloud, tell = writeConfession, kept = shelf(path.join(DATA, 'confessions')), scan = parsePages, money = left, books = accounts, scans = PAGE_TAKES_PICTURES && KEPT_DAYS > 0, visitorHeader = process.env.VISITOR_HEADER?.toLowerCase(), now = Date.now, voiceWaitMs = VOICE_WAIT_MS } = {}) {
  const files = pageFiles(dir);
  const mayAsk = limiter(LIMITS.asks, now);
  const mayRead = limiter(LIMITS.statements, now);
  const mayPay = limiter(LIMITS.paid, now);
  const mayScan = limiter(LIMITS.scans, now);
  // The smallest host this is meant for has 512 MB. Reading one statement may take 192 of them, and a file with its copies 25.
  const holding = gate(3, 12); // from its first byte until it is read
  const reading = gate(1, 3);

  // The words go out as soon as they are true, the voice a second or two later, on the same answer: one JSON object to a line.
  const start = (res) => res.writeHead(200, { ...HEADERS, 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const send = (res, o) => res.write(`${JSON.stringify(o)}\n`);
  const aloud = (sound) => ({ type: 'voice', audio: `data:audio/mpeg;base64,${sound.toString('base64')}` });
  const silent = { type: 'voice', audio: null, say: SAY.quiet };

  /** The sound, or nothing when it failed or took too long. */
  function inTime(sound) {
    let clock;
    const late = new Promise((_, no) => { clock = setTimeout(() => no(new Error('voice too slow')), voiceWaitMs); });
    return Promise.race([sound, late]).catch((e) => note('voice', e)).finally(() => clearTimeout(clock));
  }

  /** No statement: five answers. A roast that was spoken before is played when every word of it is true of these answers too;
   *  a new one is kept for the next person, without anything that says who confessed. */
  async function confess(req, res, who) {
    const form = new URLSearchParams((await bodyOf(req, 4096)).toString());
    const answers = String(form.get('answers') ?? '');
    const c = /^\d(\.\d)*$/.test(answers) ? confession(answers.split('.').map(Number)) : null;
    if (!c) throw new Told('lost');
    const language = languageOf(form.get('language'));
    const seen = seenOf(form.get('seen'));
    const { facts: all, cap } = factsOf(c);
    const facts = leading(all, language, seen);
    if (!facts.length || !cap) throw new Told('too-honest');
    const spoken = [...RECORDED.filter((r) => r.language === language).map(({ roast: { rows, ...r }, ...x }) => ({ ...x, ...r })), ...kept.all.filter((r) => r.language === language)]
      .flatMap((r) => { const why = fits(r, facts, cap); return why ? [{ speaker: r.speaker, sound: r.sound, roast: { ...around(c, cap, why, now()), lines: r.lines, worry: r.worry, cap: r.cap, by: r.by, ...(r.english && { english: r.english }) } }] : []; });
    const fresh = spoken.filter((r) => !seen.includes(r.roast.id));
    if (fresh.length) return play(res, fresh.find((r) => r.speaker === FIRST_VOICE) ?? fresh[0]);
    // Every joke was heard: the one from longest ago once more, not a new version of it for money.
    const heardAll = choices(facts, language).every((x) => seen.includes(x.id));
    const unpaid = !(heardAll && spoken.length) && (money() < LIVE_ROAST_RS || !mayPay(who));
    if ((heardAll || unpaid) && spoken.length) return play(res, spoken.sort((a, b) => seen.lastIndexOf(a.roast.id) - seen.lastIndexOf(b.roast.id))[0]);
    const told = await tell(facts, cap, language, { seen, ...(unpaid && { write: unasked }) });
    if (!told) throw new Told('too-honest');
    const { fact, joke, ...said } = told;
    start(res);
    const roast = { ...around(c, cap, { id: said.id, fact, joke }, now()), ...said };
    return speakTo(res, roast, language, unpaid ? { unpaid } : {}, (r) => kept.add({ ...said, language, facts: roast.given.facts, ...r }));
  }

  function play(res, clip) {
    start(res);
    send(res, { type: 'roast', recorded: true, speaker: clip.speaker, ...clip.roast });
    send(res, aloud(clip.sound));
    res.end();
  }

  /** A real person's roast. The answer has already begun, with how many payments were read. */
  async function speakTo(res, roast, language, notes, keep) {
    const speaker = anyVoice(language);
    send(res, { type: 'roast', recorded: false, speaker, ...roast, ...notes });
    if (notes.unpaid) send(res, silent);
    else if (!res.destroyed) { // nobody is left to hear it: do not pay for it
      const sound = await inTime(voice(roast, language, speaker, false));
      send(res, sound ? aloud(sound) : silent);
      if (sound) try { keep?.({ speaker, sound }); } catch (e) { note('keep', e); } // it was heard; the next one is only paid for again
    }
    res.end();
  }

  /** An invented person: a recorded roast first, a new one written live when those are heard, a recorded one again when the money or the visitor's turns are used up. */
  async function sample(req, res, who, query) {
    const person = Object.hasOwn(PEOPLE, query.get('who')) ? PEOPLE[query.get('who')] : null;
    if (!person) throw new Told('nowhere', 404);
    const language = languageOf(query.get('language'));
    const seen = seenOf(query.get('seen'));
    const fresh = recorded(person.id, language, seen);
    if (fresh) return play(res, fresh);
    const old = recorded(person.id, language, seen, true);
    if (money() < LIVE_ROAST_RS || !mayPay(who)) {
      if (old) return play(res, old);
      throw new Told('slow', 429);
    }
    // Nobody's words are waited for here, so a voice that fails is a reason to play a recorded roast, not a silent one.
    const roast = await write(person.rows, language, { seen });
    const speaker = anyVoice(language);
    const sound = await inTime(voice(roast, language, speaker, true));
    if (!sound && old) return play(res, old);
    start(res);
    send(res, { type: 'roast', recorded: false, speaker, ...roast });
    send(res, sound ? aloud(sound) : silent);
    return res.end();
  }

  /** Only with a yes: this is the one thing a visitor gives us that leaves this server. The page has already covered what they hid. */
  async function readPictures(who, pictures, agreed) {
    if (!scans) throw new Told('no-scans', 503); // off until how long Sarvam keeps a picture is settled, see docs/status.md
    if (!agreed) throw new Told('not-agreed');
    if (pictures.length > MAX_PICTURES) throw new Told('too-many-pictures');
    const types = pictures.map(pictureType);
    if (types.includes(null)) throw new Told('not-a-picture');
    if (money() < SCAN_NEEDS_RS || !mayScan(who)) throw new Told('no-scans', 503);
    const pages = await scan(pictures.map((bytes, i) => ({ bytes, name: `page-${i + 1}.${types[i]}`, type: `image/${types[i]}`, pages: 1 }))).catch((e) => { note('scan', e); throw new Told('no-scans', 503); });
    return rowsFromScan(pages);
  }

  async function statement(req, res, who) {
    if (!mayRead(who)) throw new Told('slow', 429);
    const turn = await holding(async () => {
      const { file, password, pictures, agreed, language, seen } = await formOf(req);
      if (!file && !pictures.length) throw new Told('no-file');
      const { value } = pictures.length ? { value: await readPictures(who, pictures, agreed) } : await reading(() => read(file, password));
      return { ...value, language, seen, scanned: pictures.length > 0 }; // and the file is let go of
    });
    if (turn.busy) throw new Told('busy', 503);
    const { rows, badPages, unread, language, seen, scanned } = turn.value;
    // Out of money or out of turns, the roast is still theirs and still true: written from the joke book, not spoken.
    const unpaid = money() < LIVE_ROAST_RS || !mayPay(who);
    start(res);
    send(res, { type: 'read', payments: lastFullMonth(rows).length }); // at once: now they know it arrived
    const roast = await write(rows, language, { seen, ...(unpaid && { write: unasked }) });
    if (!roast) throw new Told('too-clean');
    return speakTo(res, roast, language, { badPages, unread, scanned, ...(unpaid && { unpaid }) });
  }

  async function answer(req, res) {
    if (!req.url.startsWith('/') || !URL.canParse(`http://here${req.url}`)) throw new Told('nowhere', 404);
    const url = new URL(`http://here${req.url}`);
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (url.pathname === '/healthz') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
      if (url.pathname === '/api/spend') return res.writeHead(200, { ...HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify({ ...books(), roast: LIVE_ROAST_RS, visitor: LIMITS }));
      const f = files.get(url.pathname);
      // A person who mistyped the address gets the page, not a line of code.
      if (!f && String(req.headers.accept).includes('text/html')) return res.writeHead(302, { ...HEADERS, location: '/' }).end();
      if (!f) throw new Told('nowhere', 404);
      const head = { ...HEADERS, 'content-type': f.type, 'cache-control': 'no-cache', etag: f.tag };
      if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, head).end();
      const [from, to] = part(req.headers.range, f.body.length);
      if (f.type === 'video/mp4') head['accept-ranges'] = 'bytes';
      if (f.type !== 'video/mp4' || from === undefined) return res.writeHead(200, { ...head, 'content-length': f.body.length }).end(req.method === 'HEAD' ? undefined : f.body);
      if (from > to) return res.writeHead(416, { ...head, 'content-range': `bytes */${f.body.length}` }).end();
      return res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${f.body.length}`, 'content-length': to - from + 1 }).end(req.method === 'HEAD' ? undefined : f.body.subarray(from, to + 1));
    }
    if (req.method !== 'POST') throw new Told('nowhere', 405);
    // Another site must not spend a visitor's turns or our money.
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin') throw new Told('nowhere', 403);
    const who = visitor(req, visitorHeader);
    if (!mayAsk(who)) throw new Told('slow', 429);
    if (url.pathname === '/api/sample') return sample(req, res, who, url.searchParams);
    if (url.pathname === '/api/confession') return confess(req, res, who);
    if (url.pathname === '/api/statement') return statement(req, res, who);
    throw new Told('nowhere', 404);
  }

  const server = http.createServer({ requestTimeout: 45_000, headersTimeout: 15_000, keepAliveTimeout: 10_000, maxHeaderSize: 16_384 }, (req, res) => {
    res.on('error', () => {}); // the visitor closed the page; there is nobody to tell
    answer(req, res).catch(async (e) => {
      if (e?.code === 'picture' && !scans) e = new Told('no-scans', 422);
      const known = Object.hasOwn(SAY, e?.code ?? '');
      if (!known) note(req.url.split('?')[0].slice(0, 40), e);
      const code = known ? e.code : 'lost';
      if (res.headersSent) { if (!res.writableEnded) res.end(`${JSON.stringify({ type: 'trouble', code, say: SAY[code] })}\n`); return; }
      // A browser that is still sending would never see the answer, so a file of a fair size is taken in and dropped first.
      if (!req.complete && Number(req.headers['content-length']) <= MAX_BYTES + FORM_ROOM) await finished(req.resume()).catch(() => {});
      // Anything bigger is not worth reading: the line is closed after the answer.
      res.writeHead(e?.status ?? (known ? 422 : 500), { ...HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(!req.complete && { connection: 'close' }) });
      res.end(JSON.stringify({ code, say: SAY[code] }));
    });
  });
  server.maxConnections = 300;
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // On Railway the ledger has to be on the disk that is kept. Without it every restart would forget what was spent.
  if (process.env.RAILWAY_ENVIRONMENT_ID && process.env.RAILWAY_VOLUME_MOUNT_PATH !== process.env.DATA_DIR) {
    console.error('No kept disk at DATA_DIR, so this does not start.');
    process.exit(1);
  }
  const port = Number(process.env.PORT || 4173);
  process.on('unhandledRejection', (e) => note('unhandled', e));
  const server = makeServer().listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Spend Roast on http://localhost:${port}`));
  // A host stops the old copy when a new one is up. Whoever is being roasted hears it to the end, nobody new comes in, and it
  // leaves without an error. scripts/production.json starts it without npm, which would keep this signal to itself, and gives it the time.
  process.on('SIGTERM', () => {
    server.close(() => process.exit());
    setInterval(() => server.closeIdleConnections(), 250);
    setTimeout(() => process.exit(), LAST_ANSWERS_MS);
  });
}
