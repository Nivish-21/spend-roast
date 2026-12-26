// The deploy steps against a stand-in for Railway's command that remembers what was made, in a copy of this repo with a GitHub of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spend-roast-deploy-test-'));
test.after(() => fs.rmSync(dir, { recursive: true }));
const [repo, bin, state] = ['repo', 'bin', 'state'].map((d) => path.join(dir, d));
const KEY = 'pretend-key-123';
const git = (...args) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x', ...args], { cwd: repo, stdio: 'pipe' });

for (const d of [repo, bin]) fs.mkdirSync(d);
for (const d of ['scripts', 'package.json']) fs.cpSync(fileURLToPath(new URL(`../${d}`, import.meta.url)), path.join(repo, d), { recursive: true });
git('init', '-q', '-b', 'main');
git('add', '.');
git('commit', '-q', '-m', 'x');
git('clone', '-q', '--bare', '.', '../github.git');
git('remote', 'add', 'origin', '../github.git');
fs.writeFileSync(path.join(bin, 'railway'), `#!/bin/bash
s='${state}'
echo "$*" >> $s/log
[ -n "$SARVAM_API_KEY" ] && echo 'KEY IN ENVIRONMENT' >> $s/log
[ -t 1 ] && { echo 'IT CAN SEE A TERMINAL AND ASKS' >> $s/log; exit 1; }
[ -n "$FAIL_ON" ] && [[ "$*" == "$FAIL_ON"* ]] && { echo 'no luck'; exit 1; }
case "$*" in
  whoami) [ -z "$SIGNED_OUT" ] && echo someone;;
  'list --json') cat $s/project 2>/dev/null || echo '[]';;
  'status --json') [ -f $s/linked ] && cat $s/project;;
  'service list --json') cat $s/service 2>/dev/null || echo '[]';;
  'volume list --json') cat $s/volume 2>/dev/null || echo '[]';;
  'environment config --json') cat $s/regions 2>/dev/null;;
  scale*=0) echo '{"services":{"x":{"deploy":{"multiRegionConfig":{"asia-southeast1-eqsg3a":{"numReplicas":1}}}}}}' > $s/regions;;
  scale*) echo '{"services":{"x":{"deploy":{"multiRegionConfig":{"ams":{"numReplicas":1},"asia-southeast1-eqsg3a":{"numReplicas":1}}}}}}' > $s/regions;;
  init*) [ -f $s/project ] && echo TWICE >> $s/log; echo '[{"name":"spend-roast"}]' > $s/project; touch $s/linked;;
  link*) [ -f $s/project ] && touch $s/linked;;
  add*) [ -f $s/service ] && echo TWICE >> $s/log; echo '[{"name":"spend-roast"}]' > $s/service;;
  'service link'*) [ -f $s/service ];;
  'volume add'*) [ -f $s/volume ] && echo TWICE >> $s/log; echo '[{"mountPath":"/data"}]' > $s/volume;;
  *--stdin*) cat > $s/key;;
  up*) ls -A "$2" > $s/sent;;
esac
`, { mode: 0o755 });

const fresh = () => { fs.rmSync(state, { recursive: true, force: true }); fs.mkdirSync(state); };
const file = (f) => { try { return fs.readFileSync(path.join(state, f), 'utf8'); } catch { return ''; } };
function deploy(more = {}, args = ['--go']) {
  fs.rmSync(path.join(state, 'log'), { force: true });
  const r = spawnSync(process.execPath, ['scripts/deploy.js', ...args], { cwd: repo, encoding: 'utf8', env: { PATH: `${bin}:${process.env.PATH}`, TMPDIR: dir, SARVAM_API_KEY: KEY, ...more } });
  return { said: r.stdout + r.stderr, status: r.status, log: file('log').trim().split('\n').filter(Boolean) };
}
const UP = /^It is up, but the address could not be read/m; // the stand-in has no address, so this is as far as it goes
const STEPS = ['init', 'add', 'service link', 'scale', 'scale', 'volume add', 'variable set NODE_ENV', 'variable set SARVAM_API_KEY', 'up', 'domain'];

test('without --go nothing is sent, and every step is shown', () => {
  fresh();
  const { said, status, log } = deploy({}, []);
  assert.equal(status, 0);
  assert.deepEqual(log, []);
  for (const s of STEPS) assert.ok(said.includes(`railway ${s}`), s);
  assert.ok(!said.includes(KEY));
});

test('every step is done once and in order, the key only through stdin, and only what is committed goes up', () => {
  fresh();
  const { said, log } = deploy();
  assert.match(said, UP);
  assert.deepEqual(log.filter((l) => STEPS.some((s) => l.startsWith(s)) && l !== 'domain --service spend-roast --json').map((l) => STEPS.find((s) => l.startsWith(s))), STEPS);
  assert.equal(file('key'), KEY);
  assert.ok(!said.includes(KEY) && !log.join().includes(KEY) && !log.includes('KEY IN ENVIRONMENT'));
  assert.equal(file('sent').trim(), 'package.json\nscripts');
  assert.equal(fs.readdirSync(dir).filter((f) => f.startsWith('spend-roast-deploy-')).length, 0);
});

for (const step of STEPS.filter((s) => s !== 'scale')) {
  test(`when "${step}" fails everything stops there, and a second run finishes without making anything twice`, () => {
    fresh();
    const first = deploy({ FAIL_ON: step });
    assert.equal(first.status, 1);
    assert.match(first.said, /no luck[^]*This step failed, so nothing after it was done/);
    assert.ok(first.log.at(-1).startsWith(step));
    const second = deploy();
    assert.match(second.said, UP);
    assert.ok(![...first.log, ...second.log].includes('TWICE'));
  });
}

test('an address that is there is kept, and no second one is made', () => {
  fresh();
  deploy();
  fs.writeFileSync(path.join(state, 'regions'), JSON.stringify({ services: { x: { networking: { serviceDomains: { 'nowhere.invalid': {} } }, deploy: {} } } }));
  fs.rmSync(path.join(state, 'log'));
  // Past the last step it waits for that address to answer, which it never will.
  const { stdout } = spawnSync(process.execPath, ['scripts/deploy.js', '--go'], { cwd: repo, encoding: 'utf8', timeout: 5000, env: { PATH: `${bin}:${process.env.PATH}`, TMPDIR: dir, SARVAM_API_KEY: KEY } });
  assert.match(stdout, /^railway up/m);
  assert.doesNotMatch(stdout + file('log'), /^(railway )?domain/m);
  assert.doesNotMatch(stdout, UP);
});

test('a sealed key is left alone, and the rest goes up', () => {
  fresh();
  deploy();
  fs.writeFileSync(path.join(state, 'regions'), JSON.stringify({ services: { x: { variables: { SARVAM_API_KEY: { isSealed: true } }, deploy: {} } } }));
  const { said, log } = deploy();
  assert.match(said, UP);
  assert.ok(log.some((l) => l.startsWith('up')) && !log.some((l) => l.includes('--stdin')));
});

test('it runs in one region only, whichever one it was born in', () => {
  fresh();
  const { log } = deploy();
  assert.deepEqual(log.filter((l) => l.startsWith('scale')), ['scale --service spend-roast asia-southeast1-eqsg3a=1', 'scale --service spend-roast asia-southeast1-eqsg3a=1 ams=0']);
  assert.ok(log.findLastIndex((l) => l.startsWith('scale')) < log.findIndex((l) => l.startsWith('volume add')));
});

test('when Railway will not move it to Singapore it goes up where it is', () => {
  fresh();
  const { said, log } = deploy({ FAIL_ON: 'scale' });
  assert.match(said, /no luck\nRailway refused this step or[^]*It is up/);
  assert.ok(log.some((l) => l.startsWith('volume add')));
});

for (const look of ['list', 'service list', 'volume list']) {
  test(`when Railway does not answer "${look}" nothing is made on a guess`, () => {
    fresh();
    deploy();
    const { said, status, log } = deploy({ FAIL_ON: look });
    assert.equal(status, 1);
    assert.match(said, /Railway did not answer/);
    assert.ok(log.at(-1).startsWith(look) && !log.includes('TWICE'));
    assert.match(deploy().said, UP);
  });
}

test('a project made from another folder is found and used, not made again', () => {
  fresh();
  deploy();
  fs.rmSync(path.join(state, 'linked'));
  const { said, log } = deploy();
  assert.match(said, UP);
  assert.ok(log.includes('link --project spend-roast') && !log.includes('TWICE') && !log.some((l) => l.startsWith('init')));
});

const inTerminal = { darwin: ['-q', '/dev/null', process.execPath, 'scripts/deploy.js', '--go'], linux: ['-qec', `"${process.execPath}" scripts/deploy.js --go`, '/dev/null'] }[process.platform];
test('typed in a real terminal, no step is asked a question', { skip: !inTerminal || spawnSync('which', ['script']).status !== 0 }, () => {
  fresh();
  const { stdout } = spawnSync('script', inTerminal, { stdio: ['ignore', 'pipe', 'pipe'], cwd: repo, encoding: 'utf8', env: { PATH: `${bin}:${process.env.PATH}`, TMPDIR: dir, SARVAM_API_KEY: KEY } });
  assert.match(stdout, UP);
  assert.ok(!file('log').includes('IT CAN SEE A TERMINAL'));
  assert.ok(!stdout.includes(KEY));
});

test('it does not begin signed out, without the key, or with work that is not on GitHub', () => {
  fresh();
  const none = (r, why) => { assert.equal(r.status, 1); assert.match(r.said, why); assert.ok(r.log.every((l) => l === 'whoami'), r.log.join()); };
  none(deploy({ SIGNED_OUT: '1' }), /not signed in/);
  none(deploy({ SARVAM_API_KEY: '' }), /SARVAM_API_KEY is not/);
  fs.writeFileSync(path.join(repo, 'new.txt'), 'x');
  none(deploy(), /not committed/);
  git('add', '.');
  git('commit', '-q', '-m', 'y');
  none(deploy(), /not the one on GitHub/);
});
