// Headless smoke and input-fuzz check: `npm run verify:smoke`.
//
// Serves the production build (dist/) on a spare local port, opens it in headless Chromium with a fresh
// profile, creates a guest hero and drives the real keyboard: movement, jumps, skill keys and the
// [I] [K] [V] [B] [M] F3 Escape toggles, then reloads and resumes the saved hero, and repeats the fuzz as a
// Lv.45 veteran with double jump, the snail mount and every skill slot unlocked. It fails on any uncaught
// page error or console error, and on a soft-lock: the frame loop stalling, the hero unable to move, or a
// dialog that will not close.
//
// It never touches the game server on port 3001, an account or the database.
//
//   SMOKE_SEED=1234 npm run verify:smoke     replay a failing run
//   SMOKE_STEPS=800 npm run verify:smoke     longer fuzz (default 320)
//   SMOKE_HEADED=1  npm run verify:smoke     watch it
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SEED = Number(process.env.SMOKE_SEED) || (Date.now() % 1_000_000_000);
const STEPS = Number(process.env.SMOKE_STEPS) || 320;
const CLASSES = ['Warrior', 'Mage', 'Archer'];
const VETERAN_LEVEL = 45; // past double jump and the mount (Lv.10), the 3rd job (Lv.30) and a full 3rd tab (Lv.41)
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const SKILL_KEYS = ['KeyJ', 'KeyL', 'Digit2', 'Digit3', 'KeyZ', 'KeyX'];
const PANEL_KEYS = ['KeyI', 'KeyK', 'KeyV', 'KeyB', 'KeyM', 'F3', 'Escape', 'Tab'];
const OTHER_KEYS = ['KeyQ', 'KeyR', 'KeyE', 'KeyN'];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

/** mulberry32: the whole run replays from the seed. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function serveDist() {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (path.startsWith('/api/')) { // no backend: the guest flow must not need one
      res.writeHead(401, { 'Content-Type': 'application/json' }).end('{"error":"smoke check has no backend"}');
      return;
    }
    const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
    if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return; }
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

const SOFTWARE_GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** Which WebGL renderer a blank page gets, or null when the browser cannot create a context at all. */
async function probeWebgl(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
      if (!gl) return null;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown renderer');
    });
  } finally {
    await page.close();
  }
}

async function launchBrowser() {
  // Without these, Chromium throttles a page it considers backgrounded to about one frame a second.
  const base = ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const headless = !process.env.SMOKE_HEADED;
  const tried = [];
  // An installed Chrome or Edge first (no download), then a Playwright-managed Chromium if one is installed.
  // Headless Chrome uses the real GPU when there is one; software GL is the fallback for machines without.
  for (const channel of ['chrome', 'msedge', undefined]) {
    for (const software of process.env.SMOKE_SOFTWARE ? [true] : [false, true]) {
      let browser;
      try {
        browser = await chromium.launch({ channel, headless, args: software ? [...base, ...SOFTWARE_GL] : base });
        const renderer = await probeWebgl(browser);
        if (renderer) return { browser, name: channel ?? 'chromium', renderer, slow: software || /swiftshader|llvmpipe|software/i.test(renderer) };
        tried.push(`${channel ?? 'chromium'}${software ? ' (software GL)' : ''}: no WebGL context`);
        await browser.close();
      } catch (err) {
        await browser?.close().catch(() => {});
        tried.push(`${channel ?? 'chromium'}: ${String(err.message).split('\n')[0]}`);
        break; // this browser is not installed: try the next one
      }
    }
  }
  throw new Error('No Chromium-based browser with WebGL could be launched. Install Chrome or Edge, or run `npx playwright-core install chromium`.\n  ' + tried.join('\n  '));
}

/** Newest modification time under a folder: the build is stale when a source file is newer than it. */
function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestMtime(full) : statSync(full).mtimeMs);
  }
  return newest;
}

const builtAt = existsSync(join(DIST, 'index.html')) ? statSync(join(DIST, 'index.html')).mtimeMs : 0;
const sourceAt = Math.max(newestMtime(join(ROOT, 'src')), statSync(join(ROOT, 'index.html')).mtimeMs);
if (sourceAt > builtAt) {
  console.log(builtAt ? 'dist/ is older than src/: rebuilding so the check runs the current code.' : 'dist/ is missing: building first.');
  const built = spawnSync('npx vite build', { cwd: ROOT, stdio: 'inherit', shell: true });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

const rand = rng(SEED);
const pick = (list) => list[Math.floor(rand() * list.length)];
const server = await serveDist();
const url = `http://127.0.0.1:${server.address().port}/`;
const { browser, name: browserName, renderer, slow } = await launchBrowser();
// Software GL renders a few frames a second and the game clamps each frame to 0.1 s, so game time runs slow:
// stretch every wait and relax the frame-rate floor instead of failing a machine that has no GPU.
const PACE = slow ? 6 : 1;
const MIN_FPS = slow ? 2 : 10;
const errors = [];
const trail = []; // the last actions, printed on failure
let stage = 'boot';

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(`[${stage}] uncaught: ${err.stack ?? err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`[${stage}] console.error: ${msg.text()}`); });
  page.on('crash', () => errors.push(`[${stage}] the page crashed`));
  const wait = (ms) => page.waitForTimeout(ms * PACE);
  const failFast = () => { if (errors.length) throw new Error('Runtime errors:\n  ' + errors.join('\n  ')); };

  // In-page probes. They only read what the game already puts on screen.
  const readDebug = () => page.evaluate(() => {
    const text = document.querySelector('[data-role="debug-body"]')?.textContent ?? '';
    const pos = text.match(/Pos: x=(-?[\d.]+), y=(-?[\d.]+), z=(-?[\d.]+)/);
    const fps = text.match(/FPS=(\d+)/);
    const state = text.match(/State: ([a-z_]+)/); // textContent runs the lines together ("State: groundZone: …")
    const hp = text.match(/HP (-?\d+)\/(\d+)/);
    return { pos: pos ? pos.slice(1).map(Number) : null, fps: fps ? Number(fps[1]) : null, state: state?.[1] ?? null, hp: hp ? [Number(hp[1]), Number(hp[2])] : null, hasNaN: /NaN|undefined|Infinity/.test(text) };
  });
  const debugShown = () => page.evaluate(() => !document.querySelector('[data-role="debug-panel"]')?.classList.contains('hidden'));
  const openModals = () => page.evaluate(() => [...document.querySelectorAll('[data-modal]')].filter((el) => !el.classList.contains('hidden')).map((el) => el.getAttribute('data-modal')));
  const countFrames = (ms) => page.evaluate((span) => new Promise((done) => {
    let n = 0;
    const start = performance.now();
    const tick = (now) => { n++; if (now - start < span) requestAnimationFrame(tick); else done(n); };
    requestAnimationFrame(tick);
  }), ms);
  const showDebug = async (want) => {
    if ((await debugShown()) !== want) await page.keyboard.press('F3');
    // The overlay refreshes on the HUD's own cadence: wait for its first line before reading it.
    if (want) await page.waitForFunction(() => /Pos: x=/.test(document.querySelector('[data-role="debug-body"]')?.textContent ?? ''), null, { timeout: 10_000 * PACE });
  };
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

  let heroClass = CLASSES[0];
  let returnedToMenu = 0;
  /** Close whatever dialog is open the way a player would, and revive a fallen hero. */
  async function clearModals() {
    for (let i = 0; i < 12; i++) {
      const open = await openModals();
      if (!open.length) return;
      if (open.includes('menu')) {
        // The fuzz can click Settings > Return to Main Menu. That is a real path, not a lock: resume the hero.
        const resume = page.locator('[data-btn="guest-resume"]:visible');
        if (await resume.count()) await resume.click({ timeout: 1500 }).catch(() => {});
        else {
          // Whichever creation step the fuzz left the menu on, each click that applies moves it forward.
          for (const selector of ['[data-btn="guest-create"]', `[data-pick-class="${heroClass}"]`, '[data-btn="goto-design"]', '[data-btn="start-game"]'])
            await page.click(selector, { timeout: 1500 }).catch(() => {});
        }
        returnedToMenu++;
        await wait(400);
      } else if (open.includes('dead')) {
        const revive = page.locator('[data-modal="dead"] button:visible').first();
        if (await revive.isEnabled().catch(() => false)) await revive.click().catch(() => {});
        else await wait(700); // respawn timer
      } else if (open.includes('npc')) {
        const close = page.locator('[data-modal="npc"] button:visible', { hasText: /close|leave|bye|done|esc/i }).first();
        if (await close.count()) await close.click().catch(() => {});
        else await page.keyboard.press('Escape');
      } else if (open.includes('settings')) await page.keyboard.press('Escape');
      else if (open.includes('inventory')) await page.keyboard.press('KeyI');
      else if (open.includes('character')) await page.keyboard.press('KeyK');
      else if (open.includes('quests')) await page.keyboard.press('KeyV');
      else if (open.includes('journal')) await page.keyboard.press('KeyB');
      else await page.keyboard.press('Escape');
      await wait(120);
    }
    assert.fail(`Soft-lock: dialogs would not close: ${(await openModals()).join(', ')}`);
  }

  /** The hero must be able to walk somewhere: tries every direction, with a jump to clear a ledge. */
  async function assertCanMove(label) {
    await clearModals();
    await showDebug(true);
    const before = (await readDebug()).pos;
    assert(before, `${label}: the F3 overlay shows no position`);
    let best = 0;
    for (const code of MOVE_KEYS) {
      await page.keyboard.down(code);
      await wait(350);
      await page.keyboard.press('Space');
      await wait(450);
      await page.keyboard.up(code);
      const after = (await readDebug()).pos;
      best = Math.max(best, distance(before, after));
      if (best > 0.5) return best;
    }
    assert.fail(`Soft-lock (${label}): the hero did not move in any direction (best ${best.toFixed(2)} tiles from ${before.map((n) => n.toFixed(1))}).`);
  }

  // 1. Boot: the page loads, WebGL comes up, the main menu appears.
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('[data-btn="guest-create"]', { state: 'visible', timeout: 30_000 });
  const webgl = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const probe = document.createElement('canvas');
    return { canvas: Boolean(canvas && canvas.width > 0 && canvas.height > 0), context: Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl')) };
  });
  assert(webgl.context, 'This browser cannot create a WebGL context headless; the game cannot render.');
  assert(webgl.canvas, 'The game canvas was not created.');
  failFast();

  // 2. Start a session: a new guest hero of a seeded class.
  stage = 'character creation';
  heroClass = pick(CLASSES);
  await page.click('[data-btn="guest-create"]');
  await page.click(`[data-pick-class="${heroClass}"]`);
  await page.click('[data-btn="goto-design"]');
  await page.click('[data-btn="start-game"]');
  await page.waitForFunction(() => document.querySelector('[data-modal="menu"]')?.classList.contains('hidden'), null, { timeout: 30_000 });
  const hudShowsClass = (message) => page.waitForFunction((cls) => document.querySelector('[data-role="class-name"]')?.textContent === cls, heroClass, { timeout: 15_000 * PACE })
    .catch(() => assert.fail(message));
  await hudShowsClass(`The HUD never showed the new ${heroClass}.`);
  failFast();

  // 3. Scripted checks: the frame loop runs, the hero walks, jumps and double-jumps, every panel opens and closes.
  stage = 'scripted checks';
  await page.bringToFront();
  await page.mouse.move(700, 380);
  let frames = 0;
  for (let attempt = 0; attempt < 8 && frames < MIN_FPS; attempt++) frames = await countFrames(1000); // first frames compile shaders
  assert(frames >= MIN_FPS, `The frame loop is stalled: ${frames} frames in one second (${renderer}).`);
  await showDebug(true);
  const first = await readDebug();
  assert(first.pos && first.pos.every(Number.isFinite), 'The F3 overlay shows no finite position.');
  assert(!first.hasNaN, 'The F3 overlay shows NaN, undefined or Infinity.');
  assert(first.hp && first.hp[0] > 0 && first.hp[0] <= first.hp[1], `A new hero should be alive with sane HP, got ${first.hp}.`);
  const walked = await assertCanMove('fresh hero');

  const untilGrounded = () => page.waitForFunction(() => /State: ground/.test(document.querySelector('[data-role="debug-body"]')?.textContent ?? ''), null, { timeout: 15_000 * PACE });
  await untilGrounded(); // the walk test ends with a hop
  await wait(250);
  const ground = (await readDebug()).pos[1];
  await page.keyboard.press('Space');
  let peak = ground;
  for (let i = 0; i < 12; i++) { // sample the arc: the overlay refreshes about 30 times a second
    await wait(40);
    peak = Math.max(peak, (await readDebug()).pos[1]);
    if (i === 3) await page.keyboard.press('Space'); // double jump is locked until Lv.10: must be harmless either way
  }
  assert(peak > ground + 0.05, `Space did not lift the hero (y ${ground} -> peak ${peak}).`);
  await untilGrounded().catch(() => assert.fail('The hero did not land after jumping.'));

  for (const code of SKILL_KEYS) { await page.keyboard.press(code); await wait(90); }
  await page.mouse.click(760, 360);
  await page.mouse.click(520, 420, { button: 'right' });

  for (const [code, modal] of [['KeyI', 'inventory'], ['KeyK', 'character'], ['KeyV', 'quests'], ['KeyB', 'journal'], ['Escape', 'settings']]) {
    await page.keyboard.press(code);
    await wait(150);
    assert.deepEqual(await openModals(), [modal], `[${code}] should open the ${modal} panel`);
    await page.keyboard.press(code);
    await wait(150);
    assert.deepEqual(await openModals(), [], `[${code}] should close the ${modal} panel`);
    failFast();
  }
  for (let i = 0; i < 4; i++) { await page.keyboard.press('KeyM'); await wait(80); } // minimap sizes

  // Field journal: the world map draws and every tab renders something.
  stage = 'field journal';
  await page.keyboard.press('KeyB');
  await page.waitForSelector('[data-role="diag-world-map"]', { state: 'visible', timeout: 10_000 * PACE });
  for (const action of ['zoom-in', 'zoom-out', 'center-hero', 'zoom-reset']) await page.click(`[data-guide-action="${action}"]`);
  const journalTabs = {};
  for (const tab of ['Hunts', 'Bestiary', 'Seals', 'Atlas']) {
    await page.click(`[data-modal="journal"] [data-tab="${tab}"]`);
    await wait(80);
    journalTabs[tab] = await page.evaluate(() => document.querySelector('[data-modal="journal"]').textContent.trim().length);
    assert(journalTabs[tab] > 40, `The journal's ${tab} tab rendered nothing.`);
    failFast();
  }
  await page.keyboard.press('KeyB');
  await wait(150);
  assert.deepEqual(await openModals(), [], '[B] should close the field journal');
  stage = 'scripted checks';
  await showDebug(false);
  assert.equal(await debugShown(), false, 'F3 should hide the debug overlay');
  await showDebug(true);
  failFast();

  // Fuzz: rapid seeded input, overlapping holds, panels opened mid-action.
  async function fuzz(steps) {
  const held = new Set();
  for (let step = 0; step < steps; step++) {
    const roll = rand();
    let action;
    if (roll < 0.34) {
      const code = pick(MOVE_KEYS);
      if (held.has(code)) { await page.keyboard.up(code); held.delete(code); action = `up ${code}`; }
      else { await page.keyboard.down(code); held.add(code); action = `down ${code}`; }
    } else if (roll < 0.5) {
      await page.keyboard.press('Space');
      if (rand() < 0.5) await page.keyboard.press('Space');
      action = 'jump';
    } else if (roll < 0.72) {
      const code = pick(SKILL_KEYS);
      await page.keyboard.press(code, { delay: rand() < 0.2 ? 400 : 0 });
      action = `skill ${code}`;
    } else if (roll < 0.86) {
      const code = pick(PANEL_KEYS);
      await page.keyboard.press(code);
      action = `panel ${code}`;
    } else if (roll < 0.93) {
      const code = pick(OTHER_KEYS);
      await page.keyboard.press(code);
      action = `key ${code}`;
    } else {
      const x = 80 + Math.floor(rand() * 1120), y = 80 + Math.floor(rand() * 640);
      await page.mouse.move(x, y);
      if (rand() < 0.6) await page.mouse.click(x, y, { button: rand() < 0.3 ? 'right' : 'left' });
      action = `mouse ${x},${y}`;
    }
    trail.push(`${step}:${action}`);
    if (trail.length > 25) trail.shift();
    await wait(Math.floor(rand() * 45));
    if (step % 40 === 39) {
      failFast();
      const alive = await countFrames(250);
      assert(alive >= (slow ? 1 : 3), `The frame loop stalled during the fuzz (${alive} frames in 250 ms).`);
    }
  }
  for (const code of held) await page.keyboard.up(code);
  failFast();
  }

  // 4. Fuzz a brand-new hero.
  stage = 'fuzz';
  await fuzz(STEPS);

  // 5. After the storm: nothing is stuck, the numbers are sane, the hero still walks.
  stage = 'recovery';
  await clearModals();
  assert.deepEqual(await openModals(), [], 'Every dialog should be closed after the fuzz.');
  await showDebug(true);
  await wait(200);
  const last = await readDebug();
  assert(last.pos && last.pos.every(Number.isFinite), 'The hero position is no longer finite.');
  assert(!last.hasNaN, 'The F3 overlay shows NaN, undefined or Infinity after the fuzz.');
  assert(last.hp && last.hp[0] >= 0 && last.hp[0] <= last.hp[1], `HP out of range after the fuzz: ${last.hp}.`);
  const endFrames = await countFrames(1000);
  assert(endFrames >= MIN_FPS, `The frame loop is stalled after the fuzz: ${endFrames} frames in one second.`);
  const recovered = await assertCanMove('after the fuzz');
  failFast();

  // 6. Save and resume: leaving the page saves the guest hero, and the menu can load it back.
  stage = 'reload and resume';
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('[data-btn="guest-resume"]', { state: 'visible', timeout: 30_000 });
  await page.click('[data-btn="guest-resume"]');
  await page.waitForFunction(() => document.querySelector('[data-modal="menu"]')?.classList.contains('hidden'), null, { timeout: 30_000 });
  await hudShowsClass('The resumed hero should be the one that was saved.');
  await page.bringToFront();
  await showDebug(true);
  const resumed = await readDebug();
  assert(resumed.pos && resumed.pos.every(Number.isFinite) && !resumed.hasNaN, 'The resumed hero has a broken position or stats.');
  assert((await countFrames(1000)) >= MIN_FPS, 'The frame loop is stalled after resuming a saved hero.');
  failFast();

  // 7. Veteran pass: a Lv.1 hero has no double jump, no mount and one skill. Raise the saved hero to Lv.45
  //    with an old-format skill block (which also exercises the save migration) and drive those too.
  stage = 'veteran hero';
  await page.goto('about:blank'); // leaving the game saves the hero; only then is it safe to edit the save
  await context.addInitScript((level) => {
    const key = 'become_sigma_save_v3';
    if (localStorage.getItem('smoke_veteran') === 'done' || !localStorage.getItem(key)) return;
    const save = JSON.parse(localStorage.getItem(key));
    Object.assign(save, { level, skillLevels: [10, 10, 10, 10], sp: 0 });
    delete save.skillRanks;
    delete save.tierSp;
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem('smoke_veteran', 'done');
  }, VETERAN_LEVEL);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('[data-btn="guest-resume"]', { state: 'visible', timeout: 30_000 });
  await page.click('[data-btn="guest-resume"]');
  await page.waitForFunction(() => document.querySelector('[data-modal="menu"]')?.classList.contains('hidden'), null, { timeout: 30_000 });
  await page.bringToFront();
  await showDebug(true);
  const debugText = () => page.evaluate(() => document.querySelector('[data-role="debug-body"]')?.textContent ?? '');
  const sawText = (pattern, ms) => page.waitForFunction((source) => new RegExp(source).test(document.body.textContent ?? ''), pattern, { timeout: ms * PACE }).then(() => true, () => false);
  const veteran = await debugText();
  assert(new RegExp(`LV\\.${VETERAN_LEVEL} ${heroClass} \\(Arch Sigma Tier 3\\)`).test(veteran), `The veteran save did not load as a Lv.${VETERAN_LEVEL} tier-3 ${heroClass}: ${veteran.match(/Hero: [^|]*/)?.[0]}`);
  assert(/3rd\[10,10,10,10\]/.test(veteran), 'The old-format skill block did not migrate to rank 10 in the 3rd job tab.');
  failFast();

  await untilGrounded();
  await wait(300);
  assert(/Jumps: 2\/2/.test(await debugText()), 'A veteran hero should have two jumps available on the ground.');
  await page.keyboard.press('Space');
  await wait(180);
  await page.keyboard.press('Space');
  assert(await sawText('Jumps: 0/2', 1500), 'The second Space press did not spend the double jump.');
  await untilGrounded().catch(() => assert.fail('The hero did not land after a double jump.'));

  for (const code of ['KeyJ', 'KeyL', 'Digit2', 'Digit3']) { // every slot is learned now
    await page.mouse.move(820, 330);
    await page.keyboard.press(code);
    await wait(700);
    failFast();
  }
  await wait(1800); // let the charged skill and the Skyfall hover finish
  await untilGrounded().catch(() => assert.fail('The hero did not land after the tier-3 skills.'));

  await page.keyboard.press('KeyN');
  assert(await sawText('Summoning Giant Snail Mount', 3000), '[N] did not summon the snail mount for a veteran hero.');
  await wait(1600);
  const ridden = await assertCanMove('riding the snail mount');
  await page.keyboard.press('KeyN'); // dismount
  await wait(1200);
  failFast();

  stage = 'veteran fuzz';
  await fuzz(Math.ceil(STEPS / 2));
  stage = 'veteran recovery';
  await clearModals();
  await showDebug(true);
  const veteranEnd = await readDebug();
  assert(veteranEnd.pos && veteranEnd.pos.every(Number.isFinite) && !veteranEnd.hasNaN, 'The veteran hero has a broken position or stats after the fuzz.');
  assert((await countFrames(1000)) >= MIN_FPS, 'The frame loop is stalled after the veteran fuzz.');
  await assertCanMove('veteran after the fuzz');
  failFast();

  console.log(`Smoke check passed (seed ${SEED}, ${browserName}${slow ? ', software GL' : ''}): ${heroClass} guest booted with WebGL, walked ${walked.toFixed(1)} tiles, jumped and landed, opened and closed 5 panels and the field journal, survived ${STEPS} fuzzed inputs with zero console or page errors, ${returnedToMenu ? `returned from the main menu ${returnedToMenu}x, ` : ''}then walked ${recovered.toFixed(1)} tiles at ${endFrames} frames/s and resumed the saved hero after a reload. As a Lv.${VETERAN_LEVEL} veteran it double-jumped, cast all four tier-3 skills, rode the snail mount ${ridden.toFixed(1)} tiles and survived ${Math.ceil(STEPS / 2)} more fuzzed inputs.`);
} catch (err) {
  console.error(`Smoke check FAILED at stage "${stage}" (seed ${SEED}). Replay with: SMOKE_SEED=${SEED} npm run verify:smoke`);
  if (trail.length) console.error('Last inputs: ' + trail.join('  '));
  console.error(err.message);
  if (errors.length && !String(err.message).startsWith('Runtime errors')) console.error('Runtime errors:\n  ' + errors.join('\n  '));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
