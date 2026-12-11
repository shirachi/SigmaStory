// The fixed route compare-slice.mjs walks through a build: which panels it opens, which skills it casts, where it goes.
// Nothing here asserts anything. A stop only has to look the same before and after a slice.
import { FAKE_TOKEN, TOKEN_KEY } from './fakeBackend.mjs';
import { SHOP } from './shopAndAdmin.mjs';

const SAVE_KEY = 'become_sigma_save_v3';
const YARD = { x: 540.3, y: 0.2, z: 241.8 }; // training dummies
const WILDS = { x: 611, y: 1.1, z: 231 }; // slimes and goblins
const CLASSES = ['Warrior', 'Mage', 'Archer'];
const full = [10, 10, 10, 10];

/** A hero with something to show on every panel. `items` and `quests` come from the game's own data. */
function heroSave(base, className, level, place, { items, quests }) {
  const wearable = items.filter((i) => i.category === 'equipment' && i.levelReq <= level && (!i.classReq || i.classReq === className));
  const bag = [...wearable.slice(0, 18), ...items.filter((i) => i.category !== 'equipment').slice(0, 14)];
  const worn = {};
  for (const item of wearable) if (item.slot && item.slot !== 'ring') worn[item.slot] = item.id;
  return {
    ...base, className, level, gold: 5000, ap: 12, stats: { str: 40, dex: 40, int: 40, luk: 20, cdr: 4 },
    skillRanks: [full, full, full, [0, 0, 0, 0]], tierSp: [2, 1, 4, 0], skillLevels: undefined, sp: undefined, baseMaxHp: 4000, baseMaxMp: 9000,
    inventory: bag.map((item, i) => ({ itemId: item.id, qty: 1 + (i % 3) })),
    equipped: { ...base.equipped, ...worn },
    quests: quests.slice(0, 5).map((q, i) => ({ questId: q.id, status: i === 0 ? 'completed' : 'active', count: i === 2 ? q.requiredCount : 0 })),
    ...place, journal: { ...base.journal, roomId: place.roomId, customPin: { x: 600, z: 200 } },
  };
}

/** Opens a page of the build at its main menu, signed in to the fake backend when a save is given. */
async function openPage(context, url, backend, save) {
  const page = await context.newPage();
  page.on('pageerror', (err) => { throw new Error(`the page threw during the comparison: ${err.message}`); });
  if (save) {
    backend.reset(save);
    await page.addInitScript(([key, token]) => { if (location.protocol !== 'about:') localStorage.setItem(key, token); }, [TOKEN_KEY, FAKE_TOKEN]);
  }
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__check.settle(600));
  return page;
}

export async function tour({ browser, url, backend, data, onStop }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const { frozenPage } = await import('./frozenPage.mjs');
  await context.addInitScript(frozenPage);
  let page = null;
  const stop = async (name) => onStop(name, await page.evaluate(() => { window.__check.reseed(7); return window.__check.capture(); }));
  const run = (fn, arg) => page.evaluate(fn, arg);
  const press = (code, frames) => run(([c, f]) => window.__check.press(c, f), [code, frames]);
  const step = (frames) => run((f) => window.__check.step(f), frames);
  const click = async (selector) => {
    // A miss would look the same before and after, so the tour would quietly stop covering that panel.
    if (!await run((s) => window.__check.click(s), selector)) throw new Error(`The tour found nothing to click at ${selector}. If it was renamed on purpose, update scripts/lib/sliceTour.mjs.`);
    await step(2);
  };
  const attributes = (selector, name) => run(([s, a]) => window.__check.attributes(s, a), [selector, name]);
  const enter = async () => { await click('[data-btn="continue-game"]'); await step(60); };
  const visit = async (save) => { await page?.close(); page = await openPage(context, url, backend, save); await enter(); };
  /** Opens a panel and stops on every tab of it. */
  const panel = async (name, code, selector, attribute) => {
    await press(code);
    await stop(`${name} panel`);
    for (const tab of await attributes(selector, attribute)) {
      await click(`${selector.split('[').slice(0, -1).join('[')}[${attribute}="${tab}"]`);
      await stop(`${name} panel: ${tab}`);
    }
  };

  // 1. The menu, and a brand-new guest.
  page = await openPage(context, url, backend, null);
  await step(5);
  onStop('the whole world', { world: await run(() => window.__check.world()) });
  await stop('menu: sign in');
  await click('[data-btn="open-settings-from-menu"]');
  await stop('menu: settings');
  await click('[data-btn="close-settings"]');
  await click('[data-btn="guest-create"]');
  for (const cls of CLASSES) { await click(`[data-pick-class="${cls}"]`); await stop(`menu: ${cls}`); }
  await click('[data-btn="goto-design"]');
  await stop('menu: design');
  await click('[data-btn="start-game"]');
  await step(30);
  await stop('new hero');
  await step(300); // toasts and the arrival banner fade
  await stop('new hero, later');
  const base = JSON.parse(await run((key) => localStorage.getItem(key), SAVE_KEY));

  // 2. Each class: every panel, then every skill of every job on the training dummies.
  for (const cls of CLASSES) {
    await visit(heroSave(base, cls, 60, YARD, data));
    await press('F3');
    await step(20);
    await stop(`${cls}: training yard, F3`);
    await press('F3');
    await panel(`${cls}: inventory`, 'KeyI', '[data-role="inv-body"] [data-inv-tab]', 'data-inv-tab');
    await click('[data-role="inv-body"] [data-inv-tab="all"]');
    const hovers = await run(() => window.__check.count('[data-role="inv-body"] [data-hover-item]'));
    for (let i = 0; i < hovers; i += cls === 'Warrior' ? 1 : 4) { await run((index) => window.__check.hover('[data-role="inv-body"] [data-hover-item]', index), i); await stop(`${cls}: tooltip ${i}`); }
    await press('KeyI');
    await panel(`${cls}: character`, 'KeyK', '[data-role="char-body"] [data-job-tab]', 'data-job-tab');
    await click('[data-role="char-body"] [data-job-tab="1"]');
    await press('KeyK');
    if (cls === 'Warrior') {
      await panel('quests', 'KeyV', '[data-role="quest-body"] [data-quest-tab]', 'data-quest-tab');
      await press('KeyV');
      await panel('settings', 'Escape', '[data-modal="settings"] [data-settings-tab]', 'data-settings-tab');
      await click('[data-settings-tab="keybinds"]');
      await click('[data-rebind="jump"]');
      await stop('settings: rebinding');
      await press('Escape');
      await click('[data-btn="close-settings"]');
      await panel('journal', 'KeyB', '[data-modal="journal"] [data-tab]', 'data-tab');
      await press('KeyB');
      await press('KeyM');
      await step(6);
      await stop('big minimap');
      await press('KeyM');
      await press('KeyM');
    }
    for (const tier of [1, 2, 3]) {
      await press('KeyK');
      await click(`[data-role="char-body"] [data-job-tab="${tier}"]`);
      await click(`[data-activate-tier="${tier}"]`);
      await press('KeyK');
      for (const [slot, code] of ['KeyJ', 'KeyL', 'Digit2', 'Digit3'].entries()) {
        // Towards the dummy, then away from it, so a dash skill does not carry the hero off for good.
        await run(([x, y]) => window.__check.aim(x, y), (tier + slot) % 2 ? [740, 470] : [540, 330]);
        await press(code, 3);
        for (const frames of [6, 12, 24]) { await step(frames); await stop(`${cls}: job ${tier} skill ${slot + 1}, frame ${frames}`); }
        await step(140);
      }
    }
    await press('Space', 14);
    await press('Space', 4);
    await stop(`${cls}: double jump`);
    await step(90);
  }

  // 3. The snail mount, then a tour of every waystone.
  await press('KeyN');
  await step(25);
  await stop('mount: arriving');
  await step(60);
  await run(() => window.__check.hold('KeyD', 25));
  await stop('mount: riding');
  await press('KeyN');
  await step(90);
  for (const point of await attributes('[data-role="settings-admin-travel-select"] option', 'value')) {
    await run((id) => window.__check.set('[data-role="settings-admin-travel-select"]', id, 'change'), point);
    await click('[data-btn="settings-admin-travel-go"]');
    await step(45);
    await stop(`waystone: ${point}`);
    await press('KeyE');
    await step(4);
    if (await run(() => !document.querySelector('[data-modal="npc"]').classList.contains('hidden'))) { await stop(`waystone: ${point}, talking`); await press('Escape'); }
  }

  // 4. A shop and the Admin Console.
  await visit(heroSave(base, 'Warrior', 60, { x: SHOP.x, y: SHOP.y, z: SHOP.z }, data));
  await press('KeyE');
  await step(4);
  await stop('shop: buying');
  await click('[data-modal="npc"] [data-buy]');
  await step(10);
  await click('[data-shop-tab="sell"]');
  await stop('shop: selling');
  await press('Escape');
  await press('F9');
  await run(() => window.__check.settle(400));
  await stop('admin console');
  await click('[data-modal="admin"] [data-admin-pick="2"]');
  await click('[data-modal="admin"] [data-admin-lv-add="5"]');
  await stop('admin console: editing');
  for (const tab of await attributes('[data-modal="admin"] [data-admin-pick-tab]', 'data-admin-pick-tab')) { await click(`[data-modal="admin"] [data-admin-pick-tab="${tab}"]`); await stop(`admin console: ${tab}`); }
  await run(() => window.__check.set('[data-admin-pick-search]', 'ring', 'input'));
  await click('[data-modal="admin"] [data-admin-give]');
  await stop('admin console: giving');
  await click('[data-btn="admin-save-player"]');
  await run(() => window.__check.settle(400));
  await step(5);
  await stop('admin console: saved');
  await press('Escape');

  // 5. A fight with drops, numbers and the DPS meter.
  await visit(heroSave(base, 'Archer', 30, WILDS, data));
  await run(() => window.__check.aim(760, 360));
  for (let round = 0; round < 8; round++) {
    await run(() => window.__check.hold('KeyJ', 50));
    await run((code) => window.__check.hold(code, 20), ['KeyD', 'KeyS', 'KeyA', 'KeyW'][round % 4]);
    await press(['KeyL', 'Digit2', 'Digit3'][round % 3], 20);
    await stop(`wilds: round ${round + 1}`);
  }

  // 6. A long boss fight, then a hero far too weak for one.
  await visit(heroSave(base, 'Warrior', 60, { x: 490, y: 0.2, z: 542 }, data)); // Xenon octopus
  for (let i = 1; i <= 6; i++) {
    await run(() => window.__check.hold('KeyJ', 60));
    await press(['KeyL', 'Digit2', 'Digit3'][i % 3], 20);
    await stop(`boss: ${i}`);
  }
  await visit({ ...heroSave(base, 'Mage', 5, { x: 973, y: 0.7, z: 154 }, data), baseMaxHp: 20, equipped: base.equipped }); // Ignis Rex
  for (let i = 1; i <= 8; i++) {
    await run((code) => window.__check.hold(code, 60), i % 2 ? 'KeyD' : 'KeyA');
    await step(60);
    await stop(`weak hero: ${i}`);
  }
  await step(400);
  await stop('dead');
  await click('[data-btn="death-respawn"]');
  await step(60);
  await stop('respawned');

  // 7. Indoors.
  await visit(heroSave(base, 'Warrior', 60, { x: -1, y: 0, z: -1, roomId: 'sand_keep' }, data));
  await step(30);
  await stop('indoors');
  await context.close();
}
