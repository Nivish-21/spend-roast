// The sentences on the spend page, worked out from the server's own count and limits.
const UNITS = [[24 * 60, 'day'], [60, 'hour'], [1, 'minute']];

export const rs = (n) => `₹${n.toLocaleString('en-IN', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const every = ([most, ms]) => {
  const minutes = ms / 60_000;
  const [size, unit] = UNITS.find(([m]) => minutes % m === 0);
  const n = minutes / size;
  return `${most} ${n === 1 ? (unit === 'hour' ? 'an' : 'a') : 'every'} ${n === 1 ? unit : `${n} ${unit}s`}`.replaceAll(' ', '\u00a0'); // stays on one line
};
const rule = (list) => list.map(every).join(', ');

/** null for what was spent means the server could not read its count, and then it spends nothing. */
export function books({ spent, limit, today, dayLimit, roast, visitor }) {
  if (spent === null || today === null) throw new Error('no count');
  const free = Math.max(0, Math.min(limit - spent, dayLimit - today));
  const more = Math.floor(free / roast);
  return {
    spent: rs(spent),
    sum: `of ${rs(limit)}. That is what the roasts written and spoken here have cost at Sarvam, tax included.`,
    left: [
      ['Spent today', `${rs(today)} of ${rs(dayLimit)}`],
      ['New roasts left today', more ? `at least ${more}` : 'none, recordings play'],
    ],
    each: [['Roasts that cost money', rule(visitor.paid)], ['Statements read', rule(visitor.statements)]],
  };
}
