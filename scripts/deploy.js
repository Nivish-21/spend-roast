// Puts the last pushed commit on Railway. Without --go it only prints what it would do. With --no-roast the check at the end stays free.
// Needs: the railway command, signed in; SARVAM_API_KEY in the environment. The key goes in through stdin, never on a command line.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import settings from './production.json' with { type: 'json' };
import { checkLive } from './check-live.js';

const go = process.argv.includes('--go');
const repo = fileURLToPath(new URL('..', import.meta.url));
const NAME = 'spend-roast';
const HOME = 'asia-southeast1-eqsg3a'; // Singapore, the closest they have to Sarvam
const TIMEOUT_MS = 12 * 60_000; // it goes on watching an upload that has already failed, for ever
const { SARVAM_API_KEY: key, ...env } = process.env; // nothing started from here is given the key

const read = (cmd, args) => execFileSync(cmd, args, { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const quiet = (cmd, args) => { try { return read(cmd, args); } catch { return ''; } };
// The railway command asks questions when it can see a terminal, and here nobody could answer. So it never sees one: what it says
// is passed on when the step is over.
function run(args, { input, must = true, timeout = TIMEOUT_MS } = {}) {
  console.log(`railway ${args.join(' ')}${input ? '   (the value goes in through stdin)' : ''}`);
  if (!go) return;
  const { status, stdout, stderr, error } = spawnSync('railway', args, { cwd: repo, env, input: input ?? '', encoding: 'utf8', maxBuffer: 1 << 28, timeout });
  process.stdout.write(`${stdout ?? ''}${stderr ?? ''}`);
  if (status !== 0 && !must) console.log('Railway refused this step or did not say it was done. It goes on.');
  else if (status !== 0) stop(`This step failed, so nothing after it was done: railway ${args.slice(0, 2).join(' ')}${error ? ` (${error.code})` : ''}. Put right what it says and run this again; what is already made is not made twice.`);
}
const stop = (why) => { console.error(why); process.exit(1); };

if (read('git', ['status', '--porcelain'])) stop('There are changes that are not committed.');
if (read('git', ['rev-parse', 'HEAD']) !== read('git', ['ls-remote', 'origin', 'refs/heads/main']).split('\t')[0]) stop('This commit is not the one on GitHub.');
if (go && !key) stop('SARVAM_API_KEY is not in the environment.');
if (go && !quiet('railway', ['whoami'])) stop('The railway command is missing or not signed in.');

/** Whether Railway already has it, so a second run after a failure goes on from there. No answer is not a no: taken for one,
 *  a moment without network would make everything a second time. */
function there(args, name) {
  if (!go) return false;
  try { return read('railway', [...args, '--json']).includes(`"${name}"`); } catch { return stop(`Railway did not answer (railway ${args.join(' ')}), so nothing was made. Run this again.`); }
}

/** What Railway has written down about the project; nothing before there is one, or when it gives no answer. */
const services = () => Object.values(JSON.parse((go && quiet('railway', ['environment', 'config', '--json'])) || '{}').services ?? {});

if (!there(['list'], NAME)) run(['init', '--name', NAME]); // this links the folder as well
else if (!quiet('railway', ['status', '--json']).includes(`"${NAME}"`)) run(['link', '--project', NAME]);
if (!there(['service', 'list'], NAME)) run(['add', '--service', NAME, '--variables', `NODE_ENV=${settings.NODE_ENV}`]);
run(['service', 'link', NAME]);
const on = ['--service', NAME];
// Before the disk, because a disk that has to move takes the page down with it. Then the region it was born in is taken away:
// asking for Singapore only adds it, and two copies would each keep a count of the money.
const disk = there(['volume', 'list'], settings.DATA_DIR);
if (!disk) {
  run(['scale', ...on, `${HOME}=1`], { must: false });
  const others = services().flatMap((s) => Object.keys(s.deploy?.multiRegionConfig ?? {})).filter((r) => r !== HOME);
  if (others.length) run(['scale', ...on, `${HOME}=1`, ...others.map((r) => `${r}=0`)]);
  run(['volume', 'add', '--mount-path', settings.DATA_DIR]);
}
run(['variable', 'set', ...Object.entries(settings).map(([k, v]) => `${k}=${v}`), ...on, '--skip-deploys']);
// A sealed key is there already and nobody can read it back, so it stays as it is. To change it: their web page.
if (services().some((s) => s.variables?.SARVAM_API_KEY?.isSealed)) console.log('the key is there and sealed, so it is left alone');
else run(['variable', 'set', 'SARVAM_API_KEY', '--stdin', ...on, '--skip-deploys'], { input: key || 'the key' });

// Only what is in the commit goes up: no ledger, no notes, nothing else that lies in this folder.
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-deploy-'));
process.on('exit', () => fs.rmSync(out, { recursive: true, force: true })); // also when a step stops everything
execFileSync('tar', ['-x', '-C', out], { input: execFileSync('git', ['archive', 'HEAD'], { cwd: repo, maxBuffer: 1 << 28 }) });
run(['up', go ? out : '<the commit>', '--path-as-root', ...on, '--ci', '--yes']);
const known = () => services().flatMap((s) => Object.keys(s.networking?.serviceDomains ?? {}))[0];
if (!known()) run(['domain', ...on]); // asked twice, it could make a second address
if (!go) { console.log('\nNothing was sent. With --go this is what would run, and then scripts/check-live.js on the new address, with one new roast.'); process.exit(); }

const address = known() ?? quiet('railway', ['domain', ...on, '--json']).match(/[\w-]+(?:\.[\w-]+)*\.railway\.app/)?.[0];
if (!address) stop('It is up, but the address could not be read. Find it with: railway domain. Then: node scripts/check-live.js https://<address>');
for (let i = 0; i < 60 && !(await fetch(`https://${address}/healthz`).then((r) => r.ok, () => false)); i++) await new Promise((r) => { setTimeout(r, 5000); });
const bad = await checkLive(`https://${address}`, { oneRoast: !process.argv.includes('--no-roast') });
run(['restart', ...on, '--yes'], { must: false, timeout: 60_000 }); // it restarts at once and then never says so; the check used up this address's turns, and they are kept in memory only
console.log(bad ? `\n${bad} checks failed. Take it down with: railway down --service ${NAME}` : `\nhttps://${address}\nOne thing is left, by hand in Railway: Variables, SARVAM_API_KEY, Seal. After that nobody can read the key back.`);
process.exitCode = bad ? 1 : 0;
