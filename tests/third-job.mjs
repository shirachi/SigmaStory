import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

// 3rd job (tier 3) mechanics: unlock plumbing, real hit counts, venom, knockback, the ice spirit, ricochets,
// the Mage beam and its out-of-MP fallback, and Iron Bastion.
const values = new Map();
globalThis.window = { localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) } };
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const idle = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
  skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false };
try {
  const [{ GameWorld }, player, mobs, items, map, tidal, { SkillVfx }, progression] = await Promise.all(
    ['sim/world', 'sim/player', 'sim/mobs', 'data/items', 'sim/map', 'sim/tidalWave', 'render/skillVfx', 'sim/progression']
      .map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
  const w = new GameWorld();
  const tick = (input = idle) => w.update(1 / 60, input).events;
  const run = (seconds, input = idle) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) events.push(...tick(input));
    return events;
  };

  /** A fresh hero of `cls` at Lv.35 standing 2.2 m west of a calm, sturdy regular monster. */
  function arena(cls, { level = 35, tier = 3 } = {}) {
    w.resetForClass(cls);
    const p = w.player;
    p.level = level;
    // Skills start locked (rank 0); the arena hero has learned every skill at rank 1.
    p.skillRanks = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [0, 0, 0, 0]];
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
  const regularMob = m => !m.isBoss && !m.ownerId && !m.summonerId && m.kind !== 'healing_pillar';
  /** Revives `count` spare regular monsters as calm, sturdy extras at the given positions. */
  function extras(target, positions) {
    const spare = w.mobs.filter(m => m !== target && regularMob(m)).slice(0, positions.length);
    assert.equal(spare.length, positions.length);
    spare.forEach((m, i) => Object.assign(m, {
      alive: true, hp: 1e7, maxHp: 1e7, x: positions[i].x, z: positions[i].z, y: target.y, freezeTimer: 1e9, state: 'idle',
      roamBounds: { minX: positions[i].x - 30, maxX: positions[i].x + 30, minZ: positions[i].z - 30, maxZ: positions[i].z + 30 },
    }));
    return spare;
  }

  // ---- Unlock plumbing
  {
    const { p } = arena('Warrior', { level: 34, tier: 2 });
    assert.equal(player.setPlayerJobTier(p, 3, []), false, 'tier 3 is gated at Lv.35');
    assert.equal(player.maxJobTierForLevel(34), 2);
    const events = [];
    player.grantPlayerXp(p, p.xpToNext - p.xp, events);
    assert.equal(p.level, items.THIRD_JOB_LEVEL);
    // Reaching Lv.35 opens the tier but never switches to it on its own: the hero activates it from [K].
    assert.equal(p.jobTier, 2, 'levelling to 35 does not switch tiers by itself');
    assert(events.some(e => e.type === 'toast' && e.text.includes('3rd Arch Sigma Skills')));
    const learned = p.skillRanks[2];
    p.skillRanks[2] = [0, 0, 0, 0];
    const refused = [];
    assert.equal(player.setPlayerJobTier(p, 3, refused), false, 'a tier without its basic attack learned stays inactive');
    assert(refused.some(e => e.type === 'toast' && e.text.includes('Put a skill point')));
    p.skillRanks[2] = learned;
    assert.equal(player.setPlayerJobTier(p, 3, []), true);
    assert.equal(p.jobTier, 3);
    assert.equal(player.setPlayerJobTier(p, 1, []), true);
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.jobTier, 1, 'recalc never raises the tier');
    p.jobTier = 3;
    p.level = 20;
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.jobTier, 2, 'recalc lowers tier 3 below Lv.35');
    p.level = 9;
    player.recalcPlayerDerivedStats(p);
    assert.equal(p.jobTier, 1);
    const save = w.exportSavePayload();
    for (const [level, tier] of [[14, 1], [15, 2], [34, 2], [35, 3], [60, 3]]) {
      w.applySavePayload({ ...save, level });
      assert.equal(w.player.jobTier, tier, 'loaded Lv.' + level);
    }
    // A Lv.35 save that has not learned any 3rd job skill loads on the 2nd tier, so it can still attack.
    w.applySavePayload({ ...save, level: 35, skillRanks: [[1, 1, 1, 1], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] });
    assert.equal(w.player.jobTier, 2);
    // 25% wider than the old 70%-of-screen circle (9.24 m).
    assert(Math.abs(items.INFERNO_PULSE_RADIUS - 9.24 * 1.25) < 0.02, String(items.INFERNO_PULSE_RADIUS));
  }

  // ---- Per-job skill points: separate pools, locked rank-0 skills, 40-point tabs, legacy migration
  {
    const sum = values => values.reduce((total, value) => total + value, 0);
    const { tierSpBudget, totalSpForLevel, normalizeSkillTree, MAX_TIER_SP, JOB_TIER_LEVELS } = progression;
    assert.equal(JOB_TIER_LEVELS[1], items.SECOND_JOB_LEVEL);
    assert.equal(JOB_TIER_LEVELS[2], items.THIRD_JOB_LEVEL);
    assert.equal(MAX_TIER_SP, 40);
    // Earning rule: SP fills the job tabs in order, 40 each; the rest is banked for the reserved 4th job.
    for (const [level, pools] of [[1, [1, 0, 0, 0]], [14, [40, 0, 0, 0]], [15, [40, 3, 0, 0]], [28, [40, 40, 2, 0]],
      [30, [40, 40, 8, 0]], [41, [40, 40, 40, 1]], [90, [40, 40, 40, 148]]]) {
      assert.deepEqual(tierSpBudget(level), pools, 'SP pools at Lv.' + level);
    }
    for (let level = 1; level <= 100; level++) {
      assert.equal(sum(tierSpBudget(level)), totalSpForLevel(level), 'no SP lost at Lv.' + level);
      if (level >= items.SECOND_JOB_LEVEL) assert.equal(tierSpBudget(level)[0], 40, '1st job tab full by Lv.14');
      if (level >= 28) assert.equal(tierSpBudget(level)[1], 40, '2nd job tab full by Lv.28');
      if (level >= 41) assert.equal(tierSpBudget(level)[2], 40, '3rd job tab full by Lv.41');
    }

    // A new hero starts with the Lv.1 SP already in the basic attack and can fight at once.
    w.resetForClass('Warrior');
    assert.deepEqual(w.player.skillRanks, [[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    assert.deepEqual(w.player.tierSp, [0, 0, 0, 0]);
    assert.equal(w.player.jobTier, 1);
    const { p: hero, target } = arena('Warrior', { level: 1, tier: 1 });
    hero.skillRanks = [[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    assert(player.isSkillUnlocked(hero, 0), 'the basic attack works at Lv.1');
    const swing = [...press(0, target), ...run(0.6)];
    assert(hitsOn(swing, target).length >= 1, 'a Lv.1 hero hits with the basic attack');

    // Levelling fills the 1st job pool, then opens the 2nd job's own pool at Lv.15 without switching tiers.
    const levelEvents = [];
    while (hero.level < 15) player.grantPlayerXp(hero, hero.xpToNext - hero.xp, levelEvents);
    assert.deepEqual(hero.tierSp, [39, 3, 0, 0]);
    assert.equal(hero.jobTier, 1, 'the 2nd tier waits until its basic attack is learned');
    assert(levelEvents.some(e => e.type === 'toast' && e.text.includes('2nd Job')));
    // Slot 1 is open but locked until a point goes in.
    assert(!player.isSkillUnlocked(hero, 1));
    hero.skillCooldowns = [0, 0, 0, 0];
    const lockedEvents = run(0.05, { ...idle, skillSlotPressed: 1 });
    assert.notEqual(hero.lastSkillSlot, 1, 'a locked skill does not cast');
    assert(lockedEvents.some(e => e.type === 'toast' && e.text.includes('Put a skill point in')));
    assert(player.upgradeSkillLevel(hero, 1, 1, [], 1));
    assert(player.isSkillUnlocked(hero, 1), 'one point unlocks the skill');
    // Points come only from that tier's pool, and a tab tops out at 4 × 10 = 40.
    assert.equal(player.upgradeSkillLevel(hero, 1, 0, [], 99), true);
    assert.equal(hero.skillRanks[0][0], 10);
    for (const slot of [1, 2, 3]) player.upgradeSkillLevel(hero, 1, slot, [], 99);
    assert.deepEqual(hero.skillRanks[0], [10, 10, 10, 10]);
    assert.equal(hero.tierSp[0], 39 - 39, 'the 1st job pool is spent exactly on its 40-point tab');
    assert.equal(player.upgradeSkillLevel(hero, 1, 0, [], 1), false, 'a full tab takes no more points');
    assert.equal(hero.tierSp[1], 3, '1st job spending never touches the 2nd job pool');
    assert.equal(player.upgradeSkillLevel(hero, 3, 0, [], 1), false, '3rd job skills wait for Lv.35');
    assert.equal(player.setPlayerJobTier(hero, 2, []), false);
    assert(player.upgradeSkillLevel(hero, 2, 0, [], 1));
    assert.equal(player.setPlayerJobTier(hero, 2, []), true);
    assert(player.isSkillUnlocked(hero, 0) && !player.isSkillUnlocked(hero, 1), 'the 2nd tier keeps its own locks');
    // Damage and cooldown follow the skill's own tier rank.
    const t1 = items.CLASS_SKILLS.Warrior[0], t2 = items.CLASS_SKILLS_TIER2.Warrior[0];
    assert.equal(player.skillRankOf(hero, t1), 10);
    assert.equal(player.skillRankOf(hero, t2), 1);
    // Save round trip keeps per-tier ranks and pools.
    const saved = JSON.parse(JSON.stringify(w.exportSavePayload()));
    assert.deepEqual(saved.skillRanks, hero.skillRanks);
    assert.deepEqual(saved.tierSp, hero.tierSp);
    assert.equal(saved.sp, sum(hero.tierSp));
    w.applySavePayload(saved);
    assert.deepEqual(w.player.skillRanks, saved.skillRanks);
    assert.deepEqual(w.player.tierSp, saved.tierSp);
    assert.equal(w.player.jobTier, 2);

    // Legacy saves: one shared rank list and one SP pool. Every point is refunded by level and the old ranks are
    // re-applied to every unlocked tier, so existing heroes keep their skills usable.
    const legacy = (className, level, skillLevels, sp) => {
      const out = { ...saved, className, level, skillLevels, sp };
      delete out.skillRanks; delete out.tierSp;
      return out;
    };
    w.applySavePayload(legacy('Warrior', 90, [10, 10, 10, 10], 232));
    assert.deepEqual(w.player.skillRanks, [[10, 10, 10, 10], [10, 10, 10, 10], [10, 10, 10, 10], [0, 0, 0, 0]]);
    assert.deepEqual(w.player.tierSp, [0, 0, 0, 148]);
    assert.equal(w.player.jobTier, 3);
    assert(!('skillLevels' in w.player) && !('sp' in w.player));
    for (const [className, level] of [['Mage', 100], ['Archer', 80], ['Warrior', 15], ['Archer', 5], ['Mage', 1]]) {
      for (const ranks of [[10, 10, 10, 10], [1, 1, 1, 1], [7, 2, 10, 4]]) {
        const tree = normalizeSkillTree({ level, skillLevels: ranks, sp: 0 });
        assert.equal(sum(tree.tierSp) + sum(tree.skillRanks.flat()), totalSpForLevel(level), className + ' keeps every point');
        assert.deepEqual(normalizeSkillTree({ level, ...tree }), tree, 'migration is idempotent');
        for (let tier = 1; tier <= 3; tier++) for (let slot = 0; slot < 4; slot++) {
          const open = progression.canRankSkill(level, tier, slot);
          const rank = tree.skillRanks[tier - 1][slot];
          if (!open) assert.equal(rank, 0);
          else if (tierSpBudget(level)[tier - 1] >= 4) assert(rank >= 1, `${className} Lv.${level} tier ${tier} slot ${slot} stays usable`);
          if (open && level >= 41) assert.equal(rank, ranks[slot], 'high-level heroes keep their exact ranks');
        }
        assert(tree.skillRanks[0][0] >= 1, 'the basic attack stays learned');
      }
    }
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
      // Twin Wing Scissor charges for WING_CHARGE_TIME before it strikes.
      const t2 = castDamage(cls, 2, slot, 0.8), t3 = castDamage(cls, 3, slot, 0.9 + (cls === 'Warrior' && slot === 3 ? items.WING_CHARGE_TIME : 0));
      assert.equal(t2.hits, t2Hits, `${cls} tier 2 slot ${slot} hits`);
      assert.equal(t3.hits, t3Hits, `${cls} tier 3 slot ${slot} hits`);
      const ratio = player.getSkillDamagePercent(items.CLASS_SKILLS_TIER3[cls][slot], 1) / player.getSkillDamagePercent(items.CLASS_SKILLS_TIER2[cls][slot], 1);
      assert(Math.abs(t3.total - ratio * t2.total) <= t3Hits + Math.ceil(ratio * t2Hits), `${cls} slot ${slot}: ${t3.total} vs ${ratio.toFixed(2)} x ${t2.total}`);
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

  // ---- Tidal Surge shape: the hit test and the drawn wave are the same wedge (src/sim/tidalWave.ts)
  {
    // The VFX: every vertex of the wall and its foam crest, every frame, lies inside the hit area, and at the end of
    // its travel the wall's front edge sits exactly on the hit area's far edge.
    const scene = new THREE.Scene();
    const vfx = new SkillVfx(scene, () => {}, () => {});
    const ev = { type: 'tidal_wave', x: 120, y: 4, z: 60, angle: 0.7, reach: items.TIDAL_REACH };
    const viewer = { className: 'Archer', jobTier: 1, beamTimer: 0, dead: false, pendingStrike: null, lastSkillSlot: 0, attackAnimTimer: 0 };
    vfx.handle(ev);
    const c = Math.cos(ev.angle), s = Math.sin(ev.angle);
    const v = new THREE.Vector3();
    let frames = 0, minAlong = Infinity, finalFront = 0, finalSide = 0;
    // Frame 0 is the wave as spawned; each later frame follows one 60 Hz update.
    for (let f = 0; f < 60; f++) {
      if (f > 0) vfx.update(viewer, [], [], 1 / 60, f / 60);
      const meshes = scene.children.filter(o => o.name === 'tidal_wave');
      if (!meshes.length) break;
      frames++;
      let front = -Infinity, side = 0;
      for (const mesh of meshes) {
        mesh.updateMatrixWorld(true);
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
          const dx = v.x - ev.x, dz = v.z - ev.z;
          assert(tidal.inTidalWave(dx, dz, ev.angle, 1e-6), `wave vertex outside the hit area at frame ${f}: ${dx.toFixed(3)}, ${dz.toFixed(3)}`);
          const along = dx * c + dz * s;
          const lateral = Math.abs(dz * c - dx * s);
          minAlong = Math.min(minAlong, along);
          if (along > front + 1e-9) {
            front = along;
            side = lateral;
          } else if (along > front - 1e-9) side = Math.max(side, lateral);
        }
      }
      finalFront = front;
      finalSide = side;
      if (f / 60 >= items.TIDAL_WAVE_TIME) break;
    }
    assert(frames > 10, 'the wave is drawn for ' + frames + ' frames');
    assert(Math.abs(minAlong) < 1e-6, 'the wave starts at the caster: ' + minAlong);
    assert(Math.abs(finalFront - items.TIDAL_REACH) < 1e-6, 'the wave front ends at the reach: ' + finalFront);
    assert(Math.abs(finalSide - tidal.tidalHalfWidth(items.TIDAL_REACH)) < 1e-6, 'front corners sit on the hit edge: ' + finalSide);
    // Bigger: the new wave contains the old hit cone (7 m, 42° half-arc) and the old drawn wall (0.6 + 0.75 m per metre).
    for (let r = 0.5; r <= 7; r += 0.25) {
      for (let a = -42; a <= 42; a += 3) {
        const t = (a * Math.PI) / 180;
        assert(tidal.inTidalWave(r * Math.cos(t), r * Math.sin(t), 0), `old cone point r=${r} a=${a} is inside`);
      }
    }
    for (let d = 0.6; d <= 7; d += 0.2) {
      for (const sd of [-1, 1]) assert(tidal.inTidalWave(d, sd * (0.6 + 0.75 * d), 0), `old wall corner at ${d.toFixed(1)} m is inside`);
    }
    assert(items.TIDAL_REACH > 7);

    // The sim: monsters just inside the wave's far corners are hit; just outside (and behind the hero), untouched.
    const { p, target } = arena('Mage');
    const angle = 0;
    const along = items.TIDAL_REACH - 0.4;
    const hw = tidal.tidalHalfWidth(along);
    const pad = target.radius * 0.6;
    const at = (a, sd) => ({ x: p.x + a * Math.cos(angle) - sd * Math.sin(angle), z: p.z + a * Math.sin(angle) + sd * Math.cos(angle) });
    const placed = extras(target, [at(along, hw - 0.05), at(along, -(hw - 0.05)), at(along, hw + pad + 0.15),
      at(along, -(hw + pad + 0.15)), at(-pad - 0.25, 0)]);
    for (const m of placed) m.radius = target.radius;
    target.alive = false;
    target.respawnTimer = 1e9;
    const [inL, inR, outL, outR, behind] = placed;
    const events = [...press(1, at(5, 0)), ...run(0.3)];
    for (const m of [inL, inR]) assert.equal(hitsOn(events, m).length, 1, 'inside the far corner is hit');
    for (const m of [outL, outR, behind]) assert.equal(hitsOn(events, m).length, 0, 'outside the wave is not hit');
    const wave = events.find(e => e.type === 'tidal_wave');
    assert(wave && wave.reach === items.TIDAL_REACH, 'the wave event carries the reach');
  }

  // ---- Rime Spirit: one ice centurion, javelins, kill credit, 12 s lifetime
  {
    const { p, target } = arena('Mage');
    press(2, target);
    run(0.3);
    assert.equal(w.summons.length, 1);
    press(2, target);
    assert.equal(w.summons.length, 1, 'one spirit at a time');
    const before = target.hp;
    let sawJavelin = false, faced = false;
    for (let i = 0; i < 120; i++) {
      tick();
      const s = w.summons[0];
      sawJavelin ||= w.projectiles.some(pr => pr.style === 'ice_javelin' && pr.fromPlayer);
      if (s.sinceThrow === 0) {
        const d = s.aimAngle - Math.atan2(target.z - s.z, target.x - s.x);
        faced = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.2;
      }
    }
    assert(target.hp < before, 'the spirit attacks nearby monsters');
    assert(sawJavelin, 'it throws ice javelins');
    assert(faced, 'it faces its target when it thrusts');
    const kills = p.totalKills;
    target.hp = 1;
    run(3);
    assert.equal(p.totalKills, kills + 1, 'spirit kills credit the hero');
    run(items.ICE_SPIRIT_LIFETIME);
    assert.equal(w.summons.length, 0, 'the spirit expires');
  }

  // ---- Ricochet Comet Arrow: homes in, strikes 1 + RICOCHET_BOUNCES fresh enemies once each at the full cast value
  {
    assert.equal(items.RICOCHET_BOUNCES, 5);
    const realRandom = Math.random;
    Math.random = () => 0.5;
    try {
      const { p, target } = arena('Archer');
      p.critChance = 0;
      extras(target, Array.from({ length: 6 }, (_, i) => ({ x: target.x + 1.6 * (i + 1), z: target.z + (i % 2 ? 1 : -1) })));
      const events = [...press(3, target)];
      let maxTurn = 0, prevHeading = null, prevBounces = null, flights = 0;
      for (let i = 0; i < 300; i++) {
        events.push(...tick());
        const arrow = w.projectiles.find(pr => pr.style === 'comet_arrow');
        if (!arrow) {
          if (flights) break; // spent
          continue; // still drawing the bow
        }
        flights++;
        const heading = Math.atan2(arrow.vz, arrow.vx);
        if (prevHeading !== null && arrow.bounces === prevBounces) {
          maxTurn = Math.max(maxTurn, Math.abs(Math.atan2(Math.sin(heading - prevHeading), Math.cos(heading - prevHeading))));
        }
        prevHeading = heading;
        prevBounces = arrow.bounces;
      }
      assert(flights > 10, 'the arrow flies for ' + flights + ' ticks');
      assert.equal(w.projectiles.filter(pr => pr.style === 'comet_arrow').length, 0, 'the arrow is spent');
      const hits = events.filter(e => e.type === 'mob_hit');
      const struck = new Set(hits.map(e => e.mobId));
      assert.equal(struck.size, 1 + items.RICOCHET_BOUNCES, 'ricochets reached ' + struck.size + ' of 7 enemies');
      assert.equal(hits.length, struck.size, 'each enemy is struck once');
      assert(hits.every(e => e.damage === hits[0].damage), 'every ricochet carries the full cast value');
      // Per target, one comet hit scales by the tier-3 percentage vs a tier-2 Celestial Barrage cast (4 hit lines).
      const t2 = player.getScaledSkillDamage(items.CLASS_SKILLS_TIER2.Archer[3], p);
      const t3 = player.getScaledSkillDamage(items.CLASS_SKILLS_TIER3.Archer[3], p);
      const ratio = player.getSkillDamagePercent(items.CLASS_SKILLS_TIER3.Archer[3], 1) / player.getSkillDamagePercent(items.CLASS_SKILLS_TIER2.Archer[3], 1);
      assert(Math.abs(t3.min - ratio * 4 * t2.min) <= 6 && Math.abs(t3.max - ratio * 4 * t2.max) <= 6, 'comet hit scales with tier-3 %');
      // Steering, not snapping: between bounces the heading turns at most (rate + accel x leg) per tick.
      const turnCap = (items.RICOCHET_TURN_RATE + items.RICOCHET_TURN_ACCEL * items.RICOCHET_LEG_TIME) / 60;
      assert(maxTurn > 0.01 && maxTurn <= turnCap + 1e-9, 'max turn per tick ' + maxTurn.toFixed(3));
    } finally {
      Math.random = realRandom;
    }

    // An enemy behind the arrow after its first hit: it turns around and still strikes it.
    {
      const { target } = arena('Archer');
      const [back] = extras(target, [{ x: target.x - 1.4, z: target.z + 1.8 }]);
      const events = [...press(3, target), ...run(2.5)];
      assert.equal(hitsOn(events, target).length, 1);
      assert.equal(hitsOn(events, back).length, 1, 'the arrow turns back to an enemy behind it');
    }
    // A lone enemy takes exactly one hit.
    {
      const { target } = arena('Archer');
      const events = [...press(3, target), ...run(2)];
      assert.equal(hitsOn(events, target).length, 1, 'a lone target is struck once');
      assert.equal(w.projectiles.filter(pr => pr.style === 'comet_arrow').length, 0);
    }
  }

  // ---- Aether Beam: damage the moment it touches, pulses at twice the cast rate; drains MP; Astral Lance fallback
  {
    // Lit but aimed away, then swung onto the monster: it is hit on that very tick.
    const { p, target } = arena('Mage');
    const away = { ...idle, skillSlotPressed: 0, aimWorld: { x: p.x, z: p.z - 6 } };
    const awayEvents = run(0.5, away);
    assert(p.beamTimer > 0, 'beam lit');
    assert.equal(hitsOn(awayEvents, target).length, 0, 'nothing in the beam yet');
    const onto = { ...idle, skillSlotPressed: 0, aimWorld: { x: target.x, z: target.z } };
    const touch = tick(onto);
    assert.equal(hitsOn(touch, target).length, 2, 'both hit lines land the tick the beam touches');
    // Pulse cadence: once per half of the slot's effective cast cooldown (twice the old one pulse per cast).
    const pulseTicks = [0];
    for (let i = 1; i <= 150; i++) if (hitsOn(tick(onto), target).length) pulseTicks.push(i);
    const beam = items.CLASS_SKILLS_TIER3.Mage[0];
    const castTicks = Math.ceil(player.getEffectiveSkillCooldown(beam, player.skillRankOf(p, beam), p.stats.cdr) * 60 - 1e-9);
    const gaps = pulseTicks.slice(1).map((t, i) => t - pulseTicks[i]);
    assert(gaps.length >= 5 && gaps.every(g => g === gaps[0]), 'steady pulses: ' + gaps.join(','));
    assert(Math.abs(castTicks / gaps[0] - items.AETHER_BEAM_PULSE_SPEEDUP) <= 0.05,
      `pulse every ${gaps[0]} ticks vs one cast every ${castTicks} ticks`);
    // Release for a second, press again: the beam hits on the first tick it is lit.
    run(1);
    assert.equal(p.beamTimer, 0);
    assert.equal(hitsOn(tick(onto), target).length, 2, 'a re-pressed beam hits at once');
    run(0.3);
  }
  {
    const { p, target } = arena('Mage');
    p.maxMp = 400;
    p.mp = 100;
    const held = { ...idle, skillSlotPressed: 0, aimWorld: { x: target.x, z: target.z } };
    const events = run(2, held);
    assert(p.beamTimer > 0, 'beam lit while held');
    // 6 MP/s for 2 s, less 1 MP/s passive regen.
    assert(p.mp <= 100 - 8 && p.mp >= 100 - 13, 'beam drained ' + (100 - p.mp) + ' MP in 2 s');
    assert(hitsOn(events, target).length >= 10, 'beam pulses hit');
    run(0.3);
    assert.equal(p.beamTimer, 0, 'beam goes dark on release');
    assert.equal(hitsOn(run(1), target).length, 0, 'a dark beam deals no damage');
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

  // ---- Inferno Pulse: centred on the hero at cast time, radius 25% bigger, hits inside and not outside
  {
    const { p, target } = arena('Mage');
    target.alive = false;
    target.respawnTimer = 1e9;
    // Cast while walking: the pulse is centred where the hero stood on the cast tick.
    const walk = { ...idle, moveX: 1, moveZ: 0 };
    run(0.3, walk);
    const r = items.INFERNO_PULSE_RADIUS;
    const pad = target.radius * 0.35;
    const spots = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      spots.push({ x: p.x + dx * (r - 0.3), z: p.z + dz * (r - 0.3) }, { x: p.x + dx * (r + pad + 0.35), z: p.z + dz * (r + pad + 0.35) });
    }
    const ms = extras(target, spots);
    for (const m of ms) m.radius = target.radius;
    const castEvents = tick({ ...walk, skillSlotPressed: 3, aimWorld: { x: p.x + 3, z: p.z } });
    const castX = p.x, castZ = p.z;
    const events = [...castEvents, ...run(0.2, walk)];
    const pulse = events.find(e => e.type === 'inferno_pulse');
    assert(pulse, 'inferno pulse fired');
    assert(Math.abs(pulse.x - castX) < 1e-9 && Math.abs(pulse.z - castZ) < 1e-9, 'pulse centred on the cast point');
    assert.equal(pulse.radius, r);
    ms.forEach((m, i) => assert.equal(hitsOn(events, m).length, i % 2 ? 0 : 4, (i % 2 ? 'outside' : 'inside') + ' the pulse #' + i));
  }

  {
    const { p, target } = arena('Mage');
    press(3,target);run(.22);
    const field = p.inferno;
    assert(field && field.age < 1);
    // Step just the hero to hold the test enemy stationary while checking entry and exit.
    const burn=(n)=>{const ev=[];for(let i=0;i<n;i++)player.stepPlayer(p,idle,w.map,[target],[],[],1/60,ev);return hitsOn(ev,target).length;};
    Object.assign(target,{x:field.x+1,z:field.z,y:field.y});
    assert.equal(burn(60),1);
    target.x=field.x+field.radius+2;
    assert.equal(burn(60),0);
    target.x=field.x+2;
    assert.equal(burn(180),3);
    assert.equal(p.inferno,undefined);
    assert.equal(burn(60),0);
  }

  // ---- Twin Wing Scissor: charges 1.4 s, then one symmetric shear over a 25% bigger cone
  {
    assert.equal(items.WING_CHARGE_TIME, 1.4);
    assert(Math.abs(items.WING_SCISSOR_REACH - 5.95 * 1.15 * 1.2 * 1.25) < 1e-3);
    assert(Math.abs(items.WING_SCISSOR_HALF_ARC_DEG - 68 * 1.15 * 1.2 * 1.25) < 0.01);
    const { p, target } = arena('Warrior');
    const early = [...press(3, target), ...run(items.WING_CHARGE_TIME - 0.1)];
    assert.equal(hitsOn(early, target).length, 0, 'no hits while charging');
    const strike = run(0.3);
    assert.equal(hitsOn(strike, target).length, 7, 'seven hits once the charge completes');
    const ev = strike.find(e => e.type === 'scissor_slash');
    assert(ev && ev.reach === items.WING_SCISSOR_REACH && Math.abs(ev.x - p.x) < 1e-9);
    assert.equal(strike.filter(e => e.type === 'flaming_slash').length, 0, 'no lopsided extra slash arcs');
  }

  // ---- Twin Wing Scissor follows the live cursor while charging and strikes where the cursor is on release
  {
    const { p, target } = arena('Warrior');
    // One monster 3 m east (the cast aim), one 3 m west: 180 degrees apart, so each is far outside the other's ±117° cone.
    Object.assign(target, { x: p.x + 3, z: p.z });
    const [west] = extras(target, [{ x: p.x - 3, z: p.z }]);
    west.radius = target.radius;
    const eastAim = { x: p.x + 3, z: p.z }, westAim = { x: p.x - 3, z: p.z };
    // Cast at the east monster and keep the cursor there for half the charge...
    const events = [...press(3, eastAim), ...run(0.5, { ...idle, aimWorld: eastAim })];
    assert(Math.abs(p.lastAttackAngle) < 1e-9 && p.pendingStrike, 'charging toward the cast aim');
    const castFacing = p.facing;
    // ...then swing the cursor (no skill press) behind the hero: the charge, the hero and the strike all follow it.
    events.push(...run(0.3, { ...idle, aimWorld: westAim }));
    assert(Math.abs(Math.abs(p.lastAttackAngle) - Math.PI) < 1e-9 && p.pendingStrike, 'the charge tracks the cursor');
    assert(p.facing !== castFacing && Math.abs(Math.abs(p.facingAngle) - Math.PI) < 1e-9, 'the hero turns with the cursor');
    events.push(...run(items.WING_CHARGE_TIME - 0.8 + 0.3, { ...idle, aimWorld: westAim }));
    const ev = events.find(e => e.type === 'scissor_slash');
    assert(ev && Math.abs(Math.abs(ev.angle) - Math.PI) < 1e-9, 'the shear goes where the cursor is at release: ' + ev?.angle);
    assert.equal(hitsOn(events, west).length, 7, 'the monster under the new aim takes all seven hits');
    assert.equal(hitsOn(events, target).length, 0, 'the monster at the old aim is left alone');

    // Without a cursor (keyboard only) the charge keeps the hero's facing.
    const kb = arena('Warrior');
    Object.assign(kb.target, { x: kb.p.x + 3, z: kb.p.z });
    kb.p.facingAngle = Math.PI;
    const kbEvents = [...press(3), ...run(items.WING_CHARGE_TIME + 0.3)];
    assert.equal(hitsOn(kbEvents, kb.target).length, 0, 'facing west, the east monster is outside the cone');
    const kb2 = arena('Warrior');
    Object.assign(kb2.target, { x: kb2.p.x + 3, z: kb2.p.z });
    kb2.p.facingAngle = 0;
    const kb2Events = [...press(3), ...run(items.WING_CHARGE_TIME + 0.3)];
    assert.equal(hitsOn(kb2Events, kb2.target).length, 7, 'facing east, the keyboard strike hits the east monster');
  }

  // ---- VFX geometry: the wing swords are exact mirror images, the shear sweeps the hit cone, the fire pulse is centred
  {
    const scene = new THREE.Scene();
    const vfx = new SkillVfx(scene, () => {}, () => {});
    const worldVerts = (root) => {
      const out = [];
      const v = new THREE.Vector3();
      root.updateMatrixWorld(true);
      root.traverse(o => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) out.push(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone());
      });
      return out;
    };
    const assertMirrored = (ox, oz, angle, label) => {
      const water = scene.getObjectByName('wing_sword_water'), flame = scene.getObjectByName('wing_sword_flame');
      assert(water && flame && water.parent.visible, label + ': swords drawn');
      const c = Math.cos(angle), s = Math.sin(angle);
      const fv = worldVerts(flame);
      const wv = worldVerts(water);
      assert.equal(fv.length, wv.length);
      for (const p of wv) {
        const dx = p.x - ox, dz = p.z - oz;
        const along = dx * c + dz * s, side = dz * c - dx * s;
        const mx = ox + along * c + side * s, mz = oz + along * s - side * c; // reflected across the attack line
        assert(fv.some(q => Math.abs(q.x - mx) < 1e-6 && Math.abs(q.y - p.y) < 1e-6 && Math.abs(q.z - mz) < 1e-6),
          label + ': every water-sword vertex has a mirrored flame-sword vertex');
      }
    };
    const warrior = { className: 'Warrior', jobTier: 3, lastSkillSlot: 3, attackAnimTimer: 1, dead: false, beamTimer: 0,
      x: 50, y: 3, z: 40, lastAttackAngle: 0.9, pendingStrike: { min: 1, max: 2, delay: 0.5, tier: 3 } };
    vfx.update(warrior, [], [], 1 / 60, 0);
    assertMirrored(warrior.x, warrior.z, warrior.lastAttackAngle, 'charging');

    // The charge orbit: one full turn, the swords mirrored about the (wandering) aim at every step, trails behind them,
    // ending on the strike's start positions at the cone edges.
    const halfArcRad = (items.WING_SCISSOR_HALF_ARC_DEG * Math.PI) / 180;
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const flameDir = (aim) => {
      const flame = scene.getObjectByName('wing_sword_flame');
      scene.updateMatrixWorld(true);
      const d = new THREE.Vector3(1, 0, 0).transformDirection(flame.matrixWorld);
      return wrap(Math.atan2(d.z, d.x) - aim);
    };
    const waterTrail = scene.getObjectByName('wing_trail_water'), flameTrail = scene.getObjectByName('wing_trail_flame');
    assert(waterTrail && flameTrail && waterTrail.parent === scene && flameTrail.parent === scene, 'trails live in world space');
    const trailArrays = [waterTrail, flameTrail].map(t => [t.geometry.attributes.position.array, t.geometry.attributes.color.array]);
    const charger = { ...warrior, x: 60, z: 44, pendingStrike: { ...warrior.pendingStrike } };
    let turned = 0, prevDir = null;
    const steps = 84;
    for (let f = 0; f <= steps; f++) {
      charger.pendingStrike.delay = items.WING_CHARGE_TIME * (1 - f / steps);
      charger.lastAttackAngle = 0.9 + 0.5 * Math.sin(f / 10); // the aim follows a wandering cursor
      vfx.update(charger, [], [], items.WING_CHARGE_TIME / steps, f / 60);
      const group = scene.getObjectByName('wing_sword_water').parent;
      assert(Math.abs(group.rotation.y + charger.lastAttackAngle) < 1e-12, 'the swords orbit around the live aim');
      if (f % 12 === 0 || f === steps) assertMirrored(charger.x, charger.z, charger.lastAttackAngle, 'orbit frame ' + f);
      const dir = flameDir(charger.lastAttackAngle);
      if (prevDir !== null) turned += wrap(dir - prevDir);
      prevDir = dir;
    }
    assert(Math.abs(Math.abs(turned) - 2 * Math.PI) < 0.02, 'one full turn round the hero: ' + turned.toFixed(3));
    assert(Math.abs(prevDir - halfArcRad) < 1e-6, 'the orbit ends where the shear starts: ' + prevDir.toFixed(3));
    for (const [trail, isWater] of [[waterTrail, true], [flameTrail, false]]) {
      assert(trail.visible && trail.geometry.drawRange.count >= 30, 'a lingering ribbon behind each sword');
      assert.equal(trail.material.blending, THREE.AdditiveBlending);
      const c = trail.geometry.attributes.color;
      const [r, b] = [c.getX(1), c.getZ(1)];
      assert(isWater ? b > r * 10 : r > b * 10, (isWater ? 'blue' : 'red') + ' trail');
    }
    {
      // The newest ribbon edge is the flame sword's tip; additive red + blue reads purple (blue > red > green).
      const flameTip = new THREE.Vector3().fromBufferAttribute(flameTrail.geometry.attributes.position, 1);
      let far = 0;
      scene.traverse(o => { if (o.name === 'sword_tip' && o.parent.name === 'wing_sword_flame') for (const v of worldVerts(o)) far = Math.max(far, v.distanceTo(new THREE.Vector3(charger.x, v.y, charger.z))); });
      assert(Math.abs(Math.hypot(flameTip.x - charger.x, flameTip.z - charger.z) - far) < 0.06, 'the trail follows the blade tip');
      const wc = waterTrail.geometry.attributes.color, fc = flameTrail.geometry.attributes.color;
      const mix = [wc.getX(1) + fc.getX(1), wc.getY(1) + fc.getY(1), wc.getZ(1) + fc.getZ(1)];
      assert(mix[2] >= mix[0] && mix[0] > mix[1] * 4, 'overlapping trails add up to purple: ' + mix.map(v => v.toFixed(2)));
    }
    // The ribbons fade away once the swords are gone, in under 0.4 s, and never reallocate their buffers.
    const restHero = { ...charger, attackAnimTimer: 0, pendingStrike: null };
    for (let f = 0; f < 24; f++) vfx.update(restHero, [], [], 1 / 60, f / 60);
    assert(!waterTrail.visible && !flameTrail.visible && waterTrail.geometry.drawRange.count === 0, 'trails faded out');
    [waterTrail, flameTrail].forEach((t, i) => assert(t.geometry.attributes.position.array === trailArrays[i][0] &&
      t.geometry.attributes.color.array === trailArrays[i][1], 'trail buffers are updated in place'));

    const ev = { type: 'scissor_slash', x: 50, y: 3.7, z: 40, angle: 0.9, reach: items.WING_SCISSOR_REACH };
    vfx.handle(ev);
    const idleHero = { ...warrior, attackAnimTimer: 0, pendingStrike: null };
    const tipAngle = () => {
      const tips = [];
      scene.traverse(o => { if (o.name === 'sword_tip') tips.push(o); });
      let best = { d: 0, a: 0 };
      for (const tip of tips) {
        for (const v of worldVerts(tip)) {
          const dx = v.x - ev.x, dz = v.z - ev.z, d = Math.hypot(dx, dz);
          if (d > best.d) best = { d, a: Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - ev.angle), Math.cos(Math.atan2(dz, dx) - ev.angle))) };
        }
      }
      return best;
    };
    vfx.update(idleHero, [], [], 1e-6, 0);
    const start = tipAngle();
    const halfArc = (items.WING_SCISSOR_HALF_ARC_DEG * Math.PI) / 180;
    assert(Math.abs(start.a - halfArc) < 0.02, `the shear starts at the cone edge: ${start.a.toFixed(3)} vs ${halfArc.toFixed(3)}`);
    assert(Math.abs(start.d - items.WING_SCISSOR_REACH) < 0.06, `sword tips trace the reach: ${start.d.toFixed(3)}`);
    const waterArc = scene.getObjectByName('wing_arc_water'), flameArc = scene.getObjectByName('wing_arc_flame');
    const crossArc = scene.getObjectByName('wing_arc_cross');
    assert(waterArc.parent.visible && !crossArc.visible, 'slash arcs drawn, the purple crossing not yet');
    let lastShown = -1;
    for (let f = 0; f < 12; f++) {
      vfx.update(idleHero, [], [], 1 / 60, f / 60);
      assertMirrored(ev.x, ev.z, ev.angle, 'shearing frame ' + f);
      const shown = flameArc.geometry.drawRange.count;
      assert(shown >= lastShown, 'the crescents grow behind the sweeping tips');
      lastShown = shown;
    }
    {
      // Crescents: blue and red, exact mirrors across the attack line, outer edge on the reach; purple where they meet.
      const g = flameArc.parent;
      assert(Math.abs(g.rotation.y + ev.angle) < 1e-12 && g.scale.x === ev.reach && g.position.x === ev.x && g.position.z === ev.z);
      assert(waterArc.geometry === flameArc.geometry && waterArc.scale.z === -1 && flameArc.scale.z === 1, 'mirrored crescents');
      assert(lastShown === flameArc.geometry.index.count, 'the full crescent once the blades have crossed');
      const wc = waterArc.material.color, fc = flameArc.material.color, pc = crossArc.material.color;
      assert(wc.b > wc.r * 10 && fc.r > fc.b * 10, 'a blue arc and a red arc');
      assert(crossArc.visible && pc.b > pc.r && pc.r > pc.g * 4, 'a purple crescent flashes where the swords cross');
      assert(scene.getObjectByName('wing_cross_cut').visible);
      assert(waterTrail.visible && flameTrail.visible, 'the strike leaves trails too');
    }

    const pulse = { type: 'inferno_pulse', x: 70, y: 2, z: 30, radius: items.INFERNO_PULSE_RADIUS };
    vfx.handle(pulse);
    let maxScale = 0, seen = 0;
    for (let f = 0; f < 60; f++) {
      const meshes = scene.children.filter(o => o.name === 'inferno_pulse');
      for (const m of meshes) {
        seen++;
        assert(m.position.x === pulse.x && m.position.z === pulse.z, 'fire pulse VFX centred on the cast point');
        maxScale = Math.max(maxScale, m.scale.x);
        assert(m.scale.x <= pulse.radius + 1e-9 && m.scale.x === m.scale.z, 'never larger than the hit circle');
      }
      vfx.update(idleHero, [], [], 1 / 60, f / 60);
    }
    assert(seen > 0 && Math.abs(maxScale - pulse.radius) < 1e-6, 'the outer rim reaches the hit radius: ' + maxScale);
    assert(!flameArc.parent.visible && !waterTrail.visible && !flameTrail.visible, 'the scissor afterimages are gone after the strike');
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

  // ---- Skyfall Arrow Ring: leaps 3x higher, hovers, rains SKYFALL_WAVES waves over 2.4 s, glides down safely
  {
    const flight = (jumpHeld) => {
      const { p, target } = arena('Archer');
      run(0.3);
      const y0 = p.y;
      const aim = { x: target.x + 1, z: target.z };
      const events = [...press(2, aim)];
      const hold = { ...idle, jumpHeld };
      let peak = 0, air = 0;
      const waveTicks = [];
      for (let i = 0; i < 300; i++) {
        const ev = tick(hold);
        events.push(...ev);
        if (ev.some(e => e.type === 'arrow_ring')) waveTicks.push(i);
        peak = Math.max(peak, p.y - y0);
        if (!p.grounded) air += 1 / 60;
      }
      return { p, target, aim, events, peak, air, waveTicks };
    };
    const held = flight(true);
    const { p, target, aim, events, peak, air, waveTicks } = flight(false);
    // The old leap peaked ~0.71 m above the ground.
    assert(peak > 0.71 * 2.8 && peak < 0.71 * 3.3, 'peak ' + peak.toFixed(2) + ' m');
    assert(Math.abs(held.peak - peak) < 0.05, 'the peak does not depend on holding jump');
    assert(air > 1.5 && air < 2.6, 'airborne ' + air.toFixed(2) + ' s');
    assert.equal(waveTicks.length, items.SKYFALL_WAVES);
    const span = (waveTicks.at(-1) - waveTicks[0]) / 60;
    assert(Math.abs(span - (items.SKYFALL_WAVES - 1) * items.SKYFALL_WAVE_INTERVAL) < 0.05, 'waves span ' + span.toFixed(2) + ' s');
    const rings = events.filter(e => e.type === 'arrow_ring');
    assert(rings.every(ring => Math.hypot(ring.x - aim.x, ring.z - aim.z) < 0.01), 'every wave lands on the cursor');
    assert.equal(hitsOn(events, target).length, items.SKYFALL_WAVES, 'one hit per wave');
    assert.equal(items.CLASS_SKILLS_TIER3.Archer[2].hitLines, items.SKYFALL_WAVES);
    const landing = events.filter(e => e.type === 'landed');
    assert(landing.length >= 1 && landing.every(e => e.impactSpeed <= items.SKYFALL_GLIDE_SPEED + 0.01), 'gentle landing');
    assert(p.grounded && !p.skyVolley, 'landed and done');
    // Not stuck: a normal jump works right after.
    tick({ ...idle, jumpPressedThisTick: true, jumpHeld: true });
    run(0.1, { ...idle, jumpHeld: true });
    assert(!p.grounded, 'can jump again after landing');
    run(1.5);
    assert(p.grounded);
  }

  // ---- Skill icons: every class skill in every tier, plus Double Jump and the Snail Mount, has its own 32×32 pixel icon.
  {
    const icons = await vite.ssrLoadModule('/src/assets/skillIcons.ts');
    const ids = [];
    for (const table of [items.CLASS_SKILLS, items.CLASS_SKILLS_TIER2, items.CLASS_SKILLS_TIER3, items.CLASS_SKILLS_TIER4]) {
      for (const cls of ['Warrior', 'Mage', 'Archer']) for (const skill of table[cls]) ids.push(skill.id);
    }
    ids.push('double_jump', 'snail_mount');
    assert.equal(ids.length, 3 * 4 * 4 + 2);
    assert.deepEqual([...icons.SKILL_ICON_IDS].sort(), [...ids].sort(), 'icons exist for exactly the skills');
    const prints = new Set();
    for (const id of ids) {
      assert(icons.hasSkillIcon(id), id + ' has an icon');
      const raster = icons.skillIconRaster(id);
      assert.equal(raster.length, icons.SKILL_ICON_SIZE * icons.SKILL_ICON_SIZE * 4);
      assert.equal(icons.skillIconRaster(id), raster, id + ' raster is cached');
      const colours = new Set();
      for (let i = 0; i < raster.length; i += 4) {
        assert.equal(raster[i + 3], 255, id + ' tile is opaque');
        colours.add((raster[i] << 16) | (raster[i + 1] << 8) | raster[i + 2]);
      }
      assert(colours.size >= 8, id + ' has a shaded picture, not a blank tile (' + colours.size + ' colours)');
      prints.add(Buffer.from(raster).toString('base64'));
    }
    assert.equal(prints.size, ids.length, 'every skill icon is distinct');
    assert.equal(icons.skillIconRaster('not_a_skill'), null);
    // Without a canvas (SSR) the HTML falls back to the skill's emoji.
    assert.equal(icons.skillIconUrl('w_slash'), null);
    assert(icons.skillIconHtml('w_slash', 24).includes(items.CLASS_SKILLS.Warrior[0].icon));
  }

  console.log('Verified 50 distinct 32x32 skill icons, per-job skill point pools (earning, locked skills, 40-point tabs, legacy migration), 3rd job unlocks and loading, real tier 3 hit counts and 2x damage, venom (cap, roar, kill credit), terrain-safe knockback, the Tidal Surge wave matching its hit area, the ice centurion, homing ricochets, the instant-contact beam and its fallback, the centred Inferno Pulse, the charged wing scissor, Iron Bastion and Skyfall.');
} finally {
  await vite.close();
}
