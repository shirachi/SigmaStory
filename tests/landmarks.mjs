import assert from 'node:assert/strict';
import { createServer } from 'vite';

// The landmark places: the Frostpeak Ice Shrine and its one-time room boss, the Mason's Tower in the
// Cinderlands and Saltwatch Outpost in Brineglass Reach, plus their quest lines.

const values = new Map();
globalThis.window = { localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) } };
const vite = await createServer({
  configFile: false, optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom',
});
const idle = {
  moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
  skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false,
};
const interact = { ...idle, interactPressed: true };
try {
  const load = (m) => vite.ssrLoadModule('/src/' + m + '.ts');
  const [{ GameWorld }, map, interiors, shrine, tower, watch, { inBrineglassTown }, player, mobs, quests, { ITEM_BY_ID }, { PLACE_QUESTS, ICE_SHRINE_QUESTS, SALTWATCH_QUESTS }] =
    await Promise.all(['sim/world', 'sim/map', 'sim/interiors', 'sim/iceShrine', 'sim/cinderTower', 'sim/saltwatch', 'sim/frontierMap',
      'sim/player', 'sim/mobs', 'data/quests', 'data/items', 'data/placeQuests'].map(load));
  const { outsideDoor, insideDoor, houseResidents } = interiors;
  const w = new GameWorld();
  w.resetForClass('Warrior');
  const run = (seconds, input = idle) => { let s; for (let t = 0; t < seconds; t += 1 / 60) s = w.update(1 / 60, input); return s; };
  const at = (x, z) => map.getTileAt(w.map, Math.floor(x), Math.floor(z));
  const enter = (house) => {
    Object.assign(w.player, outsideDoor(house));
    const s = w.update(1 / 60, interact);
    assert.equal(s.room?.id, house.id, 'enter ' + house.id);
    return s;
  };
  const leave = (house) => {
    Object.assign(w.player, insideDoor(house));
    assert.equal(w.update(1 / 60, interact).room, null, 'leave ' + house.id);
  };
  const talk = (npc) => {
    Object.assign(w.player, { x: npc.x, z: npc.z + 0.8 });
    const s = w.update(1 / 60, interact);
    assert(s.events.some(e => e.type === 'interact_npc' && e.npcId === npc.id), 'talk ' + npc.id);
    return s;
  };
  const npcIds = (s) => s.room.npcs.map(n => n.id);
  const dryLand = (x0, x1, z0, z1, zone) => {
    for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) {
      const t = at(x, z);
      assert(t?.walkable && t.surface !== 'water' && t.surface !== 'sky_void', `ground at ${x},${z}`);
      assert.equal(map.getZoneInfoAt(x, z).id, zone);
    }
  };

  const inventory=await load('sim/playerInventory');
  const resetRoad=JSON.parse(JSON.stringify(w.exportSavePayload()));
  const hero=w.player;
  Object.assign(hero,{x:337.48,z:209.46,y:-5,grounded:false,vy:-6});
  run(1/60);
  console.log('Fall recovery',hero.x,hero.y,hero.z);
  assert(hero.y>3&&Math.hypot(hero.x-337.48,hero.z-209.46)<2);
  run(.9);
  assert(hero.grounded);
  for(const id of ['road-frost','road-ferry','road-dune']){
    const chest=w.map.props.find(p=>p.id===id);
    Object.assign(hero,{x:chest.x+1,y:chest.baseY,z:chest.z});
    const loot=w.update(1/60,interact);
    console.log(id,loot.events.filter(e=>e.type==='toast').map(e=>e.text));
    assert(hero.journal.openedChests.includes(id));
  }
  const base=hero.bonusAtk,random=Math.random;
  try{
    Math.random=()=>0;
    for(const id of ['weapon_scroll_30','weapon_scroll_70','weapon_scroll_60']){
      inventory.addItemToInventory(hero,id);
      assert(inventory.useConsumableItem(hero,id,w.map,[]));
    }
  }finally{Math.random=random;}
  assert.equal(hero.bonusAtk,base+13);
  const weapon=hero.equipped.weapon;
  assert(inventory.unequipSlot(hero,'weapon',[]));
  assert.equal(hero.weaponStars,0);
  w.applySavePayload(JSON.parse(JSON.stringify(w.exportSavePayload())));
  assert(inventory.equipInventoryItem(w.player,weapon,[]));
  assert.equal(w.player.bonusAtk,base+13);
  console.log('Weapon ATK bonus',base,'to',w.player.bonusAtk,'after unequip, JSON reload and re-equip');
  const book=await load('sim/playerQuests');
  const quester=w.player;
  quester.level=8;
  for(const id of ['onyx_debt','onyx_echo','onyx_oath']){
    const def=quests.QUEST_BY_ID[id];
    assert(book.acceptQuest(quester,id,[]));
    if(def.targetMob)for(let i=0;i<def.requiredCount;i++)book.recordQuestKill(quester,def.targetMob,[]);
    assert(book.completeQuest(quester,id,[]));
    assert(!book.completeQuest(quester,id,[]));
  }
  console.log('Onyx Hollow 3/3, repeat rewards blocked');
  w.applySavePayload(resetRoad);
  // --------------------------------------------------------------------------- Ice Shrine
  const temple = w.map.props.find(p => p.id === shrine.ICE_SHRINE_PROP_ID);
  assert(temple && temple.kind === 'ice_shrine' && map.BUILDING_KINDS.has(temple.kind));
  dryLand(temple.x - temple.halfWidth, temple.x + temple.halfWidth, temple.z - temple.halfDepth, temple.z + temple.halfDepth, 'frostpeak-mountains');
  const shrineHouse = w.map.houses.find(h => h.id === shrine.ICE_SHRINE_HOUSE_ID);
  assert(shrineHouse?.encounter && shrineHouse.style === 'ice_shrine');
  assert(shrineHouse.width * shrineHouse.depth > 12 * temple.halfWidth * temple.halfDepth, 'hall far bigger than the temple');
  assert(shrineHouse.fixtures.filter(f => f.type === 'pillar').length >= 6);
  assert(w.map.npcs.some(n => n.id === shrine.SHRINE_KEEPER_ID && n.dialogueZone && n.lines.length));
  for (const npc of houseResidents(shrineHouse)) assert(npc.dialogueZone && npc.lines.length && npc.look === 'bald');
  const freed = houseResidents(shrineHouse).find(n => n.id === shrine.YAROSLAV_ID);
  assert(freed.lines.some(l => l.includes('Sigma Trace')), 'the Sigma Trace freed him (subtly)');
  assert(!w.mobs.some(m => Math.abs(m.spawnX - temple.x) < temple.halfWidth + 0.6 && Math.abs(m.spawnZ - temple.z) < temple.halfDepth + 0.6));

  // Talking wakes the boss; the cursed form leaves the room while it fights.
  let s = enter(shrineHouse);
  assert.equal(s.mobs.length, 0);
  assert.equal(s.zone.safeZone, false);
  assert.deepEqual(npcIds(s), [shrine.YAROSLAV_CURSED_ID]);
  const cursed = s.room.npcs[0];
  assert(cursed.greeting.toLowerCase().includes('run away'));
  talk(cursed);
  s = run(shrineHouse.encounter.wakeDelay + 0.1);
  assert.equal(s.mobs.length, 1);
  let boss = s.mobs[0];
  assert.equal(boss.kind, 'rimebound_yaroslav');
  assert(boss.isBoss && boss.level >= 8 && boss.level <= 10);
  assert.equal(s.activeBoss?.hp, boss.hp);
  assert.deepEqual(npcIds(s), []);

  // The boss fights back inside the room.
  w.player.hp = w.player.maxHp = 100000;
  const hpBefore = w.player.hp;
  Object.assign(w.player, { x: boss.x + 1.2, z: boss.z + 1.2, invulnTimer: 0 });
  run(6);
  assert(w.player.hp < hpBefore, 'the boss can hurt the hero in its room');

  // The hero's attacks land on it too.
  boss = w.update(0, idle).mobs[0];
  const bossHp = boss.hp;
  let landed = false;
  for (let swing = 0; swing < 12 && !landed; swing++) {
    Object.assign(w.player, { x: boss.x - 1.1, z: boss.z, y: boss.y, vx: 0, vz: 0 });
    w.update(1 / 60, { ...idle, moveX: 1 });
    w.update(1 / 60, { ...idle, skillSlotPressed: 0 });
    run(0.5);
    landed = w.update(0, idle).mobs[0].hp < bossHp;
  }
  assert(landed, 'hero damages the room boss');

  // Phase 4 summons its Shrine Frostlings into the room, on the hall floor and inside the arena.
  const arena = shrineHouse.encounter.arena;
  const hitTo = (b, frac) => { b.phaseTimer = 0; mobs.damageMob(b, b.hp - Math.floor(b.maxHp * frac), 0, 0, false, false, [], []); run(1.3); };
  const toPhaseFour = (b) => { hitTo(b, 0.69); hitTo(b, 0.49); hitTo(b, 0.29); assert.equal(b.phaseIndex, 3); };
  toPhaseFour(boss);
  s = run(0.2);
  const adds = s.mobs.filter(m => m.summonerId === boss.id && m.alive);
  assert.equal(adds.length, 2, 'two Shrine Frostlings');
  for (const add of adds) {
    assert.equal(add.name, 'Shrine Frostling');
    assert(Math.abs(add.y) < 0.8 && add.x >= arena.minX && add.x <= arena.maxX && add.z >= arena.minZ && add.z <= arena.maxZ, 'add on the hall floor');
  }

  // Leaving mid-fight resets cleanly: no boss, no adds, nothing saved, the cursed form is back.
  leave(shrineHouse);
  assert.equal(w.update(0, idle).activeBoss, null);
  s = enter(shrineHouse);
  assert.equal(s.mobs.length, 0);
  assert.equal(s.activeBoss, null);
  assert.deepEqual(npcIds(s), [shrine.YAROSLAV_CURSED_ID]);
  assert.deepEqual(w.player.journal.clearedEncounters, []);

  // Win with the hero's own blade, the boss quest active: the kill is credited, saved for good, the
  // spoils fall on the hall floor and the freed Yaroslav stands in the hall.
  const bossQuest = quests.QUEST_BY_ID.q_place_ice_shrine_4;
  for (const id of ['q_place_ice_shrine_1', 'q_place_ice_shrine_2', 'q_place_ice_shrine_3']) w.player.quests.push({ questId: id, status: 'completed', count: 1 });
  w.player.level = 9;
  assert(w.acceptQuest(bossQuest.id));
  const bossKills = w.player.bossKills;
  talk(s.room.npcs[0]);
  boss = run(shrineHouse.encounter.wakeDelay + 0.1).mobs[0];
  toPhaseFour(boss);
  run(0.5);
  boss.hp = 1;
  for (let swing = 0; swing < 30 && boss.alive; swing++) {
    Object.assign(w.player, { x: boss.x - 1.1, z: boss.z, y: boss.y, vx: 0, vz: 0, hp: w.player.maxHp });
    w.update(1 / 60, { ...idle, moveX: 1 });
    s = w.update(1 / 60, { ...idle, skillSlotPressed: 0 });
    for (let t = 0; t < 0.5 && boss.alive; t += 1 / 60) s = w.update(1 / 60, idle);
  }
  assert(!boss.alive, 'the hero lands the killing blow');
  assert.deepEqual(w.player.journal.clearedEncounters, ['rimebound_yaroslav']);
  assert.equal(w.player.quests.find(q => q.questId === bossQuest.id).count, 1, 'room kill credits the quest');
  assert.equal(player.getQuestStatus(w.player, bossQuest.id), 'ready');
  assert.equal(w.player.bossKills, bossKills + 1);
  assert.equal(s.mobs.length, 0, 'boss and adds gone');
  assert.equal(s.activeBoss, null);
  assert.equal(s.projectiles.length, 0, 'no shots left hanging in the hall');
  assert.deepEqual(npcIds(s), [shrine.YAROSLAV_ID]);
  assert.equal(s.zone.safeZone, true, 'a won shrine is a safe interior again');
  assert(s.drops.length > 0, 'the boss drops loot in the room');
  const gold = w.player.gold, drops = s.drops.length;
  for (const drop of [...s.drops]) { Object.assign(w.player, { x: drop.x, z: drop.z }); s = run(1); }
  assert(s.drops.length < drops && w.player.gold >= gold, 'spoils are picked up after the fight');

  // Export -> JSON -> load: the boss stays dead and the human Yaroslav is present.
  const saved = JSON.parse(JSON.stringify(w.exportSavePayload()));
  const w2 = new GameWorld();
  w2.applySavePayload(saved);
  let s2 = w2.update(0, idle);
  assert.equal(s2.room?.id, shrineHouse.id);
  assert.deepEqual(s2.room.npcs.map(n => n.id), [shrine.YAROSLAV_ID]);
  assert.equal(s2.mobs.length, 0);
  assert.equal(player.getQuestCount(w2.player, bossQuest), 1, 'a won fight counts for the boss quest, even taken later');
  Object.assign(w2.player, { x: freed.x, z: freed.z + 0.8 });
  assert(w2.update(1 / 60, interact).events.some(e => e.type === 'interact_npc' && e.npcId === shrine.YAROSLAV_ID));
  for (let t = 0; t < 3; t += 1 / 60) s2 = w2.update(1 / 60, idle);
  assert.equal(s2.mobs.length, 0, 'the boss never comes back');
  Object.assign(w2.player, insideDoor(shrineHouse));
  w2.update(1 / 60, interact);
  Object.assign(w2.player, outsideDoor(shrineHouse));
  s2 = w2.update(1 / 60, interact);
  assert.deepEqual(s2.room.npcs.map(n => n.id), [shrine.YAROSLAV_ID]);
  // A fresh hero meets the cursed Yaroslav again.
  w2.resetForClass('Mage');
  Object.assign(w2.player, outsideDoor(shrineHouse));
  s2 = w2.update(1 / 60, interact);
  assert.deepEqual(s2.room.npcs.map(n => n.id), [shrine.YAROSLAV_CURSED_ID]);

  Object.assign(w.player,{x:3.96,z:4.26});
  w.update(1/60,interact);
  assert(w.player.journal.openedChests.includes('shrine-ice'));
  leave(shrineHouse);
  const residents=w.map.houses.flatMap(houseResidents);
  const lines=residents.flatMap(n=>[n.greeting,...n.lines]).filter(Boolean);
  assert.equal(new Set(lines).size,lines.length,JSON.stringify(lines.filter((x,i)=>lines.indexOf(x)!==i)));
  assert.equal(new Set(residents.map(n=>n.wardrobe)).size,residents.length);
  const chamber=w.map.houses.find(h=>h.id==='wave-engine');
  const wave=enter(chamber);
  assert.equal(wave.room.npcs[0].id,'dave');
  talk(wave.room.npcs[0]);
  const ape=run(2.35).mobs[0];
  assert.equal(ape.kind,'wave_ape');
  assert(ape.hp>50000);
  w.player.invulnTimer=30;
  toPhaseFour(ape);
  run(.5);
  assert(mobs.damageMob(ape,ape.maxHp,1,0,false,false,[],[]));
  assert.equal(run(.1).room.npcs[0].id,'dave_calm');
  leave(chamber);
  console.log('Dave HP',ape.maxHp,'indoor NPCs',residents.length,'unique dialogue lines',lines.length);
  const hollow=w.map.houses.find(h=>h.id==='road-hollow');
  s=enter(hollow);
  assert.equal(s.zone.safeZone,false);
  assert.equal(new Set(s.mobs.map(m=>m.kind)).size,3);
  assert(s.mobs.every(m=>m.maxHp===10650&&m.minDmg===420&&m.maxDmg===588));
  console.log('Hollow',hollow.door,s.mobs.length,'foes');
  leave(hollow);
  // Every other room stays a peaceful interior, even after talking and waiting.
  for (const house of w.map.houses) {
    if (house.encounter||house===hollow) continue;
    s = enter(house);
    const resident = houseResidents(house)[0];
    if (resident) { Object.assign(w.player, { x: resident.x, z: resident.z }); w.update(1 / 60, interact); }
    s = run(0.4);
    assert.equal(s.mobs.length, 0, house.id);
    assert.equal(s.activeBoss, null, house.id);
    assert.equal(s.zone.safeZone, true, house.id);
    leave(house);
  }

  // --------------------------------------------------------------------------- Mason's Tower
  const keep = w.map.props.find(p => p.id === tower.CINDER_TOWER_PROP_ID);
  assert(keep && keep.kind === 'cobble_tower' && map.BUILDING_KINDS.has(keep.kind));
  dryLand(keep.x - keep.halfWidth, keep.x + keep.halfWidth, keep.z - keep.halfDepth, keep.z + keep.halfDepth, 'obsidian-cinderlands');
  // Rendered heights (roofs included): the tower stands 4-6x a typical building.
  const [{ regionalBuildingGeometry }, { placeLandmarkGeometry, isTallLandmark }] = await Promise.all(['render/regionalBuildings', 'render/placeLandmarks'].map(load));
  const drawnHeight = (p) => { const g = placeLandmarkGeometry(p) ?? regionalBuildingGeometry(p); g.computeBoundingBox(); return g.boundingBox.max.y - p.baseY; };
  const heights = w.map.props.filter(p => map.BUILDING_KINDS.has(p.kind) && p !== keep).map(drawnHeight).sort((a, b) => a - b);
  const typical = heights[heights.length >> 1], towerHeight = drawnHeight(keep);
  assert(towerHeight >= 4 * typical && towerHeight <= 6.5 * typical, `tower ${towerHeight} vs typical ${typical}`);
  assert(isTallLandmark(keep), 'drawn outside the 16x16 chunk window, so it never pops at chunk edges');
  const towerHouse = w.map.houses.find(h => h.id === tower.CINDER_TOWER_HOUSE_ID);
  s = enter(towerHouse);
  const mason = s.room.npcs.find(n => n.id === tower.WEEPING_MASON_ID);
  assert(mason && mason.resident === 'skeleton' && mason.look === 'tearful' && mason.dialogueZone && mason.lines.length >= 2);
  talk(mason);
  assert.equal(run(1).mobs.length, 0);
  leave(towerHouse);

  // --------------------------------------------------------------------------- Saltwatch Outpost
  const r = watch.SALTWATCH;
  dryLand(r.minX, r.maxX, r.minZ, r.maxZ, 'brineglass-reach');
  assert(w.map.props.some(p => p.kind === 'watchtower' && p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ));
  const wild = new Set(['tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'bush', 'rock', 'boulder_large', 'rock_spire', 'regional_scenery']);
  assert(!w.map.props.some(p => wild.has(p.kind) && p.x >= r.minX - p.halfWidth && p.x <= r.maxX + p.halfWidth && p.z >= r.minZ - p.halfDepth && p.z <= r.maxZ + p.halfDepth), 'footprint cleared');
  const crew = [watch.WATCH_CAPTAIN_ID, watch.WATCH_SCOUT_ID, watch.WATCH_RUNNER_ID, watch.WATCH_QUARTERMASTER_ID].map(id => w.map.npcs.find(n => n.id === id));
  for (const npc of crew) {
    assert(npc && npc.dialogueZone && npc.lines.length && npc.x >= r.minX && npc.x <= r.maxX && npc.z >= r.minZ && npc.z <= r.maxZ);
    assert(!map.isPositionBlocked(w.map, npc.x, npc.z + 0.9, npc.baseY, 0.3), npc.id + ' reachable');
  }
  assert(crew[3].shopItemIds.every(id => ITEM_BY_ID[id]));
  assert(inBrineglassTown((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2));
  assert(!w.mobs.some(m => inBrineglassTown(m.spawnX, m.spawnZ)), 'no spawns in the outpost');
  w.resetForClass('Archer');
  Object.assign(w.player, { x: crew[0].x + 1, z: crew[0].z, y: crew[0].baseY });
  const safeHp = w.player.hp;
  player.damagePlayer(w.player, w.map, 500, 1, 0, []);
  assert.equal(w.player.hp, safeHp, 'the outpost is a safe haven');

  // --------------------------------------------------------------------------- Quest lines
  const givers = new Set([...w.map.npcs.map(n => n.id), ...w.map.houses.flatMap(h => houseResidents(h).map(n => n.id))]);
  assert(ICE_SHRINE_QUESTS.length >= 4 && ICE_SHRINE_QUESTS.length <= 6);
  assert(SALTWATCH_QUESTS.length >= 4 && SALTWATCH_QUESTS.length <= 6);
  for (const q of ICE_SHRINE_QUESTS) assert(q.minLevel >= 6 && q.minLevel <= 10, q.id);
  for (const q of SALTWATCH_QUESTS) assert(q.minLevel >= 40 && q.minLevel <= 50, q.id);
  for (const q of PLACE_QUESTS) {
    assert.equal(quests.QUEST_BY_ID[q.id], q);
    assert(givers.has(q.giverNpcId), q.id + ' giver');
    assert(q.rewardXp > 0 && q.rewardGold > 0, q.id);
    if (q.deliveryItemId) assert(ITEM_BY_ID[q.deliveryItemId], q.id);
    for (const reward of player.getQuestRewards(q, 'Warrior')) assert(ITEM_BY_ID[reward.itemId], q.id + ' ' + reward.itemId);
    for (const id of Object.values(q.rewardByClass ?? {})) assert(ITEM_BY_ID[id], q.id + ' ' + id);
    assert(!/sigma/i.test(q.title + q.description), 'quest text keeps Sigma out');
  }
  // Both lines play through in order.
  for (const line of [ICE_SHRINE_QUESTS, SALTWATCH_QUESTS]) {
    w.resetForClass('Warrior');
    for (const q of line) {
      w.player.level = q.minLevel;
      assert(w.acceptQuest(q.id), q.id + ' accept');
      if (q.deliveryItemId) player.addItemToInventory(w.player, q.deliveryItemId, q.requiredCount);
      else if (q.objectiveType === 'kill') for (let i = 0; i < q.requiredCount; i++) player.recordQuestKill(w.player, q.targetMob, []);
      assert(w.completeQuest(q.id), q.id + ' complete');
    }
  }
  const {HOMESTEADS,EARTH,COUPON} = await load('sim/travellerHomes');
  w.resetForClass('Mage');
  for(const site of HOMESTEADS){
    const h=w.map.houses.find(h=>h.id===site.kind);
    assert(h && h.x===site.x && h.z===site.z);
    assert.equal(map.getZoneInfoAt(h.x,h.z).id,site.zone);
    assert(!map.isPositionBlocked(w.map,h.door.x,h.door.z,h.door.y,.32));
    const s=enter(h), n=s.room.npcs[0];
    if(n.id==='earth'){
      Object.assign(w.player,{x:n.x,z:n.z+.8});
      for(let round=0;round<2;round++){
        const start=w.update(1/60,interact);
        assert(start.earthRoutine>=0 && !start.events.some(e=>e.type==='interact_npc'));
        let grunts=0;
        for(let i=0;i<Math.ceil(EARTH.duration*60)+2;i++)
          grunts+=w.update(1/60,idle).events.filter(e=>e.sound==='earth_grunt').length;
        assert.equal(grunts,1);
        assert.equal(w.update(0,idle).earthRoutine,undefined);
      }
    }else if(n.id==='nandino'){
      const count=()=>w.player.inventory.find(e=>e.itemId===COUPON)?.qty??0;
      for(let i=1;i<=8;i++){
        talk(n);assert.equal(count(),i>=4?7:0);
        if(i===4)w.applySavePayload(JSON.parse(JSON.stringify(w.exportSavePayload())));
      }
      assert.equal(w.player.journal.conversations.nandino,8);
      assert(player.useConsumableItem(w.player,COUPON,w.map,[]));
      assert.equal(w.player.expBuffTimer,300);
      assert(player.useConsumableItem(w.player,COUPON,w.map,[]));
      w.applySavePayload(JSON.parse(JSON.stringify(w.exportSavePayload())));
      assert.equal(w.player.expBuffTimer,600);
      assert.equal(count(),5);
    }else{
      talk(n);
      if(n.id==='park'){
        assert.equal(n.lines.length,7);
        assert.equal(n.lines.filter(s=>/[ก-๙]/u.test(s)).length,2);
      }
    }
    leave(h);
  }
  const guard=w.map.npcs.find(n=>n.id==='duckboard_guard');
  Object.assign(w.player,{x:guard.x,z:guard.z,y:guard.baseY});
  assert.equal(w.findNearbyNpc()?.id,guard.id);
  for(const kind of ['dial_wisp','brass_knight','eclipse_moth'])
    assert.equal(w.mobs.filter(m=>m.kind===kind && !m.ownerId).length,9,kind+' keeps 9 of 24 spawn sites');
  console.log('Verified four enterable homes, exact zones and doors, conversations, the one-time coupon gift across reloads, two complete Earth routines and Orrery spawn counts.');
  console.log(`Verified the Ice Shrine boss (wake, room combat, mid-fight reset, saved win, JSON reload, ${w.map.houses.filter(h=>!h.encounter&&h!==hollow).length} peaceful rooms), the Mason's Tower, Saltwatch Outpost and ${PLACE_QUESTS.length} place quests.`);
} finally {
  await vite.close();
}
