// Architecture guardrails for SigmaStory (see the "Architecture Constitution" block in CLAUDE.md / AGENTS.md).
//
//   node scripts/check-architecture.mjs              check, exit 1 on any violation
//   node scripts/check-architecture.mjs --ratchet    lower the baseline to today's sizes (never raises it)
//
// Rules:
//   1. Layer boundary: src/sim and src/data never import src/render, src/ui, src/assets, src/audio,
//      src/input, src/main.ts or three.
//   2. Monolith freeze: the frozen monoliths may shrink but never grow past their baseline line count.
//   3. Size limit: a source file outside the baseline's grandfathered list must stay under MAX_LINES.
//   4. The constitution block is byte-identical in CLAUDE.md and AGENTS.md.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE_PATH = join(ROOT, 'scripts', 'architecture-baseline.json');
export const MAX_LINES = 450;
const PURE_LAYERS = ['src/sim/', 'src/data/'];
const FORBIDDEN_DIRS = ['src/render/', 'src/ui/', 'src/assets/', 'src/audio/', 'src/input/'];
const FORBIDDEN_FILES = ['src/main.ts', 'src/displaySettings.ts'];
const BLOCK_START = '<!-- constitution:start -->';
const BLOCK_END = '<!-- constitution:end -->';

const toPosix = (p) => p.split('\\').join('/');

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Same number `wc -l` prints: newline count. */
export function countLines(text) {
  let n = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
}

/** Every module specifier a file imports, re-exports or dynamically imports (type-only imports included). */
export function importSpecifiers(source) {
  const specs = [];
  const patterns = [
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const re of patterns) for (const m of source.matchAll(re)) specs.push(m[1]);
  return specs;
}

/** Why `spec`, imported from the repo-relative `file`, breaks the layer boundary, or null if it's allowed. */
export function layerViolation(file, spec) {
  if (!PURE_LAYERS.some((layer) => file.startsWith(layer))) return null;
  if (spec === 'three' || spec.startsWith('three/')) return 'imports Three.js';
  if (!spec.startsWith('.')) return null;
  const target = posix.normalize(posix.join(posix.dirname(file), spec));
  const dir = FORBIDDEN_DIRS.find((d) => (target + '/').startsWith(d));
  if (dir) return `imports from ${dir}`;
  const hit = FORBIDDEN_FILES.find((f) => target === f || target + '.ts' === f);
  return hit ? `imports ${hit}` : null;
}

export function constitutionBlock(text) {
  const start = text.indexOf(BLOCK_START);
  const end = text.indexOf(BLOCK_END);
  if (start < 0 || end < start) return null;
  return text.slice(start + BLOCK_START.length, end).replace(/\r\n/g, '\n').trim();
}

function main() {
  const ratchet = process.argv.includes('--ratchet');
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  const problems = [];
  const sizes = new Map();

  for (const full of walk(join(ROOT, 'src'))) {
    const file = toPosix(relative(ROOT, full));
    const text = readFileSync(full, 'utf8');
    sizes.set(file, countLines(text));
    if (file.endsWith('.ts')) {
      for (const spec of importSpecifiers(text)) {
        const why = layerViolation(file, spec);
        if (why) problems.push(`LAYER   ${file} ${why} ('${spec}'). src/sim and src/data must stay renderer-free: share pure constants the tidalWave.ts / viewMetrics.ts way.`);
      }
    }
  }

  for (const [file, ceiling] of Object.entries(baseline.monoliths)) {
    const lines = sizes.get(file);
    if (lines === undefined) continue; // fully extracted: nothing left to freeze
    if (lines > ceiling) problems.push(`FROZEN  ${file} is ${lines} lines, over its frozen ceiling of ${ceiling}. Put the new code in its own module (use the extract-monolith-slice skill) instead of growing a monolith.`);
  }

  const grandfathered = new Set(baseline.grandfathered);
  for (const [file, lines] of sizes) {
    if (file in baseline.monoliths || grandfathered.has(file)) continue;
    if (lines >= MAX_LINES) problems.push(`SIZE    ${file} is ${lines} lines; new modules must stay under ${MAX_LINES} with one clear responsibility. Split it.`);
  }

  const claude = constitutionBlock(readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8'));
  const agents = constitutionBlock(readFileSync(join(ROOT, 'AGENTS.md'), 'utf8'));
  if (claude === null || agents === null) problems.push('DOCS    CLAUDE.md and AGENTS.md must each contain the constitution block between its start/end markers.');
  else if (claude !== agents) problems.push('DOCS    The constitution block differs between CLAUDE.md and AGENTS.md. Edit one and copy it to the other.');

  if (ratchet) {
    let changed = 0;
    for (const [file, ceiling] of Object.entries(baseline.monoliths)) {
      const lines = sizes.get(file);
      if (lines === undefined) { delete baseline.monoliths[file]; changed++; }
      else if (lines < ceiling) { baseline.monoliths[file] = lines; changed++; }
    }
    const kept = baseline.grandfathered.filter((file) => (sizes.get(file) ?? 0) >= MAX_LINES);
    changed += baseline.grandfathered.length - kept.length;
    baseline.grandfathered = kept;
    if (changed) writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, 2) + '\n');
    console.log(changed ? `Ratcheted ${changed} baseline entr${changed === 1 ? 'y' : 'ies'} down.` : 'Baseline already tight.');
  }

  if (problems.length) {
    console.error(`Architecture check failed (${problems.length}):\n` + problems.map((p) => '  ' + p).join('\n'));
    process.exit(1);
  }
  const frozen = Object.entries(baseline.monoliths).map(([file, ceiling]) => `${file.split('/').pop()} ${sizes.get(file) ?? 0}/${ceiling}`).join(', ');
  console.log(`Architecture check passed: sim/data layer clean, ${sizes.size} files sized, monoliths ${frozen}.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
