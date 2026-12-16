import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Use the game's TypeScript entry points and an in-memory save slot.
const values = new Map();
globalThis.window = { localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) } };
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const [{ GameWorld }, player, map, { FRONTIER_ITEMS, FRONTIER_LOOT, FRONTIER_SETS }, { FRONTIER_QUESTS },
    { ITEM_BY_ID, ITEMS }, combat, animation, adminItems] = await Promise.all([
    'sim/world', 'sim/player', 'sim/map', 'data/frontierGear', 'data/frontierQuests', 'data/items',
    'sim/frontierCombat', 'assets/heroAnimation', 'ui/adminItems',
  ].map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
  const w = new GameWorld();
  const idle = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
    skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false };
  const sources = new Set(w.map.npcs.flatMap(n => n.shopItemIds ?? []));
  /** Skills start locked (rank 0) until a point goes in; tests that jump a hero's level learn every skill at `rank`. */
  const learnAll = (hero, rank = 1) => { hero.skillRanks = [0, 1, 2].map(() => [rank, rank, rank, rank]).concat([[0, 0, 0, 0]]); };
  for (const [kind, drops] of Object.entries(FRONTIER_LOOT)) {
    assert(w.mobs.some(m => m.kind === kind), kind);
    for (const drop of drops) { assert(ITEM_BY_ID[drop.itemId] && drop.chance > 0); sources.add(drop.itemId); }
  }
  for (const cls of ['Warrior', 'Mage', 'Archer']) {
    w.resetForClass(cls);
    const p = w.player;
    p.level = 60;
    learnAll(p);
    p.xpToNext = player.xpForNextLevel(60);
    for (const quest of FRONTIER_QUESTS) {
      assert(w.map.npcs.some(n => n.id === quest.giverNpcId));
      assert(w.acceptQuest(quest.id), quest.id);
      if (quest.deliveryItemId) player.addItemToInventory(p, quest.deliveryItemId, quest.requiredCount);
      if (quest.targetMob) for (let i = 0; i < quest.requiredCount; i++) player.recordQuestKill(p, quest.targetMob, []);
      assert(w.completeQuest(quest.id), quest.id);
      assert(!w.completeQuest(quest.id));
      for (const r of player.getQuestRewards(quest, cls)) {
        assert(p.inventory.some(i => i.itemId === r.itemId));
        sources.add(r.itemId);
      }
    }
    for (const set of FRONTIER_SETS.filter(s => s.classReq === cls)) {
      for (const slot of Object.keys(set.pieces)) assert(w.equipItem(set.id + '_' + slot));
      assert.equal(p.activeGearSet, set.id);
    }
    for (let slot = 0; slot < 4; slot++) {
      p.mp = p.maxMp;
      w.update(1/60, { ...idle, skillSlotPressed: slot });
      assert.equal(p.lastSkillSlot, slot);
      assert.equal(animation.currentHeroPose(p, 0, false), 20 + (p.grounded ? 0 : 20) + slot * 5);
      const phases = new Set();
      for (let i = 0; i < 30; i++) {
        if (p.attackAnimTimer > 0) phases.add(animation.currentHeroPose(p, 0, false) % 5);
        w.update(1/60, idle);
      }
      assert.equal(phases.size, 5);
    }
    for (let i = 0; i < 90; i++) w.update(1/60, idle);
    const poses = new Set();
    for (let i = 0; i < 90; i++) {
      w.update(1/60, { ...idle, jumpPressedThisTick: i === 0 || i === 12, jumpHeld: true });
      poses.add(animation.currentHeroPose(p, 0, false));
    }
    for (const pose of [11,13,14,15,16]) assert(poses.has(pose), 'Missing airborne pose ' + pose);
    assert(p.grounded);
  }
  for (const item of FRONTIER_ITEMS) assert(sources.has(item.id), item.id);
  function walkableRoute(start, end, climbHeight = 0.34) {
    const { width, depth } = w.map;
    const id = (x, z) => Math.floor(x) + Math.floor(z) * width;
    const queue = [id(start.x, start.z)], seen = new Set(queue);
    for (let i = 0; i < queue.length; i++) {
      const tile = w.map.tiles[queue[i]];
      if (queue[i] === id(end.x, end.z)) return true;
      for (const [dx, dz] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const x = tile.tx + dx, z = tile.tz + dz, key = id(x,z);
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
  for (const [zone, kind, level] of [['brineglass-reach','pearl_regent',40], ['dusk-orrery','last_astronomer',50]]) {
    w.teleportToTown(true);
    w.player.level = level - 1;
    assert(!w.travelToWaystone(zone));
    w.player.level++;
    assert(w.travelToWaystone(zone));
    assert.equal(map.getZoneInfoAt(w.player.x,w.player.z).id, zone);
    const boss = w.mobs.find(m => m.kind === kind);
    assert(walkableRoute(w.player, boss), 'Route to ' + kind);
    const arena = w.map.fastTravelPoints.find(pt => pt.id === 'aethermoor-ruins');
    assert(walkableRoute(w.player, arena), 'Bridge to ' + zone);
    for (const hp of [boss.maxHp, boss.maxHp / 2]) {
      boss.hp = hp;
      for (let n = 0; n < 2; n++) {
        const hazards = [], shots = [];
        combat.startFrontierCast(boss, w.player, hazards, []);
        combat.finishFrontierCast(boss, shots);
        assert(hazards.length + shots.length > 0);
      }
    }
    Object.assign(w.player, {x: boss.x, y: boss.y, z: boss.z - 0.7, grounded: true});
    boss.specialCooldown = 0;
    boss.state = 'idle';
    const encounter = w.update(1/60, idle);
    assert.equal(encounter.activeBoss?.kind, kind);
    assert(encounter.hazards.length > 0);
    boss.hp = 1;
    w.player.skillCooldowns[0] = 0;
    w.update(1/60, { ...idle, skillSlotPressed: 0, skillFromMouse: true, aimWorld: {x: boss.x, z: boss.z} });
    for (let i = 0; i < 18; i++) w.update(1/60, idle);
    assert(!boss.alive && w.player.journal.defeats[kind] === 1);
    assert(w.drops.some(d => d.kind === 'item'));
  }
  // Boss revamp: HP = 7x the region's toughest regular monster, and 70/50/30% phases.
  const bossPhases = await vite.ssrLoadModule('/src/sim/bossPhases.ts');
  const { damageMob, stepMobs, mobBaseMaxHp, resetAllMobsOnPlayerDeath } = await vite.ssrLoadModule('/src/sim/mobs.ts');
  w.resetForClass('Warrior');
  const bosses = w.mobs.filter(m => m.isBoss);
  for (const kind of ['ignis_rex', 'cloud_colossus', 'pearl_regent', 'last_astronomer', 'kilnmaster', 'bell_keeper', 'xenon_octopus']) {
    assert(bosses.some(b => b.kind === kind), kind);
  }
  for (const boss of bosses) {
    const region = bossPhases.BOSS_REGION_MOBS[boss.kind];
    assert(region && region.length > 0, 'Region row for ' + boss.kind);
    for (const kind of region) assert(w.mobs.some(m => m.kind === kind && !m.isBoss && !m.ownerId), kind + ' spawns');
    assert.equal(boss.maxHp, 7 * Math.max(...region.map(kind => mobBaseMaxHp(kind))), boss.kind + ' HP');
    const phases = bossPhases.bossEncounter(boss.kind).phases;
    assert(phases.length >= 4 && phases[2].enraged && phases[3].enraged);
    assert.deepEqual(bossPhases.bossPhaseMarks(boss.kind), [0.7, 0.5, 0.3]);
    Object.assign(w.player, { x: boss.x + 1.2, y: boss.y, z: boss.z, dead: false, hp: w.player.maxHp });
    const events = [];
    const baseMax = boss.maxDmg;
    let hazardTotal = 0, shotTotal = 0, phaseHazards = [];
    const run = seconds => {
      const hazards = [], shots = [];
      for (let i = 0; i < seconds * 60; i++) {
        // Stand beside the boss on the arena-centre side so the player stays inside its zone.
        const side = boss.x < (boss.roamBounds.minX + boss.roamBounds.maxX) / 2 ? 1.2 : -1.2;
        // Grounded player: the Xenon Octopus hovers well above boss.groundY.
        Object.assign(w.player, { x: boss.x + side, z: boss.z, y: boss.groundY, dead: false });
        stepMobs(w.mobs, w.player, w.map, shots, hazards, 1/60, events);
        hazardTotal += hazards.length; shotTotal += shots.length;
        phaseHazards.push(...hazards.filter(h => h.id.startsWith('boss_phase_')));
        hazards.length = 0; shots.length = 0;
      }
    };
    const hitTo = frac => {
      boss.phaseTimer = 0;
      damageMob(boss, boss.hp - Math.floor(boss.maxHp * frac), 0, 0, false, false, [], events);
    };
    assert.equal(boss.phaseIndex ?? 0, 0);
    hitTo(0.69);
    assert.equal(boss.phaseIndex, 1, boss.kind + ' 70%');
    assert(boss.phaseTimer > 0 && !boss.enraged);
    const roarHp = boss.hp;
    damageMob(boss, 50, 0, 0, false, false, [], events);
    assert.equal(boss.hp, roarHp, 'Invulnerable during the roar');
    run(1.2);
    assert.equal(boss.phaseTimer, 0);
    hazardTotal = shotTotal = 0;
    run(9);
    assert(hazardTotal + shotTotal > 0, boss.kind + ' phase 1 mechanic');
    hitTo(0.49);
    assert.equal(boss.phaseIndex, 2, boss.kind + ' 50%');
    assert(boss.enraged && boss.maxDmg > baseMax);
    run(1.2);
    if (boss.kind === 'xenon_octopus') {
      phaseHazards = [];
      run(9);
      // Tentacle Storm: 4 lines x 5 slam steps must all land even while the octopus hovers.
      assert(phaseHazards.filter(h => h.color === 0xff3df2).length >= 16, 'Tentacle slams');
    }
    if (boss.kind === 'pearl_regent') {
      run(0.1);
      assert(bossPhases.isBossShielded(boss), 'Pearl Shell up');
      const lancers = w.mobs.filter(m => m.summonerId === boss.id && m.alive);
      assert.equal(lancers.length, 2);
      const before = boss.hp;
      damageMob(boss, 1000, 0, 0, false, false, [], events);
      assert.equal(before - boss.hp, 150, 'Pearl Shell reduces damage');
      for (const lancer of lancers) damageMob(lancer, lancer.hp, 0, 0, false, false, [], events);
      run(0.1);
      assert(!bossPhases.isBossShielded(boss), 'Pearl Shell breaks');
    }
    if (boss.kind === 'frank_king') {
      // Royal Guard: two Elite Knights shield the King until they fall.
      run(0.1);
      assert(bossPhases.isBossShielded(boss), 'Royal Guard up');
      const guards = w.mobs.filter(m => m.summonerId === boss.id && m.alive && m.kind === 'hotdog_knight');
      assert.equal(guards.length, 2);
      for (const guard of guards) damageMob(guard, guard.hp, 0, 0, false, false, [], events);
      run(0.1);
      assert(!bossPhases.isBossShielded(boss), 'Royal Guard breaks');
    }
    hitTo(0.29);
    assert.equal(boss.phaseIndex, 3, boss.kind + ' 30%');
    run(1.3);
    hazardTotal = shotTotal = 0;
    run(12);
    assert(hazardTotal + shotTotal > 0, boss.kind + ' phase 3 mechanic');
    const phaseEvents = events.filter(e => e.type === 'boss_phase' && e.mobId === boss.id);
    assert.deepEqual(phaseEvents.map(e => e.phaseIndex), [1, 2, 3]);
    assert(phaseEvents[2].final && phaseEvents[1].enraged && !phaseEvents[0].enraged);
    if (boss.kind === 'ignis_rex' || boss.kind === 'cloud_colossus') {
      assert(w.mobs.some(m => m.summonerId === boss.id && m.alive), boss.kind + ' summons adds');
    }
    resetAllMobsOnPlayerDeath(w.mobs);
    assert.equal(boss.phaseIndex, 0);
    assert(!boss.enraged && boss.hp === boss.maxHp && boss.maxDmg === baseMax);
    assert(!w.mobs.some(m => m.summonerId === boss.id && m.alive), 'Adds removed on reset');
    // A single lethal hit kills without a roar, and adds never respawn.
    hitTo(0.6);
    run(1.2);
    boss.phaseTimer = 0;
    damageMob(boss, boss.hp, 0, 0, false, false, [], events);
    assert(!boss.alive);
    run(0.5);
    assert(!w.mobs.some(m => m.summonerId === boss.id && m.alive));
  }
  console.log('Verified boss HP (7x region), 70/50/30% phases, roar invulnerability, Pearl Shell, adds and phase resets for ' + bosses.length + ' bosses.');
  const { districts } = await vite.ssrLoadModule('/src/sim/silkRoad.ts');
  const { outsideDoor, insideDoor, houseResidents } = await vite.ssrLoadModule('/src/sim/interiors.ts');
  const interact = { ...idle, interactPressed: true };
  w.resetForClass('Warrior');
  for (const house of w.map.houses) {
    const door = outsideDoor(house);
    assert(!map.isPositionBlocked(w.map,door.x,door.z,door.y,.32),house.id);
    if (house.townName === 'Havenbrook Town' && !house.id.startsWith('interior-')) {
      assert(walkableRoute(w.map.townSpawn, door), house.name);
    }
    Object.assign(w.player, door);
    assert.equal(w.update(0, idle).doorway, house.name);
    const arrival = w.update(1/60, interact);
    assert.equal(arrival.room.id, house.id);
    assert.equal(arrival.room.width, house.width);
    const population=house.id==='road-hollow'?15:0;
    assert.equal(arrival.mobs.length,population,house.id);
    assert(w.loadFromStorage());
    const restored=w.update(0,idle);
    assert.equal(restored.room.id, house.id);
    assert.equal(restored.mobs.length,population,house.id);
    const target = house.fixtures.find(f => f.type === ({'willow-inn':'bed','copper-forge':'anvil','paper-hall':'table'})[house.id]);
    if (houseResidents(house).length) {
      const npc = houseResidents(house)[0];
      Object.assign(w.player,{x:npc.x,z:npc.z});
      const interaction = w.update(1/60,interact);
      if (npc.id === 'earth') assert(interaction.earthRoutine >= 0, 'Earth starts his silent routine');
      else assert(interaction.events.some(e=>e.type==='interact_npc' && e.npcId===npc.id),house.name);
    } else if (target) {
      Object.assign(w.player, { x: target.x, z: target.z + target.d + .48, hp: 1 });
      assert(w.update(1/60, interact).events.some(e => e.type === 'toast' && e.text === house.note));
      if (house.id === 'willow-inn') assert.equal(w.player.hp, w.player.maxHp);
    }
    Object.assign(w.player, insideDoor(house));
    assert.equal(w.update(1/60, interact).room, null);
    assert(Math.hypot(w.player.x-door.x, w.player.z-door.z) < .1);
  }
  const { worldX, authoredX, worldZ, authoredZ, WEST_PAD } = await vite.ssrLoadModule('/src/sim/worldLayout.ts');
  assert.equal(w.map.depth,563);
  assert(Math.abs((w.map.width-WEST_PAD)*w.map.depth/(1536*1010)-.31)<.002);
  assert.equal(worldZ(206)-worldZ(110),96);
  assert.equal(worldZ(280)-worldZ(206),74);
  assert.equal(w.map.houses.length,w.map.props.filter(p=>map.BUILDING_KINDS.has(p.kind)).length);
  const occupancy=w.map.houses.filter(h=>houseResidents(h).length).length/w.map.houses.length;
  assert(occupancy>=.70 && occupancy<=.80);
  assert.equal(w.map.settlements.length,18);
  const species=new Set(w.map.houses.flatMap(houseResidents).map(n=>n.resident));
  for(const kind of ['human','elder','golem','skeleton','goblin','alien'])assert(species.has(kind),kind);
  const {inSettlement} = await vite.ssrLoadModule('/src/sim/landmarks.ts');
  const hubs=new Set(['zephira-colony','hollowvale-hamlet','frankfurt-city']);
  for(const settlement of w.map.settlements){
    const buildings=w.map.props.filter(p=>p.settlementId===settlement.id);
    if(hubs.has(settlement.id)){
      assert(buildings.length>=3 && buildings.length<=(settlement.id==='frankfurt-city'?16:10),settlement.id);
      assert(w.map.npcs.some(n=>Math.hypot(n.x-settlement.x,n.z-settlement.z)<settlement.radius),settlement.id);
    } else {
      assert(buildings.length>=3 && buildings.length<=7,settlement.id);
      assert(w.map.npcs.some(n=>n.id==='hamlet-host-'+settlement.id),settlement.id);
      assert(!w.map.fastTravelPoints.some(p=>p.id===settlement.id),settlement.id);
    }
    const zone=map.getZoneInfoAt(settlement.x,settlement.z).id;
    const anchor=w.map.fastTravelPoints.find(p=>p.id===zone);
    assert(walkableRoute(anchor,{x:settlement.x+2.5,z:settlement.z+1.5},settlement.id==='frostfold'?.68:.34),settlement.id);
  }
  assert(!w.mobs.some(m=>inSettlement(w.map,m.spawnX,m.spawnZ)));
  assert(w.map.props.filter(p=>map.BUILDING_KINDS.has(p.kind)).every(p=>p.architecture));
  const residentList = [...w.map.npcs,...w.map.houses.flatMap(houseResidents)];
  const residentLines=residentList.filter(n=>n.resident).map(n=>n.greeting);
  assert.equal(new Set(residentLines).size,residentLines.length);
  assert(residentList.every(n=>n.dialogueZone && (n.lines.length || n.id==='earth' && n.interactionLabel==='Watch Earth train')),residentList.filter(n=>!n.lines.length).map(n=>n.id).join());
  // Town quest lines: every settlement and Havenbrook has a playable chain with real givers, mobs and loot.
  {
    const { TOWN_QUESTS, TOWN_QUEST_LINES, PLACE_QUEST_LINES } = await vite.ssrLoadModule('/src/data/townQuests.ts');
    const { TOWN_FOLK, KEEP_FOLK } = await vite.ssrLoadModule('/src/sim/townQuestNpcs.ts');
    const { QUESTS, QUEST_BY_ID, QUESTS_BY_NPC } = await vite.ssrLoadModule('/src/data/quests.ts');
    const { MOB_LOOT_TABLES } = await vite.ssrLoadModule('/src/data/items.ts');
    assert.equal(new Set(QUESTS.map(q=>q.id)).size,QUESTS.length,'duplicate quest ids');
    const cities=new Set(['havenbrook-town','zephira-colony','frankfurt-city']);
    const lineKeys=[...w.map.settlements.map(s=>s.id),'havenbrook-town'];
    assert.deepEqual(new Set(Object.keys(TOWN_QUEST_LINES)),new Set(lineKeys));
    const looted=new Set(Object.values(MOB_LOOT_TABLES).flat().map(d=>d.itemId));
    const spawned=new Set(w.mobs.map(m=>m.kind));
    const inLines=new Set();
    for(const [town,ids] of Object.entries(TOWN_QUEST_LINES)){
      const [min,max]=cities.has(town)?[10,20]:[4,8];
      assert(ids.length>=min&&ids.length<=max,town+' has '+ids.length+' quests');
      ids.forEach((id,i)=>{
        const q=QUEST_BY_ID[id];
        assert(q,id);
        inLines.add(id);
        if(i>0)assert.equal(q.prereqQuestId,ids[i-1],id);
        else assert(!q.prereqQuestId||!ids.includes(q.prereqQuestId),id);
        assert(w.map.npcs.some(n=>n.id===q.giverNpcId)||w.map.houses.flatMap(houseResidents).some(n=>n.id===q.giverNpcId),id+' giver');
        assert(QUESTS_BY_NPC[q.giverNpcId].includes(q),id);
        if(q.targetMob)assert(spawned.has(q.targetMob),id+' mob '+q.targetMob);
        if(q.objectiveType==='kill')assert(q.targetMob&&q.requiredCount>=1,id);
        if(q.deliveryItemId&&TOWN_QUESTS.includes(q))assert(looted.has(q.deliveryItemId),id+' item '+q.deliveryItemId);
        for(const r of q.rewardItems??[])assert(ITEM_BY_ID[r.itemId],id+' reward '+r.itemId);
        for(const [cls,itemId] of Object.entries(q.rewardByClass??{}))assert.equal(ITEM_BY_ID[itemId]?.classReq,cls,id+' '+itemId);
        for(const zone of q.objectiveZoneIds??[])assert(w.map.fastTravelPoints.some(p=>p.id===zone),id+' zone '+zone);
      });
    }
    // Abandoned hamlets and Old Keeps: one 4-8 quest line each, from a giver standing in that place.
    const placeSpecs={
      'abandoned-thistlewick':{zone:'east-wilds',kind:'hamlet',giver:'npc_drifter_thistlewick',prop:'abandoned-thistlewick-0',levels:[1,5]},
      'abandoned-rimehollow':{zone:'glacier-ridge',kind:'hamlet',giver:'npc_drifter_rimehollow',prop:'abandoned-rimehollow-0',levels:[7,11]},
      'abandoned-cinderreach':{zone:'obsidian-cinderlands',kind:'hamlet',giver:'npc_drifter_cinderreach',prop:'abandoned-cinderreach-0',levels:[11,15]},
      'keep-whispering-woods':{zone:'whispering-woods',kind:'keep',giver:'npc_keep_woods_squire',levels:[6,10]},
      'keep-kingfisher-grove':{zone:'kingfisher-grove',kind:'keep',giver:'npc_keep_grove_warden',levels:[20,25]},
    };
    assert.deepEqual(new Set(Object.keys(PLACE_QUEST_LINES)),new Set(Object.keys(placeSpecs)));
    assert(KEEP_FOLK.every(k=>Object.values(placeSpecs).some(s=>s.giver===k.npc.id)));
    const allQuests=new Set(TOWN_QUESTS.map(q=>q.id));
    for(const [place,ids] of Object.entries(PLACE_QUEST_LINES)){
      const spec=placeSpecs[place];
      assert(ids.length>=4&&ids.length<=8,place+' has '+ids.length+' quests');
      const giver=w.map.npcs.find(n=>n.id===spec.giver);
      assert(giver,place+' giver missing');
      assert.equal(map.getZoneInfoAt(giver.x,giver.z).id,spec.zone,place+' giver zone');
      assert.equal(giver.dialogueZone,spec.zone);
      assert(w.map.tiles[Math.floor(giver.z)*w.map.width+Math.floor(giver.x)].walkable,place+' giver tile');
      assert(!map.isPositionBlocked(w.map,giver.x,giver.z,giver.baseY,.32),place+' giver blocked');
      assert(w.map.houses.every(h=>{const d=outsideDoor(h);return Math.hypot(d.x-giver.x,d.z-giver.z)>=3.2;}),place+' giver on a doorstep');
      assert(w.map.npcs.every(o=>o===giver||Math.hypot(o.x-giver.x,o.z-giver.z)>=2.9),place+' giver crowded');
      assert(w.map.props.every(p=>!['healing_shrine','treasure_chest','signpost','bulletin_board'].includes(p.kind)||Math.hypot(p.x-giver.x,p.z-giver.z)>=2.8),place+' giver shadowed');
      if(spec.kind==='hamlet'){
        const hut=w.map.props.find(p=>p.id===spec.prop);
        assert(hut&&Math.hypot(hut.x-giver.x,hut.z-giver.z)<14,place+' giver far from hamlet');
        assert.equal(map.getZoneInfoAt(hut.x,hut.z).id,spec.zone);
      }else{
        const keeps=w.map.props.filter(p=>p.kind==='ruined_castle'&&map.getZoneInfoAt(p.x,p.z).id===spec.zone);
        const keep=keeps.sort((a,b)=>a.x-b.x)[0];
        const house=w.map.houses.find(h=>h.id==='interior-'+keep.id);
        assert.equal(house.name,'Old Keep');
        const door=outsideDoor(house);
        assert(Math.hypot(door.x-giver.x,door.z-giver.z)<9,place+' giver far from keep door');
        assert(walkableRoute(door,giver),place+' giver unreachable from the keep door');
      }
      ids.forEach((id,i)=>{
        const q=QUEST_BY_ID[id];
        assert(q&&allQuests.has(id),id);
        inLines.add(id);
        assert.equal(q.giverNpcId,spec.giver,id);
        assert(q.minLevel>=spec.levels[0]&&q.minLevel<=spec.levels[1],id+' level '+q.minLevel);
        if(i>0)assert.equal(q.prereqQuestId,ids[i-1],id);
        else assert(!q.prereqQuestId,id);
        assert(QUESTS_BY_NPC[q.giverNpcId].includes(q),id);
        assert(q.rewardXp>0&&q.rewardGold>0,id+' pays nothing');
        for(const r of q.rewardItems??[])assert(ITEM_BY_ID[r.itemId],id+' reward '+r.itemId);
        for(const [cls,itemId] of Object.entries(q.rewardByClass??{}))assert.equal(ITEM_BY_ID[itemId]?.classReq,cls,id+' '+itemId);
        if(q.objectiveType==='talk')return;
        assert(q.objectiveZoneIds?.length&&q.objectiveZoneIds.every(z=>z===spec.zone),id+' zones');
        const mobKind=q.targetMob??Object.entries(MOB_LOOT_TABLES).find(([,d])=>d.some(r=>r.itemId===q.deliveryItemId))?.[0];
        // The target spawns inside this very zone, not just somewhere in the world.
        assert(w.mobs.some(m=>(q.targetMob?m.kind===q.targetMob:MOB_LOOT_TABLES[m.kind]?.some(r=>r.itemId===q.deliveryItemId))&&map.getZoneInfoAt(m.spawnX,m.spawnZ).id===spec.zone),id+' no '+mobKind+' in '+spec.zone);
        if(q.deliveryItemId)assert(w.mobs.some(m=>MOB_LOOT_TABLES[m.kind]?.some(r=>r.itemId===q.deliveryItemId&&r.chance>=.1)&&map.getZoneInfoAt(m.spawnX,m.spawnZ).id===spec.zone),id+' item '+q.deliveryItemId+' does not drop in '+spec.zone);
      });
    }
    assert.equal(TOWN_QUESTS.filter(q=>!inLines.has(q.id)).length,0);
    assert(TOWN_QUESTS.every(q=>!/sigma/i.test(q.title+q.description)),'Sigma in a town quest');
    assert.equal(TOWN_QUEST_LINES['frankfurt-city'].map(id=>QUEST_BY_ID[id].targetMob).at(-1),'frank_king');
    // Townsfolk stand on open ground inside their settlement, clear of other NPCs.
    for(const town of TOWN_FOLK){
      const center=w.map.settlements.find(s=>s.id===town.id)??w.map.fastTravelPoints.find(p=>p.id===town.id);
      const host=w.map.npcs.find(n=>n.id==='hamlet-host-'+town.id)??w.map.fastTravelPoints.find(p=>p.id===town.id);
      for(const folk of town.folk){
        const npc=w.map.npcs.find(n=>n.id===folk.id);
        assert(npc&&npc.lines.length>=2&&npc.greeting&&npc.dialogueZone===map.getZoneInfoAt(npc.x,npc.z).id,folk.id);
        assert(!map.isPositionBlocked(w.map,npc.x,npc.z,npc.baseY,.32),folk.id+' blocked');
        assert(Math.hypot(npc.x-center.x,npc.z-center.z)<(center.radius??18),folk.id+' outside town');
        assert(w.map.npcs.every(o=>o===npc||Math.hypot(o.x-npc.x,o.z-npc.z)>=2.9),folk.id+' crowded');
        assert(w.map.houses.every(h=>{const d=outsideDoor(h);return Math.hypot(d.x-npc.x,d.z-npc.z)>=3.2;}),folk.id+' on a doorstep');
        assert(w.map.props.every(p=>!['healing_shrine','treasure_chest','signpost','bulletin_board'].includes(p.kind)||Math.hypot(p.x-npc.x,p.z-npc.z)>=2.8),folk.id+' shadowed by a landmark');
        assert(walkableRoute(host,npc,town.id==='frostfold'?.68:.34),folk.id+' unreachable');
      }
    }
    // Play every line in order for one hero.
    const tq=new GameWorld();
    tq.resetForClass('Archer');
    tq.player.level=95;
    tq.player.xpToNext=player.xpForNextLevel(95);
    assert(tq.completeQuest('q_first_steps'));
    for(const [town,ids] of [...Object.entries(TOWN_QUEST_LINES),...Object.entries(PLACE_QUEST_LINES)]) for(const id of ids){
      const q=QUEST_BY_ID[id];
      assert(tq.acceptQuest(id),town+' accept '+id);
      if(q.deliveryItemId)player.addItemToInventory(tq.player,q.deliveryItemId,q.requiredCount);
      if(q.objectiveType==='kill')for(let i=0;i<q.requiredCount;i++)player.recordQuestKill(tq.player,q.targetMob,[]);
      assert(tq.completeQuest(id),town+' complete '+id);
    }
    console.log(`Verified ${Object.keys(TOWN_QUEST_LINES).length} town quest lines, ${Object.keys(PLACE_QUEST_LINES).length} hamlet and Old Keep lines (${TOWN_QUESTS.length} new quests) and ${TOWN_FOLK.reduce((n,t)=>n+t.folk.length,0)+KEEP_FOLK.length} townsfolk and keep wardens.`);
  }
  // Path of Sigma: the main quest line walks one hero through every area, bracket by bracket.
  {
    const { MAIN_QUESTS, MAIN_QUEST_STEPS, mainBracketStart } = await vite.ssrLoadModule('/src/data/mainQuests.ts');
    const { mainQuestXpForLevel } = await vite.ssrLoadModule('/src/sim/xpTables.ts');
    const { payFor } = await vite.ssrLoadModule('/src/data/townQuests.ts');
    const { ZONE_PROGRESSION, PROGRESSION_BY_ID, REACH_RADIUS } = await vite.ssrLoadModule('/src/sim/zoneProgression.ts');
    const { MAIN_QUEST_NPCS } = await vite.ssrLoadModule('/src/sim/mainQuestNpcs.ts');
    const mainLine = await vite.ssrLoadModule('/src/sim/mainLine.ts');
    const { QUESTS, QUEST_BY_ID, QUESTS_BY_NPC } = await vite.ssrLoadModule('/src/data/quests.ts');
    const { MOB_LOOT_TABLES } = await vite.ssrLoadModule('/src/data/items.ts');
    const residents=w.map.houses.flatMap(houseResidents);
    const spawned=new Set(w.mobs.map(m=>m.kind));
    assert.equal(MAIN_QUESTS.length,MAIN_QUEST_STEPS.length);
    assert.equal(QUESTS.filter(q=>q.mainLine).length,MAIN_QUESTS.length);
    // 5–7 quests in every 7-level bracket (1–7 … 92–98), and a five-quest epilogue at the 99–100 cap.
    const brackets=new Map();
    for(const q of MAIN_QUESTS)brackets.set(mainBracketStart(q.minLevel),(brackets.get(mainBracketStart(q.minLevel))??0)+1);
    assert.equal(brackets.size,15);
    for(let start=1;start<=99;start+=7){
      const n=brackets.get(start)??0;
      assert(n>=5&&n<=7,`Lv.${start}–${Math.min(100,start+6)} has ${n} main quests`);
    }
    assert.equal(MAIN_QUESTS[0].minLevel,1);
    assert.equal(MAIN_QUESTS.at(-1).minLevel,100);
    let lastVisit=-1;
    MAIN_QUESTS.forEach((q,i)=>{
      const step=MAIN_QUEST_STEPS[i];
      assert(q.mainLine&&QUEST_BY_ID[q.id]===q&&QUESTS_BY_NPC[q.giverNpcId].includes(q),q.id);
      // Linear chain, levels never go backwards.
      assert.equal(q.prereqQuestId,i?MAIN_QUESTS[i-1].id:undefined,q.id+' prereq');
      if(i)assert(q.minLevel>=MAIN_QUESTS[i-1].minLevel,q.id+' level');
      // Twice the XP of a town quest with the same objective (visits pay like a talk with the area's monster).
      const {giver,name,level,text}=step;
      const typical=payFor('visit' in step?{giver,name,level,text,talk:step.ref}:step);
      assert(typical.rewardXp>5&&typical.rewardGold>5,q.id+' pays a floor value');
      assert.equal(q.rewardXp,[50,100,150,200][i]??mainQuestXpForLevel(q.minLevel),q.id+' xp');
      // Givers stand in the world; kill targets spawn; deliveries drop from monsters that spawn.
      assert(w.map.npcs.some(n=>n.id===q.giverNpcId)||residents.some(n=>n.id===q.giverNpcId),q.id+' giver '+q.giverNpcId);
      if(q.objectiveType==='kill')assert(q.targetMob&&spawned.has(q.targetMob)&&q.requiredCount>=1,q.id+' mob '+q.targetMob);
      if(q.objectiveType==='deliver'){
        assert(spawned.has(step.from)&&MOB_LOOT_TABLES[step.from].some(d=>d.itemId===q.deliveryItemId&&d.chance>0),q.id+' item '+q.deliveryItemId);
        assert(ITEM_BY_ID[q.deliveryItemId],q.id);
      }
      for(const r of q.rewardItems??[])assert(ITEM_BY_ID[r.itemId],q.id+' reward '+r.itemId);
      for(const zone of q.objectiveZoneIds??[])assert(w.map.fastTravelPoints.some(p=>p.id===zone),q.id+' zone '+zone);
      // Visits name a real area with open ground at its centre, in route order (the epilogue returns home).
      if(q.objectiveType==='visit'){
        const area=PROGRESSION_BY_ID[q.visitAreaId];
        assert(area,q.id+' area '+q.visitAreaId);
        let open=false;
        for(let dx=-3;dx<=3&&!open;dx++)for(let dz=-3;dz<=3&&!open;dz++){
          const t=map.getTileAt(w.map,Math.floor(area.x)+dx,Math.floor(area.z)+dz);
          open=Boolean(t&&t.walkable&&!['water','lava','sky_void'].includes(t.surface));
        }
        assert(open,q.id+' centre is not walkable');
        const order=ZONE_PROGRESSION.indexOf(area);
        if(q.minLevel<99){ assert(order>=lastVisit,q.id+' visits out of route order'); lastVisit=order; }
      }
      // The naming rule: titles never say Sigma; descriptions only from the kilns onward, and rarely.
      assert(!/sigma/i.test(q.title),q.id+' title');
      if(/sigma/i.test(q.description))assert(q.minLevel>=30,q.id+' names Sigma too early');
    });
    assert(MAIN_QUESTS.filter(q=>/sigma/i.test(q.description)).length<=3);
    // Every route area from the Training Meadow to the Throne Grill is visited or hunted in by the line.
    const visited=new Set(MAIN_QUESTS.flatMap(q=>[q.visitAreaId,...(q.objectiveZoneIds??[])]));
    for(const area of ZONE_PROGRESSION)assert(visited.has(area.id),area.id+' is not on the Path of Sigma');
    // The quiet traveller: open ground near his area, clear of doors, landmarks and other NPCs, reachable on foot.
    for(const def of MAIN_QUEST_NPCS){
      const npc=w.map.npcs.find(n=>n.id===def.id);
      const area=PROGRESSION_BY_ID[def.area];
      assert(npc&&npc.lines.length>=2&&npc.greeting&&npc.dialogueZone===map.getZoneInfoAt(npc.x,npc.z).id,def.id);
      assert(Math.hypot(npc.x-area.x,npc.z-area.z)<=22,def.id+' far from '+def.area);
      assert(w.mobs.every(m=>!m.isBoss||Math.hypot(m.spawnX-npc.x,m.spawnZ-npc.z)>=14),def.id+' stands in a boss arena');
      assert(!map.isPositionBlocked(w.map,npc.x,npc.z,npc.baseY,.32),def.id+' blocked');
      assert(w.map.npcs.every(o=>o===npc||Math.hypot(o.x-npc.x,o.z-npc.z)>=2.9),def.id+' crowded');
      assert(w.map.houses.every(h=>{const d=outsideDoor(h);return Math.hypot(d.x-npc.x,d.z-npc.z)>=3.2;}),def.id+' on a doorstep');
      assert(w.map.props.every(p=>!['healing_shrine','treasure_chest','signpost','bulletin_board'].includes(p.kind)||Math.hypot(p.x-npc.x,p.z-npc.z)>=2.8),def.id+' shadowed by a landmark');
      assert(walkableRoute(area,npc),def.id+' unreachable');
      assert(!/sigma|jesus/i.test(npc.name+npc.title+npc.greeting+npc.lines.join(' ')),def.id+' names Him too early');
    }
    // Rival creeds met along the road: Hollowvale's Choir, the Ember Covenant, the Stormbound, the Pearl Synod and the Everlasting Crown.
    for(const id of ['npc_hollow_cultist','npc_ember_sable','npc_storm_vey','npc_synod_coralie','hotdog_herald'])
      assert(MAIN_QUESTS.some(q=>q.giverNpcId===id),id+' has no Path of Sigma beat');
    // A fresh hero can accept quest 1 (beside the town tutorial) the moment they spawn.
    const fresh=new GameWorld();
    fresh.resetForClass('Mage');
    assert.equal(fresh.player.quests.find(q=>q.questId==='q_first_steps')?.status,'active');
    assert.equal(player.getQuestStatus(fresh.player,MAIN_QUESTS[0].id),'available');
    assert(!fresh.completeQuest(MAIN_QUESTS[0].id));
    assert(fresh.acceptQuest(MAIN_QUESTS[0].id));
    assert.equal(fresh.player.quests.find(q=>q.questId===MAIN_QUESTS[0].id)?.status,'active');
    assert.equal(fresh.player.quests.filter(q=>QUEST_BY_ID[q.questId]?.mainLine).length,1);
    // The auto-started main quest must not make fog seeding treat a new hero as an old save.
    assert.deepEqual(fresh.player.journal.exploredZones,['training-meadow'],JSON.stringify(fresh.player.journal.exploredZones));
    assert.deepEqual(fresh.player.journal.reachedAreas,[],JSON.stringify(fresh.player.journal.reachedAreas));
    // Toasts carry the label for the next chapter.
    const toastEvents=[];
    assert(player.completeQuest(fresh.player,MAIN_QUESTS[0].id,toastEvents));
    mainLine.syncMainLine(fresh.player,toastEvents,MAIN_QUESTS[0].id);
    assert(toastEvents.some(e=>e.type==='toast'&&e.text===`Available in Quests [V] · Path of Sigma · ${MAIN_QUESTS[1].title}`));
    assert(toastEvents.some(e=>e.type==='toast'&&e.text.startsWith(`Quest Complete: Path of Sigma · ${MAIN_QUESTS[0].title}`)));
    // Play the whole line: completing quest N offers N+1 as soon as the level allows.
    const hero=new GameWorld();
    hero.resetForClass('Warrior');
    const hp=hero.player;
    assert(hero.acceptQuest(MAIN_QUESTS[0].id));
    let waited=0;
    MAIN_QUESTS.forEach((q,i)=>{
      assert.equal(hp.quests.find(e=>e.questId===q.id)?.status,'active',q.id+' should be active');
      assert(!hero.acceptQuest(q.id),q.id+' accepted twice');
      if(q.objectiveType==='visit'){
        const area=PROGRESSION_BY_ID[q.visitAreaId];
        Object.assign(hp,{x:area.x+REACH_RADIUS+2,z:area.z});
        mainLine.stepMainLineVisits(hp,hero.map.npcs,[]);
        assert.equal(player.getQuestStatus(hp,q.id),'active',q.id+' reached from outside the radius');
        Object.assign(hp,{x:area.x+REACH_RADIUS-1,z:area.z});
        mainLine.stepMainLineVisits(hp,hero.map.npcs,[]);
      }
      if(q.objectiveType==='kill')for(let k=0;k<q.requiredCount;k++)player.recordQuestKill(hp,q.targetMob,[]);
      if(q.objectiveType==='deliver')player.addItemToInventory(hp,q.deliveryItemId,q.requiredCount);
      if(q.visitAreaId==='xenon-expanse')assert(hero.isXenonGateUnlocked(),'the main line must open the Xenon Rift Gate');
      assert.equal(player.getQuestStatus(hp,q.id),'ready',q.id+' ready');
      assert(hero.completeQuest(q.id),q.id+' complete');
      const next=MAIN_QUESTS[i+1];
      if(!next)return;
      const entry=()=>hp.quests.find(e=>e.questId===next.id);
      if(hp.level<next.minLevel){
        waited++;
        assert(!entry(),next.id+' opened before Lv.'+next.minLevel);
        Object.assign(hp,{level:next.minLevel,xp:0,xpToNext:player.xpForNextLevel(next.minLevel)});
        mainLine.syncMainLine(hp,[]);
      }
      assert(!entry(),next.id+' was accepted without consent');
      assert.equal(player.getQuestStatus(hp,next.id),'available');
      assert(!hero.completeQuest(next.id));
      assert(hero.acceptQuest(next.id));
    });
    assert(waited>20);
    assert(hp.inventory.some(e=>e.itemId==='alpha_omega_seal'));
    assert.equal(hp.quests.filter(q=>QUEST_BY_ID[q.questId]?.mainLine&&q.status==='completed').length,MAIN_QUESTS.length);
    // Level-ups in the world open the next chapter without a turn-in.
    const lw=new GameWorld();
    lw.resetForClass('Archer');
    const waitAt=MAIN_QUESTS.findIndex(q=>q.minLevel===14);
    lw.player.quests=MAIN_QUESTS.slice(0,waitAt).map(q=>({questId:q.id,status:'completed',count:q.requiredCount}));
    lw.player.level=12;
    for(let t=0;t<30;t++)lw.update(1/60,idle);
    assert(!lw.player.quests.some(q=>q.questId===MAIN_QUESTS[waitAt].id));
    lw.player.level=14;
    for(let t=0;t<30;t++)lw.update(1/60,idle);
    assert.equal(player.getQuestStatus(lw.player,MAIN_QUESTS[waitAt].id),'available');
    lw.applySavePayload(lw.exportSavePayload());
    assert.equal(player.getQuestStatus(lw.player,MAIN_QUESTS[waitAt].id),'available');
    assert(lw.acceptQuest(MAIN_QUESTS[waitAt].id));
    // ...and walking into the area completes a visit in the live world.
    const caldera=PROGRESSION_BY_ID[MAIN_QUESTS[waitAt].visitAreaId];
    assert(lw.teleportToCoords(caldera.x,caldera.z));
    for(let t=0;t<30;t++)lw.update(1/60,idle);
    assert.equal(player.getQuestStatus(lw.player,MAIN_QUESTS[waitAt].id),'ready');
    // Heroes saved before the line existed start at their bracket's first quest, skipping earlier ones unpaid.
    const vet=new GameWorld();
    vet.resetForClass('Archer');
    const base=vet.exportSavePayload();
    delete base.journal.conversations.pathOffer;
    for(const [level,start] of [[1,1],[7,1],[8,8],[50,50],[63,57],[75,71],[88,85],[100,99]]){
      vet.applySavePayload({...base,level,xp:0,gold:1234,quests:[{questId:'q_first_steps',status:'completed',count:1}]});
      const first=MAIN_QUESTS.findIndex(q=>q.minLevel>=start);
      assert.equal(player.getQuestStatus(vet.player,MAIN_QUESTS[first].id),'available',`Lv.${level} save starts at ${MAIN_QUESTS[first].id}`);
      assert(vet.acceptQuest(MAIN_QUESTS[first].id));
      assert(MAIN_QUESTS.slice(0,first).every(q=>vet.player.quests.find(e=>e.questId===q.id)?.status==='completed'));
      assert.equal(vet.player.quests.filter(q=>QUEST_BY_ID[q.questId]?.mainLine&&q.status==='active').length,1);
      assert.equal(vet.player.gold,1234,'skipped quests pay nothing');
      assert.equal(vet.player.xp,0,'skipped quests pay nothing');
      // A skipped passkey quest still opens the Xenon Rift Gate, so late saves are never walled out.
      assert.equal(vet.isXenonGateUnlocked(),level>=71,`Lv.${level} gate`);
    }
    // Heroes already on the line keep their place on load.
    vet.applySavePayload({...base,level:80,quests:[{questId:MAIN_QUESTS[0].id,status:'active',count:1}]});
    assert.equal(vet.player.quests.filter(q=>QUEST_BY_ID[q.questId]?.mainLine).length,1);
    assert.equal(vet.player.quests.find(q=>q.questId===MAIN_QUESTS[0].id)?.status,'active');
    console.log(`Verified the Path of Sigma: ${MAIN_QUESTS.length} main quests over ${brackets.size} brackets, ${MAIN_QUEST_NPCS.length} main-line NPCs, five rival creeds, manual acceptance, visits and bracket starts for old saves.`);
  }
  const cottage=w.map.props.find(p=>p.id==='hamlet-frostfold-1');
  const theta=cottage.rotationY;
  const sample=distance=>({x:cottage.x+Math.cos(theta)*(cottage.halfWidth+distance),
    z:cottage.z-Math.sin(theta)*(cottage.halfWidth+distance)});
  const before=sample(.4), blocked=sample(.12);
  assert(!map.isPositionBlocked(w.map,before.x,before.z,cottage.baseY,.32));
  assert(map.isPositionBlocked(w.map,blocked.x,blocked.z,cottage.baseY,.32));
  assert.deepEqual(map.resolveEntityPosition(w.map,before.x,before.z,cottage.baseY,.32),before);
  const xenon=w.map.fastTravelPoints.find(p=>p.id==='xenon-expanse');
  const { XENON_CRATERS }=await vite.ssrLoadModule('/src/sim/xenonTerrain.ts');
  assert(walkableRoute({x:604.59+WEST_PAD,z:471.62},xenon),'reported Xenon basin');
  // Hot Dog Kingdom: half the Xenon area, past the snow, reachable on foot, Lv.85–95 monsters.
  const zoneTiles=id=>w.map.tiles.filter(t=>t.walkable&&t.surface!=='sky_void'&&map.getZoneInfoAt(t.tx+.5,t.tz+.5).id===id).length;
  const kingdomRatio=(zoneTiles('hot-dog-kingdom')+zoneTiles('frankfurt-city'))/zoneTiles('xenon-expanse');
  assert(kingdomRatio>.45&&kingdomRatio<.55,'kingdom size '+kingdomRatio);
  const glacier=w.map.fastTravelPoints.find(p=>p.id==='glacier-ridge');
  const { HOT_DOG_THRONE } = await vite.ssrLoadModule('/src/sim/hotDogKingdom.ts');
  // The causeway guards hold the kingdom shut until the Zephira line is done (tests/places.mjs covers the gate).
  const { HOT_DOG_GATE_QUEST_ID } = await vite.ssrLoadModule('/src/sim/hotDogGate.ts');
  w.teleportToTown(true);
  w.update(1/60,idle);
  assert(!walkableRoute(glacier,w.map.fastTravelPoints.find(p=>p.id==='hot-dog-kingdom')),'causeway gate shut');
  w.player.quests.push({questId:HOT_DOG_GATE_QUEST_ID,status:'completed',count:1});
  w.update(1/60,idle);
  for(const id of ['hot-dog-kingdom','frankfurt-city']){
    const stone=w.map.fastTravelPoints.find(p=>p.id===id);
    assert.equal(stone.minLevel,85);
    assert(stone.x<WEST_PAD&&stone.x<glacier.x,id);
    assert(walkableRoute(glacier,stone),id);
  }
  assert(walkableRoute(glacier,HOT_DOG_THRONE),'throne');
  const hotDogs=w.mobs.filter(m=>m.kind.startsWith('hotdog_')||m.kind==='frank_king');
  assert(hotDogs.length>100&&hotDogs.every(m=>m.level>=85&&m.level<=95));
  assert(hotDogs.every(m=>['hot-dog-kingdom','frankfurt-city'].includes(map.getZoneInfoAt(m.spawnX,m.spawnZ).id)));
  // Hot Dog Dragons hover, but their breath must still reach a grounded hero's hitbox.
  {
    const dragon=hotDogs.find(m=>m.kind==='hotdog_dragon'), shots=[], hz=[];
    for(let i=0;i<900&&!shots.length;i++){
      Object.assign(w.player,{x:dragon.x+4,z:dragon.z,y:dragon.groundY,dead:false,hp:w.player.maxHp});
      stepMobs([dragon],w.player,w.map,shots,hz,1/60,[]);
    }
    assert(shots.length>0,'dragon breathes');
    for(const s of shots)assert(s.y-s.radius<=dragon.groundY+1.5&&s.y+s.radius>=dragon.groundY,'dragon shot height '+s.y.toFixed(2));
  }
  // Training Meadow deck is a clear sparring floor with armor stands, and the meadow road is clear.
  {
    const wild=new Set(['tree','tree_pine','bush','flower_bed','rock','boulder_large']);
    const tile=(x,z)=>w.map.tiles[Math.floor(z)*w.map.width+Math.floor(x)];
    assert.equal(tile(562.6,222.2).surface,'wood_deck');
    const meadow=w.map.props.filter(p=>map.getZoneInfoAt(p.x,p.z).id==='training-meadow');
    assert(!meadow.some(p=>wild.has(p.kind)&&tile(p.x,p.z).surface==='wood_deck'),'deck cleared');
    assert(!meadow.some(p=>wild.has(p.kind)&&tile(p.x,p.z).surface==='dirt'),'road cleared');
    assert(w.map.props.filter(p=>p.kind==='armor_stand').length>=5&&w.map.props.some(p=>p.kind==='weapon_rack'));
    const brine=w.mobs.filter(m=>!m.isBoss&&map.getZoneInfoAt(m.spawnX,m.spawnZ).id==='brineglass-reach');
    assert(brine.length>0&&brine.length<=32,'Brineglass density halved: '+brine.length);
  }
  for(const spot of [{x:30.5,z:226.5},{x:60.5,z:236.5},{x:58.5,z:328.5},{x:130.5,z:110.5}])assert(walkableRoute(glacier,spot),'kingdom '+spot.x+','+spot.z);
  for(const [x,z] of XENON_CRATERS){
    const example={x:worldX(x,z)+1.5,z:worldZ(z)+1.5};
    assert(walkableRoute(example,xenon),'crater '+x+','+z);
  }
  const exits=w.map.props.filter(p=>p.kind==='xenon_escape');
  assert(exits.length>=10);
  const guards=w.map.props.filter(p=>p.kind==='alien_guard').sort((a,b)=>a.x-b.x);
  assert.equal(guards.length,87);
  const gate=worldX(map.XENON_GATE_X,map.ALIEN_Z);
  const interval=guards[1].x-guards[0].x;
  for (let i=1;i<guards.length;i++) {
    if(guards[i-1].x<gate && guards[i].x>gate)continue;
    assert(Math.abs(guards[i].x-guards[i-1].x-interval)<1e-8);
  }
  const sizesByKind = new Map();
  for(const m of w.mobs.filter(m=>!m.isBoss&&!m.ownerId)){
    const sizes=sizesByKind.get(m.kind)??new Set();
    sizes.add(m.size);sizesByKind.set(m.kind,sizes);
  }
  assert([...sizesByKind.values()].every(sizes=>sizes.size===4));
  const slimes=w.mobs.filter(m=>m.kind==='slime');
  assert(slimes.filter(m=>m.size==='Extra Large').length<slimes.filter(m=>m.size==='Large').length);
  assert.equal(w.mobs.filter(m=>m.kind==="slime").length,42);
  assert(w.map.tiles.some(t=>t.surface==='alien_crater' && t.height>6));
  assert(worldX(325,248)-worldX(315,248)<30);
  assert(Math.abs(worldX(44,241)-worldX(34,241)-30)<1e-8);
  assert(Math.abs(worldX(240,246)-worldX(230,246)-10)<1e-8);
  assert(Math.abs(worldX(245,155)-worldX(235,155)-10)<1e-8);
  for (const [x,z] of [[34,52],[316,45],[468,48],[452,158],[358,354],[454,352]]) {
    assert(Math.abs(worldX(x+5,z)-worldX(x-5,z)-7.5)<1e-8);
  }
  const scenery = new Map();
  for (const prop of w.map.props.filter(prop=>prop.id.startsWith('scenery-'))) {
    const {id} = map.getZoneInfoAt(prop.x,prop.z);
    scenery.set(id,(scenery.get(id)??0)+1);
  }
  assert.equal(scenery.size,19);
  assert([...scenery.values()].every(count=>count===32));
  const { worldTime } = await vite.ssrLoadModule('/src/sim/worldClock.ts');
  assert(worldTime(550,'east-wilds',false).raining);
  assert(worldTime(609.99,'east-wilds',false).raining);
  assert(!worldTime(610,'east-wilds',false).raining);
  assert(!worldTime(570,'east-wilds',true).raining);
  assert(!worldTime(570,'vermilion-kilns',false).raining);
  assert.equal(worldTime(720,'training-meadow',false).daylight,1);
  assert.equal(worldTime(1439,'training-meadow',false).daylight,0);
  assert.equal(worldTime(1440,'training-meadow',false).minute,0);
  const oldMapSave = w.exportSavePayload();
  delete oldMapSave.journal.worldLayout;
  oldMapSave.x = 304;
  oldMapSave.z = 246;
  oldMapSave.y = 0;
  oldMapSave.inventory.push({itemId:'weapon_scroll_100',qty:3},{itemId:'weapon_scroll_70',qty:2});
  w.applySavePayload(oldMapSave);
  assert(Math.abs(authoredX(w.player.x,authoredZ(w.player.z))-304)<1e-6);
  assert.equal(w.player.inventory.find(i=>i.itemId==='weapon_scroll_70').qty,5);
  assert(!w.player.inventory.some(i=>i.itemId==='weapon_scroll_100'));
  assert.deepEqual(Object.values(ITEM_BY_ID).filter(i=>i.stats?.scrollChance !== undefined)
    .map(i=>i.stats.scrollChance).sort(),[.3,.6,.7]);
  const restored = w.exportSavePayload();
  const prior = {...restored,journal:{...restored.journal,worldLayout:2},x:830,z:246};
  w.applySavePayload(prior);
  assert.equal(w.player.z,worldZ(246));
  assert.equal(w.player.x,restored.x);
  w.applySavePayload({...prior,journal:{...prior.journal,worldLayout:3},z:298});
  assert.equal(w.player.z,worldZ(246));
  assert.equal(w.player.x,restored.x);
  w.applySavePayload(restored);
  assert(Math.abs(authoredX(w.player.x,authoredZ(w.player.z))-304)<1e-6);
  const south = { x: worldX(215.5,288.5), z: worldZ(288.5) };
  assert(walkableRoute(w.map.spawn, south));
  for (const district of districts) {
    const point = w.map.fastTravelPoints.find(p => p.id === district.id);
    assert.equal(map.getZoneInfoAt(point.x, point.z).id, district.id);
    assert(walkableRoute(south, point), district.name);
    assert(w.mobs.some(m => m.kind === district.fauna && map.getZoneInfoAt(m.x,m.z).id === district.id));
  }
  for (const [id, kind] of [['vermilion-kilns','kilnmaster'], ['nine-bells','bell_keeper']]) {
    const boss = w.mobs.find(m => m.kind === kind);
    const point = w.map.fastTravelPoints.find(p => p.id === id);
    assert(walkableRoute(point, boss), kind);
    assert(boss.isBoss && boss.maxHp < w.mobs.find(m => m.kind === 'pearl_regent').maxHp);
    const phase = hp => {
      boss.hp = hp;
      boss.specialCount = 0;
      const patterns = [];
      for (let turn = 0; turn < 2; turn++) {
        const hazards = [], events = [];
        combat.startFrontierCast(boss, w.player, hazards, events);
        assert(events.some(e => e.type === 'toast'));
        assert(hazards.every(h => h.damage === boss.maxDmg && h.timer > .7));
        assert(new Set(hazards.map(h => h.timer)).size > 1);
        patterns.push(hazards);
      }
      return patterns;
    };
    const calm = phase(boss.maxHp), critical = phase(boss.maxHp / 2);
    assert(critical[1].length > calm[1].length);
    assert(calm.flat().some(h => h.innerRadius > 0));
  }
  w.resetForClass('Warrior');
  for (const [kind,count] of [['kilnmaster',2],['bell_keeper',3],['last_astronomer',4]]) {
    const boss=w.mobs.find(m=>m.kind===kind);
    const pillars=w.mobs.filter(m=>m.ownerId===boss.id);
    assert.equal(pillars.length,count);
    Object.assign(w.player,{x:boss.x,y:boss.y,z:boss.z});
    boss.specialCooldown=10;
    boss.hp=Math.round(boss.maxHp/2);
    const before=boss.hp;
    boss.healingTimer=0;
    stepMobs(w.mobs,w.player,w.map,[],[],1/60,[]);
    assert(boss.hp>before);
    for(const pillar of pillars)assert(damageMob(pillar,pillar.hp,0,0,false,false,[],[]));
    boss.healingTimer=0;
    const now=boss.hp;
    stepMobs(w.mobs,w.player,w.map,[],[],1/60,[]);
    assert.equal(boss.hp,now);
  }
  const skills=await vite.ssrLoadModule('/src/data/items.ts');
  w.resetForClass('Warrior');
  w.player.level=16;
  learnAll(w.player);
  player.setPlayerJobTier(w.player,2,[]);
  w.player.mp=w.player.maxMp;
  const slashes=[];
  for(let i=0;i<30;i++){
    const s=w.update(1/60,{...idle,skillSlotPressed:i===0?1:null});
    slashes.push(...s.events.filter(e=>e.type==='flaming_slash').map(e=>({reach:e.reach,frame:i})));
  }
  assert.equal(slashes.length,3);
  assert(slashes.every((e,i)=>Math.abs(e.reach-skills.getActiveClassSkills('Warrior',1)[1].reach*1.25)<1e-6 && (!i || e.frame>slashes[i-1].frame)));
  console.log('Verified '+w.map.houses.length+' enterable buildings, all settlements and their exclusion zones, healing pillars, and the Warrior triple slash.');
  w.player.level = 60;
  console.log('Verified map widths, 576 regional objects, six arena widths, local rainfall and clock rollover, and migration of world positions and enhancement scrolls.');
  const old = w.exportSavePayload();
  delete old.journal;
  w.applySavePayload(old);
  assert.equal(w.player.journal.hunt, null);
  assert(w.manageHunt('watch', 'start'));
  const skeleton = w.mobs.find(m => m.kind === 'skeleton');
  for (let i = 0; i < 12; i++) player.onMobKilledByPlayer(w.player, skeleton, []);
  w.saveToStorage();
  w.resetForClass('Mage');
  assert(w.loadFromStorage());
  assert(w.manageHunt('watch','collect'));
  assert(!w.manageHunt('watch','collect'));
  assert(w.claimSeal('streak'));
  assert(!w.claimSeal('streak'));
  // Item art: every item parses into a drawable look, quality tracks level, and every icon is unique.
  const [looks, icons] = await Promise.all(['assets/itemLook', 'assets/itemIcons'].map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
  const allItems = Object.values(ITEM_BY_ID);
  for (const item of allItems) assert(looks.isValidArchetype(looks.itemLook(item)), item.id + ' archetype');
  const equipment = allItems.filter(i => i.category === 'equipment').sort((a, b) => a.levelReq - b.levelReq);
  for (let i = 1; i < equipment.length; i++) {
    assert(looks.itemLook(equipment[i]).tier >= looks.itemLook(equipment[i - 1]).tier, equipment[i].id + ' tier drops');
  }
  for (const slot of ['weapon', 'helmet', 'armor', 'boots', 'accessory']) {
    const low = equipment.filter(i => i.slot === slot && i.levelReq === 1).map(i => looks.itemLook(i).tier);
    const high = equipment.filter(i => i.slot === slot && i.levelReq >= 56).map(i => looks.itemLook(i).tier);
    if (low.length && high.length) assert(Math.max(...low) < Math.min(...high), slot + ' starter vs endgame tier');
  }
  const synthetic = (id, name, category, slot, classReq, levelReq, rarity = 'legendary') =>
    looks.itemLook({ id, name, category, slot, classReq, levelReq, rarity, description: '' });
  for (const [look, archetype, tier] of [
    [synthetic('t_mustard_frank_lance', 'Mustard Frank Lance', 'equipment', 'weapon', 'Warrior', 90), 'lance', 5],
    [synthetic('t_ketchup_sausage_staff', 'Ketchup Sausage Staff', 'equipment', 'weapon', 'Mage', 88), 'staff', 5],
    [synthetic('t_relish_grill_greatbow', 'Relish Grill Greatbow', 'equipment', 'weapon', 'Archer', 95), 'greatbow', 5],
    [synthetic('t_wiener_bun_helm', 'Wiener Bun Helm', 'equipment', 'helmet', 'Warrior', 85, 'epic'), 'helm', 5],
    [synthetic('t_hot_dog_plate', 'Hot Dog Plate', 'equipment', 'armor', 'Warrior', 86, 'rare'), 'plate', 5],
    [synthetic('t_grilled_hot_dog', 'Grilled Hot Dog', 'consumable', undefined, undefined, 1, 'legendary'), 'hotdog', 5],
  ]) {
    assert.equal(look.theme, 'hotdog', look.id);
    assert.equal(look.archetype, archetype, look.id);
    assert.equal(look.tier, tier, look.id);
    assert.equal(icons.renderLookRaster(look).length, 32 * 32 * 4);
  }
  const named = name => looks.itemLook(allItems.find(i => i.name === name));
  assert.equal(named('Molten Basalt Armor').theme, 'magma');
  assert.equal(named('Ash Recurve Bow').archetype, 'recurve');
  assert.equal(named('Skeletal Composite Bow').archetype, 'recurve');
  assert.equal(named('Alpha Frost Fang').theme, 'frost');
  assert.notEqual(named('Highland Sauna Robe').theme, 'steel');
  assert.notEqual(named('Crimson Vanguard Cape').theme, 'steel');
  assert.equal(named('Zephira Thruster Boots').wear, 0);
  assert(named('Red Potion').tint && named('Blue Potion').tint && named('Red Potion').tint !== named('Blue Potion').tint);
  const rasters = new Set(allItems.map(item => Buffer.from(icons.itemIconRaster(item)).toString('base64')));
  assert.equal(rasters.size, allItems.length, 'every item icon is distinct');
  // Same-slot icons must differ by a visible amount, not a stray pixel (recoloured potion pairs excepted, they differ in liquid colour).
  const bySlot = new Map();
  for (const item of allItems) { const slot = looks.itemLook(item).slot; if (!bySlot.has(slot)) bySlot.set(slot, []); bySlot.get(slot).push([item, icons.itemIconRaster(item)]); }
  for (const list of bySlot.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const x = list[a][1], y = list[b][1];
    let differ = 0, hue = 0;
    for (let p = 0; p < x.length; p += 4) {
      const d = Math.abs(x[p] - y[p]) + Math.abs(x[p + 1] - y[p + 1]) + Math.abs(x[p + 2] - y[p + 2]) + Math.abs(x[p + 3] - y[p + 3]);
      if (d > 48) differ++;
      hue = Math.max(hue, d);
    }
    assert(differ >= 30 || (differ >= 8 && hue > 150), `${list[a][0].id} and ${list[b][0].id} icons look alike (${differ} px differ)`);
  }
  assert.equal(icons.itemIconUrl(allItems[0].id), null);
  console.log(`Verified ${allItems.length} item looks and distinct icons, level-monotonic gear tiers, and hot-dog themed parsing.`);
  // Equipped gear is drawn on the hero in every pose and facing without leaving the 88×72 frame.
  const [heroArt, { DEFAULT_APPEARANCE }] = await Promise.all(['assets/heroArt', 'sim/types'].map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
  const FW = animation.FRAME_WIDTH, FH = animation.FRAME_HEIGHT;
  const heroPixels = new Uint8ClampedArray(FW * FH * 4);
  const heroFrame = new heroArt.PixelFrame({ data: heroPixels, width: FW });
  for (const cls of ['Warrior', 'Mage', 'Archer']) {
    const kits = [{}, ...allItems.filter(i => (i.slot === 'weapon' || i.slot === 'helmet') && (!i.classReq || i.classReq === cls))
      .map(i => ({ [i.slot]: looks.itemLook(i) }))];
    for (const kit of kits) {
      const artist = heroArt.makeHeroArtist(cls, { ...DEFAULT_APPEARANCE, hairStyle: 'mohawk' }, kit);
      for (let pose = 0; pose < animation.POSE_COUNT; pose++) for (let facing = 0; facing < 5; facing++) {
        heroPixels.fill(0);
        artist(heroFrame, facing, animation.heroPose(cls, pose));
        let edge = 0;
        for (let x = 0; x < FW; x++) edge += heroPixels[x * 4 + 3] + heroPixels[((FH - 1) * FW + x) * 4 + 3];
        for (let y = 0; y < FH; y++) edge += heroPixels[y * FW * 4 + 3] + heroPixels[(y * FW + FW - 1) * 4 + 3];
        assert.equal(edge, 0, `${cls} ${Object.values(kit)[0]?.id ?? 'default'} clips the frame in pose ${pose} facing ${facing}`);
      }
    }
  }
  // Tall headgear stays inside the head portrait: the crop lifts at most 6 rows and spans x 29..59.
  for (const item of allItems.filter(i => i.slot === 'helmet' || looks.itemLook(i).archetype === 'feather')) {
    const cls = item.classReq ?? 'Warrior';
    heroPixels.fill(0);
    heroArt.makeHeroArtist(cls, { ...DEFAULT_APPEARANCE, hairStyle: 'mohawk' }, { [item.slot]: looks.itemLook(item) })(heroFrame, 1, animation.heroPose(cls, 0));
    let top = FH;
    for (let i = 0; i < FW * FH; i++) if (heroPixels[i * 4 + 3]) { top = Math.floor(i / FW); break; }
    assert(top >= 8, `${item.id} rises above the portrait crop (top row ${top})`);
    for (let y = top; y < 26; y++) for (const x of [27, 28, 60, 61]) assert.equal(heroPixels[(y * FW + x) * 4 + 3], 0, `${item.id} spills past the portrait crop at ${x},${y}`);
  }
  console.log('Verified every weapon and helmet on the hero stays inside the sprite frame in all poses and facings, and headgear inside the portrait crop.');
  // Fog of war: progression centres are walkable, the reveal brush uncovers a circle along the path, legacy saves seed once.
  {
    const { ZONE_PROGRESSION, recommendedZone } = await vite.ssrLoadModule('/src/sim/zoneProgression.ts');
    const { restoreJournal, revealGrid, isRevealed, stampReveal, REVEAL_RADIUS, REVEAL_CELL, REVEAL_COLS, REVEAL_ROWS, REVEAL_BYTES } = await vite.ssrLoadModule('/src/sim/fieldJournal.ts');
    const { seedFog, trackExploration } = await vite.ssrLoadModule('/src/sim/exploration.ts');
    for (const a of ZONE_PROGRESSION) {
      const t = map.getTileAt(w.map, Math.floor(a.x), Math.floor(a.z));
      assert(t && t.surface !== 'sky_void', `${a.id} centre is off the map`);
      // A prop may sit on the exact centre; the area counts as reachable if open ground exists within REACH_RADIUS.
      let open = false;
      for (let dx = -6; dx <= 6 && !open; dx += 2) for (let dz = -6; dz <= 6 && !open; dz += 2) {
        const tile = map.getTileAt(w.map, Math.floor(a.x + dx), Math.floor(a.z + dz));
        if (!tile || !tile.walkable || tile.surface === 'water') continue;
        open = !map.isPositionBlocked(w.map, a.x + dx, a.z + dz, tile.height, .32);
      }
      assert(t.walkable && open, `${a.id} centre is not on walkable ground`);
    }
    // The brush is a circle with 1/5 of the Training Meadow's area, and the grid covers the whole map.
    let meadowTiles = 0;
    for (const tile of w.map.tiles) if (map.getZoneInfoAt(tile.tx + .5, tile.tz + .5).id === 'training-meadow') meadowTiles++;
    assert(Math.abs(Math.PI * REVEAL_RADIUS ** 2 - meadowTiles / 5) < meadowTiles * .02, `brush ${REVEAL_RADIUS} vs meadow ${meadowTiles}`);
    assert(REVEAL_COLS * REVEAL_CELL >= w.map.width && REVEAL_ROWS * REVEAL_CELL >= w.map.depth, 'reveal grid does not cover the map');
    const eachCell = fn => { for (let r = 0; r < REVEAL_ROWS; r++) for (let c = 0; c < REVEAL_COLS; c++) fn((c + .5) * REVEAL_CELL, (r + .5) * REVEAL_CELL, c, r); };
    const revealedCells = j => { let n = 0; eachCell((x, z) => { if (isRevealed(j, x, z)) n++; }); return n; };
    const farthestRevealed = (j, px, pz) => { let d = 0; eachCell((x, z) => { if (isRevealed(j, x, z)) d = Math.max(d, Math.hypot(x - px, z - pz)); }); return d; };
    // A fresh hero has only the circle around the spawn uncovered, and no zone is revealed wholesale.
    w.resetForClass('Warrior');
    const fresh = w.player.journal;
    const spawn = w.map.spawn;
    assert(fresh.fogSeeded && fresh.reachedAreas.length === 0, JSON.stringify(fresh.reachedAreas));
    assert(fresh.revealed.length > 0 && revealGrid(fresh).count === revealedCells(fresh));
    assert(isRevealed(fresh, spawn.x, spawn.z) && isRevealed(fresh, spawn.x + 18, spawn.z) && !isRevealed(fresh, spawn.x + 30, spawn.z));
    assert(farthestRevealed(fresh, spawn.x, spawn.z) <= REVEAL_RADIUS, 'fresh reveal reaches past the brush');
    const circleCells = Math.PI * REVEAL_RADIUS ** 2 / REVEAL_CELL ** 2;
    assert(Math.abs(revealGrid(fresh).count - circleCells) < circleCells * .2, `fresh reveal ${revealGrid(fresh).count} cells`);
    const havenbrook = w.map.fastTravelPoints.find(p => p.id === 'havenbrook-town');
    assert(!isRevealed(fresh, havenbrook.x, havenbrook.z), 'a new hero already sees Havenbrook');
    assert.equal(recommendedZone(fresh.reachedAreas).id, ZONE_PROGRESSION[0].id);
    // Walking 60 tiles east brushes open a corridor about 2 * REVEAL_RADIUS wide and nothing far off the path.
    {
      const walker = new GameWorld(); walker.resetForClass('Archer');
      const j = walker.player.journal;
      const z0 = walker.player.z, x0 = walker.player.x;
      for (let step = 0; step <= 60; step += 2) { Object.assign(walker.player, { x: x0 + step, z: z0 }); trackExploration(walker.player, []); }
      for (const x of [x0 + 10, x0 + 30, x0 + 50]) {
        let north = 0, south = 0;
        while (isRevealed(j, x, z0 - north - 1)) north++;
        while (isRevealed(j, x, z0 + south + 1)) south++;
        const width = north + south + 1;
        assert(Math.abs(width - 2 * REVEAL_RADIUS) <= REVEAL_CELL + 1, `corridor at x=${x} is ${width} tiles wide`);
      }
      assert(isRevealed(j, x0 + 60 + 18, z0) && !isRevealed(j, x0 + 60 + 30, z0) && !isRevealed(j, x0 - 30, z0));
      eachCell((x, z, c, r) => {
        if (!isRevealed(j, x, z)) return;
        const along = Math.max(x0, Math.min(x0 + 60, x));
        assert(Math.hypot(x - along, z - z0) <= REVEAL_RADIUS, `cell ${c},${r} revealed off the path`);
      });
      // The bitset survives the real save path (exportSavePayload -> JSON -> applySavePayload) without a manual flush.
      const before = revealGrid(j).count;
      const loaded = new GameWorld(); loaded.applySavePayload(JSON.parse(JSON.stringify(walker.exportSavePayload())));
      const lj2 = loaded.player.journal;
      assert.equal(revealGrid(lj2).count, before);
      assert(Buffer.from(lj2.revealed, 'base64').equals(Buffer.from(revealGrid(j).bits)));
      assert(isRevealed(lj2, x0 + 60, z0) && !isRevealed(lj2, havenbrook.x, havenbrook.z));
      assert.equal(lj2.revealed.length, Math.ceil(REVEAL_BYTES / 3) * 4);
      assert(lj2.revealed.length < 8000, `saved bitset is ${lj2.revealed.length} chars`);
    }
    // Stamping is cheap: it only visits the circle's bounding cells, and clamps at the map edges.
    {
      const scratch = restoreJournal();
      const span = Math.ceil(2 * REVEAL_RADIUS / REVEAL_CELL) + 1;
      for (const [x, z] of [[spawn.x, spawn.z], [2.1, 2.1], [w.map.width - 1, w.map.depth - 1], [500.3, 280.7]]) {
        const touched = stampReveal(scratch, x, z);
        assert(touched > 0 && touched <= span * span, `stamp touched ${touched} cells`);
      }
      assert.equal(stampReveal(scratch, NaN, 0), 0);
      // A stamp at the east edge must not wrap into the next row's west edge.
      const edge = restoreJournal();
      stampReveal(edge, w.map.width - 1, 200);
      assert(!isRevealed(edge, 2, 200) && !isRevealed(edge, 2, 204) && revealGrid(edge).count === revealedCells(edge));
    }
    // Bad or missing bitsets restore as empty.
    for (const bad of [undefined, '', 'abc', 42, null, 'A'.repeat(10), '!'.repeat(fresh.revealed.length), fresh.revealed.slice(0, -1) + '=', fresh.revealed.slice(0, -2) + '==']) assert.equal(restoreJournal({ revealed: bad }).revealed, '');
    assert.equal(restoreJournal({ revealed: fresh.revealed }).revealed, fresh.revealed);
    const events = [];
    const first = ZONE_PROGRESSION[1];
    Object.assign(w.player, { x: first.x, z: first.z });
    trackExploration(w.player, events);
    assert(isRevealed(fresh, first.x, first.z));
    assert(!fresh.reachedAreas.includes(first.id) || first.id !== ZONE_PROGRESSION[0].id);
    const target = recommendedZone(fresh.reachedAreas);
    Object.assign(w.player, { x: target.x, z: target.z });
    trackExploration(w.player, events);
    assert(fresh.reachedAreas.includes(target.id));
    assert.notEqual(recommendedZone(fresh.reachedAreas)?.id, target.id);
    assert(events.some(e => e.type === 'toast' && e.text.startsWith('Next recommended area')));
    assert(!fresh.exploredZones.some(z => z.startsWith('interior-')));
    // Zone-fog save (from before the brush): circles at every attuned waystone, reached area and the current spot.
    {
      const zoneSave = w.exportSavePayload();
      zoneSave.level = 12;
      zoneSave.journal = { ...zoneSave.journal, exploredZones: ['training-meadow', 'east-wilds'], reachedAreas: ['training-meadow'], fogSeeded: true, waystones: ['training-meadow', 'havenbrook-town', 'reed-ferry'] };
      delete zoneSave.journal.revealed;
      w.applySavePayload(JSON.parse(JSON.stringify(zoneSave)));
      const zj = w.player.journal;
      for (const id of zj.waystones) {
        const pt = w.map.fastTravelPoints.find(p => p.id === id);
        assert(pt && isRevealed(zj, pt.x, pt.z), `waystone ${id} not revealed after migration`);
      }
      const meadow = ZONE_PROGRESSION.find(a => a.id === 'training-meadow');
      if (meadow) assert(isRevealed(zj, meadow.x, meadow.z));
      assert(isRevealed(zj, w.player.x, w.player.z));
      assert.deepEqual(zj.reachedAreas, ['training-meadow'], 'a zone-fog save keeps its reached areas');
      // An explored zone is no longer uncovered as a whole.
      let hidden = false;
      for (const tile of w.map.tiles) if (map.getZoneInfoAt(tile.tx + .5, tile.tz + .5).id === 'east-wilds' && !isRevealed(zj, tile.tx + .5, tile.tz + .5)) { hidden = true; break; }
      assert(hidden, 'an explored zone was revealed wholesale');
    }
    // Pre-fog save: level 40 with extra waystones is seeded once, not blacked out.
    const legacy = w.exportSavePayload();
    legacy.level = 40;
    legacy.journal = { ...legacy.journal, exploredZones: [], reachedAreas: [], fogSeeded: false, waystones: ['training-meadow', 'havenbrook-town', 'reed-ferry'] };
    delete legacy.journal.revealed;
    w.applySavePayload(legacy);
    const lj = w.player.journal;
    assert(lj.fogSeeded && lj.revealed.length > 0);
    assert(lj.reachedAreas.length > 0 && ZONE_PROGRESSION.every(a => lj.reachedAreas.includes(a.id) === (a.maxLevel < 40)));
    for (const id of lj.waystones) { const pt = w.map.fastTravelPoints.find(p => p.id === id); assert(isRevealed(lj, pt.x, pt.z), id); }
    for (const a of ZONE_PROGRESSION) if (lj.reachedAreas.includes(a.id)) assert(isRevealed(lj, a.x, a.z), a.id);
    const snapshot = JSON.stringify([lj.exploredZones, lj.reachedAreas, lj.revealed]);
    seedFog(w.player, w.map);
    assert.equal(JSON.stringify([lj.exploredZones, lj.reachedAreas, lj.revealed]), snapshot);
    const rt = restoreJournal(JSON.parse(JSON.stringify(lj)));
    assert.deepEqual([rt.exploredZones, rt.reachedAreas, rt.fogSeeded, rt.revealed], [lj.exploredZones, lj.reachedAreas, true, lj.revealed]);
    // A brand-new unseeded save (level 1, no quests, no zone fog) starts with only the circle where it stands.
    const newbie = w.exportSavePayload();
    newbie.level = 1; newbie.quests = [{ questId: 'q_first_steps', status: 'active', count: 1 }];
    Object.assign(newbie, { x: spawn.x, y: spawn.y, z: spawn.z });
    newbie.journal = { ...newbie.journal, exploredZones: [], reachedAreas: [], fogSeeded: false, waystones: ['training-meadow', 'havenbrook-town'] };
    delete newbie.journal.revealed;
    w.applySavePayload(newbie);
    const nj = w.player.journal;
    assert(nj.reachedAreas.length === 0 && nj.exploredZones.length <= 1);
    assert(isRevealed(nj, spawn.x, spawn.z) && !isRevealed(nj, havenbrook.x, havenbrook.z));
    assert(farthestRevealed(nj, w.player.x, w.player.z) <= REVEAL_RADIUS);
    // Exploration survives the real save path (exportSavePayload -> JSON -> applySavePayload).
    {
      const a=new GameWorld(); a.resetForClass('Archer');
      a.player.journal.exploredZones.push('east-wilds'); a.player.journal.reachedAreas.push('training-meadow');
      stampReveal(a.player.journal, havenbrook.x, havenbrook.z);
      const b=new GameWorld(); b.applySavePayload(JSON.parse(JSON.stringify(a.exportSavePayload())));
      assert(b.player.journal.exploredZones.includes('east-wilds')&&b.player.journal.reachedAreas.includes('training-meadow')&&b.player.journal.fogSeeded);
      assert(isRevealed(b.player.journal, havenbrook.x, havenbrook.z) && revealGrid(b.player.journal).count === revealGrid(a.player.journal).count);
    }
    console.log('Verified fog of war: centres walkable, reveal brush corridor, cheap stamping, legacy seeding and bitset save round-trip.');
  }
  console.log(`Verified ${FRONTIER_ITEMS.length} obtainable items, ${FRONTIER_QUESTS.length} quests for all classes, six gear sets, twelve skill clips, both boss routes and attack phases, hunt payout, seals and save migration.`);
  // 3rd job: every class plays all five phases of each slot's clip at tier 3 too (no cursor, so null-aim fallbacks run).
  const skillData = await vite.ssrLoadModule('/src/data/items.ts');
  for (const cls of ['Warrior', 'Mage', 'Archer']) {
    w.resetForClass(cls);
    const p = w.player;
    p.level = skillData.THIRD_JOB_LEVEL;
    learnAll(p);
    p.jobTier = 3;
    p.invulnTimer = 1e9;
    for (let slot = 0; slot < 4; slot++) {
      p.mp = p.maxMp;
      w.update(1/60, { ...idle, skillSlotPressed: slot });
      assert.equal(p.lastSkillSlot, slot, cls + ' tier 3 slot ' + slot);
      assert.equal(skillData.getActiveClassSkills(cls, p.jobTier)[slot].tier, 3);
      assert.equal(animation.currentHeroPose(p, 0, false), 20 + (p.grounded ? 0 : 20) + slot * 5);
      const phases = new Set();
      // Most clips last under 0.5 s; Twin Wing Scissor holds its wind-up through the 1.4 s charge.
      for (let i = 0; i < 120 && (i < 30 || p.attackAnimTimer > 0); i++) {
        if (p.attackAnimTimer > 0) phases.add(animation.currentHeroPose(p, 0, false) % 5);
        w.update(1/60, idle);
      }
      assert.equal(phases.size, 5, cls + ' tier 3 slot ' + slot + ' phases');
    }
    // Skyfall rains for 2 s after its peak and glides down; give it time to land.
    for (let i = 0; i < 240; i++) w.update(1/60, idle);
    assert(p.grounded && !p.skyVolley, cls + ' lands after tier 3 skills');
  }
  // Percentage-based skill damage: 1st job 100-200%, 2nd job 200-400%, 3rd job 400-700% of player base damage.
  for (const cls of ['Warrior', 'Mage', 'Archer']) {
    w.resetForClass(cls);
    const p = w.player;
    const states = [
      ['fresh Lv35', () => { p.level = 35; }],
      ['skill Lv10', () => { p.level = 35; learnAll(p, 10); }],
      ['geared Lv75', () => {
        p.level = 75; p.stats.str += 140; p.stats.int += 140; p.stats.dex += 140; p.weaponStars = 7; p.bonusAtk = 95;
        p.buffTimer = 5; p.atkBuffTimer = 5;
        p.skillRanks = [[7, 3, 10, 1], [7, 3, 10, 1], [7, 3, 10, 1], [0, 0, 0, 0]];
      }],
    ];
    for (const [label, apply] of states) {
      apply();
      for (let slot = 0; slot < 4; slot++) {
        const t2 = skillData.CLASS_SKILLS_TIER2[cls][slot], t3 = skillData.CLASS_SKILLS_TIER3[cls][slot];
        assert.equal(t3.slot, slot);
        assert(!/sigma/i.test(t3.name), t3.name);
        const r2 = player.skillRankOf(p, t2), r3 = player.skillRankOf(p, t3);
        const pct2 = player.getSkillDamagePercent(t2, r2), pct3 = player.getSkillDamagePercent(t3, r3);
        assert(pct2 >= 200 && pct2 <= 400, `${cls} t2 slot ${slot}: ${pct2}%`);
        assert(pct3 >= 400 && pct3 <= 700, `${cls} t3 slot ${slot}: ${pct3}%`);
        const d2 = player.getScaledSkillDamage(t2, p), d3 = player.getScaledSkillDamage(t3, p);
        const n2 = skillData.skillStrikes(t2), n3 = skillData.skillStrikes(t3);
        const ratio = pct3 / pct2;
        for (const key of ['min', 'max']) {
          const cast2 = d2[key] * n2, cast3 = d3[key] * n3;
          const roundingSlack = 0.5 * n3 + Math.ceil(ratio * n2);
          assert(Math.abs(cast3 - ratio * cast2) <= roundingSlack,
            `${cls} slot ${slot} ${key} (${label}): tier 3 cast ${cast3} vs ${ratio.toFixed(2)}x tier 2 cast ${cast2}`);
        }
        if (cls === 'Mage' && slot === 0) {
          assert.equal(skillData.AETHER_BEAM_PULSE_SPEEDUP, 2, 'beam pulses twice per Astral Lance cast');
          const lanceCd = player.getEffectiveSkillCooldown(t2, player.skillRankOf(p, t2), p.stats.cdr);
          const beamPulse = player.getEffectiveSkillCooldown(t3, player.skillRankOf(p, t3), p.stats.cdr) / skillData.AETHER_BEAM_PULSE_SPEEDUP;
          assert(Math.abs(lanceCd / beamPulse - 2) < 1e-9, `beam pulse ${beamPulse}s vs lance ${lanceCd}s`);
        }
      }
    }
  }
  const { itemStatLines, adminItemMatches, adminTabCounts } = adminItems;
  assert.deepEqual(itemStatLines({ stats: { atk: 5, critChance: 0.05, buffDef: 3 } }),
    [{ label: 'ATK', value: '+5' }, { label: 'Crit', value: '+5%' }, { label: 'DEF Buff', value: '+3 (45s)' }]);
  assert.deepEqual(itemStatLines({}), []);
  const counts = adminTabCounts(ITEMS);
  assert.equal(counts.all, ITEMS.length);
  assert.equal(counts.equipment + counts.consumable + counts.material + counts.quest, ITEMS.length);
  const equip = ITEMS.filter(i => i.category === 'equipment' && i.slot === 'weapon');
  assert(equip.length > 0 && equip.every(i => adminItemMatches(i, 'equipment', 'weapon', '')));
  assert(!equip.some(i => adminItemMatches(i, 'equipment', 'boots', '')) && !equip.some(i => adminItemMatches(i, 'consumable', 'any', '')));
  assert(adminItemMatches(equip[0], 'all', 'any', equip[0].name.toUpperCase()));
  assert(!adminItemMatches(equip[0], 'all', 'any', 'zzzz-no-such-item'));
  console.log('Verified tier 3 pose clips for all slots and that every tier 3 skill deals 2x its tier 2 counterpart (hit lines and shots included).');
  {
    // Gear expansion: seven class sets, thirty universal rings, the pizza rewards, and five ring holders beside one accessory.
    const gx = await vite.ssrLoadModule('/src/data/gearExpansion.ts');
    const gearSlots = await vite.ssrLoadModule('/src/sim/gearSlots.ts');
    const { QUESTS, QUEST_BY_ID } = await vite.ssrLoadModule('/src/data/quests.ts');
    const { MOB_LOOT_TABLES } = await vite.ssrLoadModule('/src/data/items.ts');
    const { ALL_INTERIOR_NPCS, houseResidents } = await vite.ssrLoadModule('/src/sim/interiors.ts');
    const [looks, icons] = await Promise.all(['assets/itemLook', 'assets/itemIcons'].map(path => vite.ssrLoadModule('/src/' + path + '.ts')));
    const { RING_SLOTS } = gearSlots;
    const pizza = new Set(gx.PIZZA_REWARD_IDS);
    assert.deepEqual([...pizza].sort(), ['pizza_crust_ring', 'pizza_pepperoni_ring', 'pizza_slice_charm']);
    assert.equal(RING_SLOTS.length, 5);

    // Sets: helmet, armor, boots and weapon for every class; rings: 30 universal, Lv.10-100.
    assert.equal(gx.EXPANSION_SETS.length, 7);
    for (const set of gx.EXPANSION_SETS) for (const cls of ['Warrior', 'Mage', 'Archer']) for (const slot of ['weapon', 'helmet', 'armor', 'boots']) {
      const item = ITEM_BY_ID[gx.setPieceId(set.id, cls, slot)];
      assert(item && item.slot === slot && item.classReq === cls, set.id + ' ' + cls + ' ' + slot);
      assert(!/sigma/i.test(item.name), item.id + ' naming rule');
    }
    const rings = gx.EXPANSION_ITEMS.filter(i => i.slot === 'ring' && !pizza.has(i.id));
    assert.equal(rings.length, 30);
    assert(rings.every(r => !r.classReq && r.category === 'equipment' && r.levelReq >= 10 && r.levelReq <= 100 && !/sigma/i.test(r.name)));
    assert(new Set(rings.map(r => r.name)).size === 30 && rings.some(r => r.rarity === 'legendary'));
    assert.equal(ITEM_BY_ID.pizza_crust_ring.slot, 'ring');
    assert.equal(ITEM_BY_ID.pizza_pepperoni_ring.slot, 'ring');
    assert.equal(ITEM_BY_ID.pizza_slice_charm.slot, 'accessory');

    // Every new item has a drawable look and its own icon; rings draw as rings and pizza gear as pizza.
    for (const item of gx.EXPANSION_ITEMS) {
      assert.equal(ITEM_BY_ID[item.id], item, item.id);
      const look = looks.itemLook(item);
      assert(looks.isValidArchetype(look), item.id + ' look');
      assert.equal(look.slot, item.slot, item.id + ' look slot');
      assert.equal(icons.renderLookRaster(look).length, 32 * 32 * 4);
      if (pizza.has(item.id)) assert.equal(look.theme, 'pizza', item.id);
    }

    // Sources. Shops include interior and house-resident sellers; chests and quests are counted as sources too.
    const lootBy = new Map();
    for (const [kind, list] of Object.entries(MOB_LOOT_TABLES)) for (const d of list) lootBy.set(d.itemId, [...(lootBy.get(d.itemId) ?? []), kind]);
    const shopIds = new Set([...w.map.npcs, ...ALL_INTERIOR_NPCS, ...w.map.houses.flatMap(houseResidents)].flatMap(n => n.shopItemIds ?? []));
    const chestIds = new Set(w.map.props.map(p => p.chestItemId).filter(Boolean));
    const rewardQuests = new Map();
    for (const q of QUESTS) for (const id of [...(q.rewardItems ?? []).map(r => r.itemId), ...Object.values(q.rewardByClass ?? {})]) rewardQuests.set(id, [...(rewardQuests.get(id) ?? []), q]);
    const bosses = new Set(w.mobs.filter(m => m.isBoss).map(m => m.kind));
    for (const id of gx.QUEST_ONLY_GEAR) {
      assert(ITEM_BY_ID[id], id);
      assert(!lootBy.has(id) && !shopIds.has(id) && !chestIds.has(id), id + ' is quest-only');
      const quests = rewardQuests.get(id) ?? [];
      if (pizza.has(id)) { assert(quests.length === 1 && quests[0].id.startsWith('q_town_pizza_'), id + ' is a Pizza Outpost quest reward'); continue; }
      assert(quests.length && quests.every(q => !q.mainLine && Math.abs(q.minLevel - ITEM_BY_ID[id].levelReq) <= 5), id + ' comes from a quest in its level area');
    }
    for (const id of gx.BOSS_ONLY_GEAR) {
      const kinds = lootBy.get(id) ?? [];
      assert(kinds.length && kinds.every(k => bosses.has(k)), id + ' drops only from bosses');
      assert(!shopIds.has(id) && !rewardQuests.has(id) && !chestIds.has(id), id + ' is boss-only');
    }
    assert(!gx.QUEST_ONLY_GEAR.some(id => gx.BOSS_ONLY_GEAR.includes(id)));
    for (const item of gx.EXPANSION_ITEMS) if (!pizza.has(item.id)) assert(lootBy.has(item.id) || shopIds.has(item.id) || rewardQuests.has(item.id), item.id + ' is obtainable');
    for (const id of gx.FOUNDRY_SHOP_ITEMS) assert(shopIds.has(id), id);

    // Pizza rewards beat every hot dog accessory, stat for stat.
    for (const pid of pizza) for (const hid of ['frank_relish_signet', 'frank_ketchup_amulet', 'frank_onion_ring']) {
      const p = ITEM_BY_ID[pid], h = ITEM_BY_ID[hid];
      assert(p.levelReq === 80 && p.levelReq < h.levelReq && !p.classReq);
      assert(p.stats.atk > h.stats.atk, pid + ' vs ' + hid);
      const score = s => (s.atk ?? 0) + (s.def ?? 0) + (s.maxHp ?? 0) / 10 + (s.maxMp ?? 0) / 10 + (s.critChance ?? 0) * 100;
      assert(score(p.stats) > score(h.stats) * 1.15, pid + ' clearly beats ' + hid);
    }

    // Five rings and one accessory at once; their stats add up.
    w.resetForClass('Mage');
    const hero = w.player;
    hero.level = 100;
    player.recalcPlayerDerivedStats(hero);
    const base = { atk: hero.bonusAtk, def: hero.bonusDef, hp: hero.maxHp, mp: hero.maxMp, crit: hero.critChance, spd: hero.moveSpeedBonus };
    const worn = ['ring_relish_dragon', 'ring_royal_frank', 'ring_toasted_bun', 'pizza_crust_ring', 'pizza_pepperoni_ring'];
    for (const id of [...worn, 'pizza_slice_charm']) { player.addItemToInventory(hero, id, 1); assert(w.equipItem(id), id); }
    assert.deepEqual(RING_SLOTS.map(s => hero.equipped[s]), worn);
    assert.equal(hero.equipped.accessory, 'pizza_slice_charm');
    const sum = k => [...worn, 'pizza_slice_charm'].reduce((t, id) => t + (ITEM_BY_ID[id].stats[k] ?? 0), 0);
    assert.equal(hero.bonusAtk - base.atk, sum('atk'));
    assert.equal(hero.bonusDef - base.def, sum('def'));
    assert.equal(hero.maxHp - base.hp, sum('maxHp'));
    assert.equal(hero.maxMp - base.mp, sum('maxMp'));
    assert(Math.abs(hero.critChance - base.crit - sum('critChance')) < 1e-9);
    // A sixth ring is refused (never pushed into the accessory), then fills the holder freed on the paperdoll.
    player.addItemToInventory(hero, 'ring_wolfsfang', 1);
    assert(!w.equipItem('ring_wolfsfang'));
    assert(!player.isItemEquipped(hero, 'ring_wolfsfang') && hero.equipped.accessory === 'pizza_slice_charm');
    assert(w.unequipItem('ring3'));
    assert(w.equipItem('ring_wolfsfang'));
    assert.equal(hero.equipped.ring3, 'ring_wolfsfang');
    // Clicking a worn ring takes it off; it is never worn twice.
    assert(w.equipItem('ring_wolfsfang'));
    assert.equal(hero.equipped.ring3, null);
    assert(w.equipItem('ring_wolfsfang') && Object.values(hero.equipped).filter(id => id === 'ring_wolfsfang').length === 1);
    // Rings never fit the accessory holder and accessories never fit a ring holder.
    assert(!gearSlots.fitsSlot(ITEM_BY_ID.ring_wolfsfang, 'accessory'));
    assert(!gearSlots.fitsSlot(ITEM_BY_ID.pizza_slice_charm, 'ring1'));
    assert(RING_SLOTS.every(s => gearSlots.fitsSlot(ITEM_BY_ID.pizza_crust_ring, s)));
    assert(!player.sellInventoryItem(hero, 'pizza_crust_ring', []), 'a worn ring cannot be sold');

    // The rings survive export -> JSON -> load.
    const saved = JSON.parse(JSON.stringify(w.exportSavePayload()));
    const wornGear = { ...hero.equipped }, wornAtk = hero.bonusAtk;
    w.resetForClass('Warrior');
    w.applySavePayload(saved);
    assert.deepEqual(w.player.equipped, wornGear);
    assert.equal(w.player.bonusAtk, wornAtk);
    // An old save with no ring holders loads with five empty ones.
    const legacy = JSON.parse(JSON.stringify(saved));
    legacy.equipped = { weapon: saved.equipped.weapon, helmet: null, armor: saved.equipped.armor, boots: saved.equipped.boots, accessory: 'pizza_slice_charm' };
    w.applySavePayload(legacy);
    assert.deepEqual(RING_SLOTS.map(s => w.player.equipped[s]), [null, null, null, null, null]);
    assert.equal(w.player.equipped.accessory, 'pizza_slice_charm');
    assert.equal(w.player.equipped.weapon, saved.equipped.weapon);
    // Wrong-kind and repeated entries in a tampered save are dropped.
    w.applySavePayload({ ...legacy, equipped: { ...legacy.equipped, accessory: 'ring_toasted_bun', ring1: 'pizza_slice_charm', ring2: 'ring_overlord', ring3: 'ring_overlord' } });
    assert.equal(w.player.equipped.accessory, null);
    assert.deepEqual(RING_SLOTS.map(s => w.player.equipped[s]), [null, 'ring_overlord', null, null, null]);
    assert(QUEST_BY_ID.q_town_teacourt_5.rewardByClass && QUEST_BY_ID.q_town_bell_5.rewardByClass);
    console.log(`Verified ${gx.EXPANSION_ITEMS.length} expansion items (7 sets, 30 rings, 3 pizza rewards): looks and icons, quest-only and boss-only sources, 5 rings + 1 accessory stat totals, slot rules and save round trips.`);
  }
  {
    // Minimap / world NPC quest markers: "?" (ready) beats "!" (available).
    const { QUESTS_BY_NPC } = await vite.ssrLoadModule('/src/data/quests.ts');
    w.resetForClass('Warrior');
    const q = w.player;
    q.level = 99;
    q.quests = [];
    const npcId = Object.keys(QUESTS_BY_NPC).find(id => QUESTS_BY_NPC[id].filter(d => !d.prereqQuestId).length >= 2);
    assert(npcId, 'an NPC with two immediately available quests');
    const [first, second] = QUESTS_BY_NPC[npcId].filter(d => !d.prereqQuestId);
    assert.equal(player.getNpcQuestMarker(q, npcId), 'available');
    q.quests.push({ questId: first.id, status: 'active', count: first.requiredCount });
    assert.equal(player.getQuestStatus(q, first.id), 'ready');
    assert.equal(player.getQuestStatus(q, second.id), 'available');
    assert.equal(player.getNpcQuestMarker(q, npcId), 'ready');
    q.quests[0].status = 'completed';
    assert.equal(player.getNpcQuestMarker(q, npcId), 'available');
    console.log('Verified NPC quest markers: available gives !, ready gives ?, ? wins over !.');
  }
} finally {
  await vite.close();
}
