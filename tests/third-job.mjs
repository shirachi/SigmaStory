import assert from 'node:assert/strict';
import { createServer } from 'vite';

// 3rd job (tier 3) mechanics: unlock plumbing, real hit counts, venom, knockback, the ice spirit, ricochets,
// the Mage beam and its out-of-MP fallback, and Iron Bastion.
const values = new Map();
globalThis.window = { localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) } };
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const idle = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
  skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false };
try {
  const [{ GameWorld }, player, mobs, items, map] = await Promise.all(
    ['sim/world', 'sim/player', 'sim/mobs', 'data/items', 'sim/map'].map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
  const w = new GameWorld();
  const tick = (input = idle) => w.update(1 / 60, input).events;
  const run = (seconds, input = idle) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) events.push(...tick(input));
    return events;
  };

  /** A fresh hero of `cls` at Lv.30 standing 2.2 m west of a calm, sturdy regular monster. */
  function arena(cls, { level = 30, tier = 3 } = {}) {
    w.resetForClass(cls);
    const p = w.player;
    p.level = level;
    p.jobTier = tier;
    p.invulnTimer = 1e9;
    p.mp = p.maxMp = 5000;
    const regular = m => !m.isBoss && !m.ownerId && !m.summonerId && m.kind !== 'healing_pillar';
    const target = w.mobs.find(m => regular(m) && map.getZoneInfoAt(m.spawnX, m.spawnZ).id === 'east-wilds') ?? w.mobs.find(regular);
    for (const m of w.mobs) if (m !== target) Object.assign(m, { alive: false, respawnTimer: 1e9 });
    Object.assign(p, { x: target.x - 2.2, z: target.z, y: target.y, vx: 0, vy: 0, vz: 0 });
    target.maxHp = target.hp = 1e7;
    target.freezeTimer = 1e9; // crawl at 25% speed so positions stay predictable
    target.roamBounds = { minX: target.x - 30, maxX: target.x + 30, minZ: target.z - 30, maxZ: target.z + 30 };
    return { p, target };
  }
  const press = (slot, aim) => tick({ ...idle, skillSlotPressed: slot, aimWorld: aim ? { x: aim.x, z: aim.z } : null });
  const hitsOn = (events, mob) => events.filter(e => e.type === 'mob_hit' && e.mobId === mob.id);

  // ---- Unlock plumbing
  {
    const { p } = arena('Warrior', { level: 29, tier: 2 });
    assert.equal(player.setPlayerJobTier(p, 3, []), false, 'tier 3 is gated at Lv.30');
    assert.equal(player.maxJobTierForLevel(29), 2);
    const events = [];
    player.grantPlayerXp(p, p.xpToNext - p.xp, events);
    assert.equal(p.level, items.THIRD_JOB_LEVEL);
    assert.equal(p.jobTier, 3, 'levelling to 30 activates tier 3');
    assert(events.some(e => e.type === 'toast' && e.text.includes('3rd Arch Sigma Skills')));
    assert.equal(player.setPlayerJobTier(p, 1, []), true);
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.jobTier, 1, 'recalc never raises the tier');
    p.jobTier = 3;
    p.level = 20;
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.jobTier, 2, 'recalc lowers tier 3 below Lv.30');
    p.level = 9;
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.jobTier, 1);
    const save = w.exportSavePayload();
    for (const [level, tier] of [[14, 1], [15, 2], [29, 2], [30, 3], [60, 3]]) {
      w.applySavePayload({ ...save, level });
      assert.equal(w.player.jobTier, tier, 'loaded Lv.' + level);
    }
    assert(items.INFERNO_PULSE_RADIUS > 9 && items.INFERNO_PULSE_RADIUS < 9.5, String(items.INFERNO_PULSE_RADIUS));
  }

  // ---- Real hit counts: the 2x rule reaches the mob, not just the formula. Fixed RNG, no crits.
  const realRandom = Math.random;
  try {
    Math.random = () => 0.5;
    const castDamage = (cls, tier, slot, seconds) => {
      const { p, target } = arena(cls, { tier });
      p.critChance = 0;
      const events = [...press(slot, target), ...run(seconds)];
      const hits = hitsOn(events, target);
      return { hits: hits.length, total: hits.reduce((sum, e) => sum + e.damage, 0) };
    };
    for (const [cls, slot, t2Hits, t3Hits] of [['Warrior', 0, 2, 3], ['Warrior', 1, 3, 3], ['Warrior', 3, 4, 7], ['Mage', 3, 4, 4]]) {
      const t2 = castDamage(cls, 2, slot, 0.8), t3 = castDamage(cls, 3, slot, 0.9);
      assert.equal(t2.hits, t2Hits, `${cls} tier 2 slot ${slot} hits`);
      assert.equal(t3.hits, t3Hits, `${cls} tier 3 slot ${slot} hits`);
      assert(Math.abs(t3.total - 2 * t2.total) <= t3Hits + 2 * t2Hits, `${cls} slot ${slot}: ${t3.total} vs 2 x ${t2.total}`);
    }
  } finally {
    Math.random = realRandom;
  }

  // ---- Venom Volley: 3% max HP/s for 5 s, 50% slow, refresh not stack, kill credit through the normal path
  {
    const { p, target } = arena('Archer');
    target.maxHp = target.hp = 1e6;
    press(1, target);
    run(0.45);
    assert(target.poisonTimer > 0 && target.slowTimer > 0, 'venom applied');
    const afterArrows = target.hp;
    const events = run(6);
    const ticks = hitsOn(events, target);
    assert.equal(ticks.length, 5, 'five venom ticks');
    assert(ticks.every(e => e.damage === Math.round(target.maxHp * items.VENOM_HP_PER_SEC)));
    assert.equal(afterArrows - target.hp, 5 * Math.round(target.maxHp * items.VENOM_HP_PER_SEC));
    assert.equal(target.poisonTimer, 0);

    const kills = p.totalKills;
    target.hp = 10;
    mobs.applyVenom(target);
    const drops = w.drops.length;
    run(1.1);
    assert(!target.alive, 'venom kills');
    assert.equal(p.totalKills, kills + 1, 'venom kills credit the hero');
    assert(w.drops.length > drops, 'venom kills drop loot');
  }

  // ---- Venom on bosses: capped at 0.5% max HP per second and blocked by the roar
  {
    const { p } = arena('Archer');
    const boss = w.mobs.find(m => m.isBoss);
    boss.alive = true;
    Object.assign(boss, { x: p.x + 2.2, z: p.z, y: p.y, hp: boss.maxHp, phaseTimer: 0, phaseIndex: 0 });
    assert(mobs.applyVenom(boss));
    const before = boss.hp;
    const events = run(5.2);
    const ticks = hitsOn(events, boss).filter(e => e.damage === mobs.venomTickDamage(boss));
    assert.equal(mobs.venomTickDamage(boss), Math.floor(boss.maxHp * items.VENOM_BOSS_HP_PER_SEC));
    assert(ticks.length >= 4 && before - boss.hp <= boss.maxHp * 0.025,
      `boss venom stays under 2.5% per cast (${boss.kind}: ${ticks.length} ticks, lost ${before - boss.hp} of ${boss.maxHp})`);
    boss.phaseTimer = 30;
    assert.equal(mobs.applyVenom(boss), false, 'roaring bosses shrug venom off');
    boss.phaseTimer = 0;
    mobs.applyVenom(boss);
    boss.phaseTimer = 30;
    const roarHp = boss.hp;
    run(2.1);
    assert.equal(boss.hp, roarHp, 'venom ticks respect roar invulnerability');
  }

  // ---- Tidal Surge: pushes ~2 m back, never past roam bounds or onto blocked ground
  {
    const { p, target } = arena('Mage');
    target.freezeTimer = 0; // full speed: hurt state timers tick in real time
    const startDist = Math.hypot(target.x - p.x, target.z - p.z);
    press(1, target);
    run(0.5);
    assert.notEqual(target.state, 'hurt', 'knockback is not a stun');
    run(0.1);
    const pushed = Math.hypot(target.x - p.x, target.z - p.z) - startDist;
    assert(pushed > 1.4 && pushed < 2.3, 'pushed ' + pushed.toFixed(2));
    assert(!map.isPositionBlocked(w.map, target.x, target.z, target.y, target.radius, player.AUTO_STEP_HEIGHT));
    target.roamBounds.maxX = target.x + 0.5;
    mobs.shoveMob(target, 1, 0, 2);
    run(0.4);
    assert(target.x <= target.roamBounds.maxX, 'knockback stops at the roam bounds');
  }

  // ---- Rime Spirit: one spirit, frost bolts, kill credit, 12 s lifetime
  {
    const { p, target } = arena('Mage');
    press(2, target);
    run(0.3);
    assert.equal(w.summons.length, 1);
    press(2, target);
    assert.equal(w.summons.length, 1, 'one spirit at a time');
    const before = target.hp;
    run(2);
    assert(target.hp < before, 'the spirit attacks nearby monsters');
    const kills = p.totalKills;
    target.hp = 1;
    run(3);
    assert.equal(p.totalKills, kills + 1, 'spirit kills credit the hero');
    run(items.ICE_SPIRIT_LIFETIME);
    assert.equal(w.summons.length, 0, 'the spirit expires');
  }

  // ---- Ricochet Comet Arrow: bounces to fresh enemies
  {
    const { p, target } = arena('Archer');
    const others = w.mobs.filter(m => m !== target && !m.isBoss && !m.ownerId && !m.summonerId && m.kind !== 'healing_pillar').slice(0, 3);
    others.forEach((m, i) => Object.assign(m, { alive: true, hp: 1e7, maxHp: 1e7, x: target.x + 1.6 * (i + 1), z: target.z + (i % 2 ? 1 : -1), y: target.y }));
    const events = [...press(3, target), ...run(1.5)];
    const struck = new Set(events.filter(e => e.type === 'mob_hit').map(e => e.mobId));
    assert(struck.size >= 4, 'ricochets reached ' + struck.size + ' enemies');
    assert.equal(w.projectiles.filter(pr => pr.style === 'comet_arrow').length, 0);
  }

  // ---- Aether Beam: held beam drains MP; at 0 MP the Mage fires Astral Lance instead
  {
    const { p, target } = arena('Mage');
    p.maxMp = 400;
    p.mp = 100;
    const held = { ...idle, skillSlotPressed: 0, aimWorld: { x: target.x, z: target.z } };
    const events = run(2, held);
    assert(p.beamTimer > 0, 'beam lit while held');
    // 6 MP/s for 2 s, less 1 MP/s passive regen.
    assert(p.mp <= 100 - 8 && p.mp >= 100 - 13, 'beam drained ' + (100 - p.mp) + ' MP in 2 s');
    assert(hitsOn(events, target).length >= 4, 'beam pulses hit');
    run(0.3);
    assert.equal(p.beamTimer, 0, 'beam goes dark on release');
    p.mp = 0;
    // Clear the monster so the bolts are still in flight when we look.
    target.alive = false;
    target.respawnTimer = 1e9;
    const awayHeld = { ...held, aimWorld: { x: p.x - 6, z: p.z } };
    let sawLance = false;
    for (let i = 0; i < 60; i++) {
      tick(awayHeld);
      assert.equal(p.beamTimer, 0, 'no beam at 0 MP');
      sawLance ||= w.projectiles.some(pr => pr.fromPlayer && pr.style === 'arcane_bolt');
    }
    assert(sawLance, 'dry Mage fires Astral Lance');
  }

  // ---- Iron Bastion: full heal, +50% DEF and max HP inside recalc, reverts and clamps
  {
    const { p } = arena('Warrior');
    p.maxMp = 400;
    p.mp = 400;
    player.recalcPlayerDerivedStats(p);
    const baseHp = p.maxHp, baseDef = p.bonusDef;
    p.hp = 1;
    press(2);
    run(0.3);
    assert.equal(p.maxHp, Math.round(baseHp * 1.5));
    assert.equal(p.bonusDef, Math.round(baseDef * 1.5));
    assert.equal(p.hp, p.maxHp, 'full heal');
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.maxHp, Math.round(baseHp * 1.5), 'recalc keeps the buff');
    run(items.IRON_BASTION_DURATION);
    assert.equal(p.maxHp, baseHp);
    assert(p.hp <= p.maxHp, 'hp clamps when the buff ends');
  }

  // ---- Skyfall Arrow Ring: hovers, then rains on the cursor point
  {
    const { p, target } = arena('Archer');
    const aim = { x: target.x + 1, z: target.z };
    const events = [...press(2, aim)];
    let maxAir = 0;
    for (let i = 0; i < 90; i++) {
      events.push(...tick());
      if (!p.grounded) maxAir += 1 / 60;
    }
    assert(maxAir > 0.9, 'airborne ' + maxAir.toFixed(2) + ' s');
    const ring = events.find(e => e.type === 'arrow_ring');
    assert(ring && Math.hypot(ring.x - aim.x, ring.z - aim.z) < 0.01, 'ring lands on the cursor');
    assert.equal(hitsOn(events, target).length, 3);
    run(1);
    assert(p.grounded);
  }

  console.log('Verified 3rd job unlocks and loading, real tier 3 hit counts and 2x damage, venom (cap, roar, kill credit), terrain-safe knockback, the ice spirit, ricochets, the beam and its fallback, Iron Bastion and Skyfall.');
} finally {
  await vite.close();
}
