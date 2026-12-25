// The deploy without the host: the last commit alone, with the production settings, behind a stand-in for the host's edge,
// checked from the outside, then killed and started again to see that the count of money is kept. No key, so nothing is spent.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import settings from './production.json' with { type: 'json' };
import { checkLive } from './check-live.js';

const repo = fileURLToPath(new URL('..', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-rehearsal-'));
const [app, data] = [path.join(dir, 'app'), path.join(dir, 'data')];
const PORT = 4310;
const EDGE = 4311;

const waitFor = async (url) => { for (let i = 0; i < 100; i++) { if (await fetch(url).then((r) => r.ok, () => false)) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error('it did not start'); };
async function start(more = {}) {
  // Only what the host would have: nothing of this computer's own settings, and no key.
  const child = spawn(process.execPath, ['src/server.js'], { cwd: app, stdio: 'inherit', env: { PATH: process.env.PATH, ...settings, HOST: '127.0.0.1', DATA_DIR: data, RAILWAY_ENVIRONMENT_ID: 'rehearsal', RAILWAY_VOLUME_MOUNT_PATH: data, PORT, ...more } });
  child.gone = new Promise((r) => { child.once('exit', r); });
  return child;
}
// The host's edge writes the address it saw over whatever the visitor claimed.
const edge = http.createServer((req, res) => {
  const on = http.request({ port: PORT, path: req.url, method: req.method, headers: { ...req.headers, 'x-real-ip': req.socket.remoteAddress } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  on.on('error', () => res.destroy());
  req.pipe(on);
});

let child;
let bad = 1;
try {
  fs.mkdirSync(app);
  fs.mkdirSync(data);
  execFileSync('tar', ['-x', '-C', app], { input: execFileSync('git', ['archive', 'HEAD'], { cwd: repo, maxBuffer: 1 << 28 }) });
  fs.cpSync(path.join(repo, 'node_modules'), path.join(app, 'node_modules'), { recursive: true });
  child = await start({ RAILWAY_VOLUME_MOUNT_PATH: '' });
  // Started all the same, it would run for ever, so it is given ten seconds.
  const refused = await Promise.race([child.gone, new Promise((r) => { setTimeout(r, 10_000); })]) === 1;
  console.log(`${refused ? 'ok  ' : 'FAIL'} without the kept disk it refuses to start`);
  child.kill('SIGKILL');
  await child.gone;
  child = await start();
  await waitFor(`http://127.0.0.1:${PORT}/healthz`);
  await new Promise((r) => { edge.listen(EDGE, '127.0.0.1', r); });
  bad = await checkLive(`http://127.0.0.1:${EDGE}`);
  fs.appendFileSync(path.join(data, 'spend.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), what: 'rehearsal', rs: 3.21 })}\n`);
  child.kill('SIGKILL');
  await child.gone;
  child = await start();
  await waitFor(`http://127.0.0.1:${PORT}/healthz`);
  const { spent } = await (await fetch(`http://127.0.0.1:${PORT}/api/spend`)).json();
  if (spent !== 3.21 || !refused) bad++;
  console.log(`${spent === 3.21 ? 'ok  ' : 'FAIL'} after a crash and a new start the count is still there: ${spent}`);
} finally {
  child?.kill('SIGKILL');
  edge.closeAllConnections();
  edge.close();
  fs.rmSync(dir, { recursive: true });
}
process.exitCode = bad ? 1 : 0;
