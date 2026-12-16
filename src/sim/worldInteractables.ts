import { ITEM_BY_ID } from '../data/items';
import { describePropLore, hashPropSeed, REGIONAL_CRATE_MATERIALS } from '../data/regionLore';
import { getZoneInfoAt } from './map';
import { inTidalWave } from './tidalWave';
import { GameMap, MapProp, PlayerState, ProjectileState, PropKind, SimEvent, WorldDrop } from './types';
import { PROGRESSION_BY_ID } from './zoneProgression';

export const BREAKABLE_RESPAWN_SECONDS = 45;
const GRID_CELL = 16;

const INSPECTABLE_KINDS = new Set<PropKind>([
  'signpost', 'bulletin_board', 'statue', 'star_telescope', 'pottery_rack', 'alien_beacon', 'broken_fountain',
]);

export interface InspectablePrompt {
  prop: MapProp;
  verb: 'Read' | 'Inspect';
  title: string;
  lines: string[];
}

interface BrokenState {
  prop: MapProp;
  timer: number;
  wasSolid: boolean;
  wasStandable: boolean;
}

function cellKey(cx: number, cz: number): number {
  return cz * 512 + cx;
}

function nextUnit(seedState: { s: number }): number {
  seedState.s = (Math.imul(seedState.s, 1664525) + 1013904223) >>> 0;
  return seedState.s / 4294967296;
}

let breakDropCounter = 0;

export class WorldInteractables {
  private readonly breakGrid = new Map<number, MapProp[]>();
  private readonly inspectGrid = new Map<number, MapProp[]>();
  private readonly broken = new Map<string, BrokenState>();
  private brokenList: string[] = [];

  constructor(map: GameMap) {
    for (const prop of map.props) {
      if (prop.kind === 'crate' || prop.kind === 'barrel') {
        this.insertIntoGrid(this.breakGrid, prop);
      } else if (INSPECTABLE_KINDS.has(prop.kind)) {
        this.insertIntoGrid(this.inspectGrid, prop);
      }
    }
  }

  private insertIntoGrid(grid: Map<number, MapProp[]>, prop: MapProp): void {
    const key = cellKey(Math.floor(prop.x / GRID_CELL), Math.floor(prop.z / GRID_CELL));
    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push(prop);
  }

  private queryGrid(grid: Map<number, MapProp[]>, x: number, z: number): MapProp[] {
    const cx = Math.floor(x / GRID_CELL);
    const cz = Math.floor(z / GRID_CELL);
    const out: MapProp[] = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = grid.get(cellKey(cx + dx, cz + dz));
        if (bucket) out.push(...bucket);
      }
    }
    return out;
  }

  get brokenPropIds(): readonly string[] {
    return this.brokenList;
  }

  reset(): void {
    for (const entry of this.broken.values()) {
      entry.prop.solid = entry.wasSolid;
      entry.prop.standable = entry.wasStandable;
    }
    this.broken.clear();
    this.brokenList = [];
  }

  private syncBrokenList(): void {
    this.brokenList = [...this.broken.keys()];
  }

  findNearbyInspectable(player: Readonly<PlayerState>): InspectablePrompt | null {
    let best: MapProp | null = null;
    let bestDist = 2.45;
    for (const prop of this.queryGrid(this.inspectGrid, player.x, player.z)) {
      if (Math.abs(prop.baseY - player.y) >= 2.25) continue;
      const d = Math.hypot(prop.x - player.x, prop.z - player.z);
      if (d < bestDist) {
        bestDist = d;
        best = prop;
      }
    }
    if (!best) return null;
    const zone = getZoneInfoAt(best.x, best.z);
    const lore = describePropLore(best, zone.id, zone.name);
    const verb = best.kind === 'signpost' || best.kind === 'bulletin_board' ? 'Read' : 'Inspect';
    return { prop: best, verb, title: lore.title, lines: lore.lines };
  }

  findNearbyBreakable(player: Readonly<PlayerState>): MapProp | null {
    let best: MapProp | null = null;
    let bestDist = 1.95;
    for (const prop of this.queryGrid(this.breakGrid, player.x, player.z)) {
      if (this.broken.has(prop.id) || Math.abs(prop.baseY - player.y) >= 1.8) continue;
      const d = Math.hypot(prop.x - player.x, prop.z - player.z);
      if (d < bestDist) {
        bestDist = d;
        best = prop;
      }
    }
    return best;
  }

  smashProp(prop: MapProp, drops: WorldDrop[], events: SimEvent[], tickCount: number): boolean {
    if (this.broken.has(prop.id) || (prop.kind !== 'crate' && prop.kind !== 'barrel')) return false;
    this.broken.set(prop.id, {
      prop,
      timer: BREAKABLE_RESPAWN_SECONDS,
      wasSolid: prop.solid,
      wasStandable: prop.standable,
    });
    prop.solid = false;
    prop.standable = false;
    this.syncBrokenList();

    events.push({ type: 'sfx', sound: 'crate_break' });
    events.push({
      type: 'prop_shatter',
      propId: prop.id,
      kind: prop.kind,
      x: prop.x,
      y: prop.baseY + prop.height * 0.5,
      z: prop.z,
    });

    const rng = { s: hashPropSeed(prop.id, tickCount + 97) };
    const zone = getZoneInfoAt(prop.x, prop.z);
    const zoneMinLv = PROGRESSION_BY_ID[zone.id]?.minLevel ?? 1;

    if (nextUnit(rng) < 0.78) {
      const gold = Math.max(4, Math.round(5 + zoneMinLv * 2.4 + nextUnit(rng) * (6 + zoneMinLv)));
      const angle = nextUnit(rng) * Math.PI * 2;
      drops.push({
        id: `bdrop_${breakDropCounter++}`,
        kind: 'gold',
        x: prop.x,
        y: prop.baseY + 0.55,
        z: prop.z,
        vx: Math.cos(angle) * 1.4,
        vy: 3.8,
        vz: Math.sin(angle) * 1.4,
        amount: gold,
        age: 0,
        collected: false,
      });
    }

    const supplyRoll = nextUnit(rng);
    let itemId: string | undefined;
    if (supplyRoll < 0.28) {
      itemId = zoneMinLv >= 45
        ? (nextUnit(rng) < 0.55 ? 'hp_pot_l' : 'mp_pot_l')
        : zoneMinLv >= 14
          ? (nextUnit(rng) < 0.55 ? 'hp_pot_m' : 'mp_pot_m')
          : (nextUnit(rng) < 0.45 ? 'apple_snack' : nextUnit(rng) < 0.75 ? 'hp_pot_s' : 'mp_pot_s');
    } else if (supplyRoll < 0.40) {
      itemId = REGIONAL_CRATE_MATERIALS[zone.id];
    }

    if (itemId && ITEM_BY_ID[itemId]) {
      const angle = nextUnit(rng) * Math.PI * 2;
      drops.push({
        id: `bdrop_${breakDropCounter++}`,
        kind: 'item',
        itemId,
        x: prop.x,
        y: prop.baseY + 0.62,
        z: prop.z,
        vx: Math.cos(angle) * 1.5,
        vy: 4.3,
        vz: Math.sin(angle) * 1.5,
        amount: 1,
        age: 0,
        collected: false,
      });
    }
    return true;
  }

  step(
    dt: number,
    player: Readonly<PlayerState>,
    events: SimEvent[],
    eventsStart: number,
    projectiles: ProjectileState[],
    drops: WorldDrop[],
    tickCount: number,
  ): void {
    if (this.broken.size > 0) {
      let changed = false;
      for (const [id, entry] of this.broken) {
        entry.timer -= dt;
        if (entry.timer <= 0) {
          const p = entry.prop;
          const clearRadius = Math.max(p.halfWidth, p.halfDepth) + player.radius + 0.55;
          if (Math.hypot(player.x - p.x, player.z - p.z) > clearRadius) {
            p.solid = entry.wasSolid;
            p.standable = entry.wasStandable;
            this.broken.delete(id);
            changed = true;
          } else {
            entry.timer = 1.0;
          }
        }
      }
      if (changed) this.syncBrokenList();
    }

    for (let pi = projectiles.length - 1; pi >= 0; pi--) {
      const shot = projectiles[pi];
      if (!shot.fromPlayer) continue;
      for (const prop of this.queryGrid(this.breakGrid, shot.x, shot.z)) {
        if (this.broken.has(prop.id) || shot.hitIds.has(prop.id)) continue;
        const reach = Math.max(prop.halfWidth, prop.halfDepth) + shot.radius + 0.12;
        if (Math.abs(prop.x - shot.x) > reach || Math.abs(prop.z - shot.z) > reach) continue;
        if (Math.abs(prop.baseY - player.y) > 2.4) continue;
        if (Math.hypot(prop.x - shot.x, prop.z - shot.z) <= reach) {
          shot.hitIds.add(prop.id);
          this.smashProp(prop, drops, events, tickCount);
          if (!shot.bounces || shot.bounces <= 0) {
            projectiles.splice(pi, 1);
            break;
          }
        }
      }
    }

    if (player.beamTimer > 0) {
      const dirX = Math.cos(player.beamAngle);
      const dirZ = Math.sin(player.beamAngle);
      for (const prop of this.queryGrid(this.breakGrid, player.x, player.z)) {
        if (this.broken.has(prop.id) || Math.abs(prop.baseY - player.y) > 1.8) continue;
        const dx = prop.x - player.x;
        const dz = prop.z - player.z;
        const along = dx * dirX + dz * dirZ;
        const side = Math.abs(dx * dirZ - dz * dirX);
        if (along >= -0.2 && along <= 9.2 && side <= 0.75 + prop.halfWidth) {
          this.smashProp(prop, drops, events, tickCount);
        }
      }
    }

    for (let ei = eventsStart; ei < events.length; ei++) {
      const ev = events[ei];
      if (ev.type === 'slash' || ev.type === 'flaming_slash' || ev.type === 'scissor_slash' || ev.type === 'ember_storm') {
        const dirX = Math.cos(ev.angle);
        const dirZ = Math.sin(ev.angle);
        for (const prop of this.queryGrid(this.breakGrid, ev.x, ev.z)) {
          if (this.broken.has(prop.id) || Math.abs(prop.baseY - player.y) > 1.9) continue;
          const dx = prop.x - ev.x;
          const dz = prop.z - ev.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= ev.reach + prop.halfWidth * 0.6 && (dist < 0.6 || (dx * dirX + dz * dirZ) / dist >= 0.35)) {
            this.smashProp(prop, drops, events, tickCount);
          }
        }
      } else if (ev.type === 'thrust') {
        const dirX = Math.cos(ev.angle);
        const dirZ = Math.sin(ev.angle);
        for (const prop of this.queryGrid(this.breakGrid, ev.x, ev.z)) {
          if (this.broken.has(prop.id) || Math.abs(prop.baseY - player.y) > 1.9) continue;
          const dx = prop.x - ev.x;
          const dz = prop.z - ev.z;
          const along = dx * dirX + dz * dirZ;
          const side = Math.abs(dx * dirZ - dz * dirX);
          if (along >= -0.3 && along <= ev.reach + prop.halfWidth && side <= 0.75 + prop.halfWidth) {
            this.smashProp(prop, drops, events, tickCount);
          }
        }
      } else if (ev.type === 'aoe_burst' || ev.type === 'ground_slam' || ev.type === 'arrow_ring' || ev.type === 'inferno_pulse') {
        if (ev.x !== player.x && Math.hypot(ev.x - player.x, ev.z - player.z) > 16) continue;
        for (const prop of this.queryGrid(this.breakGrid, ev.x, ev.z)) {
          if (this.broken.has(prop.id) || Math.abs(prop.baseY - ev.y) > 2.6) continue;
          if (Math.hypot(prop.x - ev.x, prop.z - ev.z) <= ev.radius + prop.halfWidth * 0.5) {
            this.smashProp(prop, drops, events, tickCount);
          }
        }
      } else if (ev.type === 'tidal_wave') {
        for (const prop of this.queryGrid(this.breakGrid, ev.x, ev.z)) {
          if (this.broken.has(prop.id) || Math.abs(prop.baseY - player.y) > 1.9) continue;
          if (inTidalWave(prop.x - ev.x, prop.z - ev.z, ev.angle, prop.halfWidth * 0.6)) {
            this.smashProp(prop, drops, events, tickCount);
          }
        }
      }
    }
  }
}
