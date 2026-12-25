// Every check that has to be green before the game may go out.
//   npm run qa            build, then all checks (about ten minutes)
//   npm run qa -- fast    without the long play-throughs
//   npm run qa -- gait    only checks whose name contains the word
// The deployment calls the same script: exit 1 stops it.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

const words = process.argv.slice(2), fast = words.includes('fast'), only = words.filter(w => w !== 'fast');
const env = { ...process.env, FORCE_COLOR: '0' };
const local = '/opt/pw-browsers/chromium';
if (!env.PLAYWRIGHT_CHROMIUM_EXECUTABLE && fs.existsSync(local)) env.PLAYWRIGHT_CHROMIUM_EXECUTABLE = local;
const html = 'dist-standalone/index.html';
env.MOVEMENT_HTML = 'file://' + process.cwd() + '/' + html;
const logs = 'qa-logs';
fs.mkdirSync(logs, { recursive: true });

function run(name, cmd) {
  const t = Date.now();
  return new Promise(done => {
    const log = fs.createWriteStream(`${logs}/${name}.log`);
    const p = spawn(cmd, { shell: true, env });
    const kill = setTimeout(() => { log.write('\nTIMEOUT after 12 minutes\n'); p.kill('SIGKILL'); }, 720_000);
    p.stdout.on('data', d => log.write(d));
    p.stderr.on('data', d => log.write(d));
    p.on('close', code => {
      clearTimeout(kill);
      log.end(() => {
        console.log(`${code === 0 ? 'ok    ' : 'FAILED'} ${name.padEnd(20)} ${((Date.now() - t) / 1000).toFixed(0)} s`);
        if (code !== 0) console.log(fs.readFileSync(`${logs}/${name}.log`, 'utf8').split('\n').slice(-40).map(l => '    | ' + l).join('\n'));
        done(code === 0);
      });
    });
  });
}
const node = t => `node tools/${t}.mjs`;
// Nobody may get stuck anywhere: all worlds, in parts for the lanes.
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i).join();
const traps = [[1, 4], [5, 8], [9, 12], [13, 16], [17, 20]].map(([a, b], i) => [`traps-${a}-${b}`,
  `WORLDS=${span(a, b)} JOBS=1 BIG=${i % 2} node tools/explore.mjs`, 'long']);
// Longest first, so that the lanes end together.
const checks = [
  ['playwright', 'npx playwright test --trace off'],
  ['world-playthrough', node('world-playthrough'), 'long'],
  ['bonus-playthrough', node('bonus-playthrough'), 'long'],
  ['jungle-playthrough', node('jungle-playthrough'), 'long'],
  ...traps,
  ['wedge', 'JOBS=1 TICKS=420 STEP=16 node tools/wedge.mjs', 'long'],
  ['rooms', node('rooms'), 'long'],
  ['hero-transitions', node('hero-transitions')],
  ['jungle-quality', node('jungle-quality')],
  ['block-clearance', node('block-clearance')],
  ['jungle-feedback', node('jungle-feedback')],
  ['movement-tests', node('movement-tests')],
  ['level-reachability', node('level-reachability')],
  ['pipeline-check', node('pipeline-check')],
  ['concert-check', node('concert-check')],
  ['contrast-check', node('contrast-check')],
  ['cold-start', node('cold-start')],
  ['frame-check', node('frame-check')],
].filter(([name, , long]) => (!fast || !long) && (!only.length || only.some(w => name.includes(w))));

const start = Date.now();
if (!(await run('types', 'npx tsc --noEmit')) || !(await run('build', 'npm run build:standalone'))) process.exit(1);
let failed = 0;
// Measures real frame times: it needs the computer for itself, and a busy
// machine may spoil one run. Only this check gets a second try.
if (!fast && (!only.length || only.some(w => 'mobile-quality'.includes(w)))
  && !(await run('mobile-quality', node('mobile-quality'))) && !(await run('mobile-quality-2', node('mobile-quality')))) failed++;
const lanes = Math.max(1, Math.min(3, os.cpus().length - 1));
await Promise.all(Array.from({ length: lanes }, async () => {
  for (let c; (c = checks.shift());) if (!(await run(c[0], c[1]))) failed++;
}));
console.log(failed ? `\n${failed} check(s) failed. Nothing may be published.` : '\nAll checks passed.', `${((Date.now() - start) / 1000).toFixed(0)} s, logs in ${logs}`);
process.exit(failed ? 1 : 0);
