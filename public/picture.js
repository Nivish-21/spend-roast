// The picture to share: 1080 by 1350, drawn here on the phone. It is given the roast and the cap, and no payment.
const W = 1080;
const H = 1350;
const ROOM = '#0b0a0f';
const CARD = '#fc0';
const EDGE = 48;
const PAD = 60;
const CARD_H = 960;

const font = (weight, size, stretch = 'condensed') => `${weight} ${stretch} ${size}px Noto`;

function wrap(c, text, width) {
  const out = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const more = line ? `${line} ${w}` : w;
    if (line && c.measureText(more).width > width) { out.push(line); line = w; } else line = more;
  }
  return [...out, line];
}

/** The biggest size at which every group of lines, one below the other, fits the box with `taken` already used up. */
function sized(c, groups, width, height, most, leading, taken = 0) {
  for (let size = most; ; size -= 2) {
    c.font = font(800, size);
    const rows = groups.map((lines) => lines.flatMap((l) => wrap(c, l, width)));
    const all = rows.flat();
    if (size <= 26 || (taken + all.length * size * leading <= height && all.every((r) => c.measureText(r).width <= width))) return { size, rows, step: size * leading };
  }
}

/** What is said before the figure, and what after it, so the picture reads in the order the voice speaks. */
export function around(lines, figure) {
  const l = figure ? lines.findIndex((x) => x.includes(figure)) : -1;
  if (l < 0) return [[], lines];
  const [pre, ...post] = lines[l].split(figure);
  const words = (s) => (/[\p{L}\p{N}]/u.test(s) ? [s.trim()] : []);
  return [[...lines.slice(0, l), ...words(pre)], [...words(post.join(figure).replace(/^-/, '')), ...lines.slice(l + 1)]];
}

/** Waits for the letters, but not for ever: a font that does not come must cost nobody their roast or their picture. */
export const letters = (fonts, text, ms) => Promise.race([Promise.allSettled(fonts.map(async (f) => document.fonts.load(f, text))), new Promise((r) => { setTimeout(r, ms); })]);

export async function draw(roast, language, figure, voiced = true) {
  const text = [...roast.lines, roast.cap].join(' ');
  await letters(['900 extra-condensed 40px Noto', '800 condensed 40px Noto'], `${text} ₹0`, 3000);
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = canvas.getContext('2d');
  const leading = language === 'tamil' ? 1.42 : 1.34;
  const inner = W - 2 * EDGE - 2 * PAD;
  c.fillStyle = ROOM;
  c.fillRect(0, 0, W, H);
  c.fillStyle = CARD;
  c.fillRect(EDGE, EDGE, W - 2 * EDGE, CARD_H);
  c.fillStyle = ROOM;
  c.textBaseline = 'alphabetic';

  const groups = around(roast.lines, figure);
  const big = groups[0].length || groups[1] !== roast.lines ? figure : null;
  let tall = 0;
  // Hindi and Tamil letters reach higher and lower than figures do.
  const [up, down] = /[\u0900-\u0BFF]/.test(big ?? '') ? [1, 0.26] : [0.76, 0];
  if (big) {
    c.font = font(900, 100, 'extra-condensed');
    tall = Math.min((100 * inner) / c.measureText(big).width, 330);
  }
  const GAP = big ? 34 : 0;
  const box = CARD_H - 2 * PAD;
  const words = sized(c, groups, inner, box, 104, leading, tall * (up + down) + GAP);
  let y = EDGE + PAD + (box - tall * (up + down) - GAP - words.rows.flat().length * words.step) / 2;
  const write = (rows) => { c.font = font(800, words.size); for (const r of rows) { y += words.step; c.fillText(r, EDGE + PAD, y - words.size * 0.3); } };
  write(words.rows[0]);
  if (big) {
    y += tall * up + GAP / 2;
    c.font = font(900, tall, 'extra-condensed');
    c.fillText(big, EDGE + PAD - tall * 0.03, y);
    y += tall * down + GAP / 2;
  }
  write(words.rows[1]);

  c.fillStyle = '#f5f1e6';
  const cap = sized(c, [[roast.cap]], W - 2 * EDGE, 200, 60, leading);
  y = EDGE + CARD_H + 22;
  for (const r of cap.rows.flat()) { y += cap.step; c.fillText(r, EDGE, y - cap.size * 0.18); }
  c.fillStyle = '#a39e93';
  c.font = font(600, 40, 'semi-condensed');
  c.fillText(roast.confessed ? 'Spend Roast. By my own confession.' : voiced ? 'Spend Roast. Voice by Sarvam Bulbul.' : 'Spend Roast', EDGE, H - EDGE);
  return new Promise((yes, no) => canvas.toBlob((b) => (b ? yes(b) : no(new Error('no picture'))), 'image/png'));
}
