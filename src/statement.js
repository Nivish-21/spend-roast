// A statement PDF in, rows out: { date, time, payee, note, amount, dir }. Our own code, in memory, no outside call.
// Two shapes cover the five layouts: a bank's table with a running balance (HDFC, SBI, ICICI), and an app's list
// of blocks with a printed time (PhonePe, Google Pay).
import { pdfLines, StatementError } from './pdf.js';
import { shopOf, knownShopIn } from './shops.js';

export { StatementError };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONEY = /^(?:₹|rs\.?|inr)?\s*(-?\d[\d,]*\.\d{2})\s*(cr|dr)?\.?$/i;
const toPaise = (s) => Math.round(Number(s.replace(/,/g, '')) * 100);
const iso = (y, m, d) => {
  const year = y < 100 ? 2000 + y : y;
  const t = new Date(Date.UTC(year, m - 1, d));
  if (t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null; // 31/02 is not a day
  return t.toISOString().slice(0, 10);
};
const monthOf = (s) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;

function dateAt(s) {
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(s);
  if (m) return { date: iso(+m[3], +m[2], +m[1]) };
  m = /^(\d{1,2})[ -]([a-z]{3,9})[a-z]*[ ,-]*(\d{4}|\d{2})?(?!\d)/i.exec(s);
  if (m && monthOf(m[2])) return m[3] ? { date: iso(+m[3], monthOf(m[2]), +m[1]) } : { half: [monthOf(m[2]), +m[1]] };
  return null;
}

/** 24-hour HH:MM from "3:07 AM", "12:15 am", "23:40". */
function timeIn(s) {
  const m = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])\.?m\b/i.exec(s);
  if (m) {
    if (+m[1] < 1 || +m[1] > 12 || +m[2] > 59) return null;
    return `${String((+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)).padStart(2, '0')}:${m[2]}`;
  }
  const h = /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/.exec(s);
  return h ? `${h[1].padStart(2, '0')}:${h[2]}` : null;
}

// ---- banks -------------------------------------------------------------------------------------------------------

const HEADS = [
  ['value', /^value ?(dt|date)/i],
  ['date', /^(txn|transaction|tran|post)? ?date\b/i],
  ['time', /^(txn|transaction|tran)? ?time$/i],
  ['desc', /transaction ref|narration|description|remarks|particulars|details/i],
  ['ref', /chq|cheque|ref/i],
  ['out', /withdrawal|debit|^dr\b/i],
  ['in', /deposit|credit|^cr\b/i],
  ['balance', /balance/i],
];

function headerOf(lines, at) {
  // A header can be spread over up to three lines ("Withdrawal" above "Amount (INR)").
  const cols = {};
  const near = lines.slice(at, at + 3).filter((l) => l.page === lines[at].page && lines[at].y - l.y < 40);
  for (const l of near) for (const c of l.cells) for (const [k, re] of HEADS) if (re.test(c.s)) { cols[k] ??= { x: c.x, end: c.x + c.w }; break; }
  return cols.date && cols.desc && cols.out && cols.in && cols.balance ? cols : null;
}

const FOOTER = /statement summary|opening balance|closing balance|page (no|\d)|computer.generated|\*\*|generated (on|by)|registered office|this is a |please do not|legends|sincerely|brought forward|carried forward|contents of this statement/i;

const OPENS = /^(gib|sms|upi|neft|imps|rtgs|mmt|ach|nach|pos|ecom|vps|vsi|vin|bil|inf|inft|cms|eba|atm|cash|chq|clg|int|to transfer|by transfer|\d{8,}-tpt)\b/i;

// HDFC and SBI print the narration from the dated line down. A "Particulars" or "Remarks" table (ICICI) may start it above,
// and nothing on the page says whose a line is, so there both readings are tried on the whole file. The wrong one gives
// itself away: some row ends up with two UPI payments, or a payment is left over at the top with no row.
const IS_UPI = /^upi\b/i;
function withNarration(rows, loose, mayStartAbove) {
  const below = rows.map((r) => [...r.own, ...r.tail]);
  if (!mayStartAbove) return { rows: rows.map((r, i) => ({ ...r, parts: below[i] })), unsure: 0 };
  const above = rows.map((r) => [...r.own]);
  rows.forEach((r, i) => {
    const next = rows[i + 1];
    const from = next && !OPENS.test(next.own[0] ?? '') ? r.tail.findLastIndex((t) => OPENS.test(t)) : -1;
    above[i].push(...(from < 0 ? r.tail : r.tail.slice(0, from)));
    if (from >= 0) above[i + 1].unshift(...r.tail.slice(from));
  });
  if (rows.length && !OPENS.test(rows[0].own[0] ?? '')) above[0].unshift(...loose);
  const doubles = (way) => way.filter((parts) => parts.filter((p) => IS_UPI.test(p)).length > 1).length;
  const a = doubles(above);
  const b = doubles(below) + loose.filter((p) => OPENS.test(p)).length;
  let unsure = 0;
  const read = rows.map((r, i) => {
    if (a !== b) return { ...r, parts: a < b ? above[i] : below[i] };
    if (above[i].join() === below[i].join()) return { ...r, parts: below[i] };
    unsure++; // neither reading is better, so this payment is nobody's, and the screen is told
    return { ...r, parts: [] };
  });
  return { rows: read, unsure };
}

function bankRows(lines) {
  const at = lines.findIndex((_, i) => headerOf(lines, i));
  if (at < 0) return null;
  const cols = headerOf(lines, at);
  const heads = new Set();
  lines.forEach((l, i) => { if (headerOf(lines, i) && l.cells.some((c) => HEADS.some(([, re]) => re.test(c.s)))) heads.add(i); });
  const moneyFrom = Math.min(cols.out.x, cols.in.x) - 25;
  const words = (l) => l.cells.filter((c) => c.x >= cols.desc.x - 12 && c.x < moneyFrom && !MONEY.test(c.s) && !(cols.value && Math.abs(c.x - cols.value.x) < 25 && dateAt(c.s)) && !(cols.ref && cols.ref.x > cols.desc.x && c.x >= cols.ref.x - 12));
  const rows = [];
  let opening = null;
  let open = true;
  let unread = 0;
  const loose = []; // narration seen before the first dated row
  for (let i = at + 1; i < lines.length; i++) {
    const l = lines[i];
    const o = /opening balance\D*([\d,]+\.\d{2})/i.exec(l.text);
    if (o && opening === null && !rows.length) opening = toPaise(o[1]);
    const first = l.cells.find((c) => Math.abs(c.x - cols.date.x) < 30 && dateAt(c.s));
    const money = l.cells.filter((c) => c.x + c.w > moneyFrom && MONEY.test(c.s));
    if (first && money.length >= 2) {
      const d = dateAt(first.s);
      if (d.half) {
        // SBI lets the year fall to the next line.
        const y = lines.slice(i + 1, i + 3).flatMap((n) => n.cells).find((c) => Math.abs(c.x - first.x) < 30 && /^\d{4}$/.test(c.s));
        d.date = y ? iso(+y.s, ...d.half) : null;
      }
      if (!d.date) { unread++; continue; }
      const balance = money.at(-1);
      // Some files print 0.00 on the side that is empty.
      const amount = money.slice(0, -1).findLast((c) => toPaise(MONEY.exec(c.s)[1]) !== 0) ?? money.at(-2);
      const middle = (c) => c.x + c.w;
      const isOut = Math.abs(middle(amount) - cols.out.end) <= Math.abs(middle(amount) - cols.in.end);
      const b = MONEY.exec(balance.s);
      const parts = words(l).map((c) => c.s);
      const hour = cols.time && l.cells.find((c) => Math.abs(c.x - cols.time.x) < 25 && /^\d{1,2}:\d{2}/.test(c.s)); // only a table with a column for it has one
      rows.push({ date: d.date, time: hour ? timeIn(hour.s) : null, amount: toPaise(MONEY.exec(amount.s)[1]), dir: isOut ? 'out' : 'in', balance: toPaise(b[1]) * (/dr/i.test(b[2] ?? '') ? -1 : 1), own: parts, tail: [], page: l.page });
      open = true;
    } else if (first && money.length) {
      unread++; // a dated row with an amount this code could not place
    } else if (FOOTER.test(l.text) || heads.has(i)) {
      open = false; // what follows is a page's furniture until the next dated row
    } else if (!money.length && words(l).length) {
      const line = words(l).map((c) => c.s).join(' ');
      if (!rows.length) loose.push(line);
      else if (open || OPENS.test(line)) {
        rows.at(-1).tail.push(line);
        open = true;
      }
    }
  }
  const table = lines.slice(at, at + 3).map((l) => l.text).join(' ');
  const read = withNarration(rows, loose, /particulars|remarks/i.test(table));
  return { rows: read.rows, opening, unread };
}

// Which side of the ledger a number stands on is read from its column, then proved by the balance.
function prove(rows, opening) {
  const sum = (prev, r) => prev + (r.dir === 'in' ? r.amount : -r.amount);
  const newestFirst = rows.length > 2 && rows[0].date > rows.at(-1).date;
  const list = newestFirst ? rows.toReversed() : rows;
  const badPages = new Set();
  const good = [];
  let prev = opening;
  for (const r of list) {
    if (prev !== null) {
      const flipped = { ...r, dir: r.dir === 'in' ? 'out' : 'in' };
      if (sum(prev, r) !== r.balance) {
        if (sum(prev, flipped) === r.balance) r.dir = flipped.dir;
        else { badPages.add(r.page); prev = r.balance; continue; }
      }
    }
    good.push(r);
    prev = r.balance;
  }
  return { rows: good, badPages: [...badPages], checked: true };
}

// "UPI-SWIGGY-SWIGGY8@YBL-..", "UPI/DR/4312../SWIGGY/YESB/..", "UPI/SWIGGY/swiggy@ybl/..": the shop is a field of its own.
// In a bank transfer the only words are the ones the sender typed ("food", "pizza money"), and the payee is a person.
// So a narration whose shape is not known here is nobody's shop: null, never a guess.
const SHOP_FIELD = [
  /^upi-([^-]+)-/i, /upi\/(?:dr|cr)\/\d+\/([^/]+)/i, /^upi\/([a-z][^/]*)\//i,
  /^upi\/\d+\/[^/]*\/([a-z][\w.-]*)@/i, // no name printed, but the UPI address often is one
  /^(?:pos|ecom pur|vsi|vps|vin)[ /-]+(?:[\dx*]{4,}[ /-]+)?([a-z][^/]*)/i, /^bil\/onl\/\d+\/([^/]+)/i, /^(?:ach|nach)[ /-]*[dc]?r?[ /-]+([^/-]+)/i,
];
function payeeOf(text) {
  const t = text.replace(/^(to|by) transfer[- ]*/i, '').trim();
  for (const re of SHOP_FIELD) { const m = re.exec(t); if (m) return m[1].trim(); }
  return null;
}

const UNKNOWN = 'Bank transfer';

// Some tables print only who was paid. One line without codes proves nothing, since a coded one may have been cut in two;
// a whole file of them does.
const CODED = /\d{5,}|[/@*]|^(upi|neft|imps|rtgs|ach|nach|pos)\b/i;
const printsNames = (rows) => rows.filter((r) => [...r.own, ...r.tail].some((p) => CODED.test(p))).length * 10 <= rows.length;

function named(r, plain) {
  // A wrapped line may break a word or a space. Read it both ways and keep the one that is a known thing.
  const ways = [r.parts.join(''), r.parts.join(' ')];
  const reads = ways.map((note) => ({ note, payee: payeeOf(note) ?? (plain && note && !CODED.test(note) ? note : null) }));
  const all = ways.map((w) => shopOf(w, r.dir));
  // Medicine, loans and the rest are looked for in the whole narration, and so is a salary coming in.
  const whole = all.find((x) => x.cat === (r.dir === 'in' ? 'salary' : 'protected'));
  const best = reads.find((x) => x.payee && shopOf(x.payee, r.dir).cat !== 'person') ?? reads[1];
  const payee = whole ? ways[all.indexOf(whole)] : best.payee ?? UNKNOWN;
  if (r.dir === 'in' && !whole) {
    // Refunds come back by card, NEFT, IMPS or reversal, each worded its own way. The shop is looked for anywhere.
    const back = ways.some((w) => /refund|reversal|returned|\brev\b|\bcrv\b/i.test(w));
    const shop = ways.map(knownShopIn).find(Boolean) ?? null;
    const from = shop ?? payee;
    return { payee: back && !/^refund/i.test(from) ? `Refund ${from}` : from, amount: r.amount, dir: r.dir, date: r.date, time: r.time };
  }
  return { payee, amount: r.amount, dir: r.dir, date: r.date, time: r.time };
}

// ---- payment apps ------------------------------------------------------------------------------------------------

const PHONEPE = /^([a-z]{3,9})\.? ?(\d{1,2}), ?(\d{4})/i;
const GPAY = /^(\d{1,2}) ?([a-z]{3,9}),?(?: ?(\d{4}))?/i;

function appStart(text) {
  let m = PHONEPE.exec(text);
  if (m && monthOf(m[1])) return iso(+m[3], monthOf(m[1]), +m[2]) && { date: iso(+m[3], monthOf(m[1]), +m[2]) };
  m = GPAY.exec(text);
  if (m && monthOf(m[2])) return m[3] ? { date: iso(+m[3], monthOf(m[2]), +m[1]) } : { half: [monthOf(m[2]), +m[1]] };
  return null;
}

const WHO = /(paid ?to|received ?from|payment ?to|transfer(?:red)? ?to|(?:money ?)?sent ?to|auto ?pay ?(?:to|for)|self ?transfer(?: ?to)?|mobile ?recharged?|bill ?paid(?: ?to)?|electricity bill|refund ?from|cashback ?from)\s*(.*)$/i;
const RUPEES = /(?:₹|inr|rs\.?)\s*(\d[\d,]*)(?:\.(\d{1,2}))?/i;
const DETAIL = /transaction ?id|utr|paid ?by|credited|debited|paid ?to|google|note|message|^\W*$|^\d/i;
const PERIOD = /\d{4}\s*(-|to|–)\s*(\d{1,2} ?[a-z]{3}|[a-z]{3,9} ?\d{1,2})/i;
const spaced = (s) => (s.includes(' ') ? s : s.replace(/([a-z])([A-Z])|([A-Z])(?=[A-Z][a-z])/g, (_, a, b, c) => (a ? `${a} ${b}` : `${c} `)));

function appRows(lines) {
  const blocks = [];
  for (const l of lines) {
    const start = appStart(l.text);
    // A block opens with a date beside an amount or beside who was paid, whatever kind of payment it is: one this code
    // does not know must still end the one before it. "01 Nov, 2026 - 30 Nov, 2026" is a period, not a payment.
    if (start && !PERIOD.test(l.text) && l.cells.slice(1).some((c) => WHO.test(c.s) || RUPEES.test(c.s))) blocks.push({ ...start, lines: [l] });
    else if (blocks.length && blocks.at(-1).lines.length < 8) blocks.at(-1).lines.push(l);
  }
  const rows = [];
  let unread = 0;
  for (const b of blocks) {
    const cells = b.lines.flatMap((l) => l.cells);
    const text = b.lines.map((l) => l.text).join('\n');
    if (b.half) {
      const y = cells.find((c) => /^\d{4}\b/.test(c.s) && Math.abs(c.x - b.lines[0].cells[0].x) < 30);
      b.date = y ? iso(+y.s.slice(0, 4), ...b.half) : null;
    }
    const who = cells.map((c) => WHO.exec(c.s)).find(Boolean);
    const money = cells.find((c) => RUPEES.test(c.s) && !WHO.test(c.s)) ?? cells.find((c) => RUPEES.test(c.s));
    if (/\bfailed\b/i.test(text)) continue;
    if (!b.date || !who || !money) { unread++; continue; }
    const m = RUPEES.exec(money.s);
    // Google Pay drops the paise to the line below, under the rupees.
    const under = m[2] ? null : cells.find((c) => c !== money && c.x >= money.x - 5 && /^\.\d{2}$/.test(c.s));
    const amount = toPaise(`${m[1]}.${m[2] ?? under?.s.slice(1) ?? '00'}`);
    // The word in the Type column decides. "Paid by RuPay Credit Card" further down is only how it was paid.
    const type = cells.map((c) => /^(debit|credit)$/i.exec(c.s)?.[1].toLowerCase()).find(Boolean);
    const isIn = type ? type === 'credit' : /^(received|refund|cashback)/i.test(who[1]);
    // A long name runs on to the line below, and its last word may be the one that says "Medicals".
    const on = b.lines.findIndex((l) => l.cells.some((c) => WHO.test(c.s)));
    const at = b.lines[on].cells.find((c) => WHO.test(c.s));
    const after = b.lines[on + 1];
    const near = after?.page === b.lines[on].page && b.lines[on].y - after.y < 20;
    const more = near ? after.cells.find((c) => Math.abs(c.x - at.x) < 4 && !DETAIL.test(c.s))?.s ?? '' : '';
    const name = spaced(who[2].replace(/\s*(debit|credit)\b.*$/i, '').replace(/\s*(₹|inr).*$/i, '').trim() + (more ? ` ${more}` : ''));
    // Looked at whole, before anything is trimmed: "Amazon Pay ICICI Credit Card" is a debt, "Amazon" is a shop.
    const whole = `${at.s} ${more}`;
    const label = shopOf(whole).cat === 'protected' ? whole : /self/i.test(who[1]) ? 'Self transfer' : /recharge|bill|refund|cashback/i.test(who[1]) ? `${who[1]} ${name}` : name;
    const shop = isIn ? knownShopIn(whole) : null; // "Refund from Amazon Pay" is Amazon paying back
    rows.push({ date: b.date, time: timeIn(text), payee: shop ? `${/refund|reversal/i.test(whole) ? 'Refund ' : /cashback/i.test(whole) ? 'Cashback ' : ''}${shop}` : label, amount, dir: isIn ? 'in' : 'out' });
  }
  return { rows, unread: unread + shortOf(lines, rows) };
}

// Google Pay prints what was sent and received at the top. If the rows do not reach it, some were missed.
function shortOf(lines, rows) {
  const at = lines.findIndex((l) => l.cells.some((c) => /^sent$/i.test(c.s)) && l.cells.some((c) => /^received$/i.test(c.s)));
  if (at < 0) return 0;
  const under = lines[at + 1]?.cells.filter((c) => RUPEES.test(c.s)) ?? [];
  if (under.length !== 2) return 0;
  const [sent, got] = under.map((c) => { const m = RUPEES.exec(c.s); return toPaise(`${m[1]}.${m[2] ?? '00'}`); });
  const total = (dir, self) => rows.filter((r) => r.dir === dir && (self || r.payee !== 'Self transfer')).reduce((t, r) => t + r.amount, 0);
  const near = (dir, want) => [true, false].some((self) => Math.abs(total(dir, self) - want) < 100);
  return near('out', sent) && near('in', got) ? 0 : 1;
}

// ---- the whole thing ---------------------------------------------------------------------------------------------

/** { rows, kind: 'bank' | 'app', badPages, unread }. badPages: where the balance does not add up. unread: payments seen and
 *  not understood, so the screen can say the month is not complete. Throws StatementError with a code a screen can explain. */
export async function readStatement(bytes, password) {
  return rowsFrom(await pdfLines(bytes, password));
}

/** The same, from lines already placed: { page, y, cells: [{ x, w, s }], text }. A scan read by Sarvam comes in here. */
export function rowsFrom(lines) {
  const bank = bankRows(lines);
  if (bank?.rows.length) {
    const { rows, badPages } = prove(bank.rows, bank.opening);
    if (rows.length) {
      const plain = printsNames(rows);
      const read = rows.map((r) => named(r, plain));
      const blank = rows.filter((r, i) => read[i].payee === UNKNOWN && !r.parts.some((p) => OPENS.test(p))).length;
      return { kind: 'bank', rows: read, badPages, unread: bank.unread + blank };
    }
    throw new StatementError('does-not-add-up');
  }
  const { rows, unread } = appRows(lines);
  if (!rows.length) throw new StatementError('not-a-statement');
  return { kind: 'app', rows, badPages: [], unread };
}
