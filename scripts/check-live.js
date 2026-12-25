// Tries a running Spend Roast from the outside, the way a visitor and a hostile visitor would. Costs nothing.
// node scripts/check-live.js https://the-address
import { pathToFileURL } from 'node:url';
import settings from './production.json' with { type: 'json' };

export async function checkLive(base, say = console.log) {
  let bad = 0;
  const is = (ok, what) => { if (!ok) bad++; say(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
  const get = (p) => fetch(base + p, { signal: AbortSignal.timeout(60_000) });
  const post = (p, headers = {}, body) => fetch(base + p, { method: 'POST', headers, body, signal: AbortSignal.timeout(60_000) });

  const page = await get('/');
  is(page.status === 200 && (await page.text()).includes('roasted out loud'), 'the page opens');
  is((await get('/spend')).status === 200, 'the spend page opens');
  const before = await (await get('/api/spend')).json();
  is(before.limit === Number(settings.SPEND_LIMIT_RS) && before.dayLimit === Number(settings.DAY_LIMIT_RS), `the limits are ${settings.SPEND_LIMIT_RS} rupees in all and ${settings.DAY_LIMIT_RS} a day`);
  is(before.spent !== null, 'the ledger can be read');
  for (const who of ['kabir', 'divya', 'imran']) {
    const parts = (await (await post(`/api/sample?who=${who}&language=hinglish`)).text()).trim().split('\n').map((l) => JSON.parse(l));
    is(parts[0].recorded === true && parts[1].audio?.startsWith('data:audio'), `${who} is roasted out loud from a recording`);
  }
  is((await post('/api/sample?who=kabir', { 'sec-fetch-site': 'cross-site' })).status === 403, 'another site cannot spend our money');

  // Empty statements cost nothing, but each one is a turn. A new made-up address every time must not give new turns.
  const most = before.visitor.statements[0][0];
  const got = [];
  for (let i = 0; i <= most; i++) {
    const ip = `203.0.113.${i + 1}`;
    got.push((await post('/api/statement', { 'x-real-ip': ip, 'x-forwarded-for': ip, forwarded: `for=${ip}`, 'cf-connecting-ip': ip, 'true-client-ip': ip }, new FormData())).status);
  }
  is(got.at(-1) === 429, `a visitor who lies about their address is stopped after ${most} turns (${got.join(' ')})`);
  const after = await (await get('/api/spend')).json();
  is(after.spent === before.spent, `all this cost nothing: ${after.spent} rupees spent before and after`);
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2]?.replace(/\/$/, '');
  if (!/^https?:\/\//.test(base ?? '')) { console.error('Which address?'); process.exit(2); }
  process.exit(await checkLive(base) ? 1 : 0);
}
