import { getTileAt, isInsidePond, isPositionBlocked, organicOvalRadiusScale } from './mapCollision';
import { GameMap, PlayerState, SimEvent, Vec3 } from './types';

export type RockSize = 'small' | 'head' | 'giant';

export interface WaterRock {
  id: string;
  x: number;
  y: number;
  z: number;
  size: RockSize;
  radius: number;
  rotationY: number;
  pickedUp: boolean;
  respawnTimer: number;
  bodyId: string;
}

export interface HeldRock {
  id: string;
  size: RockSize;
  radius: number;
}

export interface ThrownRock {
  id: string;
  size: RockSize;
  radius: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  x: number;
  y: number;
  z: number;
  t: number;
  duration: number;
  arcHeight: number;
  spin: number;
}

export const WATER_ROCK_RESPAWN_SECONDS = 3600;
const ROCK_PICKUP_RANGE = 2.6;
const ROCK_MAX_THROW_RANGE = 18.0;

const SIZE_RADIUS: Record<RockSize, number> = {
  small: 0.15,
  head: 0.3,
  giant: 0.58,
};

function makeRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function pickSize(roll: number): RockSize {
  if (roll < 0.42) return 'small';
  if (roll < 0.78) return 'head';
  return 'giant';
}

function isWaterTile(map: GameMap, tx: number, tz: number): boolean {
  const tile = getTileAt(map, tx, tz);
  return tile !== null && (tile.surface === 'water' || tile.surface === 'river_jade');
}

export function isPointInWater(map: GameMap, x: number, z: number): { inWater: boolean; waterY: number } {
  const tx = Math.floor(x);
  const tz = Math.floor(z);
  const tile = getTileAt(map, tx, tz);
  if (tile && (tile.surface === 'water' || tile.surface === 'river_jade')) {
    return { inWater: true, waterY: tile.height + 0.05 };
  }
  for (const pond of map.ponds) {
    if (pond.lava) continue;
    if (isInsidePond(x, z, pond)) {
      return { inWater: true, waterY: pond.waterY + 0.05 };
    }
  }
  return { inWater: false, waterY: tile ? tile.height : 0 };
}

function findRiverBodies(map: GameMap): Array<{ id: string; bankTiles: Array<{ x: number; y: number; z: number }> }> {
  const w = map.width;
  const h = map.depth;
  const visited = new Uint8Array(w * h);
  const bodies: Array<{ id: string; bankTiles: Array<{ x: number; y: number; z: number }> }> = [];
  const inAnyPond = (x: number, z: number): boolean =>
    map.ponds.some((p) => !p.lava && isInsidePond(x, z, p));

  let bodyIndex = 0;
  for (let tz = 2; tz < h - 2; tz++) {
    for (let tx = 2; tx < w - 2; tx++) {
      const idx = tz * w + tx;
      if (visited[idx] || !isWaterTile(map, tx, tz) || inAnyPond(tx + 0.5, tz + 0.5)) continue;
      const queue: number[] = [idx];
      visited[idx] = 1;
      const bankSet = new Set<number>();
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        const cx = cur % w;
        const cz = (cur - cx) / w;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 1 || nz < 1 || nx >= w - 1 || nz >= h - 1) continue;
          const nIdx = nz * w + nx;
          if (isWaterTile(map, nx, nz) && !inAnyPond(nx + 0.5, nz + 0.5)) {
            if (!visited[nIdx]) {
              visited[nIdx] = 1;
              queue.push(nIdx);
            }
          } else {
            const tile = map.tiles[nIdx];
            if (tile && tile.walkable && tile.surface !== 'wood_bridge' && tile.surface !== 'sky_void') {
              bankSet.add(nIdx);
            }
          }
        }
      }
      if (queue.length < 6 || bankSet.size < 4) continue;
      const bankTiles: Array<{ x: number; y: number; z: number }> = [];
      for (const bIdx of bankSet) {
        const t = map.tiles[bIdx];
        bankTiles.push({ x: t.tx + 0.5, y: t.height, z: t.tz + 0.5 });
      }
      bodies.push({ id: `river_${bodyIndex++}`, bankTiles });
    }
  }
  return bodies;
}

export function generateWaterRocks(map: GameMap): WaterRock[] {
  const rand = makeRand(774123);
  const rocks: WaterRock[] = [];
  let counter = 0;

  const canPlaceRock = (x: number, z: number, minGap: number): boolean => {
    const tile = getTileAt(map, Math.floor(x), Math.floor(z));
    if (!tile || !tile.walkable || tile.surface === 'sky_void' || tile.surface === 'wood_bridge') return false;
    if (isPositionBlocked(map, x, z, tile.height, 0.25)) return false;
    for (const r of rocks) {
      if ((r.x - x) * (r.x - x) + (r.z - z) * (r.z - z) < minGap * minGap) return false;
    }
    return true;
  };

  for (let pi = 0; pi < map.ponds.length; pi++) {
    const pond = map.ponds[pi];
    if (pond.lava) continue;
    const targetCount = 10 + (pi % 6);
    let placed = 0;
    for (let attempt = 0; attempt < 240 && placed < targetCount; attempt++) {
      const baseAngle = (placed / targetCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const rim = organicOvalRadiusScale(baseAngle, pond.seed);
      const pad = 0.7 + rand() * 1.45;
      const rx = pond.rx * rim + pad;
      const rz = pond.rz * rim + pad;
      const x = pond.cx + Math.cos(baseAngle) * rx;
      const z = pond.cz + Math.sin(baseAngle) * rz;
      const minGap = attempt > 140 ? 0.85 : 1.55;
      if (!canPlaceRock(x, z, minGap)) continue;
      const tile = getTileAt(map, Math.floor(x), Math.floor(z))!;
      const size = pickSize(rand());
      rocks.push({
        id: `wrock_${pond.id}_${counter++}`,
        x,
        y: tile.height,
        z,
        size,
        radius: SIZE_RADIUS[size],
        rotationY: rand() * Math.PI * 2,
        pickedUp: false,
        respawnTimer: 0,
        bodyId: pond.id,
      });
      placed++;
    }
  }

  const rivers = findRiverBodies(map);
  for (let ri = 0; ri < rivers.length; ri++) {
    const river = rivers[ri];
    const targetCount = 10 + ((ri + 2) % 6);
    const banks = river.bankTiles;
    const step = Math.max(1, Math.floor(banks.length / (targetCount * 2)));
    let placed = 0;
    for (let attempt = 0; attempt < Math.max(320, banks.length * 3) && placed < targetCount; attempt++) {
      const idx = (attempt * step + Math.floor(rand() * step)) % banks.length;
      const b = banks[idx];
      const ox = (rand() - 0.5) * 0.7;
      const oz = (rand() - 0.5) * 0.7;
      const x = b.x + ox;
      const z = b.z + oz;
      const minGap = attempt > banks.length * 1.5 ? 0.35 : attempt > banks.length ? 0.55 : attempt > banks.length * 0.5 ? 0.9 : 1.7;
      if (!canPlaceRock(x, z, minGap)) continue;
      const tile = getTileAt(map, Math.floor(x), Math.floor(z))!;
      const size = pickSize(rand());
      rocks.push({
        id: `wrock_${river.id}_${counter++}`,
        x,
        y: tile.height,
        z,
        size,
        radius: SIZE_RADIUS[size],
        rotationY: rand() * Math.PI * 2,
        pickedUp: false,
        respawnTimer: 0,
        bodyId: river.id,
      });
      placed++;
    }
  }

  return rocks;
}

export class WaterRockSystem {
  readonly rocks: WaterRock[];
  readonly thrown: ThrownRock[] = [];
  held: HeldRock | null = null;
  private throwCounter = 0;

  constructor(private readonly map: GameMap) {
    this.rocks = generateWaterRocks(map);
  }

  reset(): void {
    this.held = null;
    this.thrown.length = 0;
    for (const rock of this.rocks) {
      rock.pickedUp = false;
      rock.respawnTimer = 0;
    }
  }

  findNearbyRock(player: Readonly<PlayerState>): WaterRock | null {
    if (this.held) return null;
    let best: WaterRock | null = null;
    let bestDistSq = ROCK_PICKUP_RANGE * ROCK_PICKUP_RANGE;
    for (const rock of this.rocks) {
      if (rock.pickedUp) continue;
      const dx = rock.x - player.x;
      const dz = rock.z - player.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq && Math.abs(rock.y - player.y) < 1.8) {
        bestDistSq = dSq;
        best = rock;
      }
    }
    return best;
  }

  tryThrowHeld(player: Readonly<PlayerState>, cursorAim: { x: number; z: number } | null | undefined, events: SimEvent[]): boolean {
    if (!this.held) return false;
    const held = this.held;
    this.held = null;
    let tx: number;
    let tz: number;
    if (cursorAim && Number.isFinite(cursorAim.x) && Number.isFinite(cursorAim.z)) {
      const dx = cursorAim.x - player.x;
      const dz = cursorAim.z - player.z;
      const dist = Math.hypot(dx, dz);
      const clamped = Math.min(dist, ROCK_MAX_THROW_RANGE);
      const scale = dist > 0.001 ? clamped / dist : 0;
      tx = player.x + dx * scale;
      tz = player.z + dz * scale;
    } else {
      const ang = player.lastAttackAngle;
      tx = player.x + Math.cos(ang) * 7.5;
      tz = player.z + Math.sin(ang) * 7.5;
    }
    tx = Math.max(1, Math.min(this.map.width - 2, tx));
    tz = Math.max(1, Math.min(this.map.depth - 2, tz));
    const landing = isPointInWater(this.map, tx, tz);
    const dist = Math.hypot(tx - player.x, tz - player.z);
    const duration = Math.max(0.36, Math.min(1.05, 0.32 + dist * 0.048));
    const arcHeight = Math.max(1.25, Math.min(4.2, 1.05 + dist * 0.22));
    const startX = player.x;
    const startY = player.y + 1.35;
    const startZ = player.z;
    this.thrown.push({
      id: `thrown_${this.throwCounter++}`,
      size: held.size,
      radius: held.radius,
      startX,
      startY,
      startZ,
      targetX: tx,
      targetY: landing.waterY,
      targetZ: tz,
      x: startX,
      y: startY,
      z: startZ,
      t: 0,
      duration,
      arcHeight,
      spin: 0,
    });
    events.push({ type: 'sfx', sound: 'rock_throw' });
    return true;
  }

  tryPickUp(player: Readonly<PlayerState>, events: SimEvent[]): boolean {
    const rock = this.findNearbyRock(player);
    if (!rock) return false;
    rock.pickedUp = true;
    rock.respawnTimer = WATER_ROCK_RESPAWN_SECONDS;
    this.held = { id: rock.id, size: rock.size, radius: rock.radius };
    events.push({ type: 'sfx', sound: 'ui_click' });
    return true;
  }

  step(dt: number, events: SimEvent[]): void {
    for (const rock of this.rocks) {
      if (!rock.pickedUp) continue;
      rock.respawnTimer -= dt;
      if (rock.respawnTimer <= 0) {
        rock.pickedUp = false;
        rock.respawnTimer = 0;
      }
    }
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const tr = this.thrown[i];
      tr.t += dt / tr.duration;
      tr.spin += dt * 9.5;
      const u = Math.min(1, tr.t);
      tr.x = tr.startX + (tr.targetX - tr.startX) * u;
      tr.z = tr.startZ + (tr.targetZ - tr.startZ) * u;
      tr.y = tr.startY + (tr.targetY - tr.startY) * u + 4 * tr.arcHeight * u * (1 - u);
      if (tr.t >= 1) {
        const hit = isPointInWater(this.map, tr.targetX, tr.targetZ);
        events.push({
          type: 'rock_splash',
          x: tr.targetX,
          y: hit.waterY,
          z: tr.targetZ,
          size: tr.size,
          inWater: hit.inWater,
        });
        events.push({
          type: 'sfx',
          sound: hit.inWater ? tr.size : 'rock_thud',
        });
        this.thrown.splice(i, 1);
      }
    }
  }

  promptFor(player: Readonly<PlayerState>): { label: string; anchor: Vec3 } | null {
    if (this.held) {
      return { label: 'Throw: Rock at Cursor', anchor: { x: player.x, y: player.y + 1.5, z: player.z } };
    }
    const rock = this.findNearbyRock(player);
    if (!rock) return null;
    const tag = rock.size === 'giant' ? 'Giant Rock' : rock.size === 'head' ? 'River Rock' : 'Skipping Stone';
    return { label: `Pick Up: ${tag}`, anchor: { x: rock.x, y: rock.y + rock.radius * 2 + 0.35, z: rock.z } };
  }
}
