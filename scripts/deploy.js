// Puts the last pushed commit on Railway. Without --go it only prints what it would do.
// Needs: the railway command, signed in; SARVAM_API_KEY in the environment. The key goes in through stdin, never on a command line.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import settings from './production.json' with { type: 'json' };
import { checkLive } from './check-live.js';

const go = process.argv.includes('--go');
const repo = fileURLToPath(new URL('..', import.meta.url));
const NAME = 'spend-roast';
const { SARVAM_API_KEY: key, ...env } = process.env; // nothing started from here is given the key

const read = (cmd, args) => execFileSync(cmd, args, { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const quiet = (cmd, args) => { try { return read(cmd, args); } catch { return ''; } };
function run(args, input) {
  console.log(`railway ${args.join(' ')}${input ? '   (the value goes in through stdin)' : ''}`);
  if (go) execFileSync('railway', args, { cwd: repo, env, input, stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
}
const stop = (why) => { console.error(why); process.exit(1); };

if (read('git', ['status', '--porcelain'])) stop('There are changes that are not committed.');
if (read('git', ['rev-parse', 'HEAD']) !== read('git', ['ls-remote', 'origin', 'refs/heads/main']).split('\t')[0]) stop('This commit is not the one on GitHub.');
if (go && !key) stop('SARVAM_API_KEY is not in the environment.');
if (go && !quiet('railway', ['whoami'])) stop('The railway command is missing or not signed in.');

const linked = go && quiet('railway', ['status', '--json']).includes(`"${NAME}"`);
if (!linked) {
  run(['init', '--name', NAME]);
  run(['add', '--service', NAME]);
}
run(['service', 'link', NAME]);
const on = ['--service', NAME];
if (!go || !quiet('railway', ['volume', 'list', '--json']).includes(settings.DATA_DIR)) run(['volume', 'add', '--mount-path', settings.DATA_DIR]);
run(['variable', 'set', ...Object.entries(settings).map(([k, v]) => `${k}=${v}`), ...on, '--skip-deploys']);
run(['variable', 'set', 'SARVAM_API_KEY', '--stdin', ...on, '--skip-deploys'], key || 'the key');

// Only what is in the commit goes up: no ledger, no notes, nothing else that lies in this folder.
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-deploy-'));
try {
  execFileSync('tar', ['-x', '-C', out], { input: execFileSync('git', ['archive', 'HEAD'], { cwd: repo, maxBuffer: 1 << 28 }) });
  run(['up', go ? out : '<the commit>', '--path-as-root', ...on, '--ci']);
} finally { fs.rmSync(out, { recursive: true }); }
run(['domain', ...on]);
if (!go) { console.log('\nNothing was sent. With --go this is what would run, and then scripts/check-live.js on the new address, with one new roast.'); process.exit(); }

const address = quiet('railway', ['domain', ...on, '--json']).match(/[\w-]+(?:\.[\w-]+)*\.railway\.app/)?.[0];
if (!address) stop('It is up, but the address could not be read. Find it with: railway domain. Then: node scripts/check-live.js https://<address>');
for (let i = 0; i < 60 && !(await fetch(`https://${address}/healthz`).then((r) => r.ok, () => false)); i++) await new Promise((r) => { setTimeout(r, 5000); });
const bad = await checkLive(`https://${address}`, { oneRoast: true });
run(['restart', ...on, '--yes']); // the check used up this address's turns, and they are kept in memory only
console.log(bad ? `\n${bad} checks failed. Take it down with: railway down --service ${NAME}` : `\nhttps://${address}\nOne thing is left, by hand in Railway: Variables, SARVAM_API_KEY, Seal. After that nobody can read the key back.`);
process.exitCode = bad ? 1 : 0;
