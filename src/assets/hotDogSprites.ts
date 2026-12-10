import * as THREE from 'three';
import type { MobAnimFrames } from './mobSprites';
import { canvasToPixelTexture, createPixelSurface, px } from './pixelArt';

/**
 * Hot Dog Kingdom (Lv.85-95) monster sprites.
 * All art is generated procedurally. Sprites face right by default (renderer flips them).
 * Every frame is composed on a small in-memory grid (painter's algorithm, per-part outline,
 * 4-tone lighting from the upper-left) and then flushed to a canvas with px().
 */

type Pt = [number, number];
type Pal = [string, string, string, string]; // highlight, base, shade, dark

const OUT = '#11151d';

const SAUS: Pal = ['#e48a5c', '#b8502f', '#8c3a26', '#5e2a1f'];
const BUN: Pal = ['#f8d890', '#dba45c', '#b07a3c', '#7d5226'];
const MUST: Pal = ['#fff58a', '#f2d02c', '#d9ae1a', '#a87d12'];
const KET: Pal = ['#f4614f', '#d8332a', '#a8231f', '#6e1418'];
const RELISH: Pal = ['#a6d860', '#6fae3a', '#4b8a2a', '#2f5e1e'];
const GOLD: Pal = ['#fff4b0', '#ffd23c', '#d9a020', '#8a6012'];
const CREAM: Pal = ['#fffbe8', '#f3e6c0', '#cdb98a', '#8f7f5a'];
const CRUST: Pal = ['#e8b062', '#c4803c', '#9a5c28', '#5e3818'];
const GRILL = '#4a2218';

function key(x: number, y: number): number {
  return (y + 128) * 512 + (x + 128);
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

// ---------- shape generators (return integer cell lists) ----------

function ellCells(cx: number, cy: number, rx: number, ry: number): Pt[] {
  const out: Pt[] = [];
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x + 0.5 - cx) / (rx + 0.35);
      const dy = (y + 0.5 - cy) / (ry + 0.35);
      if (dx * dx + dy * dy <= 1) out.push([x, y]);
    }
  }
  return out;
}

/** Ellipse whose long axis (rx) points along `ang` (radians, y-down). */
function ellRot(cx: number, cy: number, rx: number, ry: number, ang: number): Pt[] {
  const out: Pt[] = [];
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const R = Math.ceil(Math.max(rx, ry)) + 2;
  for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) {
    for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const u = (dx * c + dy * s) / (rx + 0.35);
      const v = (-dx * s + dy * c) / (ry + 0.35);
      if (u * u + v * v <= 1) out.push([x, y]);
    }
  }
  return out;
}

function rectCells(x: number, y: number, w: number, h: number): Pt[] {
  const out: Pt[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([Math.round(x) + i, Math.round(y) + j]);
  return out;
}

function lineCells(x0: number, y0: number, x1: number, y1: number, th = 1): Pt[] {
  const out: Pt[] = [];
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const off = Math.floor((th - 1) / 2);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps) - off;
    const y = Math.round(y0 + ((y1 - y0) * i) / steps) - off;
    for (let j = 0; j < th; j++) for (let k = 0; k < th; k++) out.push([x + k, y + j]);
  }
  return out;
}

function polyCells(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > cy !== yj > cy && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) out.push([x, y]);
    }
  }
  return out;
}

function at(cx: number, cy: number, ang: number, u: number, v: number): Pt {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [cx + u * c - v * s, cy + u * s + v * c];
}

// ---------- pixel grid ----------

class Grid {
  readonly cells: (string | null)[];
  constructor(readonly w: number, readonly h: number) {
    this.cells = new Array<string | null>(w * h).fill(null);
  }
  set(x: number, y: number, c: string): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.cells[y * this.w + x] = c;
  }
  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.cells[y * this.w + x];
  }
  /** Outlined, 4-tone shaded part. */
  paint(cells: Pt[], pal: Pal, outline = true): void {
    const set = new Set<number>();
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [x, y] of cells) {
      set.add(key(x, y));
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    if (outline) {
      for (const [x, y] of cells) {
        if (!set.has(key(x + 1, y))) this.set(x + 1, y, OUT);
        if (!set.has(key(x - 1, y))) this.set(x - 1, y, OUT);
        if (!set.has(key(x, y + 1))) this.set(x, y + 1, OUT);
        if (!set.has(key(x, y - 1))) this.set(x, y - 1, OUT);
      }
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const tiny = bw * bh < 10;
    for (const [x, y] of cells) {
      const u = (x - minX + 0.5) / bw;
      const v = (y - minY + 0.5) / bh;
      const s = u * 0.4 + v * 0.7;
      let t = s < 0.24 ? 0 : s < 0.62 ? 1 : 2;
      if (!set.has(key(x, y + 1)) && v > 0.55 && bh > 3) t = 3;
      if (tiny) t = 1;
      this.set(x, y, pal[t]);
    }
  }
  flat(cells: Pt[], c: string): void {
    for (const [x, y] of cells) this.set(x, y, c);
  }
  /** Paint only cells that are already occupied by a non-outline colour. */
  mark(cells: Pt[], c: string): void {
    for (const [x, y] of cells) {
      const cur = this.get(x, y);
      if (cur && cur !== OUT) this.set(x, y, c);
    }
  }
  flash(t = 0.62): Grid {
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (c && c !== OUT) this.cells[i] = mix(c, '#ffffff', t);
    }
    return this;
  }
  toTexture(): THREE.CanvasTexture {
    const surf = createPixelSurface(this.w, this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.cells[y * this.w + x];
        if (c) px(surf.ctx, x, y, 1, 1, c);
      }
    }
    return canvasToPixelTexture(surf.canvas);
  }
}

function frames(list: Grid[]): MobAnimFrames {
  const [idle, move1, move2, windup, attack, hit] = list.map((g) => g.toTexture());
  return { idle, move1, move2, windup, attack, hit };
}

// =====================================================================
// Hot Dog Dog (40 x 32): dachshund with a grilled-sausage body in a bun saddle
// =====================================================================

interface DogPose {
  ox: number; oy: number; st: number;
  hdx: number; hdy: number;
  mouth: 0 | 1 | 2;
  tail: 0 | 1 | 2;
  legs: Pt[]; // paw offsets: backFar, backNear, frontFar, frontNear
  ear: 0 | 1;
  eye: 'open' | 'angry' | 'x';
}

function drawDog(p: DogPose): Grid {
  const g = new Grid(40, 32);
  const bx = 15 + p.ox;
  const by = 17 + p.oy;
  const brx = 11 + p.st;
  const hipY = by + 5;
  const hips = [bx - brx + 4, bx - brx + 7, bx + brx - 6, bx + brx - 3];

  // tail: mustard squiggle
  const tl: Pt[][] = [
    [[0, 0], [-2, -2], [0, -4], [-2, -6], [0, -8]],
    [[0, 0], [-3, -1], [-1, -2], [-4, -3], [-6, -3]],
    [[0, 1], [-2, -2], [1, -5], [-2, -8], [1, -11]],
  ];
  const tx = bx - brx + 1;
  const ty = by - 2;
  const tp = tl[p.tail];
  for (let i = 0; i < tp.length - 1; i++) {
    g.paint(lineCells(tx + tp[i][0], ty + tp[i][1], tx + tp[i + 1][0], ty + tp[i + 1][1], 2), MUST);
  }

  const legPal: Pal = [SAUS[1], SAUS[2], SAUS[3], SAUS[3]];
  const drawLeg = (i: number, far: boolean): void => {
    const hx = hips[i];
    const [dx, dy] = p.legs[i];
    const fx = hx + dx;
    const fy = hipY + 5 + dy;
    g.paint(lineCells(hx, hipY, fx, fy, 3), far ? legPal : SAUS);
    g.paint(rectCells(fx - 1, fy, 4, 2), BUN);
  };
  drawLeg(0, true);
  drawLeg(2, true);

  // bun saddle then sausage on top
  g.paint(ellCells(bx, by + 2.5, brx + 1, 5), BUN);
  g.paint(ellCells(bx, by - 1.5, brx, 4.5), SAUS);
  // bun lip on top of the saddle
  g.flat(lineCells(bx - brx + 3, by + 3, bx + brx - 3, by + 3, 1), BUN[2]);
  // grill marks
  for (let k = 0; k < 5; k++) {
    const x = bx - brx + 4 + k * 4;
    for (let yy = by - 5; yy <= by + 1; yy++) g.mark([[x + Math.floor((yy - by + 5) / 2), yy]], GRILL);
  }
  // sausage specular streak
  g.mark(lineCells(bx - brx + 3, by - 4, bx + brx - 6, by - 4, 1), SAUS[0]);

  drawLeg(1, false);
  drawLeg(3, false);

  // head
  const hx = bx + brx + 2 + p.hdx;
  const hy = by - 4 + p.hdy;
  g.paint(ellCells(hx, hy, 5, 4.5), SAUS);
  const open = p.mouth;
  g.paint(rectCells(hx + 2, hy - 2, 6, 3), SAUS); // upper snout
  if (open > 0) {
    g.paint(rectCells(hx + 2, hy + 1 + open, 5, 2), legPal); // lower jaw
    g.flat(rectCells(hx + 3, hy + 1, 5, open), '#5a1218');
    g.flat(rectCells(hx + 4, hy + 1, 1, 1), '#ffffff');
    g.flat(rectCells(hx + 6, hy + 1, 1, 1), '#ffffff');
  } else {
    g.paint(rectCells(hx + 2, hy + 1, 5, 2), legPal);
  }
  g.flat(rectCells(hx + 7, hy - 2, 2, 2), OUT); // nose
  // floppy ear
  if (p.ear === 0) g.paint(ellCells(hx - 2, hy + 2, 2.2, 4), legPal);
  else g.paint(ellRot(hx - 4, hy, 4, 2, -0.3), legPal);
  // eye
  if (p.eye === 'x') {
    g.flat([[hx + 1, hy - 2], [hx + 3, hy - 2], [hx + 2, hy - 1], [hx + 1, hy], [hx + 3, hy]], '#fff0d0');
  } else {
    g.flat(rectCells(hx + 2, hy - 2, 2, 2), '#fff0d0');
    g.flat(rectCells(hx + 3, hy - 2, 1, 2), OUT);
    if (p.eye === 'angry') g.flat(lineCells(hx + 1, hy - 4, hx + 4, hy - 3, 1), OUT);
  }
  return g;
}

function dogFrames(): MobAnimFrames {
  const still: Pt[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const base: DogPose = {
    ox: 0, oy: 0, st: 0, hdx: 0, hdy: 0, mouth: 0, tail: 0, legs: still, ear: 0, eye: 'open',
  };
  const idle = drawDog(base);
  const move1 = drawDog({
    ...base, oy: 3, st: 2, tail: 1, ear: 1, eye: 'angry', hdy: 1,
    legs: [[-5, -3], [-4, -2], [5, -3], [4, -2]],
  });
  const move2 = drawDog({
    ...base, oy: 2, st: 1, tail: 1, ear: 1, eye: 'angry', hdy: 1,
    legs: [[3, -1], [4, -2], [-3, -1], [-2, -2]],
  });
  const windup = drawDog({
    ...base, ox: -1, oy: 2, st: -1, hdy: 2, tail: 2, eye: 'angry', mouth: 1,
    legs: [[-1, 0], [-1, 0], [0, 0], [0, 0]],
  });
  const attack = drawDog({
    ...base, ox: 1, oy: -1, st: 0, hdx: 1, hdy: -2, tail: 1, ear: 1, eye: 'angry', mouth: 2,
    legs: [[-4, -2], [-3, -1], [3, -3], [4, -2]],
  });
  const hit = drawDog({
    ...base, ox: -2, oy: 0, hdy: -1, eye: 'x', mouth: 1, tail: 2, legs: [[-2, 0], [-1, 0], [1, 0], [0, 0]],
  }).flash();
  return frames([idle, move1, move2, windup, attack, hit]);
}

// =====================================================================
// Hot Dog Elite Knight (40 x 48): armored hot dog with a very long skewer lance
// =====================================================================

interface KnightPose {
  oy: number; lean: number;
  legL: number; legR: number;
  butt: Pt; tip: Pt; grip: Pt;
  eye: 'open' | 'x';
}

function drawKnight(p: KnightPose): Grid {
  const g = new Grid(40, 48);
  const cx = 12 + p.lean;
  const oy = p.oy;

  // plume (behind head)
  g.paint(
    polyCells([
      [cx + 1, 5 + oy], [cx - 3, 1 + oy], [cx - 8, 2 + oy], [cx - 11, 7 + oy],
      [cx - 10, 13 + oy], [cx - 8, 9 + oy], [cx - 5, 6 + oy],
    ]),
    KET,
  );
  // legs: gold greaves + toasted-bun boots
  const leg = (x: number, lift: number): void => {
    g.paint(rectCells(x, 37 - lift, 4, 5), GOLD);
    g.paint(rectCells(x - 1, 42 - lift, 7, 3), BUN);
  };
  leg(cx - 5, p.legL);
  leg(cx + 1, p.legR);

  // bun body (back) and sausage belly peeking at the waist
  g.paint(ellCells(cx, 28 + oy, 8.5, 11), BUN);
  g.flat(lineCells(cx - 1, 20 + oy, cx - 1, 37 + oy, 1), BUN[3]); // bun split
  g.paint(ellCells(cx + 1, 27 + oy, 5.5, 8), GOLD); // breastplate
  g.flat(lineCells(cx + 1, 21 + oy, cx + 1, 33 + oy, 1), MUST[2]);
  g.flat(lineCells(cx - 3, 24 + oy, cx + 1, 27 + oy, 1), KET[1]);
  g.flat(lineCells(cx + 5, 24 + oy, cx + 1, 27 + oy, 1), KET[1]);
  g.flat(rectCells(cx, 26 + oy, 2, 2), KET[0]); // jewel
  g.paint(rectCells(cx - 6, 34 + oy, 13, 2), KET); // belt
  g.flat(rectCells(cx, 34 + oy, 3, 2), GOLD[0]);

  // head: sausage face under a gold helmet
  g.paint(ellCells(cx + 1, 14 + oy, 5, 5.5), SAUS);
  const dome = ellCells(cx + 1, 10 + oy, 6.5, 6).filter(([, y]) => y <= 12 + oy);
  g.paint(dome, GOLD);
  g.paint(rectCells(cx - 4, 12 + oy, 11, 2), IRONVISOR);
  g.mark(lineCells(cx - 3, 16 + oy, cx - 2, 18 + oy, 1), GRILL);
  g.mark(lineCells(cx + 3, 16 + oy, cx + 4, 18 + oy, 1), GRILL);
  g.flat(rectCells(cx + 1, 17 + oy, 4, 1), MUST[1]);
  if (p.eye === 'x') {
    g.flat([[cx + 2, 12 + oy], [cx + 4, 12 + oy], [cx + 3, 13 + oy]], '#fff0d0');
  } else {
    g.flat(rectCells(cx + 3, 12 + oy, 3, 2), MUST[0]);
    g.flat(rectCells(cx - 1, 12 + oy, 2, 2), MUST[0]);
  }
    g.flat(lineCells(cx + 1, 5 + oy, cx + 1, 10 + oy, 1), GOLD[0]); // crest ridge
  g.paint(rectCells(cx - 2, 3 + oy, 6, 2), KET); // plume holder tuft

  // lance (behind arm)
  const [bxl, byl] = p.butt;
  const [txl, tyl] = p.tip;
  const [gx, gy] = p.grip;
  g.paint(lineCells(bxl, byl, txl, tyl, 2), ['#b0793a', '#8a5a2c', '#6a4220', '#4a2c14'], true);
  const segN = 4;
  const dx = txl - gx;
  const dy = tyl - gy;
  const ang = Math.atan2(dy, dx);
  for (let i = 0; i < segN; i++) {
    const t = 0.18 + i * 0.2;
    const sx = gx + dx * t + 0.5;
    const sy = gy + dy * t;
    g.paint(ellRot(sx, sy, 3.3, 2.3, ang), SAUS);
    g.mark(lineCells(sx - 1, sy - 2, sx, sy + 1, 1), GRILL);
    g.mark(lineCells(sx + 2, sy - 2, sx + 3, sy + 1, 1), GRILL);
  }
  // spear head
  const sh = [
    at(txl, tyl, ang, -4, -2.5), at(txl, tyl, ang, 0.5, 0), at(txl, tyl, ang, -4, 2.5),
  ] as Pt[];
  g.paint(polyCells(sh), GOLD);

  // shield: bun-shaped with gold rim
  g.paint(ellCells(cx - 3, 29 + oy, 5.2, 8.5), GOLD);
  g.paint(ellCells(cx - 3, 29 + oy, 3.6, 7), BUN);
  g.flat(lineCells(cx - 3, 23 + oy, cx - 3, 35 + oy, 1), MUST[1]);
  g.flat(lineCells(cx - 5, 28 + oy, cx - 1, 28 + oy, 1), KET[1]);

  // arm + gauntlet
  g.paint(lineCells(cx + 4, 22 + oy, gx, gy, 3), BUN);
  g.paint(ellCells(cx + 3, 22 + oy, 3.3, 2.6), GOLD); // pauldron
  g.paint(ellCells(gx, gy, 2.2, 2.2), GOLD);
  return g;
}

const IRONVISOR: Pal = ['#3a4256', '#242a3a', '#151a26', '#151a26'];

function knightFrames(): MobAnimFrames {
  const base: KnightPose = {
    oy: 0, lean: 0, legL: 0, legR: 0,
    butt: [0, 33], tip: [38, 22], grip: [cx0(), 28], eye: 'open',
  };
  const idle = drawKnight(base);
  const move1 = drawKnight({ ...base, oy: -1, legL: 2, butt: [0, 34], tip: [38, 23] });
  const move2 = drawKnight({ ...base, oy: -1, legR: 2, butt: [0, 32], tip: [38, 21] });
  const windup = drawKnight({
    ...base, lean: -1, oy: 1, butt: [0, 35], tip: [21, 29], grip: [cx0() - 3, 30],
  });
  const attack = drawKnight({
    ...base, lean: 3, butt: [9, 30], tip: [38, 29], grip: [cx0() + 6, 29],
  });
  const hit = drawKnight({
    ...base, lean: -2, oy: 1, butt: [0, 28], tip: [26, 18], grip: [cx0() - 1, 27], eye: 'x',
  }).flash();
  return frames([idle, move1, move2, windup, attack, hit]);
}

function cx0(): number {
  return 12 + 7;
}

// =====================================================================
// Hot Dog Dragon (60 x 52)
// =====================================================================

interface DragonPose {
  spine: Pt[]; radii: number[];
  head: Pt; headAng: number;
  mouth: number; glow: boolean;
  wings: 'up' | 'mid' | 'down';
  flame: boolean;
  eye: 'open' | 'x';
}

function catmull(pts: Pt[], rad: number[], per: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({
        x: f(p0[0], p1[0], p2[0], p3[0]),
        y: f(p0[1], p1[1], p2[1], p3[1]),
        r: rad[i] * (1 - t) + rad[i + 1] * t,
      });
    }
  }
  out.push({ x: pts[n - 1][0], y: pts[n - 1][1], r: rad[n - 1] });
  return out;
}

const WINGS: Record<'up' | 'mid' | 'down', Pt[]> = {
  up: [[7, 19], [11, 7], [21, 2], [32, 4]],
  mid: [[3, 30], [8, 21], [17, 15], [28, 13]],
  down: [[3, 41], [7, 47], [14, 49], [22, 47]],
};

function drawWing(g: Grid, tips: Pt[], shoulder: Pt, far: boolean): void {
  const pts: Pt[] = [shoulder];
  for (let i = 0; i < tips.length; i++) {
    pts.push(tips[i]);
    if (i < tips.length - 1) {
      const mx = (tips[i][0] + tips[i + 1][0]) / 2;
      const my = (tips[i][1] + tips[i + 1][1]) / 2;
      pts.push([mx + (shoulder[0] - mx) * 0.32, my + (shoulder[1] - my) * 0.32]);
    }
  }
  const pal: Pal = far ? [CRUST[1], CRUST[2], CRUST[3], CRUST[3]] : CRUST;
  g.paint(polyCells(pts), pal);
  for (const t of tips) g.flat(lineCells(shoulder[0], shoulder[1], t[0], t[1], 1), far ? BUN[3] : BUN[2]);
  if (!far) for (const t of tips) g.flat(lineCells(shoulder[0], shoulder[1], t[0], t[1], 1).slice(-1), BUN[0]);
}

function drawDragon(p: DragonPose): Grid {
  const g = new Grid(60, 52);
  const shoulder: Pt = [28, 33];
  const wingTips = WINGS[p.wings];
  drawWing(g, wingTips.map(([x, y]) => [x + 3, y - 2] as Pt), [shoulder[0] + 3, shoulder[1] - 2], true);

  const sp = catmull(p.spine, p.radii, 6);
  // spines (drawn before the body so the body outline cleans their base)
  for (let i = 3; i < sp.length - 8; i += 3) {
    const a = sp[i - 1];
    const b = sp[i + 1];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    let nx = ty;
    let ny = -tx;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const c = sp[i];
    const bx = c.x + nx * (c.r - 0.5);
    const by = c.y + ny * (c.r - 0.5);
    g.paint(
      polyCells([[bx - tx * 2, by - ty * 2], [bx + nx * 4.6, by + ny * 4.6], [bx + tx * 2, by + ty * 2]]),
      RELISH,
    );
  }

  // body: union of circles
  const body = new Map<number, { x: number; y: number; i: number; cy: number; r: number }>();
  sp.forEach((s, i) => {
    for (const [x, y] of ellCells(s.x, s.y, s.r, s.r)) body.set(key(x, y), { x, y, i, cy: s.y, r: s.r });
  });
  const cells = [...body.values()].map((c) => [c.x, c.y] as Pt);
  g.paint(cells, SAUS);
  // belly bun strip + grill marks
  const belly: Pt[] = [];
  const marks: Pt[] = [];
  for (const c of body.values()) {
    if (c.y - c.cy > c.r * 0.35 && !body.has(key(c.x, c.y + 1 + 0))) belly.push([c.x, c.y]);
    else if (c.y - c.cy > c.r * 0.45) belly.push([c.x, c.y]);
    if (Math.floor(c.i / 3) % 2 === 0 && (c.i % 3 === 1) && c.y - c.cy < c.r * 0.35) marks.push([c.x, c.y]);
  }
  g.mark(belly, BUN[1]);
  g.mark(marks, GRILL);

  // legs
  const legPal: Pal = [SAUS[1], SAUS[2], SAUS[3], SAUS[3]];
  g.paint(lineCells(21, 41, 20, 48, 3), legPal);
  g.paint(rectCells(18, 48, 5, 2), CREAM);
  g.paint(lineCells(33, 40, 35, 48, 3), SAUS);
  g.paint(rectCells(33, 48, 5, 2), CREAM);

  // near wing over the body
  drawWing(g, wingTips, shoulder, false);

  // head
  const [hx, hy] = p.head;
  const a = p.headAng;
  const jaw = p.mouth;
  g.paint(ellRot(...at(hx, hy, a, 0, 0), 5.2, 4.2, a), SAUS);
  g.paint(ellRot(...at(hx, hy, a, 5.5, 0.4), 4.6, 2.5, a), SAUS);
  g.paint(ellRot(...at(hx, hy, a, 4.5, 2.2 + jaw * 2.4), 4.2, 1.6, a + jaw * 0.35), legPal);
  if (jaw > 0) {
    const m = at(hx, hy, a, 5.5, 1.8 + jaw * 1.2);
    g.flat(ellRot(m[0], m[1], 3.2, 0.8 + jaw * 0.9, a), p.glow ? '#ffb02e' : '#5a1218');
    if (p.glow) g.flat(ellRot(m[0], m[1], 1.6, 0.6 + jaw * 0.4, a), '#fff58a');
    const f1 = at(hx, hy, a, 8, 1.2);
    g.set(f1[0], f1[1], '#ffffff');
  }
  const nose = at(hx, hy, a, 9.3, -0.4);
  g.set(nose[0], nose[1], OUT);
  // onion-ring horns
  for (const [u, v, rr] of [[-5.5, -4.6, 2.5], [-8.5, -2.6, 2.1]] as [number, number, number][]) {
    const c = at(hx, hy, a, u, v);
    g.paint(ellRot(c[0], c[1], rr + 0.6, rr, a - 0.9), GOLD);
    g.flat(ellRot(c[0], c[1], rr - 0.9, rr - 1.5, a - 0.9), SAUS[3]);
  }
  // eye
  const e = at(hx, hy, a, 1.8, -1.4);
  if (p.eye === 'x') {
    g.flat([[e[0] - 1, e[1] - 1], [e[0] + 1, e[1] - 1], [e[0], e[1]], [e[0] - 1, e[1] + 1], [e[0] + 1, e[1] + 1]], '#fff0d0');
  } else {
    g.flat(rectCells(e[0] - 1, e[1] - 1, 4, 3), '#ffe85a');
    g.set(e[0] + 2, e[1], OUT);
    g.set(e[0] + 2, e[1] - 1, OUT);
    g.set(e[0] - 1, e[1] - 1, '#ffffff');
  }

  // flame: red outer, mustard mid, pale core
  if (p.flame) {
    const m = at(hx, hy, a, 9, 1.2);
    g.flat([...ellRot(...at(m[0], m[1], a, 5, 0), 6.5, 3.4, a), ...ellRot(...at(m[0], m[1], a + 0.3, 5, 0), 5, 1.8, a + 0.3), ...ellRot(...at(m[0], m[1], a - 0.3, 5, 0), 5, 1.8, a - 0.3)], KET[1]);
    g.flat(ellRot(...at(m[0], m[1], a, 4.5, 0), 5, 2.4, a), '#ff9a2a');
    g.flat(ellRot(...at(m[0], m[1], a, 3.5, 0), 3.6, 1.5, a), MUST[1]);
    g.flat(ellRot(...at(m[0], m[1], a, 2.5, 0), 2, 0.8, a), '#fffbe0');
    // ketchup / mustard embers
    g.set(...at(m[0], m[1], a, 12, 1.8), KET[0]);
    g.set(...at(m[0], m[1], a, 11, -2.2), MUST[0]);
  }
  return g;
}

function dragonFrames(): MobAnimFrames {
  const spineIdle: Pt[] = [[3, 45], [10, 47], [18, 43], [26, 39], [33, 35], [36, 27], [37, 20]];
  const rad = [1.3, 2.6, 4, 5.5, 6, 4.2, 3.4];
  const idle = drawDragon({
    spine: spineIdle, radii: rad, head: [41, 15], headAng: 0.05, mouth: 0, glow: false,
    wings: 'mid', flame: false, eye: 'open',
  });
  const move1 = drawDragon({
    spine: spineIdle.map(([x, y]) => [x, y - 2] as Pt), radii: rad, head: [41, 13], headAng: 0.0,
    mouth: 0, glow: false, wings: 'up', flame: false, eye: 'open',
  });
  const move2 = drawDragon({
    spine: spineIdle.map(([x, y], i) => [x, y + (i < 4 ? 0 : 1)] as Pt), radii: rad, head: [41, 16], headAng: 0.1,
    mouth: 0, glow: false, wings: 'down', flame: false, eye: 'open',
  });
  const spineRear: Pt[] = [[3, 45], [10, 47], [17, 44], [24, 40], [29, 34], [30, 26], [33, 18]];
  const windup = drawDragon({
    spine: spineRear, radii: rad, head: [37, 10], headAng: -0.7, mouth: 1, glow: true,
    wings: 'up', flame: false, eye: 'open',
  });
  const spineFwd: Pt[] = [[3, 45], [10, 47], [18, 44], [26, 40], [33, 36], [38, 31], [40, 25]];
  const attack = drawDragon({
    spine: spineFwd, radii: rad, head: [44, 22], headAng: 0.12, mouth: 1.2, glow: true,
    wings: 'mid', flame: true, eye: 'open',
  });
  const hit = drawDragon({
    spine: spineIdle.map(([x, y], i) => [x - (i > 3 ? 3 : 1), y] as Pt), radii: rad, head: [36, 14], headAng: -0.35,
    mouth: 1, glow: false, wings: 'up', flame: false, eye: 'x',
  }).flash();
  return frames([idle, move1, move2, windup, attack, hit]);
}

// =====================================================================
// King Frankfurt (64 x 64): regal boss
// =====================================================================

interface KingPose {
  ox: number; oy: number;
  footL: number; footR: number;
  butt: Pt; grip: Pt; head: Pt;
  splash: boolean; sparks: boolean;
  eye: 'open' | 'x';
}

const RUBY = '#ff3b4a';
const EMER = '#3cd86a';
const SAPH = '#4aa8ff';

function drawKing(p: KingPose): Grid {
  const g = new Grid(64, 64);
  const cx = 26 + p.ox;
  const oy = p.oy;

  // ground shadow
  g.flat(ellCells(cx + 2, 62, 20, 1.5), '#0a0d14');

  // toasted bun mantle behind the king
  g.paint(ellCells(cx, 38 + oy, 19.5, 21), BUN);
  g.flat(ellCells(cx, 40 + oy, 17, 18), BUN[1]);
  g.flat(lineCells(cx - 15, 28 + oy, cx - 17, 52 + oy, 1), BUN[3]);
  g.flat(lineCells(cx + 15, 28 + oy, cx + 17, 52 + oy, 1), BUN[3]);

  // feet: gilded bun shoes
  g.paint(ellCells(cx - 7, 60 - p.footL, 5.5, 2.6), BUN);
  g.paint(ellCells(cx + 8, 60 - p.footR, 5.5, 2.6), BUN);
  g.flat(rectCells(cx - 11, 60 - p.footL, 2, 1), GOLD[1]);
  g.flat(rectCells(cx + 12, 60 - p.footR, 2, 1), GOLD[1]);

  // royal robe
  g.paint(polyCells([[cx - 9, 26 + oy], [cx + 9, 26 + oy], [cx + 15, 58 + oy], [cx - 15, 58 + oy]]), KET);
  g.flat(lineCells(cx - 9, 27 + oy, cx - 15, 57 + oy, 2), GOLD[1]);
  g.flat(lineCells(cx + 9, 27 + oy, cx + 15, 57 + oy, 2), GOLD[1]);
  g.flat(lineCells(cx, 30 + oy, cx, 57 + oy, 2), GOLD[1]);
  g.flat(rectCells(cx - 15, 56 + oy, 31, 3), GOLD[1]);
  g.flat(rectCells(cx - 15, 58 + oy, 31, 1), GOLD[3]);
  for (let i = 0; i < 6; i++) g.set(cx - 12 + i * 5, 57 + oy, i % 2 ? SAPH : RUBY);
  for (let y = 33; y <= 52; y += 6) {
    g.flat(rectCells(cx - 1, y + oy, 2, 2), y % 12 === 3 ? EMER : RUBY);
    g.set(cx - 1, y + oy, '#ffffff');
  }
  // robe shading folds
  g.mark(lineCells(cx - 6, 34 + oy, cx - 9, 55 + oy, 1), KET[2]);
  g.mark(lineCells(cx + 5, 34 + oy, cx + 8, 55 + oy, 1), KET[2]);
  g.mark(lineCells(cx + 11, 30 + oy, cx + 13, 54 + oy, 1), KET[3]);

  // left arm resting on the belt
  g.paint(ellCells(cx - 13, 35 + oy, 3.8, 7), KET);
  g.flat(rectCells(cx - 16, 40 + oy, 7, 2), GOLD[1]);
  g.paint(ellCells(cx - 11, 44 + oy, 3, 2.6), BUN);

  // head / sausage torso top
  g.paint(ellCells(cx + 1, 17 + oy, 9.5, 9.5), SAUS);
  // grill marks on the forehead/sides
  g.mark(lineCells(cx - 6, 13 + oy, cx - 4, 17 + oy, 1), GRILL);
  g.mark(lineCells(cx + 8, 13 + oy, cx + 7, 17 + oy, 1), GRILL);
  g.mark(lineCells(cx - 8, 19 + oy, cx - 6, 23 + oy, 1), GRILL);
  g.mark(lineCells(cx + 9, 19 + oy, cx + 8, 23 + oy, 1), GRILL);

  // ermine collar
  g.paint(ellCells(cx, 27 + oy, 12.5, 3.6), CREAM);
  for (const dx of [-9, -5, -1, 3, 7, 10]) g.set(cx + dx, 27 + oy + (dx % 2 === 0 ? 0 : 1), OUT);
  g.flat(rectCells(cx - 1, 25 + oy, 2, 2), GOLD[1]);

  // glowing eyes (haloed)
  const eyes: Pt[] = [[cx - 3, 15 + oy], [cx + 5, 15 + oy]];
  for (const [ex, ey] of eyes) {
    if (p.eye === 'x') {
      g.flat([[ex - 1, ey - 1], [ex + 1, ey - 1], [ex, ey], [ex - 1, ey + 1], [ex + 1, ey + 1]], '#fff0d0');
    } else {
      g.flat([[ex - 2, ey], [ex + 3, ey], [ex, ey - 2], [ex + 1, ey + 2]], '#ff9a2a');
      g.flat(rectCells(ex - 1, ey - 1, 4, 3), '#ffe36a');
      g.flat(rectCells(ex, ey, 2, 1), '#ffffff');
    }
  }
  g.flat(lineCells(cx - 7, 12 + oy, cx - 1, 14 + oy, 1), KET[3]);
  g.flat(lineCells(cx + 3, 14 + oy, cx + 9, 12 + oy, 1), KET[3]);
  // mustard moustache
  g.paint(ellCells(cx - 3, 21 + oy, 4, 1.8), MUST);
  g.paint(ellCells(cx + 5, 21 + oy, 4, 1.8), MUST);
  g.paint(rectCells(cx - 8, 19 + oy, 2, 2), MUST);
  g.paint(rectCells(cx + 9, 19 + oy, 2, 2), MUST);
  g.flat(rectCells(cx, 24 + oy, 4, 1), '#5a1218');

  // jeweled crown
  g.paint(
    polyCells([
      [cx - 8, 11 + oy], [cx - 8, 5 + oy], [cx - 4, 8 + oy], [cx + 1, 2 + oy],
      [cx + 6, 8 + oy], [cx + 10, 5 + oy], [cx + 10, 11 + oy],
    ]),
    GOLD,
  );
  g.flat(rectCells(cx - 8, 9 + oy, 18, 2), GOLD[2]);
  g.flat(rectCells(cx, 6 + oy, 2, 2), RUBY);
  g.flat(rectCells(cx - 6, 9 + oy, 2, 2), SAPH);
  g.flat(rectCells(cx + 7, 9 + oy, 2, 2), EMER);
  g.flat(rectCells(cx + 1, 9 + oy, 2, 2), RUBY);
  g.set(cx + 1, 2 + oy, '#ffffff');
  g.set(cx - 8, 5 + oy, '#ffffff');
  g.set(cx + 10, 5 + oy, '#ffffff');

  // right arm up to the scepter
  const [gx, gy] = p.grip;
  g.paint(lineCells(cx + 11, 30 + oy, gx, gy, 5), KET);
  g.paint(ellCells(cx + 11, 30 + oy, 4, 3.4), GOLD); // pauldron
  g.flat(ellCells(cx + 11, 29 + oy, 1.4, 1), GOLD[0]);

  // scepter pole
  const [bx, by] = p.butt;
  const [hx, hy] = p.head;
  g.paint(lineCells(bx, by, hx, hy, 2), GOLD);
  const ang = Math.atan2(hy - gy, hx - gx);
  // mustard-bottle head
  const bc = at(hx, hy, ang, -4.5, 0);
  g.paint(ellRot(bc[0], bc[1], 6, 3.8, ang), MUST);
  g.flat(ellRot(...at(bc[0], bc[1], ang, -0.5, 0), 1.2, 3.8, ang), KET[1]);
  const nz = at(hx, hy, ang, 0.5, 0);
  g.paint(ellRot(nz[0], nz[1], 2.4, 1.8, ang), KET);
  g.paint(
    polyCells([at(hx, hy, ang, 1.5, -1.2), at(hx, hy, ang, 4.5, 0), at(hx, hy, ang, 1.5, 1.2)]),
    MUST,
  );
  g.set(...at(bc[0], bc[1], ang, -3, -2), '#ffffff');

  // hand gripping the scepter
  g.paint(ellCells(gx, gy, 3, 3), BUN);
  g.flat(rectCells(gx - 3, gy - 4, 6, 2), GOLD[1]);

  // mustard splash
  if (p.splash) {
    const sx = hx;
    const sy = Math.min(hy + 1, 60);
    g.flat(ellCells(sx, 61, 9, 1.5), MUST[2]);
    g.paint(ellCells(sx, 59, 6, 2.5), MUST);
    const drops: Pt[] = [[-9, -6], [9, -8], [-6, -12], [6, -13], [0, -15], [-11, -2], [11, -3]];
    for (const [dx, dy] of drops) {
      g.paint(ellCells(sx + dx * 0.7, sy + dy * 0.7, 1.6, 1.8), MUST, true);
    }
    for (const dx of [-13, -4, 4, 13]) g.set(sx + dx, 57 + (dx % 2 ? 0 : 1), MUST[0]);
  }
  if (p.sparks) {
    for (const [dx, dy] of [[-5, -5], [4, -7], [-7, 2], [7, 1]] as Pt[]) g.set(hx + dx, hy + dy, MUST[0]);
    for (const [dx, dy] of [[-3, -8], [6, -3]] as Pt[]) g.set(hx + dx, hy + dy, '#ffffff');
  }
  return g;
}

function kingFrames(): MobAnimFrames {
  const base: KingPose = {
    ox: 0, oy: 0, footL: 0, footR: 0,
    butt: [45, 58], grip: [43, 40], head: [44, 18],
    splash: false, sparks: false, eye: 'open',
  };
  const idle = drawKing(base);
  const move1 = drawKing({ ...base, oy: -1, footL: 2, butt: [44, 56], grip: [43, 39], head: [43, 17] });
  const move2 = drawKing({ ...base, oy: -1, footR: 2, butt: [46, 59], grip: [43, 39], head: [45, 17] });
  const windup = drawKing({
    ...base, ox: -2, oy: 1, grip: [43, 30], butt: [40, 48], head: [48, 4], sparks: true,
  });
  const attack = drawKing({
    ...base, ox: 2, grip: [44, 38], butt: [36, 26], head: [55, 55], splash: true,
  });
  const hit = drawKing({
    ...base, ox: -3, oy: 1, grip: [42, 38], butt: [44, 57], head: [42, 17], eye: 'x',
  }).flash();
  return frames([idle, move1, move2, windup, attack, hit]);
}

export function createHotDogMobSprites(): Record<
  'hotdog_dog' | 'hotdog_knight' | 'hotdog_dragon' | 'frank_king',
  MobAnimFrames
> {
  return {
    hotdog_dog: dogFrames(),
    hotdog_knight: knightFrames(),
    hotdog_dragon: dragonFrames(),
    frank_king: kingFrames(),
  };
}
