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
    // Every travel point on the kingdom side of the gate (the Pizza Outpost included) is refused.
    const behind = w.map.fastTravelPoints.filter(p => p.x < G.x);
    assert(behind.length >= 2, 'kingdom waystones found');
    for (const point of behind) {
      if (!w.player.journal.waystones.includes(point.id)) w.player.journal.waystones.push(point.id);
      assert(!w.travelToWaystone(point.id) && w.player.x > G.x, point.id + ' travels past a shut gate');
    }
    w.teleportToTown(true);
    assert(w.player.x > G.x, 'town recall lands outside the kingdom');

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

  // ------------------------------------------------------------------ Pizza Outpost
  {
    const [outpost, mobs, { inSettlement }, { QUEST_BY_ID }, { readFileSync }] = await Promise.all([
      vite.ssrLoadModule('/src/sim/pizzaOutpost.ts'), vite.ssrLoadModule('/src/sim/mobs.ts'), vite.ssrLoadModule('/src/sim/landmarks.ts'),
      vite.ssrLoadModule('/src/data/quests.ts'), import('node:fs')]);
    const C = outpost.PIZZA_OUTPOST;
    const near = (p, r = C.radius) => Math.hypot(p.x - C.x, p.z - C.z) < r;
    const camp = w.map.settlements.find(s => s.id === outpost.PIZZA_OUTPOST_ID);
    assert(camp && Math.abs(camp.x - C.x) < 1 && camp.radius > C.radius, 'camp is a settlement (town protection)');
    assert(Math.hypot(C.x - 132, C.z - 380) < 8, 'near the requested spot');
    assert.equal(map.getZoneInfoAt(C.x, C.z).id, 'hot-dog-kingdom');
    const tile = (x, z) => w.map.tiles[Math.floor(z) * w.map.width + Math.floor(x)];
    const props = w.map.props.filter(p => p.id.startsWith('pizza-'));
    const count = kind => props.filter(p => p.kind === kind).length;
    assert.equal(count('pizza_hut'), 3);
    assert.equal(count('pizza_tent'), 7);
    assert.equal(count('pizza_camp_post'), 1);
    assert.equal(count('pizza_lookout'), 1);
    assert.deepEqual(w.map.props.filter(p => p.settlementId === camp.id).map(p => p.kind), ['pizza_hut', 'pizza_hut', 'pizza_hut']);
    for (const p of props) assert(tile(p.x, p.z).walkable && tile(p.x, p.z).surface !== 'sky_void', p.id + ' off the land');
    for (const p of props.filter(p => p.kind === 'crate' || p.kind === 'barrel')) assert(p.standable, p.id);
    const wild = new Set(['tree', 'tree_pine', 'tree_dead', 'bush', 'rock', 'boulder_large', 'rock_spire']);
    assert(!w.map.props.some(p => wild.has(p.kind) && near(p, C.radius + 1)), 'trees and rocks cleared from the camp');
    // Hot dogs never spawn in the camp, and the camp did not reshuffle any other spawn.
    assert(!w.mobs.some(m => near({ x: m.spawnX, z: m.spawnZ }, camp.radius)));
    {
      const fresh = map.createTrainingMeadowMap();
      const withCamp = mobs.createInitialMobs(fresh);
      fresh.settlements = fresh.settlements.filter(s => s.id !== camp.id);
      const keys = new Set(withCamp.map(m => m.id + '@' + m.spawnX + ',' + m.spawnZ));
      const removed = mobs.createInitialMobs(fresh).filter(m => !keys.has(m.id + '@' + m.spawnX + ',' + m.spawnZ));
      assert(removed.length <= 6 && removed.every(m => near({ x: m.spawnX, z: m.spawnZ }, camp.radius)), 'spawns shifted: ' + removed.length);
    }
    // Inside the camp hot dogs neither aggro nor walk in.
    assert(inSettlement(w.map, C.x + 3, C.z + 3) && inSettlement(w.map, C.x - 10, C.z));
    // Pizza-slice survivors: captain host, medic, archers on the lookout deck, guards, bandaged folk.
    const folk = w.map.npcs.filter(n => n.pizza);
    assert(folk.length >= 8);
    assert(folk.some(n => n.id === 'hamlet-host-' + camp.id && n.pizza.kind === 'captain'));
    const lookout = props.find(p => p.kind === 'pizza_lookout');
    const archers = folk.filter(n => n.pizza.kind === 'archer');
    assert(archers.length >= 2 && archers.every(n => n.baseY >= lookout.baseY + lookout.height - 0.01 && Math.hypot(n.x - lookout.x, n.z - lookout.z) < 2));
    assert(folk.filter(n => n.pizza.kind === 'guard').length >= 2);
    assert(folk.filter(n => n.pizza.bandaged).length >= 3);
    for (const n of folk) {
      assert(near(n) && n.lines.length >= 2 && n.greeting && n.dialogueZone === 'hot-dog-kingdom', n.id);
      if (n.pizza.kind !== 'archer') assert(!map.isPositionBlocked(w.map, n.x, n.z, n.baseY, 0.32), n.id + ' blocked');
      assert(!/sigma|jesus/i.test(n.name + n.title + n.greeting + n.lines.join(' ')), n.id + ' says it out loud');
    }
    const kingdom = w.map.fastTravelPoints.find(p => p.id === 'hot-dog-kingdom');
    for (const n of folk) {
      const spot = n.pizza.kind === 'archer' ? { x: lookout.x, z: lookout.z + lookout.halfDepth + 0.6 } : n;
      assert(walkableRoute(kingdom, spot), n.id + ' unreachable');
    }
    // Quest line: 4-6 quests at Lv.80-90 against the hot dogs, three marked for the pizza gear.
    const ids = TOWN_QUEST_LINES[camp.id];
    assert(ids.length >= 4 && ids.length <= 6);
    for (const id of ids) {
      const q = QUEST_BY_ID[id];
      assert(q.minLevel >= 80 && q.minLevel <= 90 && q.rewardXp > 0 && q.rewardGold > 0, id);
      assert(folk.some(n => n.id === q.giverNpcId), id + ' giver');
      if (q.targetMob) assert(q.targetMob.startsWith('hotdog_') && w.mobs.some(m => m.kind === q.targetMob), id + ' target never spawns');
    }
    const source = readFileSync(new URL('../src/data/pizzaQuests.ts', import.meta.url), 'utf8');
    for (const gear of ['pizza_crust_ring', 'pizza_pepperoni_ring', 'pizza_slice_charm']) assert(source.includes('// pizza gear reward: ' + gear), gear);
    assert(source.lastIndexOf('// pizza gear reward: pizza_slice_charm') > source.lastIndexOf('{ giver:') - 200, 'charm goes on the last quest');
    console.log(`Verified the Pizza Outpost: ${props.length} props, ${folk.length} pizza folk, town protection, stable spawns and ${ids.length} quests.`);
  }

  // ------------------------------------------------------------------ Dusk Orrery golden bell
  {
    const bell = w.map.props.find(p => p.kind === 'golden_bell');
    assert(bell && Math.hypot(bell.x - 877, bell.z - 85) < 4 && map.getZoneInfoAt(bell.x, bell.z).id === 'dusk-orrery');
    const tile = (x, z) => w.map.tiles[Math.floor(z) * w.map.width + Math.floor(x)];
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert(tile(bell.x + dx * bell.halfWidth, bell.z + dz * bell.halfDepth).walkable, 'bell frame over the void');
    const wizard = w.map.npcs.find(n => n.id === 'npc_orrery_bell_wizard');
    assert(wizard && wizard.role === 'wizard' && wizard.lines.length >= 3 && wizard.dialogueZone === 'dusk-orrery');
    assert(Math.hypot(wizard.x - bell.x, wizard.z - bell.z) < 6 && !map.isPositionBlocked(w.map, wizard.x, wizard.z, wizard.baseY, 0.32));
    assert(!/sigma|jesus/i.test(wizard.greeting + wizard.lines.join(' ')), 'keep the hint subtle');
    const stone = w.map.fastTravelPoints.find(p => p.id === 'dusk-orrery');
    assert(walkableRoute(stone, wizard), 'bell wizard unreachable');
    console.log('Verified the Dusk Orrery bell and its keeper.');
  }
} finally {
  await vite.close();
}
