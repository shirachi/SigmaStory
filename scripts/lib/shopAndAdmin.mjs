// The part of the smoke check a guest hero never reaches: a shop, a quest-giver's dialogue and the Admin Console.
// The session is signed in to the fake backend (fakeBackend.mjs), never to the real server.
import assert from 'node:assert/strict';
import { FAKE_TOKEN, TOKEN_KEY } from './fakeBackend.mjs';

const SAVE_KEY = 'become_sigma_save_v3'; // src/sim/world.ts
/** Where the hero stands for each visit. If an NPC moves, the F3 overlay stops naming it here and the check says so. */
export const SHOP = { npc: 'npc_blacksmith', x: 525.5, y: 0.2, z: 146.2 };

/** Signs the page's saved hero in as the fake backend's admin, standing at `place` with `gold`. */
export async function signInAsFakeAdmin(page, backend, url, { place, gold = 5000 }) {
  const saved = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
  backend.reset({ ...saved, ...place, gold, journal: { ...saved.journal, roomId: undefined } });
  await page.evaluate(([key, token]) => localStorage.setItem(key, token), [TOKEN_KEY, FAKE_TOKEN]);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('[data-btn="continue-game"]', { state: 'visible', timeout: 30_000 });
}

export async function checkShopAndAdmin({ page, backend, url, wait, openModals, showDebug, failFast, setStage }) {
  const debugText = () => page.evaluate(() => document.querySelector('[data-role="debug-body"]')?.textContent ?? '');
  const gold = async () => Number((await debugText()).match(/Gold: (-?\d+)G/)?.[1]);
  const admin = (selector) => page.locator(`[data-modal="admin"] ${selector}`);
  const npc = (selector) => page.locator(`[data-modal="npc"] ${selector}`);
  const expectModals = async (expected, message) => {
    await wait(200);
    assert.deepEqual(await openModals(), expected, message);
    failFast();
  };

  setStage('shop');
  await signInAsFakeAdmin(page, backend, url, { place: { x: SHOP.x, y: SHOP.y, z: SHOP.z } });
  await page.click('[data-btn="continue-game"]');
  await page.bringToFront();
  await showDebug(true);
  await wait(600);
  assert((await debugText()).includes(`NPC=${SHOP.npc}`), `The hero should be standing next to ${SHOP.npc} at ${SHOP.x}, ${SHOP.z}: did the NPC move? Update SHOP in scripts/lib/shopAndAdmin.mjs. ${(await debugText()).match(/Interact: [^|]*/)?.[0]}`);
  await page.keyboard.press('KeyE');
  await expectModals(['npc'], '[E] next to the blacksmith should open the dialogue');
  assert.match(await page.textContent('[data-role="npc-title"]'), /Blacksmith Borin/);
  const goods = await npc('[data-buy]').count();
  assert(goods >= 5, `The blacksmith's shop lists only ${goods} goods.`);
  assert((await npc('.item-card img, .item-card canvas').count()) >= goods, 'Every item for sale should have a picture.');
  assert((await npc('.stat-diff-row').count()) > 0, 'The shop should compare its gear with what the hero wears.');
  const before = await gold();
  const price = Number((await npc('[data-buy]').first().textContent()).match(/\((\d+)G\)/)[1]);
  const bought = await npc('[data-buy]').first().getAttribute('data-buy');
  await npc('[data-buy]').first().click();
  await wait(400);
  assert.equal(await gold(), before - price, 'Buying should cost the price shown on the button.');
  await npc('[data-shop-tab="sell"]').click();
  const value = Number((await npc(`[data-sell="${bought}"]`).textContent()).match(/\+(\d+)G/)[1]);
  await npc(`[data-sell="${bought}"]`).click();
  await wait(400);
  assert.equal(await gold(), before - price + value, 'Selling should pay the value shown on the button.');
  await npc('[data-btn="close-modal"]').click();
  await expectModals([], 'Leave should close the shop');

  setStage('admin console');
  await page.keyboard.press('F9');
  await expectModals(['admin'], '[F9] should open the Admin Console for an admin');
  await admin('[data-admin-pick="2"]').waitFor({ timeout: 10_000 });
  assert.equal(await admin('[data-admin-pick]').count(), 3, 'The console should list every account.');
  await admin('[data-admin-pick="2"]').click();
  assert.match(await admin('.admin-editor').textContent(), /headless-archer/);
  await admin('[data-admin-lv-add="5"]').click();
  assert.equal(await admin('[data-admin-field="level"]').inputValue(), '17', 'Level +5 should raise the draft level.');
  assert(await admin('[data-role="admin-level-hint"]').isVisible(), 'A level change should explain the recalculated points.');
  await admin('[data-admin-gold-add]').click();
  assert.equal(await admin('[data-admin-field="gold"]').inputValue(), '1350');
  for (const tab of await admin('[data-admin-pick-tab]').evaluateAll((els) => els.map((el) => el.getAttribute('data-admin-pick-tab')))) {
    await admin(`[data-admin-pick-tab="${tab}"]`).click();
    assert((await admin('[data-role="admin-pick-list"]').textContent()).trim().length > 10, `The give-item list is empty on the ${tab} tab.`);
  }
  await admin('[data-admin-pick-tab="all"]').click();
  await admin('[data-admin-pick-search]').fill('Golden Elixir');
  await admin('[data-admin-add-qty]').fill('3');
  await admin('[data-admin-give="golden_elixir"]').click();
  await admin('[data-admin-inv-inc="0"]').click();
  assert.match(await admin('[data-role="admin-inv-list"]').textContent(), /Elixir/, 'A given item should appear in the inventory list.');
  await admin('[data-btn="admin-save-player"]').click();
  await wait(400);
  failFast();
  const stored = backend.state.players.find((p) => p.id === 2).save;
  assert.deepEqual([stored.level, stored.gold], [17, 1350], 'Saving should send the edited level and gold.');
  assert.deepEqual(stored.inventory, [{ itemId: 'hp_pot_s', qty: 5 }, { itemId: 'golden_elixir', qty: 3 }], 'Saving should send the edited inventory.');
  await admin('[data-btn="refresh-admin"]').click();
  await wait(300);
  await admin('[data-admin-pick="3"]').click();
  page.once('dialog', (dialog) => void dialog.accept()); // "Permanently delete player …": a fake one
  await admin('[data-btn="admin-delete-player"]').click();
  await wait(400);
  assert.equal(await admin('[data-admin-pick]').count(), 2, 'Removing a player should take them off the list.');
  assert.equal(backend.state.players.length, 2);
  await admin('[data-admin-travel-select]').selectOption('training-meadow');
  await admin('[data-btn="admin-travel-go"]').click();
  await expectModals([], 'Warping should close the console');
  await wait(500);
  assert.match(await debugText(), /Zone: training-meadow/, 'Warp Now should move the hero.');
  await page.keyboard.press('F9');
  await expectModals(['admin'], '[F9] should open the Admin Console again');
  await admin('[data-btn="close-admin"]').click();
  await expectModals([], 'Close should close the Admin Console');
  return goods;
}
