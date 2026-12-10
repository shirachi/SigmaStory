import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { startingStats, levelBudget, xpForNextLevel, MAX_TIER_SP } from '../src/sim/progression.ts';

const child = spawn(process.execPath, [fileURLToPath(new URL('../server/index.mjs', import.meta.url))], {
  env: { ...process.env, API_PORT: '0', SIGMA_DB_PATH: ':memory:' },
  stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
});
const closed = once(child, 'close');
let portMatch;
let output = '';
const origin = new Promise((resolve, reject) => {
  child.stdout.on('data', (chunk) => {
    output += chunk;
    portMatch = output.match(/Listening on http:\/\/127\.0\.0\.1:(\d+)/);
    if (portMatch) resolve('http://127.0.0.1:' + portMatch[1]);
  });
  child.stderr.on('data', (chunk) => { output += chunk; });
  child.once('close', (code) => reject(new Error('API closed with status ' + code + '\n' + output)));
});
try {
  const baseUrl = await origin;
  const request = async (route, method, body, token) => {
    const response = await fetch(baseUrl + route, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      signal: AbortSignal.timeout(8000),
    });
    assert(response.ok, route + ' returned ' + response.status);
    return response.json();
  };
  const account = await request('/api/auth/register', 'POST', { username: 'level-qa', password: 'guest-fixture' });
  const admin = await request('/api/auth/login', 'POST', { username: 'admin', password: 'admin' });
  const path = '/api/admin/players/' + account.user.id;
  const className = 'Archer';
  const inventory = [{ itemId: 'hunting_bow', qty: 1 }];
  const sum = (values) => values.reduce((total, value) => total + value, 0);
  // A new account starts with the Lv.1 SP already in the 1st job's basic attack.
  const fresh = (await request(path, 'PUT', { className }, admin.token)).player.save;
  assert.deepEqual(fresh.skillRanks, [[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  assert.deepEqual(fresh.tierSp, [0, 0, 0, 0]);
  // Legacy save shape (one rank list shared by every tier, one SP pool), as older clients send it.
  const legacy = (await request('/api/save', 'PUT', {
    className, level: 48, xp: 15565, ap: 0, sp: 968, stats: { str: 642, dex: 401, int: 2, luk: 7, cdr: 3 },
    skillLevels: [10, 10, 10, 10], inventory, equipped: { weapon: 'hunting_bow' },
  }, account.token)).save;
  // Migrated: every tier the hero has unlocked keeps the old ranks; the rest of the Lv.48 budget is banked.
  assert.deepEqual(legacy.skillRanks, [[10, 10, 10, 10], [10, 10, 10, 10], [10, 10, 10, 10], [0, 0, 0, 0]]);
  assert.deepEqual(legacy.tierSp, [0, 0, 0, levelBudget(48, className).sp - 3 * MAX_TIER_SP]);
  const assertBudget = (save) => {
    const starting = startingStats(save.className);
    const budget = levelBudget(save.level, save.className);
    const invested = Object.entries(save.stats).reduce((total, [key, points]) => total + points - starting[key], 0);
    assert.equal(save.ap + invested, budget.ap);
    // Allocated + unspent SP of every job tier equals what that tier has earned by this level.
    for (let tier = 0; tier < 4; tier++) {
      assert.equal(save.tierSp[tier] + sum(save.skillRanks[tier]), budget.tierSp[tier], 'tier ' + (tier + 1) + ' SP budget');
      assert(sum(save.skillRanks[tier]) <= MAX_TIER_SP);
    }
    assert.equal(save.sp, sum(save.tierSp));
    assert(save.skillRanks[0][0] >= 1, 'the basic attack stays learned');
    assert.equal(save.baseMaxHp, budget.baseMaxHp);
    assert.equal(save.baseMaxMp, budget.baseMaxMp);
    assert.equal(save.xpToNext, xpForNextLevel(save.level));
    assert.deepEqual(save.inventory, inventory);
  };


  const down = (await request(path, 'PUT', { level: 3, ap: 998, sp: 968 }, admin.token)).player.save;
  assert.equal(down.level, 3);
  // Lv.3: only the 1st job's slot 0 is open and its tab has earned 7 SP.
  assert.deepEqual(down.skillRanks, [[7, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const starting = startingStats(className);
  assert(down.stats.str - starting.str > down.stats.dex - starting.dex);
  assert(down.xp < down.xpToNext);
  assertBudget(down);
  const up = (await request(path, 'PUT', { level: 15 }, admin.token)).player.save;
  assert.equal(up.ap, down.ap + 36);
  // Lv.4–14 fill the 1st job's tab to 40 (+33), Lv.15 opens the 2nd job's own pool (+3).
  assert.deepEqual(up.tierSp, [down.tierSp[0] + 33, 3, 0, 0]);
  assert.deepEqual(up.stats, down.stats);
  assert.deepEqual(up.skillRanks, down.skillRanks);
  assertBudget(up);
  // The admin console edits each tier's unspent SP separately when the level stays.
  const edited = (await request(path, 'PUT', { tierSp: [5, 2] }, admin.token)).player.save;
  assert.deepEqual(edited.tierSp, [5, 2, 0, 0]);
  assert.deepEqual(edited.skillRanks, up.skillRanks);
  const cap = (await request(path, 'PUT', { level: 9999 }, admin.token)).player.save;
  assert.equal(cap.level, 100);
  assert.equal(cap.xp, 0);
  assertBudget(cap);
  const stored = (await request('/api/auth/me', 'GET', undefined, account.token)).save;
  assert.deepEqual(stored, cap);

  // The user's Lv.90 Warrior: shared ranks [10,10,10,10] with 232 unspent SP keeps every skill at rank 10 in all three
  // jobs, and no earned point is lost (40 + 40 + 40 placed, 148 banked for the 4th job = the old 36 + 232).
  const warrior = await request('/api/auth/register', 'POST', { username: 'legacy-warrior', password: 'guest-fixture' });
  await request('/api/save', 'PUT', {
    className: 'Warrior', level: 90, xp: 0, ap: 0, sp: 232, stats: startingStats('Warrior'),
    skillLevels: [10, 10, 10, 10], inventory, equipped: {},
  }, warrior.token);
  const migrated = (await request('/api/auth/me', 'GET', undefined, warrior.token)).save;
  assert.deepEqual(migrated.skillRanks, [[10, 10, 10, 10], [10, 10, 10, 10], [10, 10, 10, 10], [0, 0, 0, 0]]);
  assert.deepEqual(migrated.tierSp, [0, 0, 0, 148]);
  assert.equal(sum(migrated.tierSp) + sum(migrated.skillRanks.flat()), 36 + 232);
  console.log('Verified SQLite admin demotion, promotion, per-job allocated and unspent SP budgets, legacy skill migration, and persisted save data.');
} finally {
  if (child.exitCode === null) child.kill();
  await closed;
}
