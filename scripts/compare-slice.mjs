// Before/after check for moving code out of a monolith: `npm run verify:slice`.
//
// A slice moves code and changes no behaviour, so the game must come out identical. This builds the code as it was
// and as it is now, plays the same frozen, seeded tour through both (scripts/lib/sliceTour.mjs) and compares, stop
// by stop: the HTML of every panel, every mesh in the scene, every mesh in the world, the rendered pixels, and the
// built stylesheet. Any difference fails and is printed; the two pictures are kept.
//
//   npm run verify:slice               uncommitted changes against HEAD, or HEAD against the commit before it
//   npm run verify:slice -- <commit>   the working tree against that commit
//   npm run verify:slice -- --self     the working tree against itself (the check's own determinism)
//
// It is not part of `npm run verify`: a feature or a bug fix is supposed to change what the game shows.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';
import { createFakeBackend } from './lib/fakeBackend.mjs';
import { launchBrowser, serveBuild } from './lib/headless.mjs';
import { tour } from './lib/sliceTour.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'node_modules', '.cache', 'compare-slice');
const GAME_FILES = ['src', 'public', 'index.html', 'tsconfig.json', 'package.json'];
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

const arg = process.argv[2];
const self = arg === '--self';
const dirty = git('status', '--porcelain', '--', ...GAME_FILES) !== '';
const base = self ? null : git('rev-parse', '--short', arg ?? (dirty ? 'HEAD' : 'HEAD~1'));

rmSync(CACHE, { recursive: true, force: true });
mkdirSync(CACHE, { recursive: true });

async function buildFrom(root, name) {
  const outDir = join(CACHE, `${name}-dist`);
  await build({ root, configFile: false, logLevel: 'error', build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 5000 } });
  return outDir;
}

/** The game as it was at `commit`, unpacked beside the cache so it can still find node_modules. */
function unpack(commit) {
  const dir = join(CACHE, 'before');
  mkdirSync(dir, { recursive: true });
  execFileSync('git', ['archive', '--format=tar', '-o', join(CACHE, 'before.tar'), commit, ...GAME_FILES], { cwd: ROOT });
  execFileSync('tar', ['-xf', '../before.tar'], { cwd: dir });
  return dir;
}

async function gameData() {
  const vite = await createServer({ root: ROOT, configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
  try {
    const { ITEMS } = await vite.ssrLoadModule('/src/data/items.ts');
    const { QUESTS } = await vite.ssrLoadModule('/src/data/quests.ts');
    return JSON.parse(JSON.stringify({ items: ITEMS, quests: QUESTS }));
  } finally {
    await vite.close();
  }
}

async function play(browser, dist, name, data) {
  const backend = createFakeBackend();
  const server = await serveBuild(dist, backend);
  const stops = new Map();
  try {
    await tour({ browser, url: server.url, backend, data, onStop: (stop, seen) => stops.set(stop, seen) });
  } finally {
    server.close();
  }
  console.log(`  played ${name}: ${stops.size} stops, ${stops.get('the whole world').world.length} meshes in the world`);
  return stops;
}

const cssHash = (dist) => readdirSync(join(dist, 'assets')).filter((f) => f.endsWith('.css')).map((f) => createHash('sha256').update(readFileSync(join(dist, 'assets', f))).digest('hex')).join();

/** Lines only one side has, as a multiset. */
function difference(before, after) {
  const count = new Map();
  for (const line of before) count.set(line, (count.get(line) ?? 0) + 1);
  const added = [];
  for (const line of after) { const c = count.get(line) ?? 0; if (c > 0) count.set(line, c - 1); else added.push(line); }
  const removed = [];
  for (const [line, c] of count) for (let i = 0; i < c; i++) removed.push(line);
  return { removed, added };
}

const started = Date.now();
console.log(`Comparing ${self ? 'the working tree with itself' : `${base} with ${dirty ? 'the uncommitted changes' : git('rev-parse', '--short', 'HEAD')}`}…`);
const afterDist = await buildFrom(ROOT, 'after');
const beforeDist = self ? afterDist : await buildFrom(unpack(base), 'before');
const data = await gameData();
// The GPU rounds a handful of the world map's 2D pixels differently from run to run; the CPU does not.
const { browser } = await launchBrowser(['--disable-accelerated-2d-canvas']);
let before, after;
try {
  before = await play(browser, beforeDist, 'before', data);
  after = await play(browser, afterDist, 'after', data);
} finally {
  await browser.close();
}

// Every picture of the "after" run stays in the cache, to look at what the tour really visits.
mkdirSync(join(CACHE, 'tour'));
let shot = 0;
for (const [name, seen] of after) {
  if (seen.image) writeFileSync(join(CACHE, 'tour', `${String(shot++).padStart(3, '0')} ${name.replace(/[^a-z0-9]+/gi, ' ')}.png`), Buffer.from(seen.image.split(',')[1], 'base64'));
}

const problems = [];
if (cssHash(beforeDist) !== cssHash(afterDist)) problems.push('the built stylesheet changed');
const names = [...new Set([...before.keys(), ...after.keys()])];
for (const name of names) {
  const a = before.get(name), b = after.get(name);
  if (!a || !b) { problems.push(`"${name}" was only reached ${a ? 'before' : 'after'}`); continue; }
  const found = [];
  for (const part of ['panels', 'scene', 'world']) {
    if (!a[part]) continue;
    const { removed, added } = difference(a[part], b[part]);
    if (!removed.length && !added.length) {
      if (part === 'panels' && a[part].join() !== b[part].join()) found.push('panels: same elements in a different order');
      continue;
    }
    const all = [...removed.map((l) => `\n      - ${l}`), ...added.map((l) => `\n      + ${l}`)];
    found.push(`${part}: ${removed.length} gone, ${added.length} new${all.slice(0, 200).join('')}`);
  }
  if (a.image !== b.image) {
    const file = name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    for (const [side, seen] of [['before', a], ['after', b]]) writeFileSync(join(CACHE, `${file}.${side}.png`), Buffer.from(seen.image.split(',')[1], 'base64'));
    found.push(`picture: compare ${join(CACHE, file)}.before.png and .after.png`);
  }
  if (found.length) problems.push(`"${name}"\n    ${found.join('\n    ')}`);
}

/** The first lines of a stop, cut short for the console; report.txt has them all. */
const short = (text) => text.split('\n').slice(0, 7).map((line) => line.slice(0, 260)).join('\n');
const seconds = ((Date.now() - started) / 1000).toFixed(0);
if (problems.length) {
  writeFileSync(join(CACHE, 'report.txt'), problems.join('\n'));
  console.error(`\nSLICE CHANGED THE GAME: ${problems.length} of ${names.length} stops differ (${seconds}s).\n  ${problems.slice(0, 12).map(short).join('\n  ')}\n  Everything: ${join(CACHE, 'report.txt')}`);
  process.exit(1);
}
if (existsSync(join(CACHE, 'before'))) rmSync(join(CACHE, 'before'), { recursive: true, force: true });
console.log(`Slice check passed: ${names.length} stops identical in panels, scene, pixels and stylesheet (${seconds}s).`);
