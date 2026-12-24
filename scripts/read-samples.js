// Has Sarvam's Document AI read pictures of the invented people's statements, once, and keeps what it answered.
// node scripts/read-samples.js <folder of kabir-1.png, kabir-2.png, ...> [person]
import fs from 'node:fs';
import path from 'node:path';
import { parsePages, spent } from '../src/sarvam.js';
import { rowsFromScan } from '../src/scan.js';

const [folder, only] = process.argv.slice(2);
for (const person of only ? [only] : ['kabir', 'divya', 'imran']) {
  const names = fs.readdirSync(folder).filter((f) => f.startsWith(`${person}-`) && f.endsWith('.png')).sort();
  const pages = await parsePages(names.map((name) => ({ bytes: fs.readFileSync(path.join(folder, name)), name, type: 'image/png', pages: 1 })));
  const kept = pages.map((p) => ({ blocks: p.blocks.map(({ reading_order, layout_tag, text }) => ({ reading_order, layout_tag, text })) }));
  fs.writeFileSync(new URL(`../samples/${person}.read.json`, import.meta.url), `${JSON.stringify(kept, null, 1)}\n`);
  const { rows, badPages, unread } = rowsFromScan(kept);
  console.log(person, names.length, 'pages', rows.length, 'payments, pages that do not add up:', badPages, 'not understood:', unread, 'Rs', spent().toFixed(2));
}
