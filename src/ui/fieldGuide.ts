import { HUNTS, huntPay, SEALS, canTravel, FRONTIER_LEVELS, isRevealed, revealGrid, REVEAL_CELL, REVEAL_COLS, REVEAL_ROWS } from '../sim/fieldJournal';
import { WEST_PAD, worldX, worldZ } from '../sim/worldLayout';
import { FRANKFURT, HOT_DOG_THRONE } from '../sim/hotDogKingdom';

const HOT_DOG_RED = '#ff3b30';
import { getZoneInfoAt } from '../sim/map';
import { recommendedZone } from '../sim/zoneProgression';
import type { GameMap, MobState, PlayerState } from '../sim/types';
import { ITEM_BY_ID, MOB_LOOT_TABLES } from '../data/items';

export interface GuideActions {
  pin(id: string): boolean;
  pinCoords(x: number, z: number): boolean;
  travel(id: string): boolean;
  hunt(id: string, action: 'start' | 'abandon' | 'collect'): boolean;
  seal(id: string): boolean;
  mobs(): readonly MobState[];
  isAdmin(): boolean;
  adminTeleportCoords(x: number, z: number): boolean;
}

const tabs = ['Atlas', 'Hunts', 'Bestiary', 'Seals'] as const;
type Tab = typeof tabs[number];

const INV_SQRT2 = Math.SQRT1_2;
/** Fog mask pixels per reveal cell side (the mask is smoothed between cells so circles stay round). */
const FOG_SUB = 2;

interface MapAreaLabel {
  id: string;
  name: string;
  range: string;
  x: number;
  z: number;
  rawWorld?: boolean;
  /** Title colour override (the Hot Dog Kingdom is labelled in red). */
  color?: string;
}

const AREA_LABELS: readonly MapAreaLabel[] = [
  { id: 'brineglass-reach', name: 'Brineglass Reach', range: 'Lv.40–50', x: 78, z: 48 },
  { id: 'aethermoor-ruins', name: 'Aethermoor Ruins', range: 'Lv.14–18', x: 218, z: 46 },
  { id: 'storm-sanctuary', name: 'Storm Sanctuary', range: 'Lv.18–22', x: 316, z: 45 },
  { id: 'dusk-orrery', name: 'Dusk Orrery', range: 'Lv.50–60', x: 424, z: 46 },
  { id: 'glacier-ridge', name: 'Glacier Ridge', range: 'Lv.7–11', x: 76, z: 156 },
  { id: 'havenbrook-town', name: 'Havenbrook Town', range: 'Safe Town', x: 218, z: 158 },
  { id: 'obsidian-cinderlands', name: 'Obsidian Cinderlands', range: 'Lv.11–15', x: 344, z: 158 },
  { id: 'ignis-caldera', name: 'Caldera of Ignis', range: 'Lv.14–18', x: 452, z: 158 },
  { id: 'frostpeak-mountains', name: 'Frostpeak Mountains', range: 'Lv.5–10', x: 88, z: 246 },
  { id: 'training-meadow', name: 'Training Meadow', range: 'Lv.1–3', x: 215, z: 246 },
  { id: 'east-wilds', name: 'East Wilds', range: 'Lv.1–5', x: 322, z: 246 },
  { id: 'whispering-woods', name: 'Whispering Woods', range: 'Lv.6–10', x: 440, z: 246 },
  { id: 'hollowvale-hamlet', name: 'Hollowvale Hamlet', range: 'Lv.7–11 · Cult', x: 820 + WEST_PAD, z: 247, rawWorld: true },
  { id: 'reed-ferry', name: 'Reed Lantern Ferry', range: 'Lv.16–20', x: 56, z: 332 },
  { id: 'kingfisher-grove', name: 'Kingfisher Grove', range: 'Lv.20–25', x: 152, z: 332 },
  { id: 'cloudstep-tea', name: 'Cloudstep Terraces', range: 'Lv.25–30', x: 254, z: 332 },
  { id: 'vermilion-kilns', name: 'Vermilion Kilns', range: 'Lv.30–35', x: 352, z: 332 },
  { id: 'nine-bells', name: 'Nine Bells Monastery', range: 'Lv.35–40', x: 448, z: 332 },
  { id: 'xenon-expanse', name: 'Xenon Expanse', range: 'Lv.70–85+', x: 254, z: 426 },
  { id: 'zephira-colony', name: 'Zephira Colony', range: 'Safe Town', x: 572 + WEST_PAD, z: 475, rawWorld: true },
  { id: 'xenon-castle', name: 'Octopus Castle', range: 'Lv.85 Boss', x: 317 + WEST_PAD, z: 542, rawWorld: true },
  { id: 'hot-dog-kingdom', name: 'Hot Dog Kingdom', range: 'Lv.85–95', x: 120, z: 300, rawWorld: true, color: HOT_DOG_RED },
  { id: 'frankfurt-city', name: 'Royal Frankfurt', range: 'Safe Town', x: FRANKFURT.x, z: FRANKFURT.z, rawWorld: true, color: HOT_DOG_RED },
  { id: 'frank-throne', name: 'Throne Grill', range: 'Lv.95 Boss', x: HOT_DOG_THRONE.x, z: HOT_DOG_THRONE.z, rawWorld: true, color: HOT_DOG_RED },
];

function button(action: string, id: string, label: string, disabled = false): string {
  return `<button type="button" class="pixel-btn" data-guide-action="${action}" data-id="${id}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}

export class FieldGuide {
  private tab: Tab = 'Atlas';
  private zoom = 1.0;
  private panX = 0;
  private panY = 0;
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragOriginPanX = 0;
  private dragOriginPanY = 0;
  private canvasEl: HTMLCanvasElement | null = null;
  private fullscreen = false;
  /** Fog-of-war mask: one pixel per reveal cell, rebuilt only when the revealed bitset (or character) changes. */
  private fogMask: HTMLCanvasElement | null = null;
  private fogImage: ImageData | null = null;
  private fogTmp: Float32Array | null = null;
  private fogField: Float32Array | null = null;
  private fogJournal: object | null = null;
  private fogCount = -1;
  private readonly landBounds: {centerX:number; centerZ:number; spanX:number; spanY:number};

  constructor(
    private root: HTMLElement,
    private map: GameMap,
    private actions: GuideActions,
    private getPlayer: () => Readonly<PlayerState>,
    private terrain: HTMLCanvasElement,
    private close: () => void,
    private onToggleFullscreen?: (isFull: boolean) => void,
  ) {
    let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
    for(const tile of map.tiles){
      if(tile.surface==='sky_void')continue;
      const u=tile.tx-tile.tz,v=tile.tx+tile.tz;
      minU=Math.min(minU,u);maxU=Math.max(maxU,u);
      minV=Math.min(minV,v);maxV=Math.max(maxV,v);
    }
    const u=(minU+maxU)/2,v=(minV+maxV)/2;
    this.landBounds={centerX:(u+v)/2,centerZ:(v-u)/2,spanX:(maxU-minU)*INV_SQRT2,spanY:(maxV-minV)*INV_SQRT2};
    root.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!target) return;
      const { tab, guideAction: action, id } = target.dataset;
      if (action === 'zoom-in') {
        this.zoom = Math.min(5.0, Number((this.zoom * 1.28).toFixed(2)));
        this.drawDiagonalWorldMap();
        return;
      }
      if (action === 'zoom-out') {
        this.zoom = Math.max(0.7, Number((this.zoom / 1.28).toFixed(2)));
        this.drawDiagonalWorldMap();
        return;
      }
      if (action === 'zoom-reset') {
        this.zoom = 1.0;
        this.panX = 0;
        this.panY = 0;
        this.drawDiagonalWorldMap();
        return;
      }
      if (action === 'center-hero') {
        this.centerOnPlayer();
        this.drawDiagonalWorldMap();
        return;
      }
      if (action === 'toggle-fullscreen') {
        this.fullscreen = !this.fullscreen;
        this.onToggleFullscreen?.(this.fullscreen);
        this.render();
        return;
      }

      if (tab && tabs.includes(tab as Tab)) this.tab = tab as Tab;
      else if (id && action === 'travel' && this.actions.travel(id)) {
        this.close();
        return;
      } else if (id && action === 'pin') this.actions.pin(id);
      else if (id && action === 'seal') this.actions.seal(id);
      else if (id && (action === 'start' || action === 'abandon' || action === 'collect')) this.actions.hunt(id, action);
      else return;
      this.render();
      const focusButton = Array.from(this.root.querySelectorAll('button')).find(
        (b) => !b.disabled && (tab ? b.dataset.tab === tab : b.dataset.id === id && b.dataset.guideAction === action),
      );
      (focusButton ?? this.root.querySelector<HTMLButtonElement>('.tab-btn.active'))?.focus({ preventScroll: true });
    });
  }

  private getMapTransform(canvas: HTMLCanvasElement) {
    const cw = canvas.width;
    const ch = canvas.height;
    const {centerX:worldCx,centerZ:worldCz,spanX,spanY}=this.landBounds;
    const baseScale=.92*Math.min(cw/(spanX+50),ch/(spanY+50));
    const scale = baseScale * this.zoom;
    const cx = cw / 2 + this.panX;
    const cy = ch / 2 + this.panY;
    return { cw, ch, worldCx, worldCz, scale, cx, cy };
  }

  private worldToMapPx(canvas: HTMLCanvasElement, wx: number, wz: number): [number, number] {
    const { worldCx, worldCz, scale, cx, cy } = this.getMapTransform(canvas);
    const dx = wx - worldCx;
    const dz = wz - worldCz;
    // +45° rotation matching the isometric mini-map 1:1
    return [cx + (dx - dz) * INV_SQRT2 * scale, cy + (dx + dz) * INV_SQRT2 * scale];
  }

  private mapPxToWorld(canvas: HTMLCanvasElement, px: number, py: number): { x: number; z: number } {
    const { worldCx, worldCz, scale, cx, cy } = this.getMapTransform(canvas);
    const rx = (px - cx) / scale;
    const ry = (py - cy) / scale;
    // Exact inverse of +45° rotation
    const dx = (rx + ry) * INV_SQRT2;
    const dz = (ry - rx) * INV_SQRT2;
    return { x: worldCx + dx, z: worldCz + dz };
  }

  /** Refreshes the cached fog mask when (and only when) the revealed cell count or the character has changed. */
  private syncFog(p: Readonly<PlayerState>): void {
    const grid = revealGrid(p.journal);
    if (this.fogMask && this.fogJournal === p.journal && this.fogCount === grid.count) return;
    const w = REVEAL_COLS * FOG_SUB;
    const h = REVEAL_ROWS * FOG_SUB;
    const mask = this.fogMask ?? document.createElement('canvas');
    if (mask.width !== w) mask.width = w;
    if (mask.height !== h) mask.height = h;
    const mctx = mask.getContext('2d');
    if (!mctx) return;
    let img = this.fogImage;
    if (!img) {
      img = mctx.createImageData(w, h);
      for (let o = 0; o < img.data.length; o += 4) {
        img.data[o] = 4;
        img.data[o + 1] = 6;
        img.data[o + 2] = 10;
      }
      this.fogImage = img;
    }
    // Blur the cells with a 3x3 binomial kernel, sample it bilinearly and smoothstep around one half:
    // this rounds the 4-tile staircase into soft-edged circles.
    const cols = REVEAL_COLS;
    const rows = REVEAL_ROWS;
    const bits = grid.bits;
    const tmp = (this.fogTmp ??= new Float32Array(cols * rows));
    const field = (this.fogField ??= new Float32Array(cols * rows));
    const bit = (i: number): number => (bits[i >> 3] >> (i & 7)) & 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0, i = r * cols; c < cols; c++, i++) {
        tmp[i] = (2 * bit(i) + (c > 0 ? bit(i - 1) : 0) + (c < cols - 1 ? bit(i + 1) : 0)) / 4;
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0, i = r * cols; c < cols; c++, i++) {
        field[i] = (2 * tmp[i] + (r > 0 ? tmp[i - cols] : 0) + (r < rows - 1 ? tmp[i + cols] : 0)) / 4;
      }
    }
    const at = (c: number, r: number): number => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : field[r * cols + c]);
    const data = img.data;
    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / FOG_SUB - 0.5;
      const r0 = Math.floor(v);
      const fy = v - r0;
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / FOG_SUB - 0.5;
        const c0 = Math.floor(u);
        const fx = u - c0;
        const top = at(c0, r0) * (1 - fx) + at(c0 + 1, r0) * fx;
        const bottom = at(c0, r0 + 1) * (1 - fx) + at(c0 + 1, r0 + 1) * fx;
        const t = Math.min(1, Math.max(0, (top * (1 - fy) + bottom * fy - 0.32) / 0.36));
        data[(y * w + x) * 4 + 3] = Math.round(246 * (1 - t * t * (3 - 2 * t)));
      }
    }
    mctx.putImageData(img, 0, 0);
    this.fogMask = mask;
    this.fogJournal = p.journal;
    this.fogCount = grid.count;
  }

  private centerOnPlayer(): void {
    const canvas = this.canvasEl;
    if (!canvas) return;
    const p = this.getPlayer();
    const { worldCx, worldCz, scale } = this.getMapTransform(canvas);
    const dx = p.x - worldCx;
    const dz = p.z - worldCz;
    this.panX = -(dx - dz) * INV_SQRT2 * scale;
    this.panY = -(dx + dz) * INV_SQRT2 * scale;
  }

  openAtlas(): void {
    this.tab = 'Atlas';
    this.render();
  }

  render(): void {
    const p = this.getPlayer();
    const content =
      this.tab === 'Atlas'
        ? this.atlas(p)
        : this.tab === 'Hunts'
          ? this.hunts(p)
          : this.tab === 'Bestiary'
            ? this.bestiary(p)
            : this.seals(p);

    this.root.innerHTML = `
      <div class="tab-bar" style="justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${tabs
            .map(
              (tab) =>
                `<button type="button" class="tab-btn ${tab === this.tab ? 'active' : ''}" data-tab="${tab}" aria-pressed="${tab === this.tab}">${tab}</button>`,
            )
            .join('')}
        </div>
        <button type="button" class="pixel-btn" data-guide-action="toggle-fullscreen">
          ${this.fullscreen ? '🗗 Exit Full Screen' : '⛶ Full Screen'}
        </button>
      </div>
      ${content}
    `;

    this.canvasEl = this.root.querySelector<HTMLCanvasElement>('[data-role="diag-world-map"]');
    if (this.canvasEl) {
      this.bindMapInteractions(this.canvasEl);
      this.drawDiagonalWorldMap();
    }
  }

  private bindMapInteractions(canvas: HTMLCanvasElement): void {
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
        const before = this.mapPxToWorld(canvas, mx, my);
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        this.zoom = Math.max(0.7, Math.min(5.0, this.zoom * factor));
        const [afterX, afterY] = this.worldToMapPx(canvas, before.x, before.z);
        this.panX += mx - afterX;
        this.panY += my - afterY;
        this.drawDiagonalWorldMap();
      },
      { passive: false },
    );

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragOriginPanX = this.panX;
      this.dragOriginPanY = this.panY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / Math.max(1, rect.width);
      const scaleY = canvas.height / Math.max(1, rect.height);
      this.panX = this.dragOriginPanX + (e.clientX - this.dragStartX) * scaleX;
      this.panY = this.dragOriginPanY + (e.clientY - this.dragStartY) * scaleY;
      this.drawDiagonalWorldMap();
    });

    const endDrag = () => {
      this.dragging = false;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // Double-Click: Admin Teleports anywhere; Non-Admin drops a Custom Map Pin with overhead compass arrow!
    canvas.addEventListener('dblclick', (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
      const worldPt = this.mapPxToWorld(canvas, mx, my);
      if (this.actions.isAdmin()) {
        if (this.actions.adminTeleportCoords(worldPt.x, worldPt.z)) {
          this.close();
        }
      } else if (this.actions.pinCoords(worldPt.x, worldPt.z)) {
        this.drawDiagonalWorldMap();
      }
    });
  }

  private drawDiagonalWorldMap(): void {
    const canvas = this.canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const p = this.getPlayer();
    const { cw, ch, worldCx, worldCz, scale, cx, cy } = this.getMapTransform(canvas);
    const cacheScale = this.terrain.width / this.map.width;

    ctx.imageSmoothingEnabled = this.zoom < 1.6;
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle cosmic grid backdrop
    ctx.strokeStyle = 'rgba(92, 120, 173, 0.14)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < cw; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, ch);
      ctx.stroke();
    }
    for (let gy = 0; gy < ch; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cw, gy);
      ctx.stroke();
    }

    // Draw full high-detail organic terrain rotated 45° diagonally (no boxy rectangle border!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.scale(scale / cacheScale, scale / cacheScale);
    ctx.drawImage(this.terrain, -worldCx * cacheScale, -worldCz * cacheScale);
    ctx.restore();

    // Fog of war: only cells the hero has brushed past are uncovered (admins see everything). The mask is cached.
    const fogged = !this.actions.isAdmin();
    if (fogged) {
      this.syncFog(p);
      if (this.fogMask) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        const tilesPerPx = REVEAL_CELL / FOG_SUB;
        ctx.scale(scale * tilesPerPx, scale * tilesPerPx);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.fogMask, -worldCx / tilesPerPx, -worldCz / tilesPerPx);
        ctx.restore();
        ctx.imageSmoothingEnabled = this.zoom < 1.6;
      }
    }
    const seen = (wx: number, wz: number) => !fogged || isRevealed(p.journal, wx, wz);

    // Draw Town NPC dots
    for (const npc of this.map.npcs) {
      if (!seen(npc.x, npc.z)) continue;
      const [sx, sy] = this.worldToMapPx(canvas, npc.x, npc.z);
      if (sx < -10 || sx > cw + 10 || sy < -10 || sy > ch + 10) continue;
      ctx.fillStyle = '#0b0e16';
      ctx.fillRect(Math.round(sx) - 3, Math.round(sy) - 3, 6, 6);
      ctx.fillStyle = npc.role === 'cloud_skeleton' ? '#56f0ff' : '#ffd43b';
      ctx.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 4, 4);
    }

    // Draw Alive Boss Beacons
    for (const mob of this.actions.mobs()) {
      if (!mob.isBoss || !mob.alive || !seen(mob.x, mob.z)) continue;
      const [sx, sy] = this.worldToMapPx(canvas, mob.x, mob.z);
      if (sx < -14 || sx > cw + 14 || sy < -14 || sy > ch + 14) continue;
      ctx.fillStyle = '#ff2a2a';
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Draw Waystone Pins (numbered)
    this.map.fastTravelPoints.forEach((pt, i) => {
      const [sx, sy] = this.worldToMapPx(canvas, pt.x, pt.z);
      if (sx < -20 || sx > cw + 20 || sy < -20 || sy > ch + 20) return;
      const found = p.journal.waystones.includes(pt.id);
      const pinned = p.journal.waypoint === pt.id;
      if (!found && !pinned && !seen(pt.x, pt.z)) return;
      ctx.beginPath();
      ctx.arc(sx, sy, pinned ? 9 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = pinned ? '#ff6b6b' : found ? '#f5c451' : '#253552';
      ctx.fill();
      ctx.strokeStyle = '#0b0e16';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = found || pinned ? '#12151f' : '#dce8ff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), sx, sy + 0.5);
    });

    // Draw Area Labels + Level Ranges directly over the diagonal map (+25% larger crisp font!)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(12, Math.min(17, Math.round((9 + this.zoom * 1.1) * 1.25)));
    let drawnPinOverLabel = false;
    const drawMapPinBadge = (px: number, py: number) => {
      // Crisp crimson & gold teardrop Map Pin positioned directly ABOVE the town/area name!
      ctx.save();
      ctx.translate(px, py);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-7, -11);
      ctx.arc(0, -14, 7.5, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.closePath();
      ctx.fillStyle = '#ff3b5c';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0b0e16';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -14, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3b0';
      ctx.fill();
      ctx.restore();
    };

    const labels: {left:number;right:number;top:number;bottom:number}[]=[];
    for (const area of AREA_LABELS) {
      const wx = area.rawWorld ? area.x : worldX(area.x, area.z);
      const wz = area.rawWorld ? area.z : worldZ(area.z);
      if (!seen(wx, wz)) continue;
      const [sx, sy] = this.worldToMapPx(canvas, wx, wz);
      if (sx < -60 || sx > cw + 60 || sy < -20 || sy > ch + 20) continue;
      const title = area.name;
      const sub = area.range;
      ctx.font = `800 ${fontSize}px monospace`;
      const tw = Math.max(ctx.measureText(title).width, ctx.measureText(sub).width) + 10;
      const h=fontSize*2+5;
      const side=tw*.45+18;
      const offsets=[[0,0],[0,-h],[0,h],[-side,0],[side,0],[-side,-h],[side,-h],
        [-side,h],[side,h],[0,-2*h],[0,2*h],[-2*side,0],[2*side,0]];
      let x=sx,y=sy;
      for(const [dx,dy] of offsets){
        const cx=Math.max(tw/2+4,Math.min(cw-tw/2-4,sx+dx));
        const cy=Math.max(h/2+4,Math.min(ch-h/2-4,sy+dy));
        const left=cx-tw/2,right=cx+tw/2,top=cy-fontSize-3,bottom=top+h;
        if(labels.some(b=>left<b.right+4&&right>b.left-4&&top<b.bottom+3&&bottom>b.top-3))continue;
        x=cx;y=cy;
        break;
      }
      const boxTop=Math.round(y-fontSize-3);
      labels.push({left:x-tw/2,right:x+tw/2,top:boxTop,bottom:boxTop+h});
      if(Math.hypot(x-sx,y-sy)>9){
        ctx.beginPath();
        ctx.moveTo(sx,sy);
        ctx.lineTo(x,y);
        ctx.strokeStyle='rgba(210,223,240,0.6)';
        ctx.lineWidth=1;
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(11, 16, 26, 0.91)';
      ctx.fillRect(Math.round(x - tw / 2), boxTop, Math.round(tw), h);
      if (p.journal.waypoint === area.id) {
        ctx.strokeStyle = '#ff5263';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(x - tw / 2), boxTop, Math.round(tw), h);
        drawMapPinBadge(x, boxTop - 3);
        drawnPinOverLabel = true;
      }
      ctx.fillStyle = area.color ?? (area.range.includes('70') ? '#ff77f7' : area.range === 'Safe Town' ? '#69db7c' : '#ffe066');
      ctx.fillText(title, x, y - fontSize * 0.42);
      ctx.font = `700 ${Math.max(8, fontSize - 2)}px monospace`;
      ctx.fillStyle = '#a8d8ff';
      ctx.fillText(sub, x, y + fontSize * 0.52);
    }

    // Fallback pin badge if pinned point doesn't match one of the main area labels (e.g. Sky Stairs)
    if (p.journal.waypoint && !drawnPinOverLabel) {
      const pinPt = this.map.fastTravelPoints.find((pt) => pt.id === p.journal.waypoint);
      if (pinPt) {
        const [sx, sy] = this.worldToMapPx(canvas, pinPt.x, pinPt.z);
        drawMapPinBadge(sx, sy - 10);
      }
    }
    // Non-admin custom double-click pin badge!
    if (p.journal.customPin) {
      const [px, py] = this.worldToMapPx(canvas, p.journal.customPin.x, p.journal.customPin.z);
      drawMapPinBadge(px, py - 2);
    }

    // Recommended next area: ringed flag that stays visible even inside the fog.
    const next = recommendedZone(p.journal.reachedAreas);
    if (next) {
      const [rx, ry] = this.worldToMapPx(canvas, next.x, next.z);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 350);
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b0e16';
      ctx.beginPath();
      ctx.arc(rx, ry, 13 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7dffb0';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#7dffb0';
      ctx.fill();
      ctx.font = `800 ${fontSize}px monospace`;
      const text = `Recommended: ${next.name} Lv.${next.minLevel}–${next.maxLevel}`;
      const tw = ctx.measureText(text).width + 12;
      const bx = Math.max(tw / 2 + 4, Math.min(cw - tw / 2 - 4, rx));
      const by = Math.max(fontSize + 8, ry - 26);
      ctx.fillStyle = 'rgba(11, 16, 26, 0.94)';
      ctx.fillRect(Math.round(bx - tw / 2), Math.round(by - fontSize / 2 - 4), Math.round(tw), fontSize + 8);
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.round(bx - tw / 2), Math.round(by - fontSize / 2 - 4), Math.round(tw), fontSize + 8);
      ctx.fillStyle = '#7dffb0';
      ctx.fillText(text, bx, by);
      ctx.restore();
    }

    // Player Live Position Marker (crisp white diamond with golden border)
    const [hx, hy] = this.worldToMapPx(canvas, p.x, p.z);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();

    const zoomBadge = this.root.querySelector<HTMLElement>('[data-role="map-zoom-readout"]');
    if (zoomBadge) zoomBadge.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  private atlas(p: Readonly<PlayerState>): string {
    const { fastTravelPoints: points } = this.map;
    const zone = getZoneInfoAt(p.x, p.z).id;
    const isAdmin = this.actions.isAdmin();
    const mapW = this.fullscreen ? 1600 : 1000;
    const mapH = this.fullscreen ? 820 : 545;
    const next = recommendedZone(p.journal.reachedAreas);
    const nextLine = next ? `Recommended next area: ${next.name} (Lv.${next.minLevel}–${next.maxLevel})` : 'Every area visited';

    const rows = points
      .map((pt, i) => {
        const found = p.journal.waystones.includes(pt.id);
        const min = FRONTIER_LEVELS[pt.id];
        const status =
          min && p.level < min
            ? `Requires Lv.${min}`
            : found
              ? 'Waystone attuned'
              : min
                ? 'Passage from Havenbrook'
                : 'Approach to attune';
        return `<article class="guide-card"><div><strong>${i + 1}. ${pt.name}</strong><small>${status} · ${Math.round(Math.hypot(p.x - pt.x, p.z - pt.z))} m</small></div><div class="guide-actions">${button('pin', pt.id, p.journal.waypoint === pt.id ? 'Unpin' : 'Pin')}${button('travel', pt.id, 'Travel', !isAdmin && !canTravel(p, pt.id, zone))}</div></article>`;
      })
      .join('');

    return `
      <div class="atlas-toolbar">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="pixel-btn" data-guide-action="zoom-out" title="Zoom Out">−</button>
          <span class="zoom-readout" data-role="map-zoom-readout">${Math.round(this.zoom * 100)}%</span>
          <button type="button" class="pixel-btn" data-guide-action="zoom-in" title="Zoom In">+</button>
          <button type="button" class="pixel-btn" data-guide-action="center-hero">◎ Center Hero</button>
          <button type="button" class="pixel-btn" data-guide-action="zoom-reset">↺ Reset View</button>
        </div>
        <span style="font-size:10px;color:${isAdmin ? 'var(--gold)' : 'var(--hud-muted)'};font-weight:${isAdmin ? '800' : '600'};">
          ${isAdmin ? '👑 Admin: Double-click anywhere on the map to teleport!' : 'Double-click map to set a Pin · Scroll to zoom · Drag to pan'}
        </span>
      </div>
      <div class="diag-atlas-wrap ${this.fullscreen ? 'fullscreen' : ''}">
        <canvas class="diag-atlas-canvas" data-role="diag-world-map" width="${mapW}" height="${mapH}" aria-label="Diagonal interactive world map"></canvas>
      </div>
      <p class="guide-note" style="color:#7dffb0;font-weight:700;margin-bottom:0;">${nextLine}</p>
      <p class="guide-note">Black areas are unexplored · White diamond = Your Hero · Gold dots = NPCs · Red rings = Bosses · Scroll to zoom &amp; drag to explore the entire diagonal realm.</p>
      <div class="guide-list">${rows}</div>
    `;
  }

  private hunts(p: Readonly<PlayerState>): string {
    const active = p.journal.hunt;
    return `<p class="guide-note">Havenbrook pays for repeatable fieldwork. Carry one contract at a time. Pay scales with your level up to level 39.</p><div class="guide-list">${HUNTS.map((h) => {
      const current = active?.id === h.id ? active : null;
      const ready = current && current.progress >= h.count;
      const { gold, xp } = current ?? huntPay(Math.max(h.level, p.level), h);
      const control = current
        ? ready
          ? button('collect', h.id, 'Collect pay')
          : button('abandon', h.id, 'Abandon')
        : button('start', h.id, p.level < h.level ? `Level ${h.level}` : 'Accept', !!active || p.level < h.level);
      return `<article class="guide-card"><div><strong>${h.title}</strong><small>${h.description}</small><small>${xp} base XP · ${gold}G${current ? ` · ${current.progress}/${h.count}` : ''}</small></div>${control}</article>`;
    }).join('')}</div>`;
  }

  private bestiary(p: Readonly<PlayerState>): string {
    const representatives = new Map(this.actions.mobs().filter(mob=>!mob.ownerId).map((mob) => [mob.kind, mob]));
    return `<p class="guide-note">A first defeat records a creature. Three defeats reveal its loot table. Bosses reveal theirs on the first victory.</p><div class="guide-list">${Array.from(representatives.values())
      .sort((a, b) => a.level - b.level)
      .map((mob) => {
        const kills = p.journal.defeats[mob.kind] ?? 0;
        const zone = getZoneInfoAt(mob.spawnX, mob.spawnZ);
        const loot = MOB_LOOT_TABLES[mob.kind] ?? [];
        const rewards = kills >= (mob.isBoss ? 1 : 3) ? loot.map((drop) => ITEM_BY_ID[drop.itemId]?.name).filter(Boolean).join(', ') : '';
        return `<article class="guide-card"><div><strong>${kills ? `LV.${mob.level} ${mob.name}` : `LV.${mob.level} Unrecorded creature`}</strong><small>${zone.name} (${zone.levelRange ?? zone.subtitle})${mob.isBoss ? ' · Boss' : ''}</small>
        ${kills ? `<small>${kills} defeated · ${mob.maxHp} HP · ${mob.minDmg}–${mob.maxDmg} damage · ${mob.xpReward} base XP</small>` : ''}
        ${rewards ? `<small>Loot · ${rewards}</small>` : ''}</div></article>`;
      })
      .join('')}</div>`;
  }

  private seals(p: Readonly<PlayerState>): string {
    return `<p class="guide-note">Collect each seal once per hero.</p><div class="guide-list">${SEALS.map((seal) => {
      const claimed = p.journal.seals.includes(seal.id);
      const progress = Math.min(seal.goal, seal.count(p));
      return `<article class="guide-card"><div><strong>${seal.title}</strong><small>${seal.task} · ${progress}/${seal.goal} · ${seal.gold}G</small></div>
        ${button('seal', seal.id, claimed ? 'Collected' : 'Collect', claimed || progress < seal.goal)}</article>`;
    }).join('')}</div>`;
  }
}
