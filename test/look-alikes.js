// Statements that look the way the five layouts are described by open source parsers and published column lists.
// They prove the reader's logic. They are not real bank files, and the README says so.
import crypto from 'node:crypto';

const A4 = [595, 842];
const HELV = { ' ': 278, i: 222, l: 222, j: 222, t: 278, f: 278, r: 333, I: 278, '.': 278, ',': 278, ':': 278, '/': 278, '-': 333, m: 833, M: 833, W: 944, w: 722 };
const width = (s, size) => [...s].reduce((t, c) => t + (HELV[c] ?? (/[A-Z]/.test(c) ? 690 : 556)), 0) * size / 1000;

// The PDF format's oldest lock (40 bit RC4), enough to prove the password path. Written from the published format.
const ID = '00112233445566778899aabbccddeeff';
const PAD = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');
const md5 = (...b) => crypto.createHash('md5').update(Buffer.concat(b)).digest();
function rc4(key, data) {
  const s = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  let i = 0; let j = 0;
  return Buffer.from(data.map((b) => { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; return b ^ s[(s[i] + s[j]) & 255]; }));
}
function locker(password) {
  const pad = Buffer.concat([Buffer.from(password, 'latin1'), PAD]).subarray(0, 32);
  const O = rc4(md5(pad).subarray(0, 5), pad);
  const P = Buffer.from('fcffffff', 'hex'); // -4: everything allowed
  const key = md5(pad, O, P, Buffer.from(ID, 'hex')).subarray(0, 5);
  return {
    dictionary: `<< /Filter /Standard /V 1 /R 2 /Length 40 /P -4 /O <${O.toString('hex')}> /U <${rc4(key, PAD).toString('hex')}> >>`,
    hide: (n, s) => rc4(md5(key, Buffer.from([n & 255, n >> 8, 0, 0, 0])).subarray(0, 10), Buffer.from(s, 'latin1')).toString('latin1'),
  };
}

/** pages: [[x, y from the top, text, { right }]] to a PDF with a real text layer, ₹ included. */
export function makePdf(pages, size = 8, password = null) {
  const lock = password === null ? null : locker(password);
  const code = (s) => [...s].map((c) => (c === '₹' ? '80' : c.charCodeAt(0).toString(16).padStart(2, '0'))).join('');
  const objs = [];
  const put = (body) => objs.push(body);
  put('<< /Type /Catalog /Pages 2 0 R >>');
  put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`);
  put('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [128 /rupee] >> /ToUnicode 4 0 R >>');
  const cmap = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <20> <7E> <0020> endbfrange 1 beginbfchar <80> <20B9> endbfchar endcmap end end';
  put(`<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream`);
  pages.forEach((words, i) => {
    put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.join(' ')}] /Resources << /Font << /F 3 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    const body = `BT /F ${size} Tf\n${words.map(([x, y, s, o]) => `1 0 0 1 ${(o?.right ? x - width(s, size) : x).toFixed(2)} ${(A4[1] - y).toFixed(2)} Tm <${code(s)}> Tj`).join('\n')}\nET`;
    put(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
  });
  if (lock) {
    objs.forEach((o, i) => { objs[i] = o.replace(/stream\n([\s\S]*)\nendstream/, (_, s) => `stream\n${lock.hide(i + 1, s)}\nendstream`); });
    put(lock.dictionary);
  }
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objs.length + 1} /Root 1 0 R${lock ? ` /Encrypt ${objs.length} 0 R /ID [<${ID}> <${ID}>]` : ''} >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

const money = (paise) => (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (r) => { const [y, m, d] = r.date.split('-'); return { y, m, d, mon: MON[m - 1] }; };
const chunk = (s, n) => s.match(new RegExp(`.{1,${n}}`, 'g'));
const R = { right: true };
const clock = (t) => { const [h, m] = t.split(':').map(Number); return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const ref = (i) => String(430000000000 + i * 7919);

/** Lays blocks of lines on pages. block: [[x, text, opts]] per line. */
function flow(blocks, { top, bottom = 780, step = 10, furniture = () => [] }) {
  const pages = [];
  let y = Infinity;
  for (const b of blocks) {
    if (y + b.length * step > bottom) { pages.push([...furniture(pages.length + 1)]); y = top(pages.length); }
    for (const line of b) { for (const [x, s, o] of line) pages.at(-1).push([x, y, s, o]); y += step; }
    y += 3;
  }
  return pages;
}

export function hdfc(rows, password) {
  const blocks = rows.map((r, i) => {
    const { y, m, d } = parts(r);
    const day = `${d}/${m}/${y.slice(2)}`;
    const text = /salary/i.test(r.payee) ? `NEFT CR-TEST0000001-${r.payee}-NOV` : `UPI-${r.payee.toUpperCase()}-PAY.${i}@YBL-YESB0YBLUPI-${ref(i)}-PAYMENT FROM PHONE`;
    const [first, ...rest] = chunk(text, 40);
    return [[[34, day], [72, first], [284, ref(i)], [362, day], [r.dir === 'out' ? 462 : 526, money(r.amount), R], [588, money(r.balance), R]], ...rest.map((s) => [[72, s]])];
  });
  const pages = flow(blocks, { top: (p) => (p === 1 ? 190 : 170), furniture: (p) => [[34, 40, `Page No .: ${p}`], [34, 60, 'MR KABIR INVENTED'], [34, 72, '12 NOWHERE STREET'], [330, 60, 'Account Branch : SAMPLE'], [330, 72, 'Account No : 00000000000000'], [34, 140, 'Statement From : 01/11/2026 To : 30/11/2026'],
    ...(p === 1 ? [[34, 172, 'Date'], [72, 172, 'Narration'], [284, 172, 'Chq./Ref.No.'], [362, 172, 'Value Dt'], [462, 172, 'Withdrawal Amt.', R], [526, 172, 'Deposit Amt.', R], [588, 172, 'Closing Balance', R]] : [])] });
  const out = rows.filter((r) => r.dir === 'out');
  pages.push([[34, 60, 'STATEMENT SUMMARY :-'], [34, 76, 'Opening Balance'], [130, 76, 'Dr Count'], [200, 76, 'Cr Count'], [280, 76, 'Debits'], [360, 76, 'Credits'], [440, 76, 'Closing Bal'],
    [34, 90, '9,214.00'], [130, 90, String(out.length)], [200, 90, String(rows.length - out.length)], [280, 90, money(out.reduce((t, r) => t + r.amount, 0))], [440, 90, money(rows.at(-1).balance)], [34, 120, 'This is a computer generated statement and does not require signature.']]);
  return makePdf(pages, 7, password);
}

export function sbi(rows) {
  const blocks = rows.map((r, i) => {
    const { y, d, mon } = parts(r);
    const text = /salary/i.test(r.payee) ? `BY TRANSFER-NEFT*TEST0000001*N${ref(i)}*${r.payee}--` : `TO TRANSFER-UPI/${r.dir === 'out' ? 'DR' : 'CR'}/${ref(i)}/${r.payee.slice(0, 24)}/YESB/pay.${i}@ybl/Payment--`;
    const lines = chunk(text, 24);
    return Array.from({ length: Math.max(2, lines.length) }, (_, k) => [
      ...(k === 0 ? [[30, `${+d} ${mon}`], [80, `${+d} ${mon}`], [270, ref(i).slice(0, 10)], [r.dir === 'out' ? 440 : 510, money(r.amount), R], [582, money(r.balance), R]] : []),
      ...(k === 1 ? [[30, y], [80, y]] : []),
      ...(lines[k] ? [[130, lines[k]]] : []),
    ]);
  });
  const pages = flow(blocks, { top: (p) => (p === 1 ? 240 : 60), furniture: (p) => (p === 1 ? [[30, 50, 'Account Name'], [150, 50, ': Mr. KABIR INVENTED'], [30, 62, 'Account Number'], [150, 62, ': 00000000000'], [30, 74, 'Drawing Power'], [150, 74, ': 0.00'], [30, 86, 'IFS Code'], [150, 86, ': TEST0000001'], [30, 98, 'Balance as on 1 Nov 2026'], [150, 98, ': 9,214.00'], [30, 130, 'Account Statement from 1 Nov 2026 to 30 Nov 2026'],
    [30, 215, 'Txn Date'], [80, 215, 'Value'], [130, 215, 'Description'], [270, 215, 'Ref No./Cheque'], [440, 215, 'Debit', R], [510, 215, 'Credit', R], [582, 215, 'Balance', R], [80, 225, 'Date'], [270, 225, 'No.']] : []) });
  pages.at(-1).push([30, 810, '**This is a computer generated statement and does not require a signature']);
  return makePdf(pages, 7);
}

/** SBI's other wording: "WDL TFR" beside the amounts, the payment itself below. */
export function sbiOld(rows, { step = 10, first = 'WDL TFR', head = 'Description', zero = false } = {}) {
  const pages = [];
  let y = Infinity;
  for (const [i, r] of rows.entries()) {
    const { y: yr, m, d } = parts(r);
    const lines = [/salary/i.test(r.payee) ? 'DEP TFR' : first, ...chunk(/salary/i.test(r.payee) ? `NEFT*TEST0000001*N${ref(i)}*${r.payee}` : `UPI/${r.dir === 'out' ? 'DR' : 'CR'}/${ref(i)}/${r.payee}/YESB/pay.${i}@ybl/Payment`, 40)];
    if (y + lines.length * step > 770) { pages.push([[30, 90, 'Txn Date'], [130, 90, head], [330, 90, 'Ref No./Cheque No.'], [440, 90, 'Debit', R], [510, 90, 'Credit', R], [582, 90, 'Balance', R]]); y = 110; }
    lines.forEach((s, k) => pages.at(-1).push([130, y + k * step, s]));
    pages.at(-1).push([30, y, `${d}/${m}/${yr}`], [r.dir === 'out' ? 440 : 510, y, money(r.amount), R], [582, y, money(r.balance), R], ...(zero ? [[r.dir === 'out' ? 510 : 440, y, '0.00', R]] : []));
    y += lines.length * step;
  }
  return makePdf(pages, 7);
}

/** A month with more than UPI in it. says: the narration's lines, and the row the amounts stand beside. */
export function mixed(rows, bank, { step = 10, gap = 0 } = {}) {
  const sbi = bank === 'sbi';
  const pages = [];
  let y = Infinity;
  for (const [i, r] of rows.entries()) {
    const { y: yr, m, d } = parts(r);
    const upi = `UPI/${sbi ? `DR/${ref(i)}/${r.payee}/YESB` : `${r.payee}/pay.${i}@ybl/Payment/YES BANK/${ref(i)}`}/Pay`;
    const says = r.says ?? (sbi ? ['WDL TFR', upi] : chunk(upi, 30));
    const on = sbi ? 0 : Math.min(1, says.length - 1);
    if (y + says.length * step > 770) { pages.push([[30, 90, sbi ? 'Txn Date' : 'DATE'], [150, 90, sbi ? 'Description' : 'PARTICULARS'], [440, 90, 'Debit', R], [510, 90, 'Credit', R], [582, 90, 'Balance', R]]); y = 110; }
    says.forEach((s, k) => pages.at(-1).push([150, y + k * step, s]));
    pages.at(-1).push([30, y + on * step, `${d}/${m}/${yr}`], [r.dir === 'out' ? 440 : 510, y + on * step, money(r.amount), R], [582, y + on * step, money(r.balance), R]);
    y += says.length * step + gap;
  }
  return makePdf(pages, 7);
}

export function icici(rows) {
  const blocks = rows.map((r, i) => {
    const { y, m, d } = parts(r);
    const text = /salary/i.test(r.payee) ? `NEFT-ICICN${ref(i)}-${r.payee}` : `UPI/${r.payee}/pay.${i}@ybl/Payment/YES BANK/${ref(i)}/IBL${ref(i)}`;
    const [first, second = '', ...rest] = chunk(text, 34);
    return [[[215, first]], [[30, String(i + 1)], [62, `${d}.${m}.${y}`], [215, second], [r.dir === 'out' ? 440 : 510, money(r.amount), R], [582, money(r.balance), R]], ...rest.map((s) => [[215, s]])];
  });
  const pages = flow(blocks, { top: () => 150, furniture: () => [[30, 40, 'KABIR INVENTED'], [30, 52, 'Statement of Transactions in Saving Account no. 000000000000 for the period November 01, 2026 - November 30, 2026'],
    [30, 110, 'S No.'], [62, 110, 'Transaction'], [140, 110, 'Cheque Number'], [215, 110, 'Transaction Remarks'], [440, 110, 'Withdrawal', R], [510, 110, 'Deposit', R], [582, 110, 'Balance', R],
    [62, 120, 'Date'], [440, 120, 'Amount', R], [510, 120, 'Amount', R], [582, 120, '(INR)', R], [440, 130, '(INR)', R], [510, 130, '(INR)', R]] });
  pages.at(-1).push([30, 800, 'Sincerely, Team Sample. Never share your OTP with anyone.']);
  return makePdf(pages, 7);
}

/** The older ICICI shape: MODE and PARTICULARS, deposits before withdrawals, the narration starting above the amounts. */
export function iciciOld(rows, { step = 10, gap = 3, above = 2 } = {}) {
  const pages = [];
  let y = Infinity;
  for (const [i, r] of rows.entries()) {
    const { y: yr, m, d } = parts(r);
    const lines = chunk(/salary/i.test(r.payee) ? `NEFT-ICICN${ref(i)}-${r.payee}` : r.note ?? `UPI/${r.payee}/pay.${i}@ybl/Payment/YES BANK/${ref(i)}/IBL${ref(i)}`, 30);
    if (y + lines.length * step > 770) { pages.push([[30, 90, 'DATE'], [90, 90, 'MODE**'], [160, 90, 'PARTICULARS'], [420, 90, 'DEPOSITS', R], [500, 90, 'WITHDRAWALS', R], [582, 90, 'BALANCE', R]]); y = 110; }
    const on = Math.min(above, lines.length - 1);
    lines.forEach((s, k) => pages.at(-1).push([160, y + k * step, s]));
    pages.at(-1).push([30, y + on * step, `${d}-${m}-${yr}`], [r.dir === 'in' ? 420 : 500, y + on * step, money(r.amount), R], [582, y + on * step, money(r.balance), R]);
    y += lines.length * step + gap;
  }
  return makePdf(pages, 7);
}

const rupee = (paise) => `₹${(paise / 100).toLocaleString('en-IN', paise % 100 ? { minimumFractionDigits: 2 } : {})}`;

export function phonepe(rows) {
  const blocks = rows.toReversed().map((r, i) => {
    const { y, d, mon } = parts(r);
    return [[[40, `${mon} ${d}, ${y}`], [140, r.says ?? `${r.dir === 'out' ? 'Paid to' : 'Received from'} ${r.payee}`], [420, r.dir === 'out' ? 'DEBIT' : 'CREDIT'], [500, rupee(r.amount)]],
      [[40, clock(r.time)], [140, `Transaction ID T26${ref(i)}`]], [[140, `UTR No. ${ref(i)}`]], [[140, r.via ?? `${r.dir === 'out' ? 'Paid by' : 'Credited to'} XXXXXX1234`]]];
  });
  return makePdf(flow(blocks, { top: () => 110, furniture: (p) => [[40, 50, 'Transaction Statement for +91XXXXXXXXXX'], [40, 64, 'Nov 01, 2026 - Nov 30, 2026'], [40, 90, 'Date'], [140, 90, 'Transaction Details'], [420, 90, 'Type'], [500, 90, 'Amount'], [40, 815, `Page ${p}`], [140, 815, 'This is a system generated statement.']] }));
}

export function gpay(rows, squashed = false, total = null) {
  const add = (dir) => rows.filter((r) => r.dir === dir).reduce((t, r) => t + r.amount, 0);
  const [sent, got] = total ?? [add('out'), add('in')];
  const sq = (s) => (squashed ? s.replace(/ /g, '') : s);
  const blocks = rows.map((r, i) => {
    const { y, d, mon } = parts(r);
    const paise = String(r.amount % 100).padStart(2, '0');
    const who = /self transfer/i.test(r.payee) ? 'Self transfer to HDFC Bank 1234' : `${r.dir === 'out' ? 'Paid to' : 'Received from'} ${r.payee}`;
    return [[[40, sq(`${d} ${mon},`)], [140, sq(who)], [500, `₹${Math.floor(r.amount / 100).toLocaleString('en-IN')}`]],
      [[40, y], [140, sq(`UPI Transaction ID: ${ref(i)}`)], ...(r.amount % 100 ? [[506, `.${paise}`]] : [])], [[40, sq(clock(r.time))], [140, sq(r.via ?? `Paid ${r.dir === 'out' ? 'by' : 'to'} HDFC Bank 1234`)]]];
  });
  return makePdf(flow(blocks, { top: () => 150, furniture: (p) => [[40, 40, 'Transaction statement'], [40, 54, '+91 XXXXX XXXXX, invented@example.com'], [40, 80, 'Transaction statement period'], [240, 80, 'Sent'], [400, 80, 'Received'], [40, 92, '01 Nov, 2026 - 30 Nov, 2026'], [240, 92, rupee(sent)], [400, 92, rupee(got)], [40, 125, 'Date & time'], [140, 125, 'Transaction details'], [500, 125, 'Amount'], [40, 815, `Page ${p} of 9`]] }));
}
