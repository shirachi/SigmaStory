import { beforeAll, describe, expect, it } from 'vitest';
import {
  createTrainingMeadowMap, getTileAt, getTrainingDummies, getZoneInfoAt, isPositionBlocked, sampleSupportHeight, spawnSurvey,
} from '../../src/sim/map';
import { inSettlement } from '../../src/sim/landmarks';
import type { GameMap } from '../../src/sim/types';
import { countBy, fingerprintMap, fingerprintQueries } from './helpers/mapFingerprint';
import type { MapFingerprint } from './helpers/mapFingerprint';
import { fingerprintOrder } from './helpers/mapOrder';
import { seedRandom } from './helpers/determinism';
import { dumpPins } from './helpers/trace';
import { round } from './helpers/hash';
import { PINNED_MAP } from './pins/mapPins';

// The world map tripwire for extracting region builders out of src/sim/map.ts.
// The map is built ONCE for this file (about 4 s); keep every test that needs the real world in here.
//
// When a pin fails: the map a player walks on changed. The failing test names the section (tile block, zone,
// NPCs, settlements …). If the change is intended, update the pin in tests/unit/pins/mapPins.ts and say so
// in the commit message; a behaviour-preserving extraction must leave every pin alone.

let map: GameMap;
let fingerprint: MapFingerprint;
let randomDrawsWhileBuilding = 0;

beforeAll(() => {
  const realRandom = Math.random;
  Math.random = () => { randomDrawsWhileBuilding++; return realRandom(); };
  try {
    map = createTrainingMeadowMap();
  } finally {
    Math.random = realRandom;
  }
  fingerprint = fingerprintMap(map);
  dumpPins('mapWorld',{...fingerprint,order:fingerprintOrder(map),queries:fingerprintQueries(map),
    propKinds:countBy(map.props,p=>p.kind),surfaces:countBy(map.tiles,t=>t.surface),
    npcZones:countBy(map.npcs,n=>getZoneInfoAt(n.x,n.z).id)});

}, 60_000);

/** Names of the entries that differ, so the failure message says which part of the map moved. */
function changed(actual: Record<string, unknown>, pinned: Record<string, unknown>): string[] {
  const keys = new Set([...Object.keys(actual), ...Object.keys(pinned)]);
  return [...keys].filter((key) => actual[key] !== pinned[key]).sort();
}
const HINT = 'map changed; if intended, update tests/unit/pins/mapPins.ts and say so in the commit message. Changed';

describe('world map fingerprint', () => {
  it('builds without drawing a random number', () => {
    expect(randomDrawsWhileBuilding).toBe(0);
  });

  it('pins the size and the counts', () => {
    expect(fingerprint.counts).toEqual(PINNED_MAP.counts);
  });

  it('pins every section of the map', () => {
    expect(changed(fingerprint.sections, PINNED_MAP.sections), `${HINT} sections`).toEqual([]);
  });

  it('pins the tiles block by block (surface, height, walkable)', () => {
    expect(changed(fingerprint.tileBlocks, PINNED_MAP.tileBlocks), `${HINT} tile blocks`).toEqual([]);
  });

  it('pins the props zone by zone (every field of every prop)', () => {
    expect(changed(fingerprint.propsByZone, PINNED_MAP.propsByZone), `${HINT} zones`).toEqual([]);
  });

  it('pins how many props of each kind and tiles of each surface there are', () => {
    expect(countBy(map.props, (prop) => prop.kind)).toEqual(PINNED_MAP.propKinds);
    expect(countBy(map.tiles, (tile) => tile.surface)).toEqual(PINNED_MAP.surfaces);
  });

  it('pins what the zone, collision and footing queries answer on a 3-tile grid', () => {
    const queries = fingerprintQueries(map);
    expect(queries.zoneSamples).toEqual(PINNED_MAP.queries.zoneSamples);
    expect(changed({ ...queries, zoneSamples: '' }, { ...PINNED_MAP.queries, zoneSamples: '' }), `${HINT} queries`).toEqual([]);
  });

  it('pins the order things are built in, and where every monster starts', () => {
    seedRandom(); // monsters roll their idle timers with Math.random; their spawn points must not depend on it
    const order = fingerprintOrder(map);
    dumpPins('mapOrder', order);
    expect(changed(order, PINNED_MAP.order), 'built in a different order: call the moved code at the same point in the build. Changed').toEqual([]);
  });

  it('pins the settlements and the fast-travel list in order', () => {
    expect(map.settlements.map((s) => `${s.id} ${s.x},${s.z} r${s.radius} ${s.household}`)).toEqual(PINNED_MAP.settlements);
    expect(map.fastTravelPoints.map((p) => `${p.id} Lv.${p.minLevel ?? '-'} ${getZoneInfoAt(p.x, p.z).id}`)).toEqual(PINNED_MAP.fastTravel);
  });
});

describe('world map invariants', () => {
  it('stores every tile at its own index', () => {
    expect(map.tiles.length).toBe(map.width * map.depth);
    let misplaced = 0;
    for (let index = 0; index < map.tiles.length; index++) {
      const tile = map.tiles[index];
      if (tile.tx !== index % map.width || tile.tz !== Math.floor(index / map.width)) misplaced++;
    }
    expect(misplaced).toBe(0);
    expect(getTileAt(map, map.width - 1, map.depth - 1)).toBe(map.tiles[map.tiles.length - 1]);
  });

  it('keeps every height and position finite', () => {
    expect(map.tiles.every((tile) => Number.isFinite(tile.height))).toBe(true);
    const things = [...map.props, ...map.npcs, ...map.settlements, ...map.fastTravelPoints, map.spawn, map.townSpawn];
    expect(things.filter((thing) => !Number.isFinite(thing.x) || !Number.isFinite(thing.z))).toEqual([]);
    expect(map.props.filter((p) => ![p.baseY, p.halfWidth, p.halfDepth, p.height].every(Number.isFinite)).map((p) => p.id)).toEqual([]);
  });

  it('keeps every rock, boulder and rock spire solid and climbable', () => {
    const rocks = map.props.filter((prop) => prop.kind === 'rock' || prop.kind === 'boulder_large' || prop.kind === 'rock_spire');
    expect(rocks.length).toBe(413);
    expect(rocks.filter((prop) => !prop.standable || !prop.solid).map((prop) => prop.id)).toEqual([]);
  });

  it('puts the spawn and the town spawn on free, walkable ground in safe zones', () => {
    for (const [name, point, zoneId] of [['spawn', map.spawn, 'training-meadow'], ['town spawn', map.townSpawn, 'havenbrook-town']] as const) {
      const tile = getTileAt(map, Math.floor(point.x), Math.floor(point.z))!;
      expect(tile.walkable, name).toBe(true);
      expect(isPositionBlocked(map, point.x, point.z, point.y, 0.32), name).toBe(false);
      expect(sampleSupportHeight(map, point.x, point.z, 0.32, point.y + 1.5), name).toBe(tile.height);
      expect(getZoneInfoAt(point.x, point.z), name).toMatchObject({ id: zoneId, safeZone: true });
      expect(inSettlement(map, point.x, point.z), name).toBe(false);
    }
    expect([map.spawn, map.townSpawn]).toEqual([{ x: 535.5, y: 0.12, z: 241.8 }, { x: 539.5, y: 0.18, z: 158 }]);
  });

  it('lets a hero stand at every fast-travel point', () => {
    for (const point of map.fastTravelPoints) {
      expect(isPositionBlocked(map, point.x, point.z, point.y, 0.32), point.id).toBe(false);
      const floor = sampleSupportHeight(map, point.x, point.z, 0.32, point.y + 1.5);
      expect(Math.abs(floor - point.y), point.id).toBeLessThanOrEqual(0.2);
    }
    expect(new Set(map.fastTravelPoints.map((point) => point.id)).size).toBe(map.fastTravelPoints.length);
  });

  it('has seven training dummies near the spawn', () => {
    const dummies = getTrainingDummies(map);
    expect(dummies.map((prop) => prop.id)).toEqual(['dummy_446', 'dummy_447', 'dummy_448', 'dummy_449', 'training-dummy-0', 'training-dummy-1', 'training-dummy-2']);
    expect(dummies.every((prop) => prop.solid && !prop.standable && Math.hypot(prop.x - map.spawn.x, prop.z - map.spawn.z) < 45)).toBe(true);
    expect(getTrainingDummies(map)).toBe(dummies);
  });

  it('gives every NPC and house a unique id', () => {
    expect(new Set(map.npcs.map((npc) => npc.id)).size).toBe(map.npcs.length);
    expect(new Set(map.houses.map((house) => house.id)).size).toBe(map.houses.length);
  });

  it('does not give every prop a unique id', () => {
    // BUG: 77 prop ids are used twice, all of them regional 'thicket-…' scenery. Anything keyed by prop id
    // (opened chests, the gate barrier lookup) is unaffected today because no chest or gate shares an id, but
    // a renderer or save that keys scenery by id would merge the pairs.
    const repeated = Object.entries(countBy(map.props, (prop) => prop.id)).filter(([, count]) => count > 1);
    expect(repeated.length).toBe(78);
    expect(repeated.every(([id, count]) => id.startsWith('thicket-') && count === 2)).toBe(true);
    expect(new Set(map.props.filter((prop) => prop.kind === 'treasure_chest').map((prop) => prop.id)).size).toBe(28);
  });

  it('has 65 sky-void tiles that are marked walkable', () => {
    // BUG (suspicious): sky_void is the "nothing here" surface and blocks every body only while it is not walkable.
    // These 65 tiles form a walkable diagonal strip at the east edge of the Whispering Woods (x 1006–1019,
    // z 226–244, beside Hollowvale Hamlet) that slopes from y -0.06 down to y -9.77: a hero can walk off the
    // world's edge into a pit there instead of being stopped.
    const holes = map.tiles.filter((tile) => tile.surface === 'sky_void' && tile.walkable);
    expect(holes.length).toBe(65);
    expect({
      minX: Math.min(...holes.map((t) => t.tx)), maxX: Math.max(...holes.map((t) => t.tx)),
      minZ: Math.min(...holes.map((t) => t.tz)), maxZ: Math.max(...holes.map((t) => t.tz)),
      lowest: round(Math.min(...holes.map((t) => t.height)), 2), highest: round(Math.max(...holes.map((t) => t.height)), 2),
      zones: countBy(holes, (t) => getZoneInfoAt(t.tx + 0.5, t.tz + 0.5).id),
    }).toEqual({ minX: 1006, maxX: 1019, minZ: 226, maxZ: 244, lowest: -9.77, highest: -0.06, zones: { 'whispering-woods': 65 } });
    expect(holes.filter((t) => isPositionBlocked(map, t.tx + 0.5, t.tz + 0.5, t.height, 0.2)).length).toBe(0);
  });

  it('surveys monster spawns against the map without the 30 landmark-place props', () => {
    const survey = spawnSurvey(map);
    expect(survey).not.toBe(map);
    expect(survey.tiles).toBe(map.tiles);
    expect(map.props.length - survey.props.length).toBe(30);
    expect(spawnSurvey(map)).toBe(survey);
  });
});

describe('settlements and zones on the built world', () => {
  it('covers each settlement centre and stops at its radius', () => {
    for (const s of map.settlements) {
      expect(inSettlement(map, s.x, s.z), s.id).toBe(true);
      expect(inSettlement({ settlements: [s] }, s.x + s.radius - 0.01, s.z), s.id).toBe(true);
      expect(inSettlement({ settlements: [s] }, s.x + s.radius, s.z), s.id).toBe(false);
      expect(inSettlement({ settlements: [s] }, s.x, s.z - s.radius - 0.01), s.id).toBe(false);
    }
  });

  it('keeps every settlement centre on the map and its resident NPCs inside it', () => {
    for (const s of map.settlements) {
      expect(s.x > 0 && s.x < map.width && s.z > 0 && s.z < map.depth, s.id).toBe(true);
    }
    const hosts = map.npcs.filter((npc) => npc.id.startsWith('hamlet-host-'));
    expect(hosts.length).toBeGreaterThan(0);
    expect(hosts.filter((npc) => !inSettlement(map, npc.x, npc.z)).map((npc) => npc.id)).toEqual([]);
  });

  it('knows the Hot Dog Kingdom in the western strip once the map is built', () => {
    // The same coordinates answer differently before a build (see map.rules.test.ts).
    const zone = (x: number, z: number) => getZoneInfoAt(x, z).id;
    expect([zone(100, 200), zone(131, 214), zone(50, 50), zone(50, 500)])
      .toEqual(['hot-dog-kingdom', 'frankfurt-city', 'hot-dog-kingdom', 'xenon-expanse']);
    expect(getZoneInfoAt(131, 214).safeZone).toBe(true);
  });

  it('pins which zone every NPC stands in', () => {
    expect(countBy(map.npcs, (npc) => getZoneInfoAt(npc.x, npc.z).id)).toEqual(PINNED_MAP.npcZones);
  });

  it('pins the NPCs that stand where a hero-sized body would be blocked', () => {
    // Observation, not a rule: these five stand inside or against solid props or steps.
    expect(map.npcs.filter((npc) => isPositionBlocked(map, npc.x, npc.z, npc.baseY, 0.3)).map((npc) => npc.id))
      .toEqual(['npc_captain_vance', 'npc_dog_biscuit', 'npc_space_knight_out_w', 'npc_space_knight_out_e', 'hotdog_crumbs']);
  });
});

describe('footing on the built world', () => {
  it('never offers a support above what the body can reach (plus the 0.32 boulder mantle)', () => {
    let worst = Number.NEGATIVE_INFINITY;
    for (let z = 2.5; z < map.depth; z += 5) {
      for (let x = 2.5; x < map.width; x += 5) {
        const reach = getTileAt(map, Math.floor(x), Math.floor(z))!.height + 0.34;
        const support = sampleSupportHeight(map, x, z, 0.32, reach, true);
        if (support !== Number.NEGATIVE_INFINITY) worst = Math.max(worst, support - reach);
      }
    }
    expect(worst).toBeLessThanOrEqual(0.32 + 1e-9);
  });

  it('gives every free standing spot a floor within step height', () => {
    let free = 0;
    const floating: string[] = [];
    for (let z = 2.5; z < map.depth; z += 5) {
      for (let x = 2.5; x < map.width; x += 5) {
        const tile = getTileAt(map, Math.floor(x), Math.floor(z))!;
        if (!tile.walkable || tile.surface === 'sky_void' || isPositionBlocked(map, x, z, tile.height, 0.32)) continue;
        free++;
        const floor = sampleSupportHeight(map, x, z, 0.32, tile.height + 0.34);
        if (!(floor >= tile.height)) floating.push(`${x},${z}`);
      }
    }
    expect(floating).toEqual([]);
    expect(free).toBe(15367);
  });
});
