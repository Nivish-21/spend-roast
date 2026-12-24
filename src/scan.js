// Pages Sarvam has read become the same placed lines a PDF gives, so one reader and one proof serve both.
import { rowsFrom, StatementError } from './statement.js';

const COLUMN = 100;
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const textOf = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&(?:#(\d{1,6})|(\w{2,6}));/g, (all, n, w) => (n ? String.fromCodePoint(Math.min(+n, 0x10ffff)) : ENTITY[w] ?? all)).replace(/\s+/g, ' ').trim();

function* linesOf(block) {
  const text = String(block.text ?? '');
  if (!/<tr\b/i.test(text)) {
    for (const s of text.split('\n')) if (s.trim()) yield [{ x: 0, w: COLUMN / 2, s: textOf(s) }];
    return;
  }
  for (const [, row] of text.matchAll(/<tr\b[^>]*>(.*?)(?=<\/tr>|<tr\b|$)/gis)) {
    let col = 0;
    const cells = [];
    for (const [, how, inside] of row.matchAll(/<t[dh]\b([^>]*)>(.*?)(?=<\/t[dh]>|<t[dh]\b|$)/gis)) {
      const s = textOf(inside);
      if (s) cells.push({ x: col * COLUMN, w: COLUMN / 2, s });
      col += Math.min(20, Number(/colspan="?(\d+)/i.exec(how)?.[1] ?? 1));
    }
    if (cells.length) yield cells;
  }
}

/** Sarvam's pages of blocks in, the same answer as readStatement out. */
export function rowsFromScan(pages) {
  const lines = pages.flatMap((p, i) => {
    const blocks = [...(p.blocks ?? [])].sort((a, b) => a.reading_order - b.reading_order);
    return blocks.flatMap((b) => [...linesOf(b)]).map((cells, k) => ({ page: i + 1, y: -k * 12, cells, text: cells.map((c) => c.s).join('  ') }));
  });
  if (!lines.length) throw new StatementError('not-a-statement');
  return rowsFrom(lines);
}
