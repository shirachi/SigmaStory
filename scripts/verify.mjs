// One-command verification gate: `npm run verify` (everything) or `npm run verify:fast` (skips the
// slow integration suites). Runs each step in order, stops at the first failure, prints a summary.
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fast = process.argv.includes('--fast');
const beforeCommit = process.argv.includes('--before-commit');
const label = beforeCommit ? 'pre-commit' : fast ? 'verify:fast' : 'verify';
const steps = [
  { name: 'Architecture check', cmd: 'npm run --silent check:arch', quick: true },
  { name: 'Lint', cmd: 'npm run --silent lint', quick: true },
  { name: 'Typecheck', cmd: 'npm run --silent typecheck', quick: true },
  { name: 'Unit tests', cmd: 'npm run --silent test:unit', quick: true },
  { name: 'Production build', cmd: 'npx vite build' },
  { name: 'Integration suites', cmd: 'npm run --silent test', slow: true },
  { name: 'Extended suites', cmd: 'npm run --silent test:extended', slow: true },
  { name: 'Headless smoke + fuzz', cmd: 'npm run --silent verify:smoke' },
].filter((step) => (beforeCommit ? step.quick : !(fast && step.slow)));

const advice = {
  'Architecture check': ['a layer, size or documentation rule was broken', 'follow the Fix line printed under each problem above'],
  'Lint': ['a lint rule was broken, such as the ban on code comments', 'follow the Fix line printed under each problem above'],
  'Typecheck': ['the code does not compile', 'fix the first error above; later ones are often its echo'],
  'Unit tests': ['game behaviour changed, or an impossible state was reached', 'if you did not mean to change it, the code is wrong; if you did, regenerate the pins (.claude/skills/verify-game/SKILL.md)'],
  'Production build': ['the game cannot be built to play', 'fix the import or file named above'],
  'Integration suites': ['a quest, route, boss or save no longer works end to end', 'read the assertion above; rerun once, and if it fails twice it is real'],
  'Extended suites': ['a mount, night, admin or forest rule no longer holds', 'read the assertion above; rerun once, and if it fails twice it is real'],
  'Headless smoke + fuzz': ['the real game crashed, froze or logged an error', 'replay it with SMOKE_SEED=<the seed above> npm run verify:smoke'],
};

const results = [];
let failed = null;
for (const step of steps) {
  console.log(`\n=== ${step.name}: ${step.cmd}`);
  const start = Date.now();
  const run = spawnSync(step.cmd, { cwd: ROOT, stdio: 'inherit', shell: true });
  const seconds = (Date.now() - start) / 1000;
  const ok = run.status === 0;
  results.push({ ...step, ok, seconds });
  if (!ok) { failed = step; break; }
}

console.log(`\n=== ${label} summary`);
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(24)} ${r.seconds.toFixed(1).padStart(6)}s`);
for (const s of steps.slice(results.length)) console.log(`  SKIP  ${s.name.padEnd(24)} (not run)`);
const total = results.reduce((sum, r) => sum + r.seconds, 0).toFixed(1);
if (failed) {
  const [meaning, fix] = advice[failed.name];
  console.error(`\nVERIFY FAILED at "${failed.name}" after ${total}s: ${meaning}.\n  Why: no task is complete until every check passes, because the checks after this one did not run.\n  Fix: ${fix}. Then rerun. Do not skip or loosen a test, pin or baseline.`);
  process.exit(1);
}
const skipped = fast || beforeCommit ? ` (${label}: slow suites skipped; run npm run verify for everything)` : '';
console.log(`\nVERIFY PASSED in ${total}s${skipped}.`);
