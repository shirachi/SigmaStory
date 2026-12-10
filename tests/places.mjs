import assert from 'node:assert/strict';
import { createServer } from 'vite';

// The Hot Dog Kingdom causeway gate, the Pizza Outpost and the Dusk Orrery bell.
const values = new Map();
globalThis.window = { localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) } };
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const idle = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
  skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false };
try {
  const [{ GameWorld }, map, gate, { TOWN_QUEST_LINES }] = await Promise.all(
    ['sim/world', 'sim/map', 'sim/hotDogGate', 'data/townQuests'].map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
  const w = new GameWorld();
  function walkableRoute(start, end, climbHeight = 0.34) {
    const { width, depth } = w.map;
    const id = (x, z) => Math.floor(x) + Math.floor(z) * width;
    const queue = [id(start.x, start.z)], seen = new Set(queue);
    for (let i = 0; i < queue.length; i++) {
      const tile = w.map.tiles[queue[i]];
      if (queue[i] === id(end.x, end.z)) return true;
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const x = tile.tx + dx, z = tile.tz + dz, key = id(x, z);
        if (x < 0 || x >= width || z < 0 || z >= depth || seen.has(key)) continue;
        const next = w.map.tiles[key];
        if (next.walkable && Math.abs(next.height - tile.height) <= climbHeight &&
          !map.isPositionBlocked(w.map, x + 0.5, z + 0.5, next.height, 0.32)) {
          queue.push(key); seen.add(key);
        }
      }
    }
    return false;
  }

  // ------------------------------------------------------------------ Causeway gate
  {
    const G = gate.HOT_DOG_GATE;
    const zephira = TOWN_QUEST_LINES['zephira-colony'];
    assert.equal(gate.HOT_DOG_GATE_QUEST_ID, zephira.at(-1));
    const barrier = w.map.props.find(p => p.id === gate.HOT_DOG_GATE_BARRIER_ID);
    const glacier = w.map.fastTravelPoints.find(p => p.id === 'glacier-ridge');
    const kingdom = w.map.fastTravelPoints.find(p => p.id === 'hot-dog-kingdom');
    const tile = (x, z) => w.map.tiles[Math.floor(z) * w.map.width + Math.floor(x)];
    // The barrier spans the whole causeway, with sky void on both sides, so it cannot be walked around.
    for (let z = Math.floor(G.z - G.halfDepth); z <= Math.floor(G.z + G.halfDepth); z++) {
      const t = tile(G.x, z + 0.5);
      if (t.walkable) assert(z + 0.5 > G.z - G.halfDepth && z + 0.5 < G.z + G.halfDepth, 'barrier gap at z=' + z);
    }
    for (const x of [G.x - G.halfWidth, G.x, G.x + G.halfWidth]) {
      assert.equal(tile(x, G.z - G.halfDepth - 0.3).surface, 'sky_void');
      assert.equal(tile(x, G.z + G.halfDepth + 0.3).surface, 'sky_void');
      assert(tile(x, G.z).walkable && tile(x, G.z).surface === 'mustard_cobble', 'barrier sits on the causeway');
    }
    // Two named giant guards, sprite-less NPCs with raised nameplates, beside their 3D figures.
    const guards = w.map.props.filter(p => p.kind === 'hotdog_gate_guard');
    assert.equal(guards.length, 2);
    for (const [id, name] of [['hotdog_gate_natty', 'Natty the Baddy'], ['hotdog_gate_zaymoney', 'Zaymoney Dawg']]) {
      const npc = w.map.npcs.find(n => n.id === id);
      assert(npc && npc.name === name && npc.figure && npc.plateHeight > 4 && npc.lines.length >= 2, id);
      assert.equal(npc.dialogueZone, map.getZoneInfoAt(npc.x, npc.z).id, id);
      assert(guards.some(p => Math.hypot(p.x - npc.x, p.z - npc.z) < 0.1), id + ' figure');
    }

    // Shut: no route, no waystone, collision on.
    assert(barrier.solid, 'barrier starts solid for a new hero');
    assert(!w.isHotDogGateOpen());
    assert(!walkableRoute(glacier, kingdom), 'route through a shut gate');
    w.player.level = 95;
    w.player.journal.waystones.push('hot-dog-kingdom', 'frankfurt-city');
    assert(!w.travelToWaystone('hot-dog-kingdom'), 'waystone behind a shut gate');
    assert(!w.travelToWaystone('frankfurt-city'), 'capital waystone behind a shut gate');

    // Real movement: run, jump, mount and fire every skill into the gate. Nobody crosses.
    const base = w.exportSavePayload();
    for (const cls of ['Warrior', 'Mage', 'Archer']) {
      w.resetForClass(cls);
      w.applySavePayload({ ...w.exportSavePayload(), level: 95, x: G.guardX + 5, y: 0.1, z: G.z, quests: [] });
      let alerted = false, closest = Infinity;
      for (let tick = 0; tick < 900; tick++) {
        w.player.mp = w.player.maxMp;
        w.player.skillCooldowns.fill(0);
        const snap = w.update(1 / 60, { ...idle, moveX: -1, moveZ: -1 + Math.sin(tick / 40) * 0.4,
          jumpHeld: tick % 30 < 18, jumpPressedThisTick: tick % 30 === 0 || tick % 30 === 10,
          mountPressed: tick === 120 || tick === 600, skillSlotPressed: tick % 7 === 3 ? (tick / 7 | 0) % 4 : null,
          skillFromMouse: true, aimWorld: { x: G.x - 12, z: G.z } });
        alerted ||= snap.guardAlert?.text === gate.HOT_DOG_GATE_ALERT;
        closest = Math.min(closest, w.player.x);
        assert.equal(snap.hotDogGateOpen, false);
        assert(w.player.x - w.player.radius > G.x + G.halfWidth - 0.05, `${cls} crossed the shut gate at tick ${tick}: x=${w.player.x.toFixed(2)}`);
      }
      assert(alerted, cls + ' heard the guards');
      assert(closest < G.x + G.halfWidth + w.player.radius + 0.3, cls + ' never reached the gate: ' + closest.toFixed(2));
    }

    // A hero already behind the gate (old save, admin warp) can always walk out.
    w.applySavePayload({ ...base, level: 95, x: G.x - 12, y: 0.1, z: G.z, quests: [] });
    assert(!barrier.solid, 'one-way: open for a hero behind it');
    assert(walkableRoute(w.player, glacier), 'stranded behind the gate');
    for (let tick = 0; tick < 240; tick++) w.update(1 / 60, { ...idle, moveX: 1, moveZ: 1 });
    assert(w.player.x > G.guardX + 2, 'walked out east: x=' + w.player.x.toFixed(2));
    assert(barrier.solid, 'solid again once the hero is back east');
    w.player.dead = true;
    w.player.respawnAvailableAt = 0;
    w.respawnHero();
    assert(w.player.x > G.x + 20, 'respawn lands outside the kingdom');

    // Load states, both ways.
    // Fresh records each time: applySavePayload adopts the array, and the main line appends to it.
    const finished = () => zephira.map(questId => ({ questId, status: 'completed', count: 1 }));
    w.applySavePayload({ ...base, level: 95, x: G.guardX + 5, y: 0.1, z: G.z, quests: finished() });
    assert(!barrier.solid && w.isHotDogGateOpen(), 'open on load');
    assert(walkableRoute(glacier, kingdom), 'route after the Zephira line');
    assert.equal(w.update(1 / 60, idle).hotDogGateOpen, true);
    assert.equal(w.update(1 / 60, idle).guardAlert, null);
    w.applySavePayload({ ...base, level: 95, x: G.guardX + 5, y: 0.1, z: G.z, quests: [] });
    assert(barrier.solid && !w.isHotDogGateOpen(), 'shut on load');
    assert(!walkableRoute(glacier, kingdom));

    // Live: finishing "Home Is Here" opens the gate at once.
    const almost = finished().map(q => (q.questId === gate.HOT_DOG_GATE_QUEST_ID ? { ...q, status: 'active' } : q));
    w.applySavePayload({ ...base, level: 95, x: G.guardX + 5, y: 0.1, z: G.z, quests: almost });
    assert(barrier.solid);
    assert(w.completeQuest(gate.HOT_DOG_GATE_QUEST_ID));
    assert(!barrier.solid, 'opens live on completion');
    assert(walkableRoute(glacier, kingdom));
    w.player.journal.waystones.push('hot-dog-kingdom');
    assert(w.travelToWaystone('hot-dog-kingdom'), 'waystone open after the Zephira line');
    w.applySavePayload({ ...w.exportSavePayload(), x: G.guardX + 5, y: 0.1, z: G.z });
    for (let tick = 0; tick < 300; tick++) w.update(1 / 60, { ...idle, moveX: -1, moveZ: -1 });
    assert(w.player.x < G.x - G.halfWidth - 1, 'walked through the open gate: x=' + w.player.x.toFixed(2));
    console.log('Verified the causeway gate: shut, one-way, unskippable by travel or skills, open on load and live after ' + gate.HOT_DOG_GATE_QUEST_ID + '.');
  }
} finally {
  await vite.close();
}
