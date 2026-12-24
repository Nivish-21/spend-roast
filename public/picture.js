// The picture to share: 1080 by 1350, drawn here on the phone. It is given the roast and the cap, and no payment.
const W = 1080;
const H = 1350;
const ROOM = '#0b0a0f';
const CARD = '#fc0';
const EDGE = 48;
const PAD = 60;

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

/** The biggest size at which the lines fit the box; returns them wrapped. */
function sized(c, lines, width, height, most, weight, leading) {
  for (let size = most; ; size -= 2) {
    c.font = font(weight, size);
    const rows = lines.flatMap((l) => wrap(c, l, width));
    if (size <= 26 || (rows.length * size * leading <= height && rows.every((r) => c.measureText(r).width <= width))) return { size, rows, step: size * leading };
  }
}

export async function draw(roast, language, figure) {
  const text = [...roast.lines, roast.cap].join(' ');
  await Promise.all(['900 extra-condensed 40px Noto', '800 condensed 40px Noto'].map((f) => document.fonts.load(f, `${text} ₹0`)));
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = canvas.getContext('2d');
  const leading = language === 'tamil' ? 1.42 : 1.34;
  const inner = W - 2 * EDGE - 2 * PAD;
  c.fillStyle = ROOM;
  c.fillRect(0, 0, W, H);
  c.fillStyle = CARD;
  c.fillRect(EDGE, EDGE, W - 2 * EDGE, 960);
  c.fillStyle = ROOM;
  c.textBaseline = 'alphabetic';

  let y = EDGE + PAD;
  if (figure) {
    c.font = font(900, 100, 'extra-condensed');
    const size = Math.min((100 * inner) / c.measureText(figure).width, 330);
    c.font = font(900, size, 'extra-condensed');
    y += size * 0.76;
    c.fillText(figure, EDGE + PAD - size * 0.03, y);
    y += 40;
  }
  const words = sized(c, roast.lines, inner, EDGE + 960 - PAD - y, 84, 800, leading);
  for (const r of words.rows) { y += words.step; c.fillText(r, EDGE + PAD, y - words.size * 0.18); }

  c.fillStyle = '#f5f1e6';
  const cap = sized(c, [roast.cap], W - 2 * EDGE, 190, 60, 800, leading);
  y = EDGE + 960 + 26;
  for (const r of cap.rows) { y += cap.step; c.fillText(r, EDGE, y - cap.size * 0.18); }
  c.fillStyle = '#a39e93';
  c.font = font(500, 34, 'semi-condensed');
  c.fillText('Spend Roast. Voice by Sarvam Bulbul.', EDGE, H - EDGE);
  return new Promise((yes, no) => canvas.toBlob((b) => (b ? yes(b) : no(new Error('no picture'))), 'image/png'));
}
