/** The latest month with a real month's worth in it: a statement cut on the 3rd must not roast three days. */
export function lastFullMonth(rows) {
  const months = [...Map.groupBy(rows, (r) => r.date.slice(0, 7))].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const most = Math.max(0, ...months.map(([, r]) => r.length));
  return months.find(([, r]) => r.length >= most / 2)?.[1] ?? [];
}
