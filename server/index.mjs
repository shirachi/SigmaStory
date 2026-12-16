import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  levelBudget, normalizeSkillTree, reallocateForLevel, skillTreeSaveFields, starterSkillTree, startingStats, xpForNextLevel,
} from '../src/sim/progression.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const DB_PATH = process.env.SIGMA_DB_PATH || path.join(__dirname, 'database.sqlite');
const PORT = Number(process.env.API_PORT || 3001);

const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

function tryServeStatic(req, res, pathname) {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || pathname.startsWith('/api/')) {
    return false;
  }
  const relPath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  let target = path.resolve(DIST_DIR, relPath);
  if (!target.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    // SPA fallback for top-level routes (not missing asset files)
    if (!path.extname(relPath)) {
      target = path.join(DIST_DIR, 'index.html');
    } else {
      return false;
    }
  }
  if (!fs.existsSync(target)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('SigmaStory frontend is not built yet. Run "npm run build" first.');
    return true;
  }
  const ext = path.extname(target).toLowerCase();
  const mime = STATIC_MIME[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html' || ext === '.glb' ? 'no-cache' : 'public, max-age=31536000, immutable';
  const data = fs.readFileSync(target);
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': data.length,
    'Cache-Control': cacheControl,
  });
  res.end(req.method === 'HEAD' ? undefined : data);
  return true;
}

fs.mkdirSync(__dirname, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'player',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saves (
    user_id INTEGER PRIMARY KEY,
    class_name TEXT NOT NULL DEFAULT 'Warrior',
    level INTEGER NOT NULL DEFAULT 1,
    xp INTEGER NOT NULL DEFAULT 0,
    xp_to_next INTEGER NOT NULL DEFAULT 25,
    gold INTEGER NOT NULL DEFAULT 60,
    ap INTEGER NOT NULL DEFAULT 3,
    sp INTEGER NOT NULL DEFAULT 1,
    stats_json TEXT NOT NULL DEFAULT '{"str":6,"dex":2,"int":2,"luk":3}',
    skill_levels_json TEXT NOT NULL DEFAULT '[1,1,1,1]',
    weapon_stars INTEGER NOT NULL DEFAULT 0,
    boss_kills INTEGER NOT NULL DEFAULT 0,
    total_kills INTEGER NOT NULL DEFAULT 0,
    base_max_hp INTEGER NOT NULL DEFAULT 20,
    base_max_mp INTEGER NOT NULL DEFAULT 40,
    inventory_json TEXT NOT NULL DEFAULT '[]',
    equipped_json TEXT NOT NULL DEFAULT '{}',
    quests_json TEXT NOT NULL DEFAULT '[]',
    appearance_json TEXT NOT NULL DEFAULT '{"skinColor":"#f1c29b","hairStyle":"spiky","hairColor":"#3a2618","build":"balanced"}',
    pos_x REAL NOT NULL DEFAULT 134.5,
    pos_y REAL NOT NULL DEFAULT 0.16,
    pos_z REAL NOT NULL DEFAULT 173.8,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Auto-migrate existing SQLite database safely if appearance_json column didn't exist yet
try {
  db.exec(`ALTER TABLE saves ADD COLUMN appearance_json TEXT NOT NULL DEFAULT '{"skinColor":"#f1c29b","hairStyle":"spiky","hairColor":"#3a2618","build":"balanced"}'`);
} catch {
  // Column already exists
}

if (!db.prepare('PRAGMA table_info(saves)').all().some(column => column.name === 'journal_json')) {
  db.exec("ALTER TABLE saves ADD COLUMN journal_json TEXT NOT NULL DEFAULT '{}'");
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// Seed default admin account: username "admin", password "admin"
const existingAdmin = db.prepare('SELECT id, role FROM users WHERE username = ?').get('admin');
if (!existingAdmin) {
  db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(
    'admin',
    hashPassword('admin'),
    'admin',
  );
  console.log('[DB] Seeded admin account (username: admin)');
} else if (existingAdmin.role !== 'admin') {
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existingAdmin.id);
}

function createDefaultSaveForClass(className = 'Warrior') {
  const cls = className === 'Mage' || className === 'Archer' ? className : 'Warrior';
  const starterWeapon = cls === 'Warrior' ? 'rusty_blade' : cls === 'Mage' ? 'oak_wand' : 'hunting_bow';
  const starterRags = cls === 'Warrior' ? 'warrior_rags' : cls === 'Mage' ? 'mage_rags' : 'archer_rags';
  const starterWraps = cls === 'Warrior' ? 'warrior_rag_wraps' : cls === 'Mage' ? 'mage_rag_wraps' : 'archer_rag_wraps';
  return {
    className: cls,
    appearance: { skinColor: '#f1c29b', hairStyle: 'spiky', hairColor: '#3a2618', build: 'balanced' },
    level: 1,
    xp: 0,
    xpToNext: xpForNextLevel(1),
    gold: 60,
    ...levelBudget(1, cls),
    stats: startingStats(cls),
    // Per-job skill ranks and SP pools; the Lv.1 SP is already in the 1st job's basic attack.
    ...skillTreeSaveFields(starterSkillTree()),
    weaponStars: 0,
    bossKills: 0,
    totalKills: 0,
    inventory: [
      { itemId: starterWeapon, qty: 1 },
      { itemId: starterRags, qty: 1 },
      { itemId: starterWraps, qty: 1 },
      { itemId: 'hp_pot_s', qty: 3 },
      { itemId: 'mp_pot_s', qty: 2 },
      { itemId: 'apple_snack', qty: 3 },
      { itemId: 'return_scroll', qty: 2 },
      { itemId: 'q_elder_seal', qty: 1 },
    ],
    equipped: {
      weapon: starterWeapon,
      helmet: null,
      armor: starterRags,
      boots: starterWraps,
      accessory: null,
    },
    quests: [{ questId: 'q_first_steps', status: 'active', count: 1 }],
    x: 134.5,
    y: 0.16,
    z: 173.8,
  };
}

function rowToSave(row) {
  if (!row) return null;
  const parseJson = (str, fallback) => {
    try {
      return JSON.parse(str);
    } catch {
      return fallback;
    }
  };
  const stats = parseJson(row.stats_json, { str: 6, dex: 2, int: 2, luk: 3, cdr: 2 });
  if (stats.cdr === undefined) stats.cdr = 2;
  return {
    className: row.class_name,
    appearance: parseJson(row.appearance_json, { skinColor: '#f1c29b', hairStyle: 'spiky', hairColor: '#3a2618', build: 'balanced' }),
    level: row.level,
    xp: row.xp,
    xpToNext: row.xp_to_next,
    gold: row.gold,
    ap: row.ap,
    stats,
    // skill_levels_json holds { ranks, sp } per job tier; older rows (a flat rank list + the sp column) migrate here.
    ...skillTreeSaveFields(normalizeSkillTree({ level: row.level, skillLevels: parseJson(row.skill_levels_json, null), sp: row.sp })),
    weaponStars: row.weapon_stars,
    bossKills: row.boss_kills,
    totalKills: row.total_kills,
    baseMaxHp: row.base_max_hp,
    baseMaxMp: row.base_max_mp,
    inventory: parseJson(row.inventory_json, []),
    equipped: parseJson(row.equipped_json, {}),
    quests: parseJson(row.quests_json, []),
    journal: parseJson(row.journal_json, {}),
    x: row.pos_x,
    y: row.pos_y,
    z: row.pos_z,
    updatedAt: row.updated_at,
  };
}

function upsertSave(userId, payload) {
  const safeClass = payload.className === 'Mage' || payload.className === 'Archer' ? payload.className : 'Warrior';
  const level = Math.max(1, Math.min(100, Math.floor(Number(payload.level) || 1)));
  const xp = Math.max(0, Math.floor(Number(payload.xp) || 0));
  const xpToNext = Number.isFinite(Number(payload.xpToNext)) ? Math.max(0, Math.floor(Number(payload.xpToNext))) : xpForNextLevel(level);
  const gold = Math.max(0, Math.floor(Number(payload.gold) || 0));
  const ap = Math.max(0, Math.floor(Number(payload.ap) || 0));
  // Accepts per-tier saves (skillRanks + tierSp) and legacy ones (flat skillLevels + sp), stored per tier.
  const skillTree = skillTreeSaveFields(normalizeSkillTree({ ...payload, level }));
  const sp = skillTree.sp;
  const weaponStars = Math.max(0, Math.min(7, Math.floor(Number(payload.weaponStars) || 0)));
  const bossKills = Math.max(0, Math.floor(Number(payload.bossKills) || 0));
  const totalKills = Math.max(0, Math.floor(Number(payload.totalKills) || 0));
  const baseMaxHp = Math.max(20, Math.floor(Number(payload.baseMaxHp) || 20 + (level - 1) * 8));
  const baseMaxMp = Math.max(40, Math.floor(Number(payload.baseMaxMp) || (safeClass === 'Mage' ? 50 : 40) + (level - 1) * 5));
  const statsJson = JSON.stringify(payload.stats ?? { str: 6, dex: 2, int: 2, luk: 3, cdr: 2 });
  const skillLevelsJson = JSON.stringify({ ranks: skillTree.skillRanks, sp: skillTree.tierSp });
  const inventoryJson = JSON.stringify(Array.isArray(payload.inventory) ? payload.inventory : []);
  const equippedJson = JSON.stringify(payload.equipped ?? {});
  const questsJson = JSON.stringify(Array.isArray(payload.quests) ? payload.quests : []);
  const appearanceJson = JSON.stringify(
    payload.appearance ?? { skinColor: '#f1c29b', hairStyle: 'spiky', hairColor: '#3a2618', build: 'balanced' },
  );
  const posX = Number.isFinite(Number(payload.x)) ? Number(payload.x) : 134.5;
  const posY = Number.isFinite(Number(payload.y)) ? Number(payload.y) : 0.16;
  const posZ = Number.isFinite(Number(payload.z)) ? Number(payload.z) : 173.8;

  db.prepare(`
    INSERT INTO saves (
      user_id, class_name, level, xp, xp_to_next, gold, ap, sp,
      stats_json, skill_levels_json, weapon_stars, boss_kills, total_kills,
      base_max_hp, base_max_mp, inventory_json, equipped_json, quests_json,
      appearance_json, journal_json, pos_x, pos_y, pos_z, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      class_name = excluded.class_name,
      level = excluded.level,
      xp = excluded.xp,
      xp_to_next = excluded.xp_to_next,
      gold = excluded.gold,
      ap = excluded.ap,
      sp = excluded.sp,
      stats_json = excluded.stats_json,
      skill_levels_json = excluded.skill_levels_json,
      weapon_stars = excluded.weapon_stars,
      boss_kills = excluded.boss_kills,
      total_kills = excluded.total_kills,
      base_max_hp = excluded.base_max_hp,
      base_max_mp = excluded.base_max_mp,
      inventory_json = excluded.inventory_json,
      equipped_json = excluded.equipped_json,
      quests_json = excluded.quests_json,
      appearance_json = excluded.appearance_json,
      journal_json = COALESCE(?, saves.journal_json),
      pos_x = excluded.pos_x,
      pos_y = excluded.pos_y,
      pos_z = excluded.pos_z,
      updated_at = datetime('now')
  `).run(
    userId, safeClass, level, xp, xpToNext, gold, ap, sp,
    statsJson, skillLevelsJson, weaponStars, bossKills, totalKills,
    baseMaxHp, baseMaxMp, inventoryJson, equippedJson, questsJson,
    appearanceJson, JSON.stringify(payload.journal ?? {}), posX, posY, posZ,
    payload.journal ? JSON.stringify(payload.journal) : null,
  );
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getAuthUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.role, s.token
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token);
  return row || null;
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  return token;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, db: 'sqlite', path: 'server/database.sqlite' });
    }

    // --- REGISTER ---
    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      if (username.length < 2 || username.length > 24 || !/^[a-zA-Z0-9_-]+$/.test(username)) {
        return sendJson(res, 400, { error: 'Username must be 2–24 letters, numbers, _ or -.' });
      }
      if (password.length < 3 || password.length > 64) {
        return sendJson(res, 400, { error: 'Password must be at least 3 characters.' });
      }
      const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (exists) {
        return sendJson(res, 409, { error: 'That username is already registered.' });
      }
      const result = db
        .prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)')
        .run(username, hashPassword(password), 'player');
      const userId = Number(result.lastInsertRowid);
      const token = createSession(userId);
      return sendJson(res, 201, {
        token,
        user: { id: userId, username, role: 'player' },
        save: null,
      });
    }

    // --- LOGIN ---
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      const user = db.prepare('SELECT id, username, password_hash, role FROM users WHERE username = ?').get(username);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid username or password.' });
      }
      const token = createSession(user.id);
      const saveRow = db.prepare('SELECT * FROM saves WHERE user_id = ?').get(user.id);
      return sendJson(res, 200, {
        token,
        user: { id: user.id, username: user.username, role: user.role },
        save: rowToSave(saveRow),
      });
    }

    // --- LOGOUT ---
    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      const auth = getAuthUser(req);
      if (auth) {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(auth.token);
      }
      return sendJson(res, 200, { ok: true });
    }

    // --- CURRENT SESSION ---
    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const auth = getAuthUser(req);
      if (!auth) {
        return sendJson(res, 401, { error: 'Not signed in.' });
      }
      const saveRow = db.prepare('SELECT * FROM saves WHERE user_id = ?').get(auth.id);
      return sendJson(res, 200, {
        user: { id: auth.id, username: auth.username, role: auth.role },
        save: rowToSave(saveRow),
      });
    }

    // --- SAVE PROGRESS ---
    if (req.method === 'PUT' && pathname === '/api/save') {
      const auth = getAuthUser(req);
      if (!auth) {
        return sendJson(res, 401, { error: 'Sign in required to save to database.' });
      }
      const body = await readJsonBody(req);
      upsertSave(auth.id, body);
      const updated = db.prepare('SELECT * FROM saves WHERE user_id = ?').get(auth.id);
      return sendJson(res, 200, { ok: true, save: rowToSave(updated) });
    }

    // --- ADMIN: LIST ALL PLAYERS & SAVES ---
    if (req.method === 'GET' && pathname === '/api/admin/players') {
      const auth = getAuthUser(req);
      if (!auth || auth.role !== 'admin') {
        return sendJson(res, 403, { error: 'Admin access required.' });
      }
      const rows = db
        .prepare(
          `SELECT u.id, u.username, u.role, u.created_at,
                  s.class_name, s.level, s.xp, s.xp_to_next, s.gold, s.ap, s.sp,
                  s.stats_json, s.skill_levels_json, s.weapon_stars, s.boss_kills, s.total_kills,
                  s.base_max_hp, s.base_max_mp, s.inventory_json, s.equipped_json, s.quests_json,
                  s.appearance_json, s.journal_json, s.pos_x, s.pos_y, s.pos_z, s.updated_at
           FROM users u
           LEFT JOIN saves s ON s.user_id = u.id
           ORDER BY u.id ASC`,
        )
        .all();

      const players = rows.map((r) => ({
        id: r.id,
        username: r.username,
        role: r.role,
        createdAt: r.created_at,
        save: r.class_name ? rowToSave(r) : null,
      }));
      return sendJson(res, 200, { players });
    }

    // --- ADMIN: MODIFY PLAYER LEVEL, GOLD, STATS & INVENTORY ---
    const adminMatch = pathname.match(/^\/api\/admin\/players\/(\d+)$/);
    if (req.method === 'PUT' && adminMatch) {
      const auth = getAuthUser(req);
      if (!auth || auth.role !== 'admin') {
        return sendJson(res, 403, { error: 'Admin access required.' });
      }
      const targetUserId = Number(adminMatch[1]);
      const targetUser = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(targetUserId);
      if (!targetUser) {
        return sendJson(res, 404, { error: 'Player not found.' });
      }

      const body = await readJsonBody(req);
      const existingRow = db.prepare('SELECT * FROM saves WHERE user_id = ?').get(targetUserId);
      const base = existingRow ? rowToSave(existingRow) : createDefaultSaveForClass(body.className || 'Warrior');

      const nextClass = body.className === 'Mage' || body.className === 'Archer' || body.className === 'Warrior'
        ? body.className
        : base.className;
      const nextLevel = body.level !== undefined ? Math.max(1, Math.min(100, Math.floor(Number(body.level) || 1))) : base.level;
      const { baseMaxHp, baseMaxMp } = levelBudget(nextLevel, nextClass);
      const points = nextLevel !== base.level || nextClass !== base.className
        ? reallocateForLevel(base, nextLevel, nextClass)
        : {
            ap: body.ap === undefined ? base.ap : Math.max(0, Math.floor(Number(body.ap) || 0)),
            // Unspent SP per job tier; a tier left out keeps its pool.
            ...(Array.isArray(body.tierSp)
              ? { tierSp: base.tierSp.map((pool, t) => body.tierSp[t] === undefined ? pool : Math.max(0, Math.floor(Number(body.tierSp[t]) || 0))) }
              : {}),
          };

      const merged = {
        ...base,
        className: nextClass,
        level: nextLevel,
        xp: nextLevel >= 100 ? 0 : Math.min(base.xp, Math.max(0, xpForNextLevel(nextLevel) - 1)),
        xpToNext: xpForNextLevel(nextLevel),
        baseMaxHp,
        baseMaxMp,
        gold: body.gold !== undefined ? Math.max(0, Math.floor(Number(body.gold) || 0)) : base.gold,
        ...points,
        inventory: Array.isArray(body.inventory)
          ? body.inventory
              .filter((e) => e && typeof e.itemId === 'string' && Number(e.qty) > 0)
              .map((e) => ({ itemId: e.itemId, qty: Math.floor(Number(e.qty)) }))
          : base.inventory,
        equipped: body.equipped && typeof body.equipped === 'object' ? body.equipped : base.equipped,
      };

      upsertSave(targetUserId, merged);
      const updated = db.prepare('SELECT * FROM saves WHERE user_id = ?').get(targetUserId);
      return sendJson(res, 200, {
        ok: true,
        player: {
          id: targetUser.id,
          username: targetUser.username,
          role: targetUser.role,
          save: rowToSave(updated),
        },
      });
    }

    // --- ADMIN: DELETE / REMOVE A PLAYER ACCOUNT ---
    if (req.method === 'DELETE' && adminMatch) {
      const auth = getAuthUser(req);
      if (!auth || auth.role !== 'admin') {
        return sendJson(res, 403, { error: 'Admin access required.' });
      }
      const targetUserId = Number(adminMatch[1]);
      if (targetUserId === auth.id) {
        return sendJson(res, 400, { error: 'Cannot delete the active admin account.' });
      }
      const targetUser = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(targetUserId);
      if (!targetUser) {
        return sendJson(res, 404, { error: 'Player not found.' });
      }
      if (targetUser.role === 'admin') {
        return sendJson(res, 400, { error: 'Cannot delete an admin account.' });
      }
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM saves WHERE user_id = ?').run(targetUserId);
      db.prepare('DELETE FROM users WHERE id = ?').run(targetUserId);
      return sendJson(res, 200, { ok: true, deletedId: targetUserId, username: targetUser.username });
    }

    if (tryServeStatic(req, res, pathname)) {
      return;
    }

    sendJson(res, 404, { error: 'Endpoint not found.' });
  } catch (err) {
    console.error('[API ERROR]', err);
    sendJson(res, 500, { error: err?.message || 'Internal server error.' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[SigmaStory Server] Listening on http://127.0.0.1:${server.address().port} (SQLite: ${DB_PATH})`);
});
