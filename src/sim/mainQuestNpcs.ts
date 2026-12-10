import { outsideDoor } from './interiors';
import { PROGRESSION_BY_ID } from './zoneProgression';
import type { GameMap, NpcDef, PropKind, ZoneInfo } from './types';

/**
 * The few new NPCs of the Path of Sigma main line (src/data/mainQuests.ts): the quiet, plain-cloaked
 * traveller who turns up at key moments of the journey (never named until the last quest), and the
 * spokespeople of groups who believe their own god gives them power: the Ember Covenant of Ignis Rex's flame,
 * the Stormbound of the Stratus Colossus and the Pearl Synod of the Pearl Regent. (Hollowvale's Choir and the
 * Hot Dog court's creed speak through existing NPCs.)
 * Each NPC is placed near a ZONE_PROGRESSION area centre on the nearest free, level, walkable tile
 * to a preferred offset, with the same door, landmark and NPC clearances as the town quest NPCs.
 */

type ZoneLookup = (x: number, z: number) => ZoneInfo;
type BlockedCheck = (map: GameMap, x: number, z: number, y: number, radius: number) => boolean;

interface Appearance extends Pick<NpcDef, 'name' | 'title' | 'role' | 'shirtColor' | 'accentColor'> {
  id: string;
  /** ZONE_PROGRESSION area the traveller waits beside. */
  area: string;
  /** Preferred direction (radians) and distance from the area centre. */
  angle: number;
  dist: number;
  greeting: string;
  lines: string[];
}

const TRAVELLER = {
  name: 'Quiet Traveller',
  title: 'Plain-Cloaked Wanderer',
  role: 'pilgrim' as const,
  shirtColor: '#c9bc9c',
  accentColor: '#7a5a3a',
};

export const MAIN_QUEST_NPCS: readonly Appearance[] = [
  { ...TRAVELLER, id: 'npc_path_traveller', area: 'training-meadow', angle: -0.35, dist: 6,
    greeting: 'There you are. Take your time getting up. The meadow is not going anywhere.',
    lines: [
      'Where did you come from? A fair question. Where you are going may be the better one.',
      'Grow strong, and stay kind. Strength without kindness gets lonely very quickly.',
      'I walk these roads often. We will meet again.',
    ] },
  { ...TRAVELLER, id: 'npc_path_traveller_storm', area: 'storm-sanctuary', angle: Math.PI, dist: 17,
    greeting: 'Peace. The wind is only loud. It is not angry.',
    lines: [
      'The sky folk ran from this storm a hundred years ago. It is tired of chasing them.',
      'You have come a long way from that meadow. Do not stop now.',
      'Even storms listen, if you speak gently enough.',
    ] },
  { ...TRAVELLER, id: 'npc_path_traveller_throne', area: 'frank-throne', angle: 1.09, dist: 17,
    greeting: 'You came. I hoped you would.',
    lines: [
      'He has held his crown so tightly that he has forgotten it was given to him.',
      'Every strength you carry was a gift. That is not a small thing. It is the best thing.',
      'You have asked a great many people who I am. You may ask me, when you are ready.',
    ] },
  { id: 'npc_ember_sable', name: 'Flamewarden Sable', title: 'Ember Covenant', role: 'cultist',
    shirtColor: '#8c2f1b', accentColor: '#ffb347', area: 'ignis-caldera', angle: Math.PI, dist: 17,
    greeting: 'Stand close to the flame, stranger. The Covenant says it burns only the faithless.',
    lines: [
      'We have kept vigil on this rim for forty years. The flame asks a great deal of us.',
      'Every core we offer, it devours. Perhaps next year it will give something back.',
      'I stopped counting my burns long ago. That is a kind of faith, is it not?',
    ] },
  { id: 'npc_storm_vey', name: 'Stormcaller Vey', title: 'The Stormbound', role: 'cultist',
    shirtColor: '#3d4a7a', accentColor: '#a5b4fc', area: 'storm-sanctuary', angle: 2.6, dist: 17,
    greeting: 'The Colossus speaks in thunder. We are the ones who listen.',
    lines: [
      'The lightning is the Colossus’s gift. It chooses whom to strike. We try very hard to be chosen.',
      'We sing louder every year, and every year the storm only grows.',
      'Some nights I wonder whether it hears us at all.',
    ] },
  { id: 'npc_synod_coralie', name: 'Tide-Priest Coralie', title: 'The Pearl Synod', role: 'cultist',
    shirtColor: '#1f6f78', accentColor: '#f4e1c1', area: 'brineglass-reach', angle: 0.3, dist: 6,
    greeting: 'Every pearl returned to the deep is a life the deep spares. That is the Synod’s promise.',
    lines: [
      'The divers grumble about the tithe. They would grumble more if the Regent took them.',
      'Keeper Nerissa never pays the Regent a single pearl, and still her lamp burns. I do not understand it.',
      'The tide gives and the tide takes. Lately, mostly, it takes.',
    ] },
];

export function addMainQuestNpcs(world: GameMap, zoneAt: ZoneLookup, blocked: BlockedCheck): void {
  const W = world.width;
  const tileAt = (x: number, z: number) => {
    const tx = Math.floor(x), tz = Math.floor(z);
    return tx >= 0 && tz >= 0 && tx < W && tz < world.depth ? world.tiles[tz * W + tx] : undefined;
  };
  const wet = new Set(['water', 'lava', 'river_jade', 'sky_void']);
  const doors = world.houses.map(outsideDoor);
  const interactive: Partial<Record<PropKind, number>> = { healing_shrine: 3.3, treasure_chest: 2.9, signpost: 2.9, bulletin_board: 2.9 };
  // Boss areas keep their NPCs ~17 tiles out, beyond a boss's 12.5-tile aggro range.
  const maxR = 22;

  for (const appearance of MAIN_QUEST_NPCS) {
    const area = PROGRESSION_BY_ID[appearance.area];
    if (!area || world.npcs.some(n => n.id === appearance.id)) continue;
    const zoneId = zoneAt(area.x, area.z).id;
    const nearbyProps = world.props.filter(p => Math.abs(p.x - area.x) < maxR + 6 && Math.abs(p.z - area.z) < maxR + 6);

    // Tiles a hero can walk to from the area centre without leaving its box.
    const reach = new Set<number>();
    const queue = [Math.floor(area.x) + Math.floor(area.z) * W];
    reach.add(queue[0]);
    for (let i = 0; i < queue.length; i++) {
      const tx = queue[i] % W, tz = Math.floor(queue[i] / W), from = world.tiles[queue[i]];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = tx + dx, nz = tz + dz, key = nx + nz * W, next = tileAt(nx, nz);
        if (!next || reach.has(key) || Math.abs(nx + 0.5 - area.x) > maxR + 2 || Math.abs(nz + 0.5 - area.z) > maxR + 2) continue;
        if (!next.walkable || Math.abs(next.height - from.height) > 0.34 || blocked(world, nx + 0.5, nz + 0.5, next.height, 0.32)) continue;
        reach.add(key);
        queue.push(key);
      }
    }

    const fits = (x: number, z: number): boolean => {
      const tile = tileAt(x, z);
      if (!tile || !tile.walkable || wet.has(tile.surface) || !reach.has(Math.floor(x) + Math.floor(z) * W)) return false;
      if (Math.hypot(x - area.x, z - area.z) > maxR || zoneAt(x, z).id !== zoneId) return false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = tileAt(x + dx, z + dz);
        if (!t || !t.walkable || wet.has(t.surface) || Math.abs(t.height - tile.height) > 0.2) return false;
      }
      if (blocked(world, x, z, tile.height, 0.5)) return false;
      if (world.npcs.some(n => Math.hypot(n.x - x, n.z - z) < 3)) return false;
      if (world.fastTravelPoints.some(p => Math.hypot(p.x - x, p.z - z) < 2.5)) return false;
      if (doors.some(d => Math.hypot(d.x - x, d.z - z) < 3.3)) return false;
      if (nearbyProps.some(p => Math.hypot(p.x - x, p.z - z) < (interactive[p.kind] ?? 0))) return false;
      return !nearbyProps.some(p => Math.hypot(p.x - x, p.z - z) < Math.max(p.halfWidth, p.halfDepth) + 0.8);
    };

    const px = area.x + Math.cos(appearance.angle) * appearance.dist;
    const pz = area.z + Math.sin(appearance.angle) * appearance.dist;
    // Candidates on a half-tile grid, nearest to the preferred spot first.
    const candidates: Array<[number, number, number]> = [];
    const gx = Math.floor(px) + 0.5, gz = Math.floor(pz) + 0.5;
    for (let i = -2 * maxR; i <= 2 * maxR; i++) for (let j = -2 * maxR; j <= 2 * maxR; j++) {
      const x = gx + i * 0.5, z = gz + j * 0.5;
      candidates.push([x, z, Math.hypot(x - px, z - pz)]);
    }
    candidates.sort((a, b) => a[2] - b[2]);
    const [x, z] = candidates.find(([cx, cz]) => fits(cx, cz)) ?? [area.x + 2.5, area.z - 2.5];
    const { area: _area, angle: _angle, dist: _dist, lines, ...def } = appearance;
    world.npcs.push({
      ...def,
      lines: [...lines],
      facing: 'front',
      x, z,
      baseY: tileAt(x, z)?.height ?? 0,
      dialogueZone: zoneAt(x, z).id,
    });
  }
}
