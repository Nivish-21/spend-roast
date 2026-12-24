// When each word is said. Sarvam's voice comes without timings, so they are worked out from the sound itself: the pauses
// between sentences are found in it, each sentence is pinned to its pauses, and the words share what lies between.

/** How long a word takes to say, in rough syllables. Figures are read out in full, so they weigh far more than they look. */
export function weight(word) {
  let w = 0;
  const rest = word.replace(/₹?\d[\d,]*(?::\d+)?/g, (n) => {
    const digits = n.replace(/\D/g, '');
    w += (n[0] === '₹' ? 2.5 : 0) + [...digits].reduce((t, d, i) => t + (d === '0' ? 0 : 1.6 + (digits.length - i > 2 ? 1.6 : 0)), 0);
    return ' ';
  });
  w += (rest.match(/[aeiouy]+/gi) ?? []).length;
  // In Indian scripts a letter is a syllable unless a vowel killer follows it.
  w += (rest.match(/\p{Lo}/gu) ?? []).length - (rest.match(/[\u094D\u0BCD]/g) ?? []).length;
  return Math.max(w, 0.6);
}

const FRAME_S = 0.01;
const PAUSE_S = 0.14;

/** The quiet stretches inside a sound: [{ from, to }] in seconds, with where the voice starts and ends. */
export function pauses(samples, rate) {
  const step = Math.round(rate * FRAME_S);
  const loud = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let e = 0;
    for (let k = i; k < i + step; k++) e += samples[k] * samples[k];
    loud.push(Math.sqrt(e / step));
  }
  const floor = Math.max(...loud, 0) * 0.03;
  const on = loud.map((x) => x > floor);
  const first = Math.max(on.indexOf(true), 0);
  const last = Math.max(on.lastIndexOf(true), first);
  const found = [];
  for (let i = first; i <= last; i++) {
    if (on[i]) continue;
    let j = i;
    while (j < last && !on[j]) j++;
    if ((j - i) * FRAME_S >= PAUSE_S) found.push({ from: i * FRAME_S, to: j * FRAME_S });
    i = j;
  }
  return { start: first * FRAME_S, end: (last + 1) * FRAME_S, found };
}

const ENDS = /[.!?।,:;]["'”]?$/;

/** lines: the roast as strings, in the order they are said. sound: what pauses() returned, or { start, end, found: [] }.
 *  Returns one list per line of { word, from, to } in seconds. */
export function timeWords(lines, { start, end, found }) {
  const words = lines.flatMap((line, l) => line.trim().split(/\s+/).map((word, k, all) => ({ word, line: l, w: weight(word), stop: k === all.length - 1 ? 2 : ENDS.test(word) ? 1 : 0 })));
  const total = words.reduce((t, x) => t + x.w, 0);
  const quiet = found.reduce((t, p) => t + p.to - p.from, 0);
  const talk = end - start - quiet;
  // Where each pause sits once the quiet is taken out, and where each stop in the text should sit: the same scale, 0 to 1.
  let gone = 0;
  const heard = found.map((p) => { const at = (p.from - start - gone) / talk; gone += p.to - p.from; return { ...p, at, long: p.to - p.from }; });
  let sum = 0;
  const stops = [];
  words.forEach((x, i) => { sum += x.w; if (x.stop && i < words.length - 1) stops.push({ i, at: sum / total, line: x.stop === 2 }); });

  // The best way to pair stops with pauses, both in order. Missing one costs something; so does pairing two far apart.
  const S = stops.length; const P = heard.length;
  const SKIP_STOP = (s) => (s.line ? 0.09 : 0.02);
  const SKIP_PAUSE = (p) => Math.min(0.12, p.long * 0.16);
  const cost = Array.from({ length: S + 1 }, () => new Array(P + 1).fill(Infinity));
  const way = Array.from({ length: S + 1 }, () => new Array(P + 1).fill(null));
  cost[0][0] = 0;
  for (let a = 0; a <= S; a++) for (let b = 0; b <= P; b++) {
    const c = cost[a][b];
    if (a < S && c + SKIP_STOP(stops[a]) < cost[a + 1][b]) { cost[a + 1][b] = c + SKIP_STOP(stops[a]); way[a + 1][b] = 's'; }
    if (b < P && c + SKIP_PAUSE(heard[b]) < cost[a][b + 1]) { cost[a][b + 1] = c + SKIP_PAUSE(heard[b]); way[a][b + 1] = 'p'; }
    if (a < S && b < P && c + Math.abs(stops[a].at - heard[b].at) < cost[a + 1][b + 1]) { cost[a + 1][b + 1] = c + Math.abs(stops[a].at - heard[b].at); way[a + 1][b + 1] = 'both'; }
  }
  const pins = [];
  for (let a = S, b = P; a || b;) {
    if (way[a][b] === 'both') { pins.unshift({ i: stops[--a].i, ...heard[--b] }); } else if (way[a][b] === 's') a--; else b--;
  }

  // Between two pins the words share the time by weight.
  const out = lines.map(() => []);
  let i = 0; let from = start;
  for (const pin of [...pins, { i: words.length - 1, from: end, to: end }]) {
    const some = words.slice(i, pin.i + 1);
    const each = (pin.from - from) / some.reduce((t, x) => t + x.w, 0);
    for (const x of some) { out[x.line].push({ word: x.word, from, to: from + x.w * each }); from += x.w * each; }
    i = pin.i + 1; from = pin.to;
  }
  return out;
}

/** The figure the room turns into: the biggest sum of money the roast says, or else its hour, or else its count. */
export function figure(lines, words) {
  const all = lines.flatMap((_, l) => words[l].map((w, k) => ({ ...w, l, k, n: /₹?\d[\d,]*(?::\d+)?/.exec(w.word)?.[0] })).filter((w) => w.n));
  const worth = (w) => (w.n[0] === '₹' ? 1e6 + Number(w.n.replace(/\D/g, '')) : w.n.includes(':') ? 1e6 : 0);
  const pick = all.reduce((a, b) => (worth(b) > worth(a) ? b : a), all[0]);
  if (!pick) return null;
  // An hour takes its AM with it, and a count its noun ("6 orders"), when that is all the sentence says. A bare 6 means nothing.
  const rest = words[pick.l].slice(pick.k + 1);
  const half = /^[ap]m/i.test(rest[0]?.word ?? '');
  const stop = rest.findIndex((w) => /[.!?।]$/.test(w.word));
  const more = half ? 1 : !worth(pick) && pick.k === 0 && stop >= 0 && stop < 3 ? stop + 1 : 0;
  const last = more ? rest[more - 1] : pick;
  const next = rest[more] ?? words[pick.l + 1]?.[0];
  const text = [pick.n, ...rest.slice(0, more).map((w) => (half ? w.word.slice(0, 2) : w.word.replace(/[.!?।]+$/, '')))].join(' ');
  return { text, from: pick.from, to: Math.min(last.to + 0.6, Math.max(last.to, next?.from ?? Infinity)) };
}
