import { getPropWorldHalfExtents } from '../sim/map';
import { getNpcQuestMarker } from '../sim/player';
import { GameMap, MobState, PlayerState, SurfaceType, WorldDrop } from '../sim/types';

const INV_SQRT2 = Math.SQRT1_2;

const SURFACE_COLORS: Record<SurfaceType, string> = {
  reed_silt:'#88977a', bamboo_loam:'#4e7657', tea_earth:'#99955f', kiln_clay:'#b87960', temple_slate:'#7b8588', river_jade:'#4e8985',
  grass: '#4c9444',
  grass_flower: '#5da84e',
  grass_hill: '#3c7a38',
  snow: '#dcecf7',
  snow_hill: '#c2ddf0',
  mountain_rock: '#6c778a',
  cobble: '#929bad',
  cobble_mosaic: '#d4af4c',
  dirt: '#b08654',
  stone_ledge: '#8390a3',
  stone_ruin: '#717d8f',
  wood_deck: '#8f5d32',
  wood_bridge: '#ad7742',
  water: '#2b82bd',
  obsidian: '#2e2736',
  volcanic_ash: '#463d4a',
  lava: '#ff5400',
  town_plaza: '#d1c2ac',
  sky_void: '#101829',
  cloud_stone: '#cfd9e8',
  broken_plaza: '#99a3b0',
  cloud_step: '#e8f1fc',
  cloud_turf: '#adc4c9',
  saltstone: '#72afa2',
  brine_vent: '#c0fcec',
  dusk_slate: '#5b516d',
  star_inlay: '#ecbf76',
  alien_turf: '#3b246e',
  bun_turf: '#c9944f',
  mustard_cobble: '#d2b05a',
  grill_plate: '#3a2a26',
  alien_crater: '#c74dff',
};

/**
 * Local 45°-rotated Diagonal Square (Diamond) Mini-Map centered on the player.
 * Directions align 1:1 with the 45° isometric camera and WASD screen movement.
 */
export class MinimapController {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  readonly terrainCache: HTMLCanvasElement;
  private readonly map: GameMap;
  private readonly cacheScale = 2;
  private readonly size = 264;
  private expanded = false;
  // Quest markers are refreshed a few times a second, never per frame.
  private readonly npcMarkers = new Map<string, 'ready' | 'available'>();
  private markerStamp = -1;
  private markerLevel = -1;
  private markerMap: GameMap | null = null;

  constructor(canvas: HTMLCanvasElement, map: GameMap) {
    this.canvas = canvas;
    this.map = map;
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;

    this.terrainCache = document.createElement('canvas');
    this.terrainCache.width = map.width * this.cacheScale;
    this.terrainCache.height = map.depth * this.cacheScale;
    this.bakeTerrain();
  }

  toggleExpanded(): boolean {
    return this.setExpanded(!this.expanded);
  }

  setExpanded(expanded: boolean): boolean {
    this.expanded = expanded;
    this.canvas.parentElement?.classList.toggle('expanded', this.expanded);
    return this.expanded;
  }

  private bakeTerrain(): void {
    const ctx = this.terrainCache.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const s = this.cacheScale;

    const shades = new Map<string,string>();
    const { tiles,width } = this.map;
    for (const tile of tiles) {
      if (tile.surface === 'sky_void') continue;
      const index=tile.tz*width+tile.tx;
      const west=tile.tx>0&&tiles[index-1].walkable ? tiles[index-1].height : tile.height;
      const north=tile.tz>0&&tiles[index-width].walkable ? tiles[index-width].height : tile.height;
      const shade=Math.max(-5,Math.min(5,Math.round((tile.height*2-west-north)*14)));
      const key=tile.surface+shade;
      let color=shades.get(key);
      if(!color){
        const rgb=parseInt(SURFACE_COLORS[tile.surface].slice(1),16);
        const channels=[16,8,0].map(shift=>Math.max(0,Math.min(255,((rgb>>shift)&255)+shade*8)));
        color='rgb('+channels.join(',')+')';
        shades.set(key,color);
      }
      ctx.fillStyle=color;
      ctx.fillRect(tile.tx*s,tile.tz*s,s,s);
    }

    // Crisp roofs for Town buildings, ruined castles/huts, alien monoliths, trees, fountains & giant rocks
    for (const p of this.map.props) {
      if (
        p.kind === 'xenon_home' || p.kind === 'xenon_castle' || p.kind === 'house' ||
        p.kind === 'ruined_house' ||
        p.kind === 'ruined_castle' ||
        p.kind === 'ruined_hut' ||
        p.kind === 'town_inn' ||
        p.kind === 'town_smithy' ||
        p.kind === 'town_tower' ||
        p.kind === 'town_hall' ||
        p.kind === 'town_apothecary' ||
        p.kind === 'town_library'
      ) {
        const edgeColor =
          p.kind === 'ruined_house' || p.kind === 'ruined_castle'
            ? '#404854'
            : p.kind === 'ruined_hut'
              ? '#4a3726'
              : p.kind === 'town_tower'
                ? '#243c63'
                : p.kind === 'town_hall' || p.kind === 'town_library'
                  ? '#362752'
                  : p.kind === 'town_apothecary'
                    ? '#1b4d3e'
                    : '#5e201b';
        const fillColor =
          p.kind === 'ruined_house' || p.kind === 'ruined_castle'
            ? '#687382'
            : p.kind === 'ruined_hut'
              ? '#7c5d3f'
              : p.kind === 'town_tower'
                ? '#4a74b8'
                : p.kind === 'town_hall'
                  ? '#7459a6'
                  : p.kind === 'town_library'
                    ? '#437c90'
                    : p.kind === 'town_apothecary'
                      ? '#2f9e6b'
                      : p.kind === 'town_smithy'
                        ? '#8c5338'
                        : p.kind === 'town_inn'
                          ? '#c24938'
                          : '#a83e34';
        const { hw, hd } = getPropWorldHalfExtents(p);
        ctx.fillStyle = edgeColor;
        ctx.fillRect(Math.round((p.x - hw) * s), Math.round((p.z - hd) * s), Math.round(hw * 2 * s), Math.round(hd * 2 * s));
        ctx.fillStyle = p.kind.startsWith('xenon_') ? '#a889d1' : fillColor;
        ctx.fillRect(Math.round((p.x - hw) * s) + 1, Math.round((p.z - hd) * s) + 1, Math.max(2, Math.round(hw * 2 * s) - 2), Math.max(2, Math.round(hd * 2 * s) - 2));
      } else if (p.scenery) {
        ctx.fillStyle=p.scenery.palette[1];
        ctx.fillRect(Math.round(p.x*s)-1,Math.round(p.z*s)-1,3,3);
      } else if (p.kind === 'xenon_escape') {
        ctx.fillStyle='#77e8d6';
        ctx.fillRect(Math.round(p.x*s)-1,Math.round(p.z*s)-1,3,3);
      } else if (p.kind === 'healing_shrine') {
        ctx.fillStyle = '#0b1815';
        ctx.fillRect(Math.round(p.x * s) - 3, Math.round(p.z * s) - 3, 6, 6);
        ctx.fillStyle = '#66ffcc';
        ctx.fillRect(Math.round(p.x * s) - 2, Math.round(p.z * s) - 2, 4, 4);
      } else if (p.kind === 'treasure_chest') {
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(Math.round(p.x * s) - 2, Math.round(p.z * s) - 2, 4, 4);
      } else if (p.kind === 'windmill' || p.kind === 'food_stand' || p.kind === 'flower_cart') {
        ctx.fillStyle = p.kind === 'windmill' ? '#e8dcc4' : '#e05a47';
        ctx.fillRect(Math.round(p.x * s) - 3, Math.round(p.z * s) - 3, 6, 6);
      } else if (p.kind === 'fountain' || p.kind === 'broken_fountain' || p.kind === 'town_well') {
        ctx.fillStyle = p.kind === 'broken_fountain' ? '#7a8594' : '#52c2f5';
        ctx.fillRect(Math.round(p.x * s) - 3, Math.round(p.z * s) - 3, 6, 6);
      } else if (p.kind === 'alien_gate') {
        ctx.fillStyle = '#0b0e16';
        ctx.fillRect(Math.round((p.x - p.halfWidth) * s), Math.round((p.z - 2) * s), Math.round(p.halfWidth * 2 * s), Math.round(4 * s));
        ctx.fillStyle = '#3ef7ff';
        ctx.fillRect(Math.round((p.x - p.halfWidth) * s) + 1, Math.round((p.z - 1.2) * s), Math.max(4, Math.round(p.halfWidth * 2 * s) - 2), Math.max(2, Math.round(2.4 * s)));
      } else if (p.kind === 'alien_wall') {
        ctx.fillStyle = '#1b0d2e';
        ctx.fillRect(Math.round((p.x - p.halfWidth) * s), Math.round((p.z - p.halfDepth) * s), Math.round(p.halfWidth * 2 * s), Math.round(p.halfDepth * 2 * s));
        ctx.fillStyle = '#ff3df2';
        ctx.fillRect(Math.round((p.x - p.halfWidth) * s), Math.round(p.z * s) - 1, Math.round(p.halfWidth * 2 * s), 2);
      } else if (p.kind === 'alien_guard') {
        ctx.fillStyle = '#3ef7ff';
        ctx.fillRect(Math.round(p.x * s) - 2, Math.round(p.z * s) - 2, 4, 4);
      } else if (p.kind === 'alien_spire' || p.kind === 'alien_pod') {
        ctx.fillStyle = p.kind === 'alien_pod' ? '#3ef7ff' : '#ff3df2';
        ctx.fillRect(Math.round(p.x * s) - 2, Math.round(p.z * s) - 2, 4, 4);
      } else if (p.kind === 'boulder_large' || p.kind === 'rock_spire') {
        ctx.fillStyle = 'rgba(42, 49, 61, 0.55)';
        ctx.fillRect(Math.round(p.x * s) - 2, Math.round(p.z * s) - 2, 4, 4);
      } else if (p.kind === 'tree' || p.kind === 'tree_pine' || p.kind === 'tree_snow_pine') {
        ctx.fillStyle = p.kind === 'tree_snow_pine' ? 'rgba(218, 240, 255, 0.55)' : 'rgba(28, 72, 34, 0.45)';
        ctx.fillRect(Math.round(p.x * s) - 1, Math.round(p.z * s) - 1, 2, 2);
      }
    }
  }

  private traceDiamond(ctx: CanvasRenderingContext2D, pad: number): void {
    const half = this.size / 2;
    ctx.beginPath();
    ctx.moveTo(half, pad);
    ctx.lineTo(this.size - pad, half);
    ctx.lineTo(half, this.size - pad);
    ctx.lineTo(pad, half);
    ctx.closePath();
  }

  render(
    player: Readonly<PlayerState>,
    mobs: readonly Readonly<MobState>[],
    drops: readonly Readonly<WorldDrop>[],
    time: number,
  ): void {
    const ctx = this.ctx;
    const half = this.size / 2;
    const pad = 6;
    // Local scouting radius only — never the full 120×44 world!
    const pxPerTile = this.expanded ? 3.1 : 4.45;

    ctx.clearRect(0, 0, this.size, this.size);

    // Clip all map content strictly inside the diagonal square (diamond)
    ctx.save();
    this.traceDiamond(ctx, pad);
    ctx.clip();

    // Deep slate void outside world edges
    ctx.fillStyle = '#0f1624';
    ctx.fillRect(0, 0, this.size, this.size);

    // Rotate terrain by +45° around player so Up/Down/Left/Right matches the 45° isometric camera 1:1
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(Math.PI / 4);
    const scaleRatio = pxPerTile / this.cacheScale;
    ctx.scale(scaleRatio, scaleRatio);
    const span = Math.ceil(this.size / pxPerTile * this.cacheScale);
    const cx = player.x * this.cacheScale, cz = player.z * this.cacheScale;
    const ox = Math.max(0,Math.floor(cx-span/2)), oz = Math.max(0,Math.floor(cz-span/2));
    const cw = Math.min(span,this.terrainCache.width-ox), ch = Math.min(span,this.terrainCache.height-oz);
    ctx.drawImage(this.terrainCache,ox,oz,cw,ch,ox-cx,oz-cz,cw,ch);
    ctx.restore();

    const toLocal = (wx: number, wz: number): [number, number] => {
      const dx = wx - player.x;
      const dz = wz - player.z;
      return [
        half + (dx - dz) * INV_SQRT2 * pxPerTile,
        half + (dx + dz) * INV_SQRT2 * pxPerTile,
      ];
    };

    // Uncollected item drops nearby (glowing cyan/violet glints)
    for (const d of drops) {
      if (d.kind !== 'item') continue;
      const [sx, sy] = toLocal(d.x, d.z);
      if (sx < 0 || sx > this.size || sy < 0 || sy > this.size) continue;
      ctx.fillStyle = d.itemId === 'sigma_trace' ? '#56f0ff' : '#e599f7';
      ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
    }

    // Nearby Town NPCs (2x golden markers with dark outline) + quest "!" / "?" above them
    if (this.markerMap !== this.map || this.markerLevel !== player.level || time - this.markerStamp > 0.25 || time < this.markerStamp) {
      this.markerMap = this.map;
      this.markerLevel = player.level;
      this.markerStamp = time;
      this.npcMarkers.clear();
      for (const npc of this.map.npcs) {
        const m = getNpcQuestMarker(player, npc.id);
        if (m === 'ready' || m === 'available') this.npcMarkers.set(npc.id, m);
      }
    }
    ctx.font = 'bold 16px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    for (const npc of this.map.npcs) {
      const [sx, sy] = toLocal(npc.x, npc.z);
      if (sx < -14 || sx > this.size + 14 || sy < -26 || sy > this.size + 14) continue;
      const rx = Math.round(sx);
      const ry = Math.round(sy);
      ctx.fillStyle = '#0b0e16';
      ctx.fillRect(rx - 6, ry - 6, 12, 12);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(rx - 4, ry - 4, 8, 8);
      const marker = this.npcMarkers.get(npc.id);
      if (marker) {
        const glyph = marker === 'ready' ? '?' : '!';
        ctx.strokeStyle = '#10141c';
        ctx.strokeText(glyph, rx, ry - 9);
        ctx.fillStyle = marker === 'ready' ? '#ffd43b' : '#fff06a';
        ctx.fillText(glyph, rx, ry - 9);
      }
    }

    // Nearby alive mobs (crimson dots) & Area Bosses (pulsing beacons) with fast range skip
    for (const mob of mobs) {
      if (!mob.alive) continue;
      if (Math.abs(mob.x - player.x) > 48 || Math.abs(mob.z - player.z) > 48) continue;
      const [sx, sy] = toLocal(mob.x, mob.z);
      if (sx < -8 || sx > this.size + 8 || sy < -8 || sy > this.size + 8) continue;
      const rx = Math.round(sx);
      const ry = Math.round(sy);
      if (mob.isBoss) {
        const pulse = 5 + Math.sin(time * 6) * 1.6;
        ctx.fillStyle = '#ff2a2a';
        ctx.beginPath();
        ctx.arc(rx, ry, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
      } else {
        ctx.fillStyle = '#120b10';
        ctx.fillRect(rx - 2, ry - 2, 5, 5);
        ctx.fillStyle = mob.ownerId ? '#7fedc0' : '#ff5263';
        ctx.fillRect(rx - 1, ry - 1, 3, 3);
      }
    }

    const pin = this.map.fastTravelPoints.find(pt => pt.id === player.journal.waypoint);
    if (pin) {
      const [sx, sy] = toLocal(pin.x, pin.z);
      const dx = sx - half;
      const dy = sy - half;
      const scale = Math.min(1, (half - pad - 8) / Math.max(1, Math.abs(dx) + Math.abs(dy)));
      ctx.save();
      ctx.translate(half + dx * scale, half + dy * scale);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fillStyle = '#79fff1';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#102c33';
      ctx.stroke();
      ctx.restore();
    }

    // Player always dead-center of the local diamond radar + camera-aligned facing arrow
    const fx = Math.cos(player.facingAngle);
    const fz = Math.sin(player.facingAngle);
    const aimScreenX = (fx - fz) * INV_SQRT2;
    const aimScreenY = (fx + fz) * INV_SQRT2;

    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(half - 4, half - 4, 8, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(half - 3, half - 3, 6, 6);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(Math.round(half + aimScreenX * 5) - 2, Math.round(half + aimScreenY * 5) - 2, 4, 4);

    ctx.restore();

    this.traceDiamond(ctx, pad + 1);
    ctx.lineJoin = 'bevel';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#29180e';
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ae6a32';
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffe4a8';
    ctx.stroke();

    const jewelOffset = pad + 6;
    this.paintCompassJewel(ctx, half, jewelOffset);
    this.paintCompassJewel(ctx, this.size - jewelOffset, half);
    this.paintCompassJewel(ctx, half, this.size - jewelOffset);
    this.paintCompassJewel(ctx, jewelOffset, half);
  }

  private paintCompassJewel(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.beginPath();
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 7);
    ctx.lineTo(x - 7, y);
    ctx.closePath();
    ctx.fillStyle = '#0c7274';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffd993';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x, y - 4);
    ctx.lineTo(x + 4, y);
    ctx.closePath();
    ctx.fillStyle = '#8af7e4';
    ctx.fill();
  }
}
