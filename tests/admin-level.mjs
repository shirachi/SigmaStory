import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { startingStats, levelBudget, xpForNextLevel } from '../src/sim/progression.ts';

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
  await request('/api/save', 'PUT', {
    className, level: 48, xp: 15565, ap: 0, sp: 968, stats: { str: 642, dex: 401, int: 2, luk: 7, cdr: 3 },
    skillLevels: [10, 10, 10, 10], inventory, equipped: { weapon: 'hunting_bow' },
  }, account.token);
  const assertBudget = (save) => {
    const starting = startingStats(save.className);
    const budget = levelBudget(save.level, save.className);
    const invested = Object.entries(save.stats).reduce((total, [key, points]) => total + points - starting[key], 0);
    assert.equal(save.ap + invested, budget.ap);
    assert.equal(save.sp + save.skillLevels.reduce((total, rank) => total + rank - 1, 0), budget.sp);
    assert.equal(save.baseMaxHp, budget.baseMaxHp);
    assert.equal(save.baseMaxMp, budget.baseMaxMp);
    assert.equal(save.xpToNext, xpForNextLevel(save.level));
    assert.deepEqual(save.inventory, inventory);
  };

  const down = (await request(path, 'PUT', { level: 3, ap: 998, sp: 968 }, admin.token)).player.save;
  assert.equal(down.level, 3);
  assert.deepEqual(down.skillLevels, [8, 1, 1, 1]);
  const starting = startingStats(className);
  assert(down.stats.str - starting.str > down.stats.dex - starting.dex);
  assert(down.xp < down.xpToNext);
  assertBudget(down);
  const up = (await request(path, 'PUT', { level: 15 }, admin.token)).player.save;
  assert.equal(up.ap, down.ap + 36);
  assert.equal(up.sp, down.sp + 36);
  assert.deepEqual(up.stats, down.stats);
  assert.deepEqual(up.skillLevels, down.skillLevels);
  assertBudget(up);
  const cap = (await request(path, 'PUT', { level: 9999 }, admin.token)).player.save;
  assert.equal(cap.level, 100);
  assert.equal(cap.xp, 0);
  assertBudget(cap);
  const stored = (await request('/api/auth/me', 'GET', undefined, account.token)).save;
  assert.deepEqual(stored, cap);
  console.log('Verified SQLite admin demotion, promotion, allocated and unspent point budgets, and persisted save data.');
} finally {
  if (child.exitCode === null) child.kill();
  await closed;
}
