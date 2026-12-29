import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const settings = JSON.parse(fs.readFileSync(new URL('../scripts/production.json', import.meta.url), 'utf8'));

test('told to stop, the server lets the last answer finish, takes nobody new and leaves without an error', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-stop-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const [cmd, ...args] = settings.RAILPACK_START_CMD.split(' '); // the way the host starts it
  assert.equal(cmd, 'node', 'npm in between keeps the signal to itself');
  const port = 20_000 + Math.floor(Math.random() * 20_000);
  const app = spawn(process.execPath, args, { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { PATH: process.env.PATH, DATA_DIR: dir, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'] });
  t.after(() => app.kill('SIGKILL'));
  await new Promise((up) => { app.stdout.on('data', (d) => String(d).includes('Spend Roast on') && up()); });
  await (await fetch(`http://127.0.0.1:${port}/healthz`)).text(); // leaves an idle line open, as a browser does

  const body = 'answers=0.2.2.3.3&language=tamil';
  const req = http.request({ port, host: '127.0.0.1', path: '/api/confession', method: 'POST', headers: { 'content-length': body.length } });
  const answer = once(req, 'response');
  req.write(body.slice(0, 10));
  await new Promise((r) => { setTimeout(r, 200); });
  const left = once(app, 'exit');
  app.kill('SIGTERM');
  await new Promise((r) => { setTimeout(r, 400); });
  await assert.rejects(fetch(`http://127.0.0.1:${port}/healthz`, { headers: { connection: 'close' } }));
  assert.equal(app.exitCode, null, 'it waits for the one that is not finished');
  req.end(body.slice(10));
  const [res] = await answer;
  let text = '';
  for await (const part of res) text += part;
  assert.match(text, /"type":"voice","audio":"data:audio/);
  assert.deepEqual(await left, [0, null]);
});
