import { ask, sampleUrl, statementForm, confessionForm, Trouble } from './ask.js';
import { questions, shown } from './questions.js';
import { wake, load, play } from './sound.js';
import { figure } from './timing.js';
import { draw, letters } from './picture.js';
import { trail } from './trail.js';
import { told, credit, gaps, capSum, confessedSum } from './claims.js';

const $ = (id) => document.getElementById(id);
const LANG = { hinglish: 'hi', tamil: 'ta' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MOST_BYTES = 5 * 1024 * 1024;
const ROWS_AT_FIRST = 8;
const CAP_ROWS_AT_FIRST = 5;
const LONG_MS = 3000; // after this the card says that the voice is still coming
const BEAT_MS = 800; // how long "106 payments." stands before the voice starts
const still = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)');
const rs = (n) => `₹${n.toLocaleString('en-IN', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const monthOf = (m) => MONTHS[Number(m.slice(5)) - 1];

// What this visit knows. The statement stays here in memory until the visitor starts over or leaves.
const now = { language: document.querySelector('[data-language][aria-pressed=true]').dataset.language, who: null, file: null, answers: null, password: '', seen: {}, roast: null, clip: null, stop: null, trip: null };
let last = null; // the last roast that was heard, until the visitor starts over or leaves
const steps = trail(window, { front: () => front(), again: () => again() });
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

// ---- what is on the card -------------------------------------------------------------------------------------------

function put(at, face) {
  if (at !== 'door') { steps.leave(); $('last').hidden = true; }
  document.body.dataset.at = at;
  for (const f of $('card').children) f.hidden = f.id !== face;
  if (face !== 'line') $('card').classList.remove('out');
  $('cut').hidden = true;
}

function buttons(where, list) {
  $(where).replaceChildren(...list.map(([text, act]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', act);
    return b;
  }));
}

/** A sentence on the card, with what to do about it. */
function say(text, { more = '', list: items = [], acts = [], unlock = false, short = false, focus = true } = {}) {
  hideResult();
  put('note', 'note');
  $('note').classList.toggle('short', short);
  $('note-say').textContent = text;
  $('note-more').textContent = more;
  $('note-steps').hidden = !items.length;
  $('note-steps').replaceChildren(...items.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
  $('unlock').hidden = !unlock;
  buttons('note-acts', acts);
  if (unlock) { $('password').value = ''; $('password').focus(); } else if (focus) $('note-say').focus({ preventScroll: true });
}

function hideResult() {
  for (const id of ['proof', 'share', 'under', 'english', 'real']) $(id).hidden = true;
  $('hush').textContent = '';
}

/** The biggest size at which the text stays inside its box, for any language and any word length. */
function fit(el, box, most, least = 18) {
  const style = getComputedStyle(box);
  const width = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  let lo = least; let hi = most;
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    el.style.setProperty('--fit', `${mid}px`);
    const r = el.getBoundingClientRect();
    const widest = Math.max(el.scrollWidth, ...[...el.children].map((c) => c.getBoundingClientRect().width));
    if (r.height <= height && widest <= width + 0.5) lo = mid; else hi = mid;
  }
  el.style.setProperty('--fit', `${lo}px`);
}

// ---- the performance -----------------------------------------------------------------------------------------------

const linesOf = (r) => [...r.lines, r.worry, r.cap];

function showLine(text, language, isMoney) {
  const p = document.createElement('p');
  p.lang = LANG[language];
  text.trim().split(/\s+/).forEach((w, i) => {
    const span = document.createElement('span');
    const inner = document.createElement('i');
    inner.textContent = w;
    if (isMoney && w.includes('₹')) inner.className = 'money';
    span.append(inner);
    if (i) p.append(' ');
    p.append(span);
  });
  $('line').replaceChildren(p);
  fit(p, $('line'), innerWidth < 700 ? 84 : 128);
  return [...p.children];
}

/** What a line means, under the card. Only a recorded roast has this. */
function showEnglish(text) {
  $('english').textContent = text ?? '';
  $('english').hidden = !text;
}

function showGuest() {
  $('guest').textContent = now.who ? `Guest of honour: ${nameOf(now.who)}` : 'Guest of honour: you';
  $('under').hidden = false;
}

function perform() {
  const { roast, clip, language } = now;
  now.stop?.();
  const lines = linesOf(roast);
  const starts = clip.words.map((l) => l[0].from);
  const big = figure(roast.lines, clip.words);
  const cut = $('cut').firstElementChild;
  put('show', 'line');
  $('share').hidden = true;
  showGuest();
  $('skip').hidden = false;
  $('replay').hidden = true;
  showRows(roast);
  $('hush').textContent = roast.quiet ?? (touch.matches ? 'No sound? Check the switch on the side of your phone.' : '');
  scrollTo({ top: 0, behavior: 'instant' });
  if (big) {
    cut.textContent = big.text;
    $('cut').hidden = false;
    $('cut').style.visibility = 'hidden';
    cut.style.setProperty('--fit', '100px');
    cut.style.setProperty('--fit', `${Math.min((innerWidth * 0.92 * 100) / cut.offsetWidth, innerHeight * 0.8)}px`);
    $('cut').hidden = true;
    $('cut').style.visibility = '';
  }

  let on = -1;
  let spans = [];
  let buzzed = false;
  now.stop = play(clip, {
    refused: () => { $('hush').textContent = 'Your browser kept the sound off. Press play it again to hear it.'; $('replay').hidden = false; },
    done: finish,
    tick(t) {
      const l = Math.max(0, starts.findLastIndex((s) => s <= t));
      if (l !== on) {
        on = l;
        $('card').classList.toggle('out', l === lines.length - 2); // the yearly line, with the lights out
        spans = showLine(lines[l], language, l === lines.length - 2);
        showEnglish(roast.english?.[l]);
      }
      clip.words[l].forEach((w, k) => {
        spans[k].classList.toggle('said', t >= w.from);
        spans[k].classList.toggle('now', t >= w.from && t < w.to);
      });
      const inCut = Boolean(big) && !still.matches && t >= big.from && t < big.to;
      if ($('cut').hidden === inCut) $('cut').hidden = !inCut;
      if (inCut && !buzzed) { buzzed = true; navigator.vibrate?.(30); }
    },
  });
}

function finish() {
  now.stop?.();
  now.stop = null;
  const { roast, who, language } = now;
  put('end', 'end');
  const name = who ? nameOf(who) : null;
  // The figure stands below in full, so what is left of the line is its last blow.
  $('end-say').textContent = roast.cap.replace(/^[^।]*?₹[^।.]*[।.]\s+/, '');
  $('end-say').lang = LANG[language];
  showEnglish(roast.english?.at(-1));
  $('end-cap').textContent = rs(roast.limit);
  $('end-sum').textContent = roast.confessed ? `By your own confession: ${rs(roast.spent)} a month on ${roast.habit}. The cap for ${nextMonth(roast.month)} is half of that, rounded down. That keeps ${rs(roast.saves)}.` : `${name ? `${name}'s` : 'Your'} cap on ${roast.habit} for ${nextMonth(roast.month)}: half of the ${rs(roast.spent)} it cost in ${monthOf(roast.month)}, rounded down. That keeps ${rs(roast.saves)}.`;
  buttons('end-acts', name
    ? [['Roast my statement', bring], [`Another one for ${name}`, () => start()]]
    : [[isLocked() ? 'Cap locked' : 'Lock this cap', lock], ['Roast me again', () => start()]]);
  const big = $('end-cap');
  big.style.setProperty('--fit', '40px');
  const room = $('end').clientHeight - parseFloat(getComputedStyle($('end')).paddingTop) * 2 - ['end-say', 'end-sum', 'end-acts'].reduce((t, id) => t + $(id).offsetHeight, 0) - 28;
  const ratio = big.scrollWidth && (() => { const r = document.createRange(); r.selectNodeContents(big); return r.getBoundingClientRect().width / 40; })();
  big.style.setProperty('--fit', `${Math.max(44, Math.min(room / 0.95, (big.clientWidth * 0.98) / ratio, 260))}px`);
  $('real').hidden = !roast.confessed;
  $('skip').hidden = true;
  $('replay').hidden = false;
  if (scrollY < $('card').offsetHeight) scrollTo({ top: 0, behavior: 'instant' }); // unless they are already down among the payments
  $('hush').textContent = credit(roast);
  showRows(roast, true);
  showWords(roast, language);
  $('end-say').focus({ preventScroll: true });
}

// ---- the proof -----------------------------------------------------------------------------------------------------

const dayOf = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;
const clockOf = (t) => (t ? `${Number(t.slice(0, 2)) % 12 || 12}:${t.slice(3)} ${Number(t.slice(0, 2)) < 12 ? 'AM' : 'PM'}` : '');

/** Fills one list. The payments a joke names are always among the first ones shown. */
function list(id, button, rows, first, all) {
  const main = rows.filter((x) => x.main);
  const others = rows.filter((x) => !x.main);
  const some = all ? rows : rows.filter((x) => x.main || others.indexOf(x) < first - main.length);
  const timed = rows.some((x) => x.time);
  $(id).replaceChildren(...some.map((x) => {
    const tr = document.createElement('tr');
    if (x.main) tr.className = 'main';
    for (const [k, text] of [dayOf(x.date), clockOf(x.time), x.payee, rs(x.amount / 100)].entries()) {
      const td = document.createElement('td');
      td.textContent = text;
      if (k === 1 && !timed) td.hidden = true;
      tr.append(td);
    }
    return tr;
  }));
  $(button).hidden = some.length === rows.length;
  $(button).textContent = `Show all ${rows.length}`;
  $(button).onclick = () => list(id, button, rows, first, true);
}

const sumOf = (rows) => rows.reduce((t, x) => t + x.amount, 0) / 100;
const samePayments = (a, b) => a.length === b.length && a.every((x, i) => x.date === b[i].date && x.time === b[i].time && x.amount === b[i].amount);

/** A confession has no payments behind it, only what was tapped. */
function showConfession(r) {
  $('proof-head').textContent = r.confessed ? 'By your own confession' : 'The payments behind this';
  for (const id of ['confessed', 'change']) $(id).hidden = !r.confessed;
  $('paid').hidden = Boolean(r.confessed);
  if (!r.confessed) return;
  $('confessed').replaceChildren(...r.confessed.said.map(([q, a]) => {
    const row = document.createElement('div');
    row.append(...[['dt', q], ['dd', a]].map(([kind, text]) => { const el = document.createElement(kind); el.textContent = text; return el; }));
    return row;
  }));
}

function showRows(r, over = false) {
  showConfession(r);
  list('rows', 'more', r.rows, ROWS_AT_FIRST, false);
  const mixed = r.rows.some((x) => x.main); // one of them is a thing apart, so a total of them all means nothing
  $('proof-sum').textContent = `${r.rows.length} of ${r.payments} payments in ${monthOf(r.month)}${mixed ? '' : `, ${rs(sumOf(r.rows))} together`}.`;
  const missing = gaps(r);
  $('gaps').textContent = missing;
  $('gaps').hidden = !missing;
  // The cap and the yearly figure come from the biggest habit, which is often not what the joke was about.
  const same = samePayments(r.rows, r.capRows);
  $('capped').hidden = !over || same;
  if (r.confessed) $('proof-sum').textContent = confessedSum(r);
  else if (over && same) $('proof-sum').textContent = capSum(r);
  if (over && !same) { $('cap-sum').textContent = capSum(r); list('cap-rows', 'cap-more', r.capRows, CAP_ROWS_AT_FIRST, false); }
  const { writer, facts, after } = told(r, now.who ? nameOf(now.who) : null);
  $('given').hidden = !over; // until the voice has come, or not, nobody knows what it was told
  $('given-how').textContent = writer;
  $('given-facts').replaceChildren(...facts.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
  $('given-after').textContent = after;
  $('proof').hidden = false;
}

function showWords(r, language) {
  $('words').lang = LANG[language];
  $('words').replaceChildren(...linesOf(r).flatMap((t, i) => [[t], [r.english?.[i], 'en']]).filter(([t]) => t).map(([t, lang]) => {
    const p = document.createElement('p');
    p.textContent = t;
    if (lang) p.lang = lang;
    return p;
  }));
  $('share').hidden = false;
  $('shared').textContent = 'No salary, balance or person\'s name is in the picture.';
  for (const id of ['picture', 'save']) $(id).hidden = false;
  draw(r, language, figure(r.lines, now.clip.words)?.text, !r.quiet).then((blob) => {
    if (now.roast !== r) return;
    now.picture = new File([blob], 'spend-roast.png', { type: 'image/png' });
    URL.revokeObjectURL($('picture').src);
    $('picture').src = URL.createObjectURL(blob);
    $('picture').alt = 'The roast as a picture to share';
    $('save').textContent = canShare() ? 'Share the picture' : 'Save the picture';
  }).catch(() => { // no picture, so no button for one; the words can still be copied
    if (now.roast !== r) return;
    for (const id of ['picture', 'save']) $(id).hidden = true;
    $('shared').textContent = 'The picture could not be drawn here. The words can still be copied.';
  });
}

const canShare = () => touch.matches && Boolean(now.picture && navigator.canShare?.({ files: [now.picture] }));

// ---- asking for a roast --------------------------------------------------------------------------------------------

const nameOf = (id) => document.querySelector(`[data-who="${id}"] b`).textContent;

/** Must be called straight from a tap: that is what lets the voice play when it arrives. */
async function start() {
  wake();
  now.stop?.();
  now.stop = null;
  now.trip?.abort();
  const trip = new AbortController();
  now.trip = trip;
  const { who, file, answers, language, password } = now;
  const key = `${who ?? answers?.join('.') ?? 'me'} ${language}`;
  const seen = now.seen[key] ??= [];
  if (file) say('Reading it.', { short: true, focus: false });
  // A recorded roast is there at once. A new one takes a few seconds, and says so.
  const slow = file ? 0 : setTimeout(() => say('Writing a new one.', { short: true, focus: false }), 400);
  let long;
  trip.signal.addEventListener('abort', () => { clearTimeout(slow); clearTimeout(long); });
  try {
    const parts = ask(who ? sampleUrl(who, language, seen) : answers ? '/api/confession' : '/api/statement', who ? undefined : answers ? confessionForm(answers, language, seen) : statementForm({ file, password, language, seen }), trip.signal);
    let roast = (await parts.next()).value;
    clearTimeout(slow);
    if (trip.signal.aborted) return;
    if (roast.type === 'read') {
      say(`${roast.payments} payments.`, { short: true, focus: false, more: 'Looking for the ones that hurt.' });
      roast = (await parts.next()).value;
      if (trip.signal.aborted) return;
    }
    seen.push(roast.id);
    const beat = wait(BEAT_MS);
    if (roast.confessed) say('Noted.', { short: true, focus: false, more: 'All of it will be used against you.' });
    else say(`${roast.payments} payments.`, { short: true, focus: false, more: roast.rows.length === 1 ? 'One of them is about to hurt.' : `${roast.rows.length} of them are about to hurt.` });
    long = setTimeout(() => { $('note-more').textContent = 'The voice is on its way.'; }, LONG_MS);
    const voice = (await parts.next()).value;
    clearTimeout(long);
    if (!voice.audio) roast.quiet = voice.say;
    const clip = await load(voice.audio, linesOf(roast));
    await Promise.all([beat, letters(['900 40px Noto'], linesOf(roast).join(''), 1000)]);
    if (trip.signal.aborted) return;
    Object.assign(now, { roast, clip, picture: null, trip: null });
    last = { who, file, answers, password, language, roast, clip };
    perform();
  } catch (e) {
    clearTimeout(slow);
    clearTimeout(long);
    if (trip.signal.aborted) return;
    now.trip = null;
    trouble(e instanceof Trouble ? e : new Trouble('lost', 'That went wrong on our side, not yours. Try once more.'));
  }
}

function trouble({ code, message }) {
  const again = ['Try again', () => start()];
  const other = ['Choose another PDF', choose];
  const over = ['Start over', home];
  if (code === 'needs-password' || code === 'wrong-password') return say(message, { unlock: true, acts: [] });
  if (['offline', 'lost', 'busy'].includes(code)) return say(message, { acts: [again, over] });
  if (code === 'too-honest') return say(message, { acts: [['Bring the real numbers', bring], ['Change my answers', () => confess()]] });
  if (code === 'slow') return say(message, { acts: [over] });
  return say(message, { acts: [other, over] });
}

function bring() {
  now.stop?.();
  now.trip?.abort();
  Object.assign(now, { who: null, answers: null, roast: null }); // so a tap on a language here starts nobody's roast
  say('No bank login needed.', {
    more: 'One month as a PDF from Google Pay or PhonePe is enough. Paytm\'s cannot be read yet. Which one do you pay with?',
    acts: [...Object.keys(APPS).map((app) => [app, () => showApp(app)]), ['I have the PDF', choose]],
  });
  promise();
}

// Each app's steps in the words of its own help page: support.google.com/pay/india/answer/7430307, read 28 December 2026, and
// PhonePe's "How do I get a statement of my payments on PhonePe?", of which only the copy of October 2024 could be read.
const APPS = {
  'Google Pay': ['Open Google Pay and tap “See transaction history”.', 'Tap the three dots at the top right, then “Get statement”.', 'Choose last month and tap “Continue”. Save the PDF.', 'Come back here and choose it.'],
  PhonePe: ['Open PhonePe and tap “History”.', 'Tap “Download Statement” at the top left.', 'Choose last month and tap “Proceed”. It wants an email address you have confirmed in the app.', 'Come back here and choose the PDF.'],
  'My bank': ['In your bank\'s own app or website, download last month\'s statement as a PDF. HDFC, SBI and ICICI are the ones this can read.', 'Come back here and choose it. If it has a password, we ask for it here and never keep it.'],
};

function showApp(app) {
  say(app, { list: APPS[app], acts: [['Choose the PDF', choose], ['Another app', bring]] });
  promise();
}

/** Said wherever a statement is asked for. */
function promise() {
  $('hush').textContent = 'We read the PDF in our server\'s memory and forget it. Sarvam gets one or two facts from it, such as “Placed 34 food orders”, and the finished roast to speak. It may keep those lines. It never gets the statement.';
}

// ---- the confession ------------------------------------------------------------------------------------------------

const DOUBLE_MS = 300; // a second tap this soon was meant for the question before
let taps = [];
let askedAt = 0;

function confess(anew = true) {
  now.stop?.();
  now.trip?.abort();
  Object.assign(now, { who: null, file: null, answers: null, roast: null });
  if (anew || taps.length === questions(taps).length) taps = [];
  question();
}

function question() {
  hideResult();
  put('ask', 'ask');
  const list = questions(taps);
  const q = list[taps.length];
  $('ask-say').textContent = q.ask;
  $('answers').replaceChildren(...q.answers.map((_, i) => {
    const { say: words, quip } = shown(q, i);
    const b = document.createElement('button');
    b.type = 'button';
    b.append(...[['b', words], ['span', quip]].map(([kind, text]) => { const el = document.createElement(kind); el.textContent = text; return el; }));
    b.addEventListener('click', () => answer(i));
    return b;
  }));
  $('step').textContent = `${taps.length + 1} of 5`;
  $('undo').hidden = !taps.length;
  scrollTo({ top: 0, behavior: 'instant' });
  $('ask-say').focus({ preventScroll: true });
  askedAt = performance.now();
}

/** The last answer is the tap that lets the voice play. */
function answer(i) {
  if (now.answers || performance.now() - askedAt < DOUBLE_MS) return;
  taps = [...taps, i];
  if (taps.length < questions(taps).length) return question();
  now.answers = taps;
  start();
}

const choose = () => { $('file').value = ''; $('file').click(); };

function take(file) {
  if (!file) return;
  Object.assign(now, { who: null, answers: null, file, password: '' });
  delete now.seen['me hinglish'];
  delete now.seen['me tamil'];
  if (file.size > MOST_BYTES) return trouble(new Trouble('too-big', 'That file is too big to read here. One month is all this needs.'));
  start();
}

/** The front page. The last roast is still there for whoever came by the Back button. */
function front() {
  now.stop?.();
  now.trip?.abort();
  Object.assign(now, { who: null, file: null, answers: null, password: '', roast: null, clip: null, stop: null, picture: null });
  hideResult();
  put('door', 'door');
  showLock();
  $('last').hidden = !last;
  if (last) $('last').textContent = last.who ? `Back to ${nameOf(last.who)}'s roast` : 'Back to your roast';
}

/** The last roast once more, at its end, from where it can be played again. */
function again() {
  if (!last) return front();
  now.stop?.();
  now.trip?.abort();
  Object.assign(now, last, { stop: null, picture: null });
  speakIn(last.language);
  finish();
  showGuest();
}

function home() {
  last = null;
  front();
  steps.home();
}

// ---- the cap -------------------------------------------------------------------------------------------------------

const nextMonth = (m) => MONTHS[Number(m.slice(5)) % 12];
const isLocked = () => { const c = store.get('cap'); return Boolean(c && now.roast && c.limit === now.roast.limit && c.month === now.roast.month && c.habit === now.roast.habit); };

function lock(e) {
  const { limit, habit, month } = now.roast;
  const ok = store.set('cap', { limit, habit, month });
  e.currentTarget.textContent = ok ? 'Cap locked' : 'Lock this cap';
  $('hush').textContent = ok ? 'Saved on this device only. It will be here when you come back.' : 'Your browser does not let this page remember things, so write it down.';
}

function showLock() {
  const c = store.get('cap');
  if (!c || !Number.isFinite(c.limit) || typeof c.month !== 'string' || !/^\d{4}-\d\d$/.test(c.month)) return;
  $('hush').textContent = `Your cap for ${nextMonth(c.month)}: ${rs(c.limit)} on ${c.habit}.`;
}

// ---- wiring --------------------------------------------------------------------------------------------------------

function speakIn(language) {
  now.language = language;
  for (const b of document.querySelectorAll('[data-language]')) b.setAttribute('aria-pressed', String(b.dataset.language === language));
  store.set('language', language);
}

for (const b of document.querySelectorAll('[data-language]')) b.addEventListener('click', () => {
  if (b.dataset.language === now.language) return;
  speakIn(b.dataset.language);
  // Also while one is still being written: it would arrive in the language they just left.
  const onItsWay = now.trip && !now.trip.signal.aborted;
  if (document.body.dataset.at !== 'door' && (now.who || now.roast || onItsWay)) start();
});
for (const b of document.querySelectorAll('[data-who]')) b.addEventListener('click', () => { Object.assign(now, { who: b.dataset.who, file: null, answers: null }); start(); });
$('home').addEventListener('click', home);
$('last').addEventListener('click', again);
$('mine').addEventListener('click', bring);
$('real').addEventListener('click', bring);
$('confess').addEventListener('click', () => confess(false)); // after Back in the middle it goes on where it was
$('change').addEventListener('click', () => confess());
$('undo').addEventListener('click', () => { if (now.answers) return; taps = taps.slice(0, -1); question(); });
$('file').addEventListener('change', (e) => take(e.target.files[0]));
$('skip').addEventListener('click', finish);
$('replay').addEventListener('click', perform);
$('unlock').addEventListener('submit', (e) => { e.preventDefault(); now.password = $('password').value; if (now.password) start(); });
$('copy').addEventListener('click', async () => {
  const text = `${linesOf(now.roast).join('\n')}\n\nSpend Roast${now.roast.quiet ? '' : ', spoken by Sarvam Bulbul'}`;
  $('shared').textContent = await navigator.clipboard.writeText(text).then(() => 'Copied.', () => 'Your browser did not allow copying. Press and hold the words instead.');
});
$('save').addEventListener('click', async () => {
  if (!now.picture) return;
  if (canShare()) return navigator.share({ files: [now.picture] }).catch(() => {}); // closed the share sheet: nothing to say
  const a = document.createElement('a');
  a.href = $('picture').src;
  a.download = 'spend-roast.png';
  a.click();
});
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); take(e.dataTransfer.files[0]); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.dataset.at === 'show') finish(); });
addEventListener('resize', () => { const p = $('line').firstElementChild; if (document.body.dataset.at === 'show' && p) fit(p, $('line'), innerWidth < 700 ? 84 : 128); });

const before = store.get('language');
if (LANG[before]) speakIn(before);
showLock();
