// A statement PDF in, rows out: { date, time, payee, note, amount, dir }. Our own code, in memory, no outside call.
// Two shapes cover the five layouts: a bank's table with a running balance (HDFC, SBI, ICICI), and an app's list
// of blocks with a printed time (PhonePe, Google Pay).
import { pdfLines, StatementError } from './pdf.js';
import { shopOf } from './shops.js';

export { StatementError };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONEY = /^(?:₹|rs\.?|inr)?\s*(\d[\d,]*\.\d{2})\s*(cr|dr)?\.?$/i;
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
  ['desc', /narration|description|remarks|particulars|details/i],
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

function bankRows(lines) {
  const at = lines.findIndex((_, i) => headerOf(lines, i));
  if (at < 0) return null;
  const cols = headerOf(lines, at);
  const heads = new Set();
  lines.forEach((l, i) => { if (headerOf(lines, i) && l.cells.some((c) => HEADS.some(([, re]) => re.test(c.s)))) heads.add(i); });
  const above = /remarks/i.test(lines.slice(at, at + 3).map((l) => l.text).join(' ')); // ICICI prints the payee over the row
  const moneyFrom = Math.min(cols.out.x, cols.in.x) - 25;
  const words = (l) => l.cells.filter((c) => c.x >= cols.desc.x - 12 && c.x < moneyFrom && !MONEY.test(c.s) && !(cols.value && Math.abs(c.x - cols.value.x) < 25 && dateAt(c.s)) && !(cols.ref && cols.ref.x > cols.desc.x && c.x >= cols.ref.x - 12));
  const rows = [];
  let opening = null;
  let open = true;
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
      if (!d.date) continue;
      const balance = money.at(-1);
      const amount = money.at(-2);
      const middle = (c) => c.x + c.w;
      const isOut = Math.abs(middle(amount) - cols.out.end) <= Math.abs(middle(amount) - cols.in.end);
      const b = MONEY.exec(balance.s);
      const parts = words(l).map((c) => c.s);
      if (above && i > 0 && !heads.has(i - 1) && lines[i - 1].page === l.page) {
        const up = lines[i - 1];
        if (!up.cells.some((c) => MONEY.test(c.s)) && !FOOTER.test(up.text) && words(up).length) {
          parts.unshift(...words(up).map((c) => c.s));
          if (rows.length && up.owner === rows.at(-1)) rows.at(-1).parts.pop(); // it was taken as the tail of the row before
        }
      }
      rows.push({ date: d.date, time: null, amount: toPaise(MONEY.exec(amount.s)[1]), dir: isOut ? 'out' : 'in', balance: toPaise(b[1]) * (/dr/i.test(b[2] ?? '') ? -1 : 1), parts, page: l.page });
      open = true;
    } else if (FOOTER.test(l.text) || heads.has(i)) {
      open = false; // what follows is a page's furniture until the next dated row
    } else if (open && rows.length && !money.length && words(l).length) {
      rows.at(-1).parts.push(words(l).map((c) => c.s).join(' '));
      l.owner = rows.at(-1);
    }
  }
  return { rows, opening };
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

// "UPI-SWIGGY-SWIGGY8@YBL-YESB0..", "UPI/DR/4312../SWIGGY/YESB/..", "UPI/SWIGGY/swiggy@ybl/.." : keep the name only.
function payeeOf(text) {
  const t = text.replace(/^(to|by) transfer[- ]*/i, '').trim();
  const m = /^upi-([^-]+)-/i.exec(t) || /upi\/(?:dr|cr)\/\d+\/([^/]+)/i.exec(t) || /^upi\/([^/]+)\//i.exec(t)
    || /^(?:pos|ecom pur|vsi|vps)[ /-]+(?:[\dx*]+[ /-]+)?([^/]+)/i.exec(t) || /^(?:ach|nach)[ /-]*[dc]?r?[ /-]+([^/-]+)/i.exec(t)
    || /^(?:neft|imps|rtgs)[^a-z]*(?:cr|dr)?[ /-]+(?:[a-z]{4}0\w{6}[ /-]+|\w*\d\w*[ /-]+)*([^/-]+)/i.exec(t);
  return (m?.[1] ?? t).trim();
}

function named(r) {
  // A wrapped line may break a word or a space. Read it both ways and keep the one that is a known thing.
  const ways = [r.parts.join(''), r.parts.join(' ')];
  const reads = ways.map((note) => ({ note, payee: payeeOf(note) }));
  const guard = ways.map((w) => shopOf(w, r.dir)).find((s) => s.cat === 'protected');
  const best = reads.find((x) => shopOf(x.payee, r.dir).cat !== 'person') ?? reads[1];
  return { payee: guard ? best.note : best.payee, amount: r.amount, dir: r.dir, date: r.date, time: r.time };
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

const WHO = /(paid ?to|received ?from|payment ?to|transfer(?:red)? ?to|money sent to|self ?transfer(?: ?to)?|mobile ?recharged?|bill ?paid(?: ?to)?|electricity bill|refund ?from|cashback ?from)\s*(.*)$/i;
const spaced = (s) => (s.includes(' ') ? s : s.replace(/([a-z])([A-Z])|([A-Z])(?=[A-Z][a-z])/g, (_, a, b, c) => (a ? `${a} ${b}` : `${c} `)));

function appRows(lines) {
  const blocks = [];
  for (const l of lines) {
    const start = appStart(l.text);
    // A block opens with a date beside who was paid. "01 Nov, 2026 - 30 Nov, 2026" in the header is a period, not a payment.
    if (start && l.cells.length > 1 && WHO.test(l.cells.slice(1).map((c) => c.s).join(' '))) blocks.push({ ...start, lines: [l] });
    else if (blocks.length && blocks.at(-1).lines.length < 8) blocks.at(-1).lines.push(l);
  }
  const rows = [];
  for (const b of blocks) {
    const cells = b.lines.flatMap((l) => l.cells);
    const text = b.lines.map((l) => l.text).join('\n');
    if (b.half) {
      const y = cells.find((c) => /^\d{4}\b/.test(c.s) && Math.abs(c.x - b.lines[0].cells[0].x) < 30);
      b.date = y ? iso(+y.s.slice(0, 4), ...b.half) : null;
    }
    const who = cells.map((c) => WHO.exec(c.s)).find(Boolean);
    const money = cells.find((c) => /(?:₹|inr|rs\.?)\s*\d/i.test(c.s) && !WHO.test(c.s)) ?? cells.find((c) => /(?:₹|inr|rs\.?)\s*\d/i.test(c.s));
    if (!b.date || !who || !money || /\bfailed\b/i.test(text)) continue;
    const m = /(?:₹|inr|rs\.?)\s*(\d[\d,]*)(?:\.(\d{1,2}))?/i.exec(money.s);
    // Google Pay drops the paise to the line below, under the rupees.
    const under = m[2] ? null : cells.find((c) => c !== money && c.x >= money.x - 5 && /^\.\d{2}$/.test(c.s));
    const amount = toPaise(`${m[1]}.${m[2] ?? under?.s.slice(1) ?? '00'}`);
    const isIn = /\bcredit\b/i.test(text) || /^(received|refund|cashback)/i.test(who[1]);
    const name = spaced(who[2].replace(/\s*(debit|credit)\b.*$/i, '').replace(/\s*(₹|inr).*$/i, '').trim());
    const label = /self/i.test(who[1]) ? 'Self transfer' : /recharge|bill|refund|cashback/i.test(who[1]) ? `${who[1]} ${name}` : name;
    rows.push({ date: b.date, time: timeIn(text), payee: label, amount, dir: isIn ? 'in' : 'out' });
  }
  return rows;
}

// ---- the whole thing ---------------------------------------------------------------------------------------------

/** { rows, kind: 'bank' | 'app', badPages }. Throws StatementError with a code a screen can explain. */
export async function readStatement(bytes, password) {
  const lines = await pdfLines(bytes, password);
  const bank = bankRows(lines);
  if (bank?.rows.length) {
    const { rows, badPages } = prove(bank.rows, bank.opening);
    if (rows.length) return { kind: 'bank', rows: rows.map(named), badPages };
    throw new StatementError('does-not-add-up');
  }
  const rows = appRows(lines);
  if (!rows.length) throw new StatementError('not-a-statement');
  return { kind: 'app', rows, badPages: [] };
}

/** The latest month with a real month's worth in it: a statement cut on the 3rd must not roast three days. */
export function lastFullMonth(rows) {
  const months = [...Map.groupBy(rows, (r) => r.date.slice(0, 7))].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const most = Math.max(0, ...months.map(([, r]) => r.length));
  return months.find(([, r]) => r.length >= most / 2)?.[1] ?? [];
}
