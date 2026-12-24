// Draws the three invented people's months as statements: samples/<person>.pdf. Run again after changing a CSV.
// "Sample Bank" is nobody's bank, and every page says the person is invented.
import fs from 'node:fs';
import path from 'node:path';
import { readCsv } from '../src/csv.js';
import { makePdf } from '../test/look-alikes.js';

const R = { right: true };
const money = (p) => (p / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d) => d.split('-').reverse().join('/');
const PER_PAGE = 46;

for (const person of ['kabir', 'divya', 'imran']) {
  const rows = readCsv(fs.readFileSync(new URL(`../samples/${person}.csv`, import.meta.url), 'utf8'));
  const pages = [];
  for (let i = 0; i < rows.length; i += PER_PAGE) {
    const words = [[40, 44, 'SAMPLE BANK'], [40, 58, `${person.toUpperCase()} (AN INVENTED PERSON)`], [555, 44, 'Statement of account', R], [555, 58, '01/11/2026 to 30/11/2026', R], [555, 72, `Page ${pages.length + 1}`, R],
      [40, 100, 'Date'], [105, 100, 'Time'], [150, 100, 'Description'], [400, 100, 'Withdrawal', R], [478, 100, 'Deposit', R], [555, 100, 'Balance', R]];
    rows.slice(i, i + PER_PAGE).forEach((r, k) => {
      const y = 118 + k * 15;
      words.push([40, y, day(r.date)], [105, y, r.time], [150, y, r.payee], [r.dir === 'out' ? 400 : 478, y, money(r.amount), R], [555, y, money(r.balance), R]);
    });
    pages.push(words);
  }
  fs.writeFileSync(new URL(`../samples/${person}.pdf`, import.meta.url), makePdf(pages, 9));
  // Given a folder, one file a page as well, to be turned into pictures for scripts/read-samples.js.
  if (process.argv[2]) pages.forEach((p, i) => fs.writeFileSync(path.join(process.argv[2], `${person}-${i + 1}.pdf`), makePdf([p], 9)));
  console.log(person, rows.length, 'payments on', pages.length, 'pages');
}
