// A pretend game server for the headless checks. It lives in memory, knows one made-up admin and two made-up
// players, and has nothing to do with the real server on port 3001, its database or any real account.
export const FAKE_TOKEN = 'headless-check-token';
export const TOKEN_KEY = 'become_sigma_auth_token'; // src/api/client.ts

const FAKE_PLAYER_SAVE = {
  className: 'Archer', level: 12, xp: 40, xpToNext: 900, gold: 350, ap: 6,
  stats: { str: 4, dex: 20, int: 4, luk: 8, cdr: 2 }, skillRanks: [[5, 4, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], tierSp: [3, 0, 0, 0],
  weaponStars: 0, bossKills: 0, totalKills: 25, baseMaxHp: 60, baseMaxMp: 60, inventory: [{ itemId: 'hp_pot_s', qty: 4 }],
  equipped: { weapon: null, helmet: null, armor: null, boots: null, accessory: null }, quests: [], x: 535.5, y: 0.12, z: 241.8,
};

export function createFakeBackend() {
  const state = {
    /** The admin's own hero; null until a check supplies one. */
    adminSave: null,
    players: [],
    log: [],
  };
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const reset = (adminSave) => {
    state.adminSave = copy(adminSave);
    state.players = [
      { id: 1, username: 'headless-admin', role: 'admin', save: state.adminSave },
      { id: 2, username: 'headless-archer', role: 'player', save: copy(FAKE_PLAYER_SAVE) },
      { id: 3, username: 'headless-empty', role: 'player', save: null },
    ];
    state.log.length = 0;
  };

  async function handle(path, req, res) {
    const send = (status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    if (req.headers.authorization !== `Bearer ${FAKE_TOKEN}`) return send(401, { error: 'the headless check has no backend' });
    let text = '';
    for await (const chunk of req) text += chunk;
    const body = text ? JSON.parse(text) : {};
    state.log.push(`${req.method} ${path}`);
    if (path === '/api/auth/me') return send(200, { user: { id: 1, username: 'headless-admin', role: 'admin' }, save: state.adminSave });
    if (path === '/api/auth/logout') return send(200, { ok: true });
    if (path === '/api/save' && req.method === 'PUT') {
      state.adminSave = state.players[0].save = body;
      return send(200, { ok: true, save: body });
    }
    if (path === '/api/admin/players' && req.method === 'GET') return send(200, { players: state.players });
    const id = Number(path.match(/^\/api\/admin\/players\/(\d+)$/)?.[1]);
    const player = state.players.find((p) => p.id === id);
    if (!player) return send(404, { error: 'no such fake player' });
    if (req.method === 'PUT') {
      player.save = { ...FAKE_PLAYER_SAVE, ...player.save, ...body };
      return send(200, { ok: true, player });
    }
    if (req.method === 'DELETE') {
      state.players = state.players.filter((p) => p !== player);
      return send(200, { ok: true, deletedId: id, username: player.username });
    }
    return send(405, { error: 'not supported by the fake server' });
  }

  return { state, reset, handle };
}
