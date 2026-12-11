// One-command verification gate: `npm run verify` (everything) or `npm run verify:fast` (skips the
// slow integration suites). Runs each step in order, stops at the first failure, prints a summary.
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fast = process.argv.includes('--fast');
const steps = [
  { name: 'Architecture check', cmd: 'npm run --silent check:arch' },
  { name: 'Typecheck', cmd: 'npm run --silent typecheck' },
  { name: 'Unit tests', cmd: 'npm run --silent test:unit' },
  { name: 'Production build', cmd: 'npx vite build' },
  { name: 'Integration suites', cmd: 'npm run --silent test', slow: true },
  { name: 'Extended suites', cmd: 'npm run --silent test:extended', slow: true },
  { name: 'Headless smoke + fuzz', cmd: 'npm run --silent verify:smoke' },
].filter((step) => !(fast && step.slow));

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

console.log(`\n=== ${fast ? 'verify:fast' : 'verify'} summary`);
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(24)} ${r.seconds.toFixed(1).padStart(6)}s`);
for (const s of steps.slice(results.length)) console.log(`  SKIP  ${s.name.padEnd(24)} (not run)`);
const total = results.reduce((sum, r) => sum + r.seconds, 0).toFixed(1);
if (failed) {
  console.error(`\nVERIFY FAILED at "${failed.name}" after ${total}s. Fix the cause and rerun; do not loosen a test or a baseline.`);
  process.exit(1);
}
console.log(`\nVERIFY PASSED in ${total}s${fast ? ' (fast: integration suites skipped; run `npm run verify` before committing)' : ''}.`);
