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

const LAYER_FIXES = {
  'src/render/': 'Put the shape or number both sides need in a pure module under src/sim/ (plain numbers, no Three.js) and import it from both. Copy how src/sim/tidalWave.ts defines the wave once for the hit test and for src/render/skillVfx.ts.',
  'src/ui/': 'Push a SimEvent (for example { type: "toast", ... }, see src/sim/types.ts) or put the value on WorldSnapshot, and let src/main.ts hand it to the HUD.',
  'src/assets/': 'Refer to art by its id string and let src/render/ look the sprite up. If it is game data and not art, move it to src/data/.',
  'src/audio/': 'Push { type: "sfx", sound: "..." } onto the events array; src/main.ts plays it.',
  'src/input/': 'Add the player intent as a field of InputState in src/sim/types.ts; src/input/inputManager.ts fills it in.',
};
const THREE_FIX = 'Do the maths on plain x, y and z numbers in src/sim/. If a visual needs the same shape, define it once in a pure module both sides import, the way src/sim/tidalWave.ts does, and build the Three.js mesh from it in src/render/.';
const ENTRY_FIX = 'Pass the value in: make it an argument of the function, or of the GameWorld method that src/main.ts calls.';

export function layerFix(file, spec) {
  if (spec === 'three' || spec.startsWith('three/')) return THREE_FIX;
  const target = posix.normalize(posix.join(posix.dirname(file), spec)) + '/';
  const dir = FORBIDDEN_DIRS.find((d) => target.startsWith(d));
  return dir ? LAYER_FIXES[dir] : ENTRY_FIX;
}

export function instruct(rule, why, fix) {
  return `${rule}\n      Why: ${why}\n      Fix: ${fix}`;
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
        if (why) problems.push(instruct(
          `LAYER   ${file} ${why} ('${spec}'). Files in src/sim/ and src/data/ may not, not even with "import type".`,
          'The simulation must run without a screen, so tests can replay it exactly and a display change can never alter the game rules.',
          layerFix(file, spec),
        ));
      }
    }
  }

  for (const [file, ceiling] of Object.entries(baseline.monoliths)) {
    const lines = sizes.get(file);
    if (lines === undefined) continue; // fully extracted: nothing left to freeze
    if (lines > ceiling) problems.push(instruct(
      `FROZEN  ${file} is ${lines} lines, ${lines - ceiling} over its frozen ceiling of ${ceiling}.`,
      'This file was split up because agents broke unrelated features each time they edited it. Its ceiling only ever goes down.',
      'Move the code you added into a new module and leave only the import and the call here. If the call alone does not fit, first extract something else with the extract-monolith-slice skill (.claude/skills/extract-monolith-slice/SKILL.md). Do not raise the number in scripts/architecture-baseline.json.',
    ));
  }

  const grandfathered = new Set(baseline.grandfathered);
  for (const [file, lines] of sizes) {
    if (file in baseline.monoliths || grandfathered.has(file)) continue;
    if (lines >= MAX_LINES) problems.push(instruct(
      `SIZE    ${file} is ${lines} lines. A module must stay under ${MAX_LINES}.`,
      'A file an agent can read in one go, with one job, is one it can change without breaking something else.',
      'Split it by responsibility: move one self-contained group of functions to a new file beside it, and list that file in docs/FEATURE_MAP.md. src/sim/skillRelease.ts handing work to warriorSkills.ts, mageSkills.ts and archerSkills.ts is the pattern. Do not add the file to "grandfathered" in scripts/architecture-baseline.json.',
    ));
  }

  const claude = constitutionBlock(readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8'));
  const agents = constitutionBlock(readFileSync(join(ROOT, 'AGENTS.md'), 'utf8'));
  if (claude === null || agents === null) problems.push(instruct(
    'DOCS    CLAUDE.md or AGENTS.md has lost its constitution block.',
    'Claude Code reads CLAUDE.md, while Codex and Antigravity read AGENTS.md. An agent that cannot see the rules breaks them.',
    `Restore the text between ${BLOCK_START} and ${BLOCK_END} in both files (git show HEAD:CLAUDE.md has the last good copy).`,
  ));
  else if (claude !== agents) problems.push(instruct(
    'DOCS    The constitution block differs between CLAUDE.md and AGENTS.md.',
    'Claude Code reads CLAUDE.md, while Codex and Antigravity read AGENTS.md. Different copies mean agents working to different rules.',
    `Copy everything between ${BLOCK_START} and ${BLOCK_END} from the file you meant to edit over the same block in the other one.`,
  ));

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
