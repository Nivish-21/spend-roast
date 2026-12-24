// Opens a PDF in memory and returns its text as lines of placed words. Nothing is written anywhere.
import { getDocument, PasswordResponses, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PAGES = 40;
const MAX_WORDS = 60_000;
const TIME_LIMIT_MS = 20_000;

/** code: not-pdf, too-big, too-many-pages, needs-password, wrong-password, broken, too-slow, picture */
export class StatementError extends Error {
  constructor(code, detail = '') { super(detail || code); this.code = code; }
}

export async function pdfLines(bytes, password) {
  if (bytes.length > MAX_BYTES) throw new StatementError('too-big');
  if (!Buffer.from(bytes.subarray(0, 1024)).includes('%PDF-')) throw new StatementError('not-pdf');
  const task = getDocument({
    data: new Uint8Array(bytes), password, isEvalSupported: false, enableXfa: false, disableFontFace: true,
    useSystemFonts: false, stopAtErrors: false, verbosity: VerbosityLevel.ERRORS,
  });
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new StatementError('too-slow')), TIME_LIMIT_MS); });
  try {
    return await Promise.race([read(task), late]);
  } catch (e) {
    if (e instanceof StatementError) throw e;
    if (e?.name === 'PasswordException') throw new StatementError(e.code === PasswordResponses.INCORRECT_PASSWORD ? 'wrong-password' : 'needs-password');
    throw new StatementError('broken', e?.name);
  } finally {
    clearTimeout(timer);
    task.destroy().catch(() => {}); // the answer is already decided; a failed clean-up changes nothing for the person
  }
}

async function read(task) {
  const doc = await task.promise;
  if (doc.numPages > MAX_PAGES) throw new StatementError('too-many-pages');
  const lines = [];
  let words = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    words += items.length;
    if (words > MAX_WORDS) throw new StatementError('too-big');
    lines.push(...toLines(items, p));
    page.cleanup();
  }
  if (!lines.length) throw new StatementError('picture');
  return lines;
}

// Words that sit on the same height make a line; words that touch make one cell.
function toLines(items, page) {
  const placed = items.filter((i) => i.str?.trim()).map((i) => ({ x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height || 8, s: i.str }));
  placed.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const i of placed) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - i.y) <= Math.max(1.5, i.h * 0.3)) line.items.push(i);
    else lines.push({ page, y: i.y, items: [i] });
  }
  return lines.map(({ y, items: row }) => {
    const cells = [];
    for (const i of row.sort((a, b) => a.x - b.x)) {
      const last = cells.at(-1);
      const gap = last ? i.x - (last.x + last.w) : Infinity;
      if (gap < i.h * 0.6) {
        last.s += (gap > i.h * 0.12 && !last.s.endsWith(' ') ? ' ' : '') + i.s;
        last.w = i.x + i.w - last.x;
      } else cells.push({ x: i.x, w: i.w, s: i.s });
    }
    for (const c of cells) c.s = c.s.replace(/\s+/g, ' ').trim();
    return { page, y, cells, text: cells.map((c) => c.s).join('  ') };
  });
}
