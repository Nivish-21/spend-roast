// How often one visitor may ask. Kept in memory only, so no address is ever written down.
const MOST_VISITORS = 20_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** What one visitor may do: [how many, in how many ms]. The page at /spend shows these same numbers. */
export const LIMITS = {
  asks: [[300, 10 * MINUTE]], // a hall full of people shares one address, and a recorded roast costs nothing
  statements: [[12, HOUR], [40, DAY]],
  paid: [[4, HOUR], [6, DAY]], // roasts that cost money: six at the dearest stay under one day's money, so nobody can use up a day for everyone else
  scans: [[3, DAY]],
};

/** rules: [[how many, in how many ms], ...]. Returns take(who): true and counted, or false and not counted. */
export function limiter(rules, now = Date.now) {
  const longest = Math.max(...rules.map(([, ms]) => ms));
  const seen = new Map();
  return (who) => {
    const t = now();
    const mine = (seen.get(who) ?? []).filter((x) => t - x < longest);
    if (rules.some(([most, ms]) => mine.filter((x) => t - x < ms).length >= most)) return false;
    seen.delete(who); // put back at the end, so the one dropped below is the one longest away
    seen.set(who, [...mine, t]);
    if (seen.size > MOST_VISITORS) seen.delete(seen.keys().next().value);
    return true;
  };
}

/** At most `most` at once and `line` waiting. Anyone past that is told to come back, not left hanging. */
export function gate(most, line) {
  let on = 0;
  const waiting = [];
  return async (run) => {
    if (on >= most) {
      if (waiting.length >= line) return { busy: true };
      await new Promise((go) => waiting.push(go));
    } else on++;
    try { return { value: await run() }; } finally {
      const next = waiting.shift();
      if (next) next(); else on--;
    }
  };
}

/** Who is asking. header: the one the host in front of us writes the address in, or nothing when there is no host in front.
 *  In a list the last address is the one the host added; those before it are the visitor's own claim. */
export function visitor(req, header) {
  const from = (header && String(req.headers[header] ?? '').split(',').at(-1).trim()) || req.socket.remoteAddress || 'unknown';
  const ip = from.replace(/^::ffff:/i, '').replace(/^\[([^\]]+)\].*$/, '$1').replace(/^([\d.]+):\d+$/, '$1'); // some proxies add the port, and it changes every time
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; // one home has a whole /64 of IPv6
}
