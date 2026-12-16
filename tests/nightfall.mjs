import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false, optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
});
const idle = {
  moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
  skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false,
};
try {
  const [{ GameWorld }, map, { inBrineglassTown }, player, { getActiveClassSkills }, { worldTime }, music] =
    await Promise.all(['sim/world', 'sim/map', 'sim/frontierMap', 'sim/player', 'data/items', 'sim/worldClock', 'audio/zoneMusic']
      .map((module) => vite.ssrLoadModule('/src/' + module + '.ts')));
  const world = new GameWorld();
  const { WEST_PAD: P } = await vite.ssrLoadModule('/src/sim/worldLayout.ts'); // old F3 x + west pad
  const points = [
    [741.67 + P, 323.74, 'nine-bells'], [359.13 + P, 47.95, 'aethermoor-ruins'],
    [261.88 + P, 46.72, 'brineglass-reach'], [183.99 + P, 61.98, 'brineglass-reach'],
    [311.47 + P, 50.10, 'aethermoor-ruins'], [288.94 + P, 472.63, 'xenon-expanse'],
  ];
  for (const [x, z, id] of points) assert.equal(map.getZoneInfoAt(x, z).id, id);

  const inRange = (x, z) => world.mobs.filter((mob) => Math.hypot(mob.spawnX - x, mob.spawnZ - z) <= 34);
  const clouds = world.mobs.filter((mob) => mob.kind === 'cloud_slime' || mob.kind === 'cloud_zombie');
  assert.equal(clouds.length, 39);
  for (const kind of ['cloud_slime', 'cloud_zombie']) {
    assert.equal(new Set(clouds.filter((mob) => mob.kind === kind).map((mob) => mob.size)).size, 4);
  }
  assert(inRange(359.13 + P, 47.95).length <= 34);
  assert.equal(inRange(288.94 + P, 472.63).length, 18);
  assert(inBrineglassTown(261.88 + P, 46.72));
  assert(!inBrineglassTown(183.99 + P, 61.98, 6));
  assert(!world.mobs.some((mob) => inBrineglassTown(mob.spawnX, mob.spawnZ, 6)));
  for (const [kinds, min, max] of [
    [['bell_crane'], 400, 400],
    [['tide_crab', 'reef_lancer', 'brine_seer'], 467, 595],
    [['plasma_fiend', 'space_reindeer', 'clown_astronaut', 'xenon_octopus'], 1147, 15180],
  ]) {
    for (const kind of kinds) {
      const mobs = world.mobs.filter((mob) => mob.kind === kind);
      assert(mobs.length > 0);
      assert(mobs.every((mob) => mob.xpReward >= min && mob.xpReward <= max), kind);
    }
  }

  const boulder = world.map.props.find((prop) => prop.id === 'boulder_large_242');
  assert(boulder.x > 313 + P && boulder.z < 48 && boulder.baseY > 7);
  for (let x = 311.4 + P; x <= 317 + P; x += 0.2) {
    assert(!map.isPositionBlocked(world.map, x, 50.1, 7.92, 0.32, 0.34, true), 'bridge at ' + x);
  }
  Object.assign(world.player, { x: 261.88 + P, z: 46.72 });
  const health = world.player.hp;
  player.damagePlayer(world.player, world.map, 100, 1, 0, []);
  assert.equal(world.player.hp, health);

  for (const className of ['Warrior', 'Mage', 'Archer']) {
    for (const tier of [1, 2]) {
      world.resetForClass(className);
      const hero = world.player;
      hero.level = 30;
      // Skills start locked; learn every tier's skills at rank 1.
      hero.skillRanks = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [0, 0, 0, 0]];
      hero.jobTier = tier;
      const skills = getActiveClassSkills(className, tier);
      for (const skill of skills) {
        const delay = className !== 'Warrior' && skill.slot === 0 ? 0.45 : 0;
        const archerScale = className === 'Archer' && skill.slot === 0 ? 0.67 : 1;
        for (const [rank, haste] of [[1, 0], [10, 17]]) {
          const factor = 1 - Math.min(0.55, Math.min(0.25, (rank - 1) * 0.025) + Math.min(0.4, haste * 0.025));
          const previous = Math.max(0.18, Number((skill.cooldown * factor).toFixed(2)));
          const ranged = Number((previous + delay).toFixed(2));
          assert.equal(player.getEffectiveSkillCooldown(skill, rank, haste), Number((ranged * archerScale).toFixed(2)));
        }
      }
      if (className === 'Warrior') continue;
      world.update(1/60, { ...idle, skillSlotPressed: 0 });
      for (let i = 0; i < 18; i++) world.update(1/60, idle);
      const arrowsOrBolts = world.projectiles.filter((projectile) => projectile.fromPlayer);
      const previousLife = className === 'Mage' ? (tier === 2 ? 1 : 0.85) : (tier === 2 ? 0.85 : 0.75);
      assert.equal(arrowsOrBolts.length, tier);
      assert(arrowsOrBolts.every((projectile) => projectile.maxLife === previousLife * 0.6));
    }
  }
  player.triggerPlayerDeath(world.player, 'Regression test', []);
  const readyAt = world.player.respawnAvailableAt;
  assert.equal(player.respawnSecondsRemaining(world.player, readyAt - 5000), 5);
  assert.equal(player.respawnSecondsRemaining(world.player, readyAt - 1001), 2);
  assert.equal(player.respawnSecondsRemaining(world.player, readyAt), 0);
  assert.equal(world.respawnHero(), false);
  world.player.respawnAvailableAt = performance.now() - 1;
  assert.equal(world.respawnHero(), true);
  assert.equal(world.player.dead, false);

  const zones = new Map(world.map.fastTravelPoints.map((point) => {
    const zone = map.getZoneInfoAt(point.x, point.z);
    return [zone.id, zone.bgmTheme];
  }));
  assert(zones.size >= 18);
  assert.equal(new Set([...zones].map(([zone, theme]) => music.zoneScore(zone, theme, false))).size, zones.size);
  assert.equal(worldTime(1320, 'training-meadow', false).night, true);
  assert.equal(worldTime(360, 'training-meadow', false).night, false);
  console.log('Verified spawn counts, town protection, base XP, bridge clearance, basic attacks, respawn timing and distinct zone music.');
} finally {
  await vite.close();
}
