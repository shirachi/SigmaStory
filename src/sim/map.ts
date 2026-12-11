import { dressBuilding } from './architecture';
import { localDialogue } from './regionalDialogue';
import { addXenonEscapes } from './xenonTerrain';
import { buildHotDogKingdom } from './hotDogKingdom';
import { dressWorld } from './worldDressing';
import { furnishTrainingGrounds } from './trainingGrounds';
import { addHotDogGate } from './hotDogGate';
import { buildPizzaOutpost } from './pizzaOutpost';
import { addGoldenBell } from './goldenBell';
import { buildIceShrine } from './iceShrine';
import { buildTravellerHomes } from './travellerHomes';
import { buildCinderTower } from './cinderTower';
import { buildSaltwatch } from './saltwatch';
import { addLandmarks } from './landmarks';
import { addTownQuestNpcs } from './townQuestNpcs';
import { addMainQuestNpcs } from './mainQuestNpcs';
import { catalogHouses } from './interiors';
import { furnishRegions } from './regionScenery';
// Build in the original 854-wide space; padWest() shifts everything east at the end.
import {
  legacyAuthoredX as authoredX, authoredZ, LEGACY_WORLD_WIDTH as WORLD_WIDTH, WEST_PAD, WORLD_DEPTH, WORLD_WIDTH as PADDED_WORLD_WIDTH, legacyWorldBounds as worldBounds, legacyWorldX as worldX, worldZ,
} from './worldLayout';
import { GameMap, MapProp, MapTile, PropKind } from './types';
import { BUILDING_KINDS, forgetPropCaches, isPositionBlocked, markSpawnSurvey } from './mapCollision';
import { roadWaystones } from './silkRoad';
import { frontierTravel } from './frontierMap';
import { ALIEN_Z, MAP_DEPTH, MAP_WIDTH, OZ, SKY_Z, TMX, TMZ, XENON_GATE_X, XENON_WALL_Z } from './worldBands';
import { getZoneInfoAt, legacyZoneAt } from './zones';
import { worldNpcs } from './worldNpcs';
import { buildWorldRegions } from './worldRegions';
import { paintPonds, paintRiftAndCoast } from './pondsAndCoast';
import { createTilePainter } from './tilePainter';
import { paintCitadelValley, paintHighlands, paintSkyIslands } from './worldTerrain';
import { furnishHavenbrook, furnishMeadow } from './homeProps';
import { createPropPlacer } from './propPlacer';
import {
  furnishCourtyards,
  furnishOutskirts,
  furnishSkyTown,
  furnishXenonBorder,
  scatterWilderness,
} from './wildProps';

export * from './worldBands';
export { getZoneInfoAt } from './zones';
export {
  BUILDING_KINDS, getPropWorldHalfExtents, getTileAt, getTileIndex, getTrainingDummies, isInsidePond, isPositionBlocked,
  organicOvalRadiusScale, resolveEntityPosition, sampleSupportHeight, spawnSurvey,
} from './mapCollision';

/** Moves every tile and placed thing east by WEST_PAD, opening the western strip. */
function padWest(world: GameMap): void {
  const tiles: MapTile[] = new Array(PADDED_WORLD_WIDTH * world.depth);
  for (let tz = 0; tz < world.depth; tz++) {
    for (let tx = 0; tx < PADDED_WORLD_WIDTH; tx++) {
      const old = tx >= WEST_PAD ? world.tiles[tz * world.width + tx - WEST_PAD] : undefined;
      tiles[tz * PADDED_WORLD_WIDTH + tx] = old ? { ...old, tx, tz } : { tx, tz, height: -10, walkable: false, surface: 'sky_void' };
    }
  }
  const shift = <T extends { x: number }>(p: T) => { p.x += WEST_PAD; };
  world.props.forEach(shift);
  world.npcs.forEach(shift);
  world.settlements.forEach(shift);
  world.fastTravelPoints.forEach(shift);
  world.ponds.forEach(p => { p.cx += WEST_PAD; });
  shift(world.spawn);
  shift(world.townSpawn);
  for (const bounds of [world.zones.bossCaldera, world.zones.skyBossArena]) {
    bounds.minX += WEST_PAD;
    bounds.maxX += WEST_PAD;
  }
  world.tiles = tiles;
  world.width = PADDED_WORLD_WIDTH;
}

export function createTrainingMeadowMap(): GameMap {
  const tiles: MapTile[] = new Array(MAP_WIDTH * MAP_DEPTH);

  for (let tz = 0; tz < MAP_DEPTH; tz++) {
    for (let tx = 0; tx < MAP_WIDTH; tx++) {
      const idx = tz * MAP_WIDTH + tx;
      if (tz < SKY_Z) {
        tiles[idx] = { tx, tz, height: -10, surface: 'sky_void', walkable: false };
        continue;
      }
      const hash = (tx * 37 + tz * 17 + tx * tz * 3) % 23;
      const isFlower = hash === 0 || hash === 7 || hash === 15;
      tiles[idx] = {
        tx,
        tz,
        height: 0,
        surface: isFlower ? 'grass_flower' : 'grass',
        walkable: true,
      };
    }
  }

  const painter = createTilePainter(tiles);
  paintHighlands(painter);
  paintCitadelValley(painter);
  paintSkyIslands(painter);
  const ponds = paintPonds(painter);
  paintRiftAndCoast(painter);

  const placer = createPropPlacer(tiles);
  const { props } = placer;
  furnishMeadow(placer);
  furnishHavenbrook(placer);
  furnishOutskirts(placer);
  furnishSkyTown(placer);
  furnishCourtyards(placer);
  scatterWilderness(placer);
  furnishXenonBorder(placer);

  // =========================================================================
  // WORLD NPCs, MASTER SIGMA RUMORS, VERMILION KILNS QUEST GIVER & TALKING MONSTERS!
  // =========================================================================
  const npcs = worldNpcs();

  // Auto-snap every NPC's baseY cleanly onto actual terrain height!
  for (const npc of npcs) {
    const t = tiles[Math.floor(npc.z) * MAP_WIDTH + Math.floor(npc.x)];
    if (t && t.surface !== 'sky_void') npc.baseY = t.height;
  }

  const fastTravelPoints = [
    { id: 'havenbrook-town', name: 'Havenbrook Town (Safe Town Hub)', region: 'Region 2', minLevel: 0, x: 218.5, y: 0.18, z: 162.0 },
    { id: 'training-meadow', name: 'Training Meadow (Lv.1–3 · Spawn)', region: 'Region 1', minLevel: 1, x: 134.5 + TMX, y: 0.12, z: 173.8 + TMZ },
    { id: 'east-wilds', name: 'East Wilds (Lv.1–5 · Slimes & Goblins)', region: 'Region 1', minLevel: 2, x: 304.0, y: 0.0, z: 246.0 },
    { id: 'frostpeak-mountains', name: 'Frostpeak Mountains (Lv.5–10 · Snow)', region: 'Region 1', minLevel: 5, x: 102.0, y: 1.28, z: 246.0 },
    { id: 'whispering-woods', name: 'Whispering Woods (Lv.6–10 · Undead)', region: 'Region 1', minLevel: 6, x: 422.0, y: 0.0, z: 246.0 },
    { id: 'glacier-ridge', name: 'Glacier Ridge (Lv.7–11 · Frost Wolves)', region: 'Region 2', minLevel: 7, x: 74.0, y: 0.68, z: 156.0 },
    { id: 'obsidian-cinderlands', name: 'Obsidian Cinderlands (Lv.11–15 · Lava)', region: 'Region 2', minLevel: 11, x: 326.0, y: 0.32, z: 158.0 },
    { id: 'sky-stairs', name: 'Twisting Sky Staircase Base (Lv.12+)', region: 'Region 2', minLevel: 12, x: 256.0, y: 0.14, z: SKY_Z + 6.0 },
    { id: 'ignis-caldera', name: 'Caldera of Ignis (Lv.14–18 · Ignis Rex)', region: 'Region 2', minLevel: 14, x: 432.0, y: 0.62, z: 158.0 },
    { id: 'aethermoor-ruins', name: 'Aethermoor Ruins (Lv.14–18 · Sky Town)', region: 'Region 3', minLevel: 15, x: 254.0, y: 7.65, z: 72.0 },
    { id: 'storm-sanctuary', name: 'Storm Sanctuary (Lv.18–22 · Cloud Boss)', region: 'Region 3', minLevel: 18, x: 294.0, y: 8.05, z: 45.0 },
    ...frontierTravel,
    ...roadWaystones({ tiles, width: MAP_WIDTH }),
    { id: 'xenon-expanse', name: 'Xenon Expanse (Lv.70–85+ · Alien Rift)', region: 'Region 5', minLevel: 70, x: XENON_GATE_X, y: 0.16, z: ALIEN_Z + 16.0 },
  ].sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));

  // Keep authored landmark IDs stable so opened chests and discoveries survive the expansion.
  const translate = <T extends {x:number; z:number}>(point:T):T => ({...point, x:worldX(point.x,point.z), z:worldZ(point.z)});
  const expandedTiles: MapTile[] = [];
  for (let tz=0;tz<WORLD_DEPTH;tz++) {
    const oldZ = Math.min(MAP_DEPTH-1,Math.floor(authoredZ(tz+.5)));
    for (let tx=0;tx<WORLD_WIDTH;tx++) {
      const oldX = Math.floor(authoredX(tx+.5,oldZ));
      const tile = oldX >= 0 && oldX < MAP_WIDTH ? tiles[oldZ*MAP_WIDTH+oldX] : undefined;
      expandedTiles.push(tile ? {...tile,tx,tz} : {tx,tz,height:-10,walkable:false,surface:'sky_void'});
    }
  }
  const existingGuards=props.filter(prop=>prop.kind==='alien_guard');
  const expandedProps = props.filter(prop=>prop.kind!=='alien_guard').map(prop => {
    if (prop.kind !== 'alien_wall' && prop.kind !== 'alien_gate_seal') return translate(prop);
    const left = worldX(prop.x-prop.halfWidth,prop.z);
    const right = worldX(prop.x+prop.halfWidth,prop.z);
    return {...translate(prop),x:(left+right)/2,halfWidth:(right-left)/2};
  });
  // A uniform interval along both wall runs, removing the 2 closest shooting laser guards to the gate!
  const sides=existingGuards.reduce<[MapProp[],MapProp[]]>((all,p)=>{
    all[p.x<XENON_GATE_X?0:1].push(p);
    return all;
  },[[],[]]);
  const guardCount=sides.reduce((count,side)=>count+3*(side.length-1)+1,0);
  const guardStart=worldX(Math.min(...sides[0].map(p=>p.x)),XENON_WALL_Z);
  const guardEnd=worldX(Math.max(...sides[1].map(p=>p.x)),XENON_WALL_Z);
  const gateLeft=worldX(XENON_GATE_X-6.5,XENON_WALL_Z), gateRight=worldX(XENON_GATE_X+6.5,XENON_WALL_Z);
  const leftWidth=gateLeft-guardStart,rightWidth=guardEnd-gateRight;
  const leftCount=Math.round((guardCount-2)*leftWidth/(leftWidth+rightWidth))+1;
  const rightCount=guardCount-leftCount;
  const step=Math.min(leftWidth/(leftCount-1),rightWidth/(rightCount-1));
  for(const [side,start,count] of [[0,gateLeft,leftCount],[1,gateRight,rightCount]]){
    const sample=sides[side][0];
    // Start at i = 1 to remove the 2 laser guards closest to the Xenon Gate entrance!
    for(let i=1;i<count;i++){
      const x=start+(side===0?-1:1)*step*i;
      expandedProps.push({...translate(sample),id:'wall-sentinel-'+side+'-'+i,x});
    }
  }
  const world:GameMap = {
    id: 'become-sigma-world',
    houses: [],
    settlements: [],
    name: 'Training Meadow',
    subtitle: 'Zone 01 · Starter Grounds',
    width: WORLD_WIDTH,
    depth: WORLD_DEPTH,
    tiles: expandedTiles,
    props: expandedProps,
    ponds: ponds.map(pond => ({
      ...pond,
      cx: worldX(pond.cx,pond.cz),
      cz: worldZ(pond.cz),
      rz: (worldZ(pond.cz+pond.rz)-worldZ(pond.cz-pond.rz))/2,
      rx: (worldX(pond.cx+pond.rx,pond.cz)-worldX(pond.cx-pond.rx,pond.cz))/2,
    })),
    npcs: npcs.map(translate),
    spawn: translate({ x: 134.5 + TMX, y: 0.12, z: 173.8 + TMZ }),
    townSpawn: translate({ x: 218.5, y: 0.18, z: 162.0 }),
    fastTravelPoints: fastTravelPoints.map(translate),
    zones: {
      westSnow: { minX: 28, maxX: 160, minZ: 214, maxZ: 278 },
      eastWilds: { minX: 266, maxX: 378, minZ: 212, maxZ: 280 },
      whisperingWoods: { minX: 388, maxX: 488, minZ: 212, maxZ: 280 },
      glacierRidge: { minX: 24, maxX: 144, minZ: SKY_Z + 14, maxZ: OZ - 8 },
      cinderlands: { minX: 300, maxX: 396, minZ: SKY_Z + 14, maxZ: OZ - 8 },
      bossCaldera: worldBounds({ minX: 422, maxX: 480, minZ: SKY_Z + 22, maxZ: SKY_Z + 74 }),
      skyRuins: { minX: 176, maxX: 262, minZ: 22, maxZ: 68 },
      skyBossArena: worldBounds({ minX: 294, maxX: 338, minZ: 24, maxZ: 66 }),
    },
  };
  addLandmarks(world,(x,z)=>legacyZoneAt(x,z).id);

  buildWorldRegions(world, placer.newPropId);

  addXenonEscapes(world,worldZ(ALIEN_Z),world.fastTravelPoints.find(p=>p.id==='xenon-expanse')!);
  dressWorld(world, legacyZoneAt);
  world.props.push(...furnishRegions(world.tiles,world.props,(x,z)=>legacyZoneAt(x,z).id,world.width));

  // --- E. RANDOMIZED NATURAL ASSET SIZES (0.5× to 2.0×) — Excludes man-made props (crates, barrels, tables, stalls, houses)! ---
  const NATURAL_SCALE_KINDS = new Set<PropKind>([
    'tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'plum_tree', 'bamboo', 'tea_bush',
    'bush', 'flower_bed', 'reeds', 'river_lotus', 'rock', 'boulder_large', 'rock_spire',
    'obsidian_crystal', 'ice_crystal', 'magma_vent', 'coral_arch', 'cloud_puff', 'alien_spire',
  ]);
  for (const prop of world.props) {
    if (NATURAL_SCALE_KINDS.has(prop.kind)) {
      const h = Math.sin(prop.x * 127.1 + prop.z * 311.7) * 43758.5453;
      const frac = h - Math.floor(h);
      const s = Number((0.5 + frac * 1.5).toFixed(2)); // 0.5× to 2.0× natural variation!
      prop.scale = s;
      const physScale = Math.min(1.55, Math.max(0.55, s));
      prop.halfWidth = Number((prop.halfWidth * physScale).toFixed(2));
      prop.halfDepth = Number((prop.halfDepth * physScale).toFixed(2));
      prop.height = Number((prop.height * Math.min(1.5, Math.max(0.6, s))).toFixed(2));
    }
  }
  for(const prop of world.props){
    if(!BUILDING_KINDS.has(prop.kind))continue;
    const center=world.settlements.find(s=>s.id===prop.settlementId)??prop;
    dressBuilding(prop,legacyZoneAt(center.x,center.z));
  }
  world.npcs.forEach((npc,i)=>{
    npc.dialogueZone=legacyZoneAt(npc.x,npc.z).id;
    localDialogue(npc,npc.dialogueZone,i,0);
  });
  padWest(world);
  buildHotDogKingdom(world);
  addHotDogGate(world, getZoneInfoAt);
  buildPizzaOutpost(world, getZoneInfoAt);
  addGoldenBell(world, getZoneInfoAt);
  furnishTrainingGrounds(world, getZoneInfoAt);
  // Monster spawn sampling sees the world as it was before the landmark places, so their props never
  // shift the shared spawn seed for other regions (createInitialMobs, spawnSurvey).
  markSpawnSurvey(world);
  buildIceShrine(world, getZoneInfoAt);
  buildCinderTower(world, getZoneInfoAt);
  buildSaltwatch(world, getZoneInfoAt);
  buildTravellerHomes(world);
  // Props moved after any lookups made during the build: drop cached grids.
  forgetPropCaches(world);
  world.houses = catalogHouses(world);
  addTownQuestNpcs(world, getZoneInfoAt, isPositionBlocked);
  addMainQuestNpcs(world, getZoneInfoAt, isPositionBlocked);
  return world;
}
