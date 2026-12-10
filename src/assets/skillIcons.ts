// Procedural 32×32 pixel-art skill icons. Each icon is a bordered tile in its class colour (Warrior crimson, Mage
// indigo, Archer green, gold for the shared Double Jump and Snail Mount), with corner studs for the 2nd job and gems
// for the 3rd. The picture is painted by material into a typed-array raster, shaded from the top-left (shadow, base,
// light, highlight), then outlined in a dark tint of each material. Pure until skillIconUrl(), which renders a PNG
// data URL once per skill and caches it, so SSR tests can check every raster and the HUD never redraws per frame.
import type { PlayerClass, SkillDef } from '../sim/types';
import { CLASS_SKILLS, CLASS_SKILLS_TIER2, CLASS_SKILLS_TIER3 } from '../data/items';

export const SKILL_ICON_SIZE = 32;
const S = SKILL_ICON_SIZE;
/** Art is clipped to the tile interior; the outline may sit on the inner frame ring. */
const LO = 3, HI = S - 4;
type Pt = readonly [number, number];
type Ramp = readonly [string, string, string, string];

// Materials: [shadow, base, light, highlight].
const RAMPS: readonly Ramp[] = [
  ['#4a5368', '#8a96ad', '#c9d3e3', '#ffffff'], // STEEL
  ['#8a5a14', '#d49a2a', '#f5cf5a', '#fff4c0'], // GOLD
  ['#a3201a', '#e8541e', '#ffa426', '#ffe98a'], // FIRE
  ['#2d5f8a', '#5fa8d8', '#a8e0f5', '#ffffff'], // ICE
  ['#123f8a', '#2a72d4', '#5fb0f0', '#c8f0ff'], // WATER
  ['#3c1f78', '#7a45d6', '#b58cff', '#efe0ff'], // ARCANE
  ['#a87a10', '#f5d020', '#fff27a', '#ffffff'], // BOLT
  ['#4a2a14', '#8a5a30', '#b8854f', '#e0b880'], // WOOD
  ['#235a12', '#4ea82a', '#9ae04a', '#e0ffb0'], // VENOM
  ['#3d2a1c', '#7a5434', '#a87c50', '#d8b080'], // EARTH
  ['#3a6a78', '#8fc8d6', '#d0f2f8', '#ffffff'], // WIND
  ['#8a6a20', '#f0c850', '#fff2a0', '#ffffff'], // STAR
  ['#5a0f1a', '#b0202e', '#ff4a4a', '#ffb0a0'], // CRIMSON
  ['#6a6a78', '#b8b8c8', '#e8e8f0', '#ffffff'], // WHITE
  ['#6a3010', '#b8601e', '#e8973a', '#ffd08a'], // SHELL
  ['#4a5a22', '#93a843', '#c8dc72', '#f0ffc0'], // SLUG
  ['#6a6050', '#c0b8a0', '#ece4cc', '#ffffff'], // BONE
  ['#141020', '#241c34', '#3a3050', '#5a4c78'], // DARK
  ['#3a4258', '#6a7590', '#a0aac0', '#d8deea'], // STORM
  ['#5a1a08', '#a83a10', '#e86a1a', '#ffb050'], // EMBER
];
const STEEL = 0, GOLD = 1, FIRE = 2, ICE = 3, WATER = 4, ARCANE = 5, BOLT = 6, WOOD = 7, VENOM = 8, EARTH = 9,
  WIND = 10, STAR = 11, CRIMSON = 12, WHITE = 13, SHELL = 14, SLUG = 15, BONE = 16, DARK = 17, STORM = 18, EMBER = 19;
/** FLAT keeps a pixel's own tone (no automatic edge light); NO_OUTLINE leaves sparks and trails soft. */
const FLAT = 1, NO_OUTLINE = 2, SOFT = FLAT | NO_OUTLINE;
const INK = '#0d0a14';

type Frame = 'Warrior' | 'Mage' | 'Archer' | 'Utility';
// Frame colours: [bevel light, base, bevel dark, background bands dark → light].
const FRAMES: Record<Frame, { light: string; dark: string; inner: string; bg: readonly [string, string, string] }> = {
  Warrior: { light: '#ff9a78', dark: '#7a1e1e', inner: '#3a0e12', bg: ['#1c0d12', '#2c1218', '#431822'] },
  Mage: { light: '#a8b8ff', dark: '#26307e', inner: '#10133a', bg: ['#0c0e22', '#151a3a', '#212a58'] },
  Archer: { light: '#b4e88a', dark: '#22561e', inner: '#0e2410', bg: ['#0b150d', '#122416', '#1c3822'] },
  Utility: { light: '#ffe49a', dark: '#6a4612', inner: '#2a1c08', bg: ['#16110a', '#241a10', '#3a2a16'] },
};

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): [number, number, number] {
  const x = rgb(a), y = rgb(b);
  return [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * t)) as [number, number, number];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rad = (deg: number) => deg * Math.PI / 180;

class Art {
  readonly mat = new Int8Array(S * S).fill(-1);
  readonly tone = new Int8Array(S * S);
  readonly flags = new Uint8Array(S * S);

  at(x: number, y: number): number { return x < 0 || y < 0 || x >= S || y >= S ? -1 : this.mat[y * S + x]; }
  set(x: number, y: number, m: number, flag = 0, tone = 0): void {
    x = Math.floor(x); y = Math.floor(y);
    if (x < LO || y < LO || x > HI || y > HI) return;
    const i = y * S + x;
    this.mat[i] = m; this.flags[i] = flag; this.tone[i] = tone;
  }
  erase(x: number, y: number): void {
    x = Math.floor(x); y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < S && y < S) this.mat[y * S + x] = -1;
  }
  shade(x: number, y: number, d: number): void {
    x = Math.floor(x); y = Math.floor(y);
    if (this.at(x, y) >= 0) this.tone[y * S + x] += d;
  }
  rect(x: number, y: number, w: number, h: number, m: number, flag = 0, tone = 0): void {
    for (let yy = Math.round(y); yy < Math.round(y + h); yy++)
      for (let xx = Math.round(x); xx < Math.round(x + w); xx++) this.set(xx, yy, m, flag, tone);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, m: number, flag = 0, tone = 0): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, m, flag, tone);
      }
  }
  ring(cx: number, cy: number, rx: number, ry: number, th: number, m: number, flag = 0, tone = 0): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
        const ix = (x + .5 - cx) / Math.max(.5, rx - th), iy = (y + .5 - cy) / Math.max(.5, ry - th);
        if (dx * dx + dy * dy <= 1 && ix * ix + iy * iy > 1) this.set(x, y, m, flag, tone);
      }
  }
  /** Lighter toward the top-left and darker toward the bottom-right of a round body. */
  sphere(cx: number, cy: number, r: number): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = ((x + .5 - cx) + (y + .5 - cy)) / r;
        if (d < -.8) this.shade(x, y, 1); else if (d > .6) this.shade(x, y, -1);
      }
  }
  poly(pts: readonly Pt[], m: number, flag = 0, tone = 0): void {
    let top = S, bottom = 0;
    for (const [, y] of pts) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const cuts: number[] = [];
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(S - 1, Math.ceil(bottom)); y++) {
      cuts.length = 0;
      const sy = y + .5;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[j], b = pts[i];
        if ((a[1] <= sy) === (b[1] <= sy)) continue;
        cuts.push(a[0] + (sy - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
      cuts.sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i += 2)
        for (let x = Math.ceil(cuts[i] - .5); x < Math.ceil(cuts[i + 1] - .5); x++) this.set(x, y, m, flag, tone);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, w: number, m: number, flag = 0, tone = 0): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5));
    const off = (w - 1) / 2;
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps, y = y0 + (y1 - y0) * i / steps;
      this.rect(Math.round(x - off), Math.round(y - off), w, w, m, flag, tone);
    }
  }
  polyline(pts: readonly Pt[], w: number, m: number, flag = 0, tone = 0): void {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w, m, flag, tone);
  }
  shadeLine(x0: number, y0: number, x1: number, y1: number, d: number): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) this.shade(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), d);
  }
  /** Stroke along an elliptical arc; angles in degrees, 0 = right, 90 = down. */
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, m: number, flag = 0, tone = 0): void {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 4));
    let prev: Pt | null = null;
    for (let i = 0; i <= steps; i++) {
      const a = rad(a0 + (a1 - a0) * i / steps);
      const p: Pt = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
      if (prev) this.line(prev[0], prev[1], p[0], p[1], w, m, flag, tone);
      prev = p;
    }
  }
  /** Slash crescent: thickest in the middle, tapering to points at both ends (inner edge on radius r - th). */
  crescent(cx: number, cy: number, r: number, a0: number, a1: number, th: number, m: number, flag = 0, tone = 0): void {
    const steps = Math.max(24, Math.ceil(Math.abs(a1 - a0) * r / 12));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = rad(a0 + (a1 - a0) * t);
      const thick = th * Math.sin(Math.PI * t);
      for (let d = r - thick; d <= r; d += .4) this.set(cx + Math.cos(a) * d, cy + Math.sin(a) * d, m, flag, tone);
    }
  }
  /** Lens-shaped streak from a to b, widest in the middle. */
  streak(x0: number, y0: number, x1: number, y1: number, w: number, m: number, flag = 0, tone = 0): void {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / len * w, ny = (x1 - x0) / len * w;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    this.poly([[x0, y0], [mx + nx, my + ny], [x1, y1], [mx - nx, my - ny]], m, flag, tone);
  }
  /** Four-point twinkle that glows without an outline. */
  spark(x: number, y: number, m = WHITE, arm = 1): void {
    for (let i = 1; i <= arm; i++) {
      const t = i === arm ? 1 : 2;
      this.set(x + i, y, m, SOFT, t); this.set(x - i, y, m, SOFT, t); this.set(x, y + i, m, SOFT, t); this.set(x, y - i, m, SOFT, t);
    }
    this.set(x, y, m, SOFT, 3);
  }
  /** N-point star burst centred on (cx, cy). */
  burst(cx: number, cy: number, outer: number, inner: number, points: number, m: number, rot = -90, flag = 0, tone = 0): void {
    const pts: Pt[] = [];
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer, a = rad(rot + i * 180 / points);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    this.poly(pts, m, flag, tone);
  }
}

type Drawer = (k: Art) => void;

// ---------------------------------------------------------------------------------------------
// Shared motifs

function dir(x0: number, y0: number, x1: number, y1: number) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  return { ux, uy, nx: -uy, ny: ux, len };
}

interface SwordSpec { w?: number; grip?: number; guard?: number; blade?: number; hilt?: number; edge?: number }

/** A sword from its pommel (x0, y0) to its tip (x1, y1). */
function sword(k: Art, x0: number, y0: number, x1: number, y1: number, s: SwordSpec = {}): void {
  const { ux, uy, nx, ny } = dir(x0, y0, x1, y1);
  const w = s.w ?? 1.5, grip = s.grip ?? 5, g = s.guard ?? 3.4, blade = s.blade ?? STEEL, hilt = s.hilt ?? GOLD;
  const hx = x0 + ux * grip, hy = y0 + uy * grip;
  const back = w * 2.2;
  k.line(x0, y0, hx, hy, 2, WOOD);
  k.poly([
    [hx + nx * w, hy + ny * w], [x1 - ux * back + nx * w, y1 - uy * back + ny * w], [x1, y1],
    [x1 - ux * back - nx * w, y1 - uy * back - ny * w], [hx - nx * w, hy - ny * w],
  ], blade);
  // Bright ridge down the blade, and an optional glowing cutting edge.
  k.shadeLine(hx + ux * 2 + nx * (w - .9), hy + uy * 2 + ny * (w - .9), x1 - ux * (back + 1) + nx * (w - .9), y1 - uy * (back + 1) + ny * (w - .9), 1);
  if (s.edge !== undefined) k.line(hx + ux * 2 - nx * (w - .6), hy + uy * 2 - ny * (w - .6), x1 - ux * back, y1 - uy * back, 1, s.edge, FLAT, 2);
  k.line(hx + nx * g, hy + ny * g, hx - nx * g, hy - ny * g, 2, hilt);
  k.ellipse(x0, y0, 1.4, 1.4, hilt);
}

interface ArrowSpec { shaft?: number; head?: number; fletch?: number; w?: number; size?: number }

/** An arrow from its nock (x0, y0) to its point (x1, y1). */
function arrow(k: Art, x0: number, y0: number, x1: number, y1: number, s: ArrowSpec = {}): void {
  const { ux, uy, nx, ny } = dir(x0, y0, x1, y1);
  const size = s.size ?? 2.4, shaft = s.shaft ?? WOOD, head = s.head ?? STEEL, fletch = s.fletch ?? CRIMSON;
  const bx = x1 - ux * size * 1.7, by = y1 - uy * size * 1.7;
  k.line(x0, y0, bx, by, s.w ?? 1, shaft);
  k.poly([[x1 + ux * .5, y1 + uy * .5], [bx + nx * size, by + ny * size], [bx + ux * .8, by + uy * .8], [bx - nx * size, by - ny * size]], head);
  for (const side of [1, -1]) {
    for (let j = 0; j < 2; j++) {
      const sx = x0 + ux * (1 + j * 1.6), sy = y0 + uy * (1 + j * 1.6);
      k.line(sx, sy, sx - ux * 1.8 + nx * side * 2, sy - uy * 1.8 + ny * side * 2, 1, fletch);
    }
  }
}

/** A flame tongue standing on (cx, by), `h` tall, leaning by `lean` at the tip. */
function flame(k: Art, cx: number, by: number, w: number, h: number, lean = 0, m = FIRE): void {
  k.poly([
    [cx - w, by - h * .3], [cx - w * .55, by - h * .7], [cx + lean, by - h], [cx + w * .45, by - h * .62],
    [cx + w, by - h * .28], [cx + w * .55, by], [cx - w * .55, by],
  ], m);
  k.ellipse(cx, by - h * .28, w, h * .3, m);
  // Hot core: lighter and flat so it reads as glowing.
  const iw = w * .5, ih = h * .55;
  k.poly([[cx - iw, by - ih * .3], [cx + lean * .5, by - ih], [cx + iw, by - ih * .3], [cx, by - .5]], m, FLAT, 2);
}

/** A jagged bolt along the points, with a white-hot core. */
function bolt(k: Art, pts: readonly Pt[], w = 2): void {
  k.polyline(pts, w, BOLT, FLAT, 1);
  k.polyline(pts, 1, BOLT, FLAT, 3);
}

/** Motion lines trailing behind something moving toward (ux, uy). */
function speedLines(k: Art, x: number, y: number, ux: number, uy: number, count: number, len: number, gap = 3, m = WIND): void {
  const nx = -uy, ny = ux;
  for (let i = 0; i < count; i++) {
    const o = (i - (count - 1) / 2) * gap;
    const sx = x + nx * o - ux * (i % 2), sy = y + ny * o - uy * (i % 2);
    k.line(sx, sy, sx - ux * len, sy - uy * len, 1, m, SOFT, i % 2 ? 1 : 2);
  }
}

function snowflake(k: Art, cx: number, cy: number, r: number, m = ICE): void {
  for (let i = 0; i < 6; i++) {
    const a = rad(-90 + i * 60);
    const ex = cx + Math.cos(a) * r, ey = cy + Math.sin(a) * r;
    k.line(cx, cy, ex, ey, 2, m);
    for (const f of [.55, .8]) {
      const bx = cx + Math.cos(a) * r * f, by = cy + Math.sin(a) * r * f;
      for (const s of [-1, 1]) {
        const b = a + s * rad(50);
        k.line(bx, by, bx + Math.cos(b) * r * .3, by + Math.sin(b) * r * .3, 1, m, 0, 1);
      }
    }
  }
  k.ellipse(cx, cy, 2.2, 2.2, m, FLAT, 2);
}

/** A soft five-point star with a twinkle at its heart. */
function star(k: Art, cx: number, cy: number, r: number, m = STAR): void {
  k.burst(cx, cy, r, r * .45, 5, m);
  k.shade(cx - 1, cy - 1, 1);
  k.set(cx, cy, m, FLAT, 3);
}

// ---------------------------------------------------------------------------------------------
// Warrior

const DRAWERS: Record<string, Drawer> = {
  // 1st job
  w_slash: (k) => {
    // Swing trail: a crescent that sweeps down from the tip toward the hilt side.
    k.crescent(10, 12, 15, -40, 120, 5, WIND, FLAT, 1);
    k.crescent(10, 12, 15, -20, 100, 2, WHITE, SOFT, 3);
    sword(k, 6, 26, 25, 7);
  },
  w_flaming_slash: (k) => {
    k.crescent(13, 16, 13, -85, 55, 5, FIRE, FLAT, 1);
    k.crescent(13, 16, 13, -70, 40, 2.2, FIRE, SOFT, 3);
    sword(k, 6, 26, 24, 8, { edge: FIRE });
    flame(k, 21, 15, 2, 6, 1);
    k.spark(26, 20, STAR); k.spark(9, 7, FIRE);
  },
  w_vanguard_charge: (k) => {
    k.ring(16, 24, 12, 4, 1.8, WIND, FLAT, 1);
    k.arc(15, 21, 11, 15, 190, 245, 1, GOLD, SOFT, 2);
    sword(k, 16, 4, 16, 24, { w: 1.7, guard: 4 });
    // Front half of the landing ring passes in front of the blade.
    k.arc(16, 24, 11.2, 3.3, 20, 160, 1.6, WIND, FLAT, 2);
    bolt(k, [[6, 16], [8, 19], [6, 20], [9, 24]], 1);
    bolt(k, [[26, 16], [24, 19], [26, 20], [23, 24]], 1);
    k.spark(5, 9, STAR);
  },
  w_war_cry: (k) => {
    for (const s of [-1, 1]) {
      k.arc(16, 16, 12.5, 12.5, s < 0 ? 150 : -30, s < 0 ? 210 : 30, 2, WIND, SOFT, 1);
      k.arc(16, 16, 9.8, 9.8, s < 0 ? 160 : -20, s < 0 ? 200 : 20, 1, WIND, SOFT, 2);
      // Horns sweep up and out.
      k.poly([[16 + s * 5, 12], [16 + s * 9, 9], [16 + s * 10, 4], [16 + s * 11.5, 9], [16 + s * 8.5, 14]], BONE);
    }
    k.ellipse(16, 15, 6.5, 6.5, STEEL);
    k.rect(9.5, 15, 13, 8, STEEL);
    k.sphere(16, 15, 6.5);
    k.rect(10, 16, 12, 2, DARK, FLAT, 0);
    k.rect(15, 15, 2, 8, STEEL, 0, 1);
    k.rect(10, 11, 12, 1, GOLD, FLAT, 1);
    k.rect(11, 22, 10, 2, GOLD);
  },
  // 2nd job
  w2_greatslash: (k) => {
    // Two crimson swing arcs (the dual hit), pivoting on the hilt.
    k.crescent(13, 16, 14, -88, 64, 5, CRIMSON, FLAT, 1);
    k.crescent(13, 16, 9, -80, 56, 3.5, CRIMSON, FLAT, 2);
    sword(k, 5, 27, 25, 7, { w: 2.2, guard: 4.2, edge: CRIMSON });
    k.spark(25, 23, CRIMSON);
  },
  w2_solar_cleave: (k) => {
    for (let i = 0; i < 8; i++) {
      const a = rad(i * 45 + 22);
      k.line(16 + Math.cos(a) * 8, 15 + Math.sin(a) * 8, 16 + Math.cos(a) * 11.5, 15 + Math.sin(a) * 11.5, 2, FIRE, FLAT, 1);
    }
    k.ellipse(16, 15, 7, 7, GOLD);
    k.sphere(16, 15, 7);
    for (const o of [-6, 0, 6]) k.streak(5 + o * .4, 21 + o, 25 + o * .4, 9 + o, 1.3, WHITE, SOFT, 2);
  },
  w2_cataclysm_rush: (k) => {
    k.burst(19, 19, 10, 5, 9, FIRE, -80);
    k.burst(19, 19, 6, 3, 9, FIRE, -60, FLAT, 2);
    speedLines(k, 9, 9, .7071, .7071, 3, 5);
    sword(k, 4, 4, 18, 18, { w: 1.6, guard: 3.6 });
    k.ellipse(19, 19, 1.6, 1.6, STAR, SOFT, 3);
  },
  w2_colossus_quake: (k) => {
    k.arc(16, 22, 12, 7, 200, 340, 1, WIND, SOFT, 1);
    k.arc(16, 22, 8.5, 5, 205, 335, 1, WIND, SOFT, 2);
    k.poly([[3, 22], [10, 20], [16, 21], [23, 19], [28, 21], [28, 28], [3, 28]], EARTH);
    k.rect(3, 21, 26, 1, EARTH, 0, 1);
    k.polyline([[15, 21], [13, 24], [16, 25], [14, 28]], 1, FIRE, FLAT, 2);
    k.polyline([[22, 20], [24, 23], [22, 26]], 1, FIRE, FLAT, 1);
    for (const [x, y, r] of [[8, 12, 2.2], [22, 8, 2.6], [15, 5, 1.6], [26, 14, 1.6], [5, 17, 1.3]] as const) {
      k.burst(x, y, r + .6, r, 5, EARTH, x * 7);
    }
    flame(k, 15, 21, 2.2, 6);
  },
  // 3rd job
  w3_tempest_thrust: (k) => {
    for (const [y, x0] of [[9, 10], [23, 10]] as const) {
      k.streak(x0 - 6, y, 28, y, 1.3, WIND, SOFT, 1);
      k.line(x0 + 8, y, 26, y, 1, WHITE, SOFT, 3);
    }
    sword(k, 4, 16, 28, 16, { w: 1.2, grip: 4, guard: 3 });
    bolt(k, [[24, 5], [22, 8], [25, 9], [23, 12]], 1);
    bolt(k, [[25, 19], [23, 22], [26, 23], [24, 27]], 1);
  },
  w3_inferno_cleave: (k) => {
    k.crescent(9, 20, 17, -75, 10, 4, FIRE, FLAT, 1);
    k.crescent(9, 20, 12.5, -78, 8, 3.4, FIRE, FLAT, 1);
    k.crescent(9, 20, 8, -80, 5, 3, FIRE, FLAT, 2);
    for (const [x, y] of [[24, 7], [27, 15], [19, 4], [22, 25]] as const) k.spark(x, y, STAR);
    for (const [x, y] of [[13, 25], [26, 23], [8, 8]] as const) k.set(x, y, EMBER, SOFT, 2);
  },
  w3_iron_bastion: (k) => {
    for (let i = 0; i < 8; i++) {
      const a = rad(i * 45);
      k.line(16 + Math.cos(a) * 12, 16 + Math.sin(a) * 12, 16 + Math.cos(a) * 14, 16 + Math.sin(a) * 14, 1, STAR, SOFT, 2);
    }
    const shield: Pt[] = [[7, 6], [16, 4.5], [25, 6], [25, 15], [21, 23], [16, 27], [11, 23], [7, 15]];
    k.poly(shield, GOLD);
    k.poly([[9, 8], [16, 6.8], [23, 8], [23, 15], [19.5, 21.5], [16, 24.5], [12.5, 21.5], [9, 15]], STEEL);
    k.rect(15, 8, 2, 16, GOLD, 0, 0);
    k.rect(10, 12, 12, 2, GOLD, 0, 0);
    k.ellipse(16, 13, 2.3, 2.3, GOLD, 0, 1);
    k.shadeLine(10, 9, 14, 8, 1);
  },
  w3_twin_wing_scissor: (k) => {
    // Feathered wings fan out behind the crossed blades: water on the left, flame on the right.
    for (let i = 0; i < 4; i++) {
      const a = rad(-160 + i * 22), b = rad(-20 - i * 22);
      k.streak(12, 17, 12 + Math.cos(a) * 11, 17 + Math.sin(a) * 11, 1.6, WATER, 0, i % 2);
      k.streak(20, 17, 20 + Math.cos(b) * 11, 17 + Math.sin(b) * 11, 1.6, FIRE, 0, i % 2);
    }
    sword(k, 6, 27, 25, 7, { blade: WATER, edge: ICE, hilt: STEEL });
    sword(k, 26, 27, 7, 7, { blade: FIRE, edge: STAR, hilt: GOLD });
    k.spark(16, 16, WHITE, 2);
  },

  // ---------------------------------------------------------------------------------------------
  // Mage

  m_arcane_bolt: (k) => {
    for (const [o, t] of [[-2.5, 0], [0, 1], [2.5, 0]] as const) k.streak(5 + o, 27 - o, 18 + o * .4, 14 - o * .4, 1.4, ARCANE, SOFT, t);
    k.ellipse(20, 12, 5.5, 5.5, ARCANE);
    k.sphere(20, 12, 5.5);
    k.ring(20, 12, 7.5, 7.5, 1, ARCANE, SOFT, 2);
    k.ellipse(19, 11, 2.2, 2.2, ARCANE, FLAT, 3);
    k.set(18, 10, WHITE, FLAT, 3);
    k.spark(9, 15, ARCANE); k.spark(14, 25, ARCANE);
  },
  m_fireball_nova: (k) => {
    for (const [o, t] of [[-3, 0], [0, 1], [3, 0]] as const) k.streak(4 + o, 28 - o, 17 + o * .3, 15 - o * .3, 2, FIRE, FLAT, t);
    k.ellipse(19, 13, 7.5, 7.5, FIRE);
    k.sphere(19, 13, 7.5);
    k.ellipse(18, 12, 4, 4, FIRE, FLAT, 2);
    k.ellipse(17, 11, 1.8, 1.8, FIRE, FLAT, 3);
    for (const [x, y] of [[27, 4], [28, 21], [9, 6]] as const) k.spark(x, y, STAR);
  },
  m_frost_blink: (k) => {
    k.ring(16, 16, 12.5, 12.5, 1, ICE, SOFT, 1);
    for (let a = 0; a < 360; a += 30) k.erase(16 + Math.cos(rad(a)) * 12, 16 + Math.sin(rad(a)) * 12);
    snowflake(k, 16, 16, 10);
  },
  m_chain_lightning: (k) => {
    bolt(k, [[17, 3], [13, 9], [17, 11], [11, 18], [14, 20], [7, 28]], 2);
    bolt(k, [[14, 20], [19, 22], [17, 25], [24, 28]], 1);
    bolt(k, [[17, 11], [22, 12], [21, 15], [27, 16]], 1);
    for (const [x, y] of [[7, 27], [24, 27], [27, 16]] as const) k.spark(x, y, BOLT, 2);
  },
  // 2nd job
  m2_astral_lance: (k) => {
    k.line(5, 27, 17, 15, 2, GOLD);
    k.poly([[15, 13], [20, 15], [27, 5], [17, 19]], ARCANE);
    k.poly([[16.5, 14.5], [19, 15.5], [26, 6]], ARCANE, FLAT, 2);
    k.ellipse(16, 16, 2, 2, STAR);
    star(k, 26, 6, 3.5, STAR);
    k.spark(10, 13, STAR); k.spark(22, 22, ARCANE, 2);
  },
  m2_supernova_meteor: (k) => {
    k.burst(11, 21, 9, 5, 10, STAR, -90, FLAT, 1);
    for (const [o, t] of [[-3, 0], [0, 1], [3, 0]] as const) k.streak(13 + o * .3, 19 + o, 27 + o, 5 + o * .3, 2, FIRE, FLAT, t);
    k.ellipse(11, 21, 5.5, 5.5, EARTH);
    k.sphere(11, 21, 5.5);
    k.ring(11, 21, 5.5, 5.5, 1.2, FIRE, FLAT, 1);
    k.set(9, 19, EMBER, FLAT, 2); k.set(12, 23, EMBER, FLAT, 1); k.set(13, 19, EMBER, FLAT, 1);
    k.spark(25, 25, STAR); k.spark(5, 9, STAR);
  },
  m2_glacial_rift: (k) => {
    // A diagonal tear in space with frost bursting out at both ends.
    k.poly([[6, 25], [12, 15], [20, 9], [26, 6], [21, 13], [13, 20]], ARCANE, FLAT, 2);
    k.poly([[8, 23], [13, 16], [20, 10.5], [24, 8], [20, 12.5], [13, 18.5]], DARK, FLAT, 0);
    for (const [cx, cy] of [[7, 24], [25, 7]] as const) {
      for (let i = 0; i < 6; i++) {
        const a = rad(i * 60 + 15);
        k.poly([[cx + Math.cos(a - .35) * 2, cy + Math.sin(a - .35) * 2], [cx + Math.cos(a) * 6, cy + Math.sin(a) * 6],
          [cx + Math.cos(a + .35) * 2, cy + Math.sin(a + .35) * 2]], ICE, 0, i % 2);
      }
      k.ellipse(cx, cy, 1.8, 1.8, WHITE, FLAT, 3);
    }
    k.spark(23, 22, ICE); k.spark(9, 9, ICE);
  },
  m2_tempest_storm: (k) => {
    for (const [x0] of [[8], [14], [20], [25]] as const) k.line(x0, 15, x0 - 3, 25, 1, WATER, SOFT, 1);
    bolt(k, [[17, 11], [13, 17], [17, 18], [12, 27]], 2);
    k.ellipse(10, 9, 6, 4.5, STORM);
    k.ellipse(17, 7, 7, 5, STORM);
    k.ellipse(23, 10, 5.5, 4, STORM);
    k.rect(6, 9, 21, 4, STORM);
    k.shadeLine(7, 12, 26, 12, -1);
  },
  // 3rd job
  m3_aether_beam: (k) => {
    k.rect(8, 11, 21, 10, ARCANE, FLAT, 0);
    k.rect(8, 13, 21, 6, ARCANE, FLAT, 2);
    k.rect(8, 15, 21, 2, WHITE, FLAT, 3);
    for (const x of [13, 19, 25]) { k.erase(x, 11); k.erase(x + 1, 20); }
    k.burst(8, 16, 7.5, 3, 8, STAR, -90);
    k.ellipse(8, 16, 2.6, 2.6, WHITE, FLAT, 3);
    for (const [x, y] of [[16, 7], [23, 25], [27, 8]] as const) k.spark(x, y, STAR);
  },
  m3_tidal_surge: (k) => {
    k.poly([
      [3, 28], [3, 19], [5, 12], [9, 7], [15, 4], [21, 4.5], [26, 8], [28, 13], [27, 16], [24, 13], [21, 12.5],
      [19, 14.5], [19, 18], [22, 22], [28, 24], [28, 28],
    ], WATER);
    k.ellipse(22.5, 17.5, 2.8, 3.4, WATER, FLAT, -1);
    k.polyline([[5, 13], [9, 8], [15, 5], [21, 5.5], [26, 9], [27.5, 13]], 1, WHITE, FLAT, 2);
    for (const [x, y] of [[26, 15], [24, 14], [27, 11]] as const) k.set(x, y, WHITE, FLAT, 3);
    k.polyline([[6, 22], [10, 19], [14, 21]], 1, WATER, FLAT, 2);
    k.polyline([[8, 26], [13, 23], [18, 25]], 1, WATER, FLAT, 2);
    k.spark(10, 4, WHITE);
  },
  m3_rime_spirit: (k) => {
    // Spear first, so the centurion's helmet sits in front of it.
    k.line(24, 28, 24, 8, 2, STEEL);
    k.poly([[24.5, 2.5], [27.2, 8], [24.5, 10], [21.8, 8]], ICE);
    k.shade(23, 6, 1);
    // Crest (plume) arching over the helmet, then the galea itself.
    k.arc(13, 13, 8, 8, 185, 355, 3, WHITE);
    for (let a = 195; a <= 345; a += 22) k.shade(13 + Math.cos(rad(a)) * 8, 13 + Math.sin(rad(a)) * 8, -1);
    k.ellipse(13, 16, 7, 7, ICE);
    k.rect(6, 16, 14, 7, ICE);
    k.sphere(13, 16, 7);
    k.rect(7, 18, 3, 7, ICE, 0, -1);
    k.rect(16, 18, 3, 7, ICE, 0, -1);
    k.rect(9, 16, 8, 2, DARK, FLAT);
    k.rect(12, 16, 2, 7, DARK, FLAT);
    k.rect(10, 16, 1, 1, STAR, SOFT, 3); k.rect(15, 16, 1, 1, STAR, SOFT, 3);
    k.spark(5, 7, ICE);
  },
  m3_inferno_pulse: (k) => {
    for (let i = 0; i < 8; i++) {
      const a = rad(i * 45 - 90);
      const x = 16 + Math.cos(a) * 9, y = 16 + Math.sin(a) * 9;
      k.streak(x, y, 16 + Math.cos(a) * 14, 16 + Math.sin(a) * 14, 1.8, FIRE, FLAT, 1);
    }
    k.ring(16, 16, 10.5, 10.5, 3.5, FIRE);
    k.ring(16, 16, 9, 9, 1.2, FIRE, FLAT, 3);
    k.ellipse(16, 16, 4, 4, EMBER, FLAT, 0);
    flame(k, 16, 20, 2.6, 8);
  },

  // ---------------------------------------------------------------------------------------------
  // Archer

  a_quick_shot: (k) => {
    speedLines(k, 9, 18, .7071, -.7071, 3, 5, 3);
    arrow(k, 6, 26, 26, 6);
    k.spark(27, 11, STAR);
  },
  a_blazing_volley: (k) => {
    for (const [x, y] of [[6, 7], [16, 4], [26, 7]] as const) {
      const { ux, uy } = dir(16, 28, x, y);
      k.streak(16 + ux * 6, 28 + uy * 6, x - ux * 3, y - uy * 3, 1.4, FIRE, FLAT, 1);
      arrow(k, 16 + ux * 4, 28 + uy * 4, x, y, { head: FIRE, fletch: GOLD });
    }
  },
  a_vault_shot: (k) => {
    k.arc(20, 16, 12, 12, 120, 240, 2, WOOD);
    k.line(14, 6, 14, 26, 1, WHITE, NO_OUTLINE, 1);
    arrow(k, 13, 16, 28, 16, { fletch: CRIMSON });
    for (const [x, y, r] of [[22, 25, 3], [27, 22, 2]] as const) k.arc(x, y, r, r, 180, 450, 1, WIND, SOFT, 2);
    k.line(17, 26, 26, 27, 1, WIND, SOFT, 1);
  },
  a_arrow_rain: (k) => {
    k.ellipse(9, 6, 5, 3, STORM); k.ellipse(17, 5, 6, 3.5, STORM); k.ellipse(24, 6, 5, 3, STORM);
    for (const [x, tip] of [[7, 22], [13, 27], [19, 21], [25, 26]] as const) arrow(k, x + 2, tip - 13, x, tip, { head: GOLD, fletch: WHITE });
  },
  // 2nd job
  a2_starlight_piercer: (k) => {
    for (const o of [-3, 3]) {
      arrow(k, 5 + o, 26 + o, 24 + o, 7 + o, { shaft: GOLD, head: STAR, fletch: WHITE });
      k.spark(25 + o, 6 + o, WHITE, 2);
    }
    k.spark(9, 9, STAR); k.spark(23, 24, STAR);
  },
  a2_phoenix_volley: (k) => {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = rad(s < 0 ? -150 + i * 22 : -30 - i * 22);
        k.streak(16 + s * 2, 16, 16 + s * 2 + Math.cos(a) * (12 - i), 16 + Math.sin(a) * (12 - i), 2.2, FIRE, 0, i === 1 ? 1 : 0);
      }
    }
    for (const s of [-1, 0, 1]) k.streak(16, 18, 16 + s * 5, 28, 1.6, FIRE, FLAT, s === 0 ? 2 : 1);
    k.ellipse(16, 16, 3, 4.5, GOLD);
    k.ellipse(16, 10, 2.4, 2.4, GOLD);
    k.poly([[17.5, 9.5], [21, 10.5], [17.5, 11.5]], FIRE);
    k.set(16, 9, DARK, FLAT);
  },
  a2_phantom_vault: (k) => {
    for (let i = 0; i < 6; i++) {
      const y = 6 + i * 4, rx = 12 - i * 1.8;
      k.arc(16 + (i % 2 ? 1 : -1), y, rx, 2, 0, 360, 1, WIND, i % 2 ? 0 : FLAT, i % 2 ? 0 : 1);
    }
    arrow(k, 5, 25, 27, 8, { fletch: WHITE });
  },
  a2_celestial_barrage: (k) => {
    for (const [x, y, r] of [[22, 8, 3.6], [11, 15, 3], [20, 24, 2.6]] as const) {
      k.streak(x + 2, y - 2, x + 9, y - 9, 1.6, ARCANE, SOFT, 1);
      star(k, x, y, r + 1);
    }
    k.spark(6, 6, STAR); k.spark(27, 17, STAR); k.spark(7, 25, ARCANE);
  },
  // 3rd job
  a3_storm_burst: (k) => {
    // Three arrows loosed in a rapid burst: staggered along the same heading, crackling with storm light.
    bolt(k, [[4, 12], [8, 9], [6, 7], [10, 3]], 1);
    bolt(k, [[19, 28], [22, 24], [20, 23], [25, 20]], 1);
    for (const [o, lead] of [[-4.5, 0], [0, 4], [4.5, -2]] as const) {
      const x0 = 5 + o + lead * .7, y0 = 25 + o - lead * .7;
      speedLines(k, x0, y0, .7071, -.7071, 1, 3, 0);
      arrow(k, x0, y0, x0 + 14, y0 - 14, { size: 2.1, fletch: WIND, head: o === 0 ? BOLT : STEEL });
    }
  },
  a3_venom_volley: (k) => {
    arrow(k, 9, 22, 26, 5, { head: VENOM, fletch: VENOM });
    for (const [x, y] of [[24, 11], [20, 12], [22, 16]] as const) { k.ellipse(x, y, 1.1, 1.6, VENOM, FLAT, 1); k.set(x, y - 2, VENOM, SOFT, 0); }
    // Skull.
    k.ellipse(9, 22, 5, 4.5, BONE);
    k.rect(6.5, 24, 5, 3.5, BONE);
    k.rect(6, 21, 2, 2, DARK, FLAT); k.rect(10, 21, 2, 2, DARK, FLAT);
    k.set(9, 24, DARK, FLAT); k.set(8, 27, DARK, FLAT); k.set(10, 27, DARK, FLAT);
  },
  a3_skyfall_ring: (k) => {
    k.ring(16, 23, 11.5, 4, 1.4, GOLD, FLAT, 1);
    k.ellipse(16, 23, 2.2, 1, GOLD, FLAT, 2);
    // Six arrows dropping onto the ring: the back three first, the front three over them.
    for (const back of [true, false]) {
      for (let i = 0; i < 6; i++) {
        const a = rad(i * 60 + 30);
        if ((Math.sin(a) < 0) !== back) continue;
        const x = 16 + Math.cos(a) * 10, y = 23 + Math.sin(a) * 3.5;
        arrow(k, x + 1.5, y - (back ? 11 : 13), x, y, { head: back ? STEEL : GOLD, fletch: WHITE, size: back ? 1.8 : 2.2 });
      }
    }
    k.spark(16, 5, STAR, 2);
    k.spark(8, 6, STAR); k.spark(25, 4, STAR);
  },
  a3_ricochet_comet: (k) => {
    k.polyline([[4, 27], [9, 20], [5, 15], [10, 10]], 1, WIND, SOFT, 1);
    for (const [x, y] of [[9, 20], [5, 15]] as const) k.spark(x, y, STAR);
    for (const [o, t] of [[-2.5, 0], [0, 1], [2.5, 0]] as const) k.streak(9 + o, 23 - o, 21 + o * .3, 11 - o * .3, 1.8, ARCANE, SOFT, t);
    arrow(k, 10, 22, 25, 7, { shaft: GOLD, head: STAR, fletch: ARCANE });
    k.ellipse(23.5, 8.5, 3.6, 3.6, STAR);
    k.sphere(23.5, 8.5, 3.6);
    k.spark(23, 8, WHITE, 2);
  },

  // ---------------------------------------------------------------------------------------------
  // Shared (no SP): Double Jump and the Giant Snail Mount

  double_jump: (k) => {
    // Two rising chevrons above a winged boot (side view, toe to the right).
    for (const y of [4, 9]) k.polyline([[18, y + 4], [23, y], [28, y + 4]], 2, GOLD, 0, y === 4 ? 1 : 0);
    for (let i = 0; i < 3; i++) k.streak(11, 16 + i, 3 + i * 1.5, 7 + i * 3.5, 1.6, WHITE, 0, i === 1 ? 0 : 1);
    k.poly([[10, 12], [17, 12], [17, 21], [24, 22], [27, 24], [27, 27], [9, 27], [9, 19]], WOOD);
    k.rect(9, 12, 9, 2, GOLD);
    k.rect(9, 26, 19, 2, EARTH);
    k.rect(18, 22, 1, 3, WOOD, FLAT, 0);
    k.shadeLine(11, 15, 11, 24, 1);
  },
  snail_mount: (k) => {
    k.poly([[4, 25], [6, 21], [10, 19], [24, 20], [28, 25], [28, 27], [4, 27]], SLUG);
    k.line(7, 21, 5, 13, 1, SLUG); k.line(10, 20, 10, 12, 1, SLUG);
    k.ellipse(5, 12, 1.4, 1.4, SLUG, 0, 1); k.ellipse(10, 11, 1.4, 1.4, SLUG, 0, 1);
    k.set(5, 12, DARK, FLAT); k.set(10, 11, DARK, FLAT);
    k.ellipse(18, 15, 8, 8, SHELL);
    k.sphere(18, 15, 8);
    k.arc(18, 15, 5.5, 5.5, -90, 200, 1, SHELL, FLAT, -1);
    k.arc(18.5, 15.5, 2.8, 2.8, 20, 300, 1, SHELL, FLAT, -1);
    // A little red saddle: it is a mount.
    k.poly([[13, 8], [21, 6], [23, 9], [15, 11]], CRIMSON);
    k.rect(13, 10, 2, 3, GOLD);
  },
};

// ---------------------------------------------------------------------------------------------
// Rendering

const SKILL_BY_ID = new Map<string, SkillDef>();
for (const table of [CLASS_SKILLS, CLASS_SKILLS_TIER2, CLASS_SKILLS_TIER3]) {
  for (const cls of Object.keys(table) as PlayerClass[]) for (const skill of table[cls]) SKILL_BY_ID.set(skill.id, skill);
}
/** Emoji used where no canvas exists (SSR); the HUD always gets the pixel art. */
const FALLBACK_EMOJI: Record<string, string> = { double_jump: '↑', snail_mount: '🐌' };

/** Every skill id that has a pixel-art icon. */
export const SKILL_ICON_IDS: readonly string[] = Object.keys(DRAWERS);

export function hasSkillIcon(id: string): boolean {
  return id in DRAWERS;
}

function frameFor(id: string): { frame: Frame; tier: number } {
  const skill = SKILL_BY_ID.get(id);
  return skill ? { frame: skill.classId, tier: skill.tier ?? 1 } : { frame: 'Utility', tier: 1 };
}

function paintFrame(out: Uint8ClampedArray, frame: Frame, tier: number): void {
  const f = FRAMES[frame];
  const put = (x: number, y: number, c: readonly number[]) => {
    const i = (y * S + x) * 4;
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
  };
  const bg = f.bg.map(rgb);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const edge = Math.min(x, y, S - 1 - x, S - 1 - y);
    if (edge === 0) put(x, y, rgb(INK));
    else if (edge === 1) put(x, y, rgb(x === 1 || y === 1 ? (x === S - 2 || y === S - 2 ? f.dark : f.light) : f.dark));
    else if (edge === 2) put(x, y, rgb(f.inner));
    else {
      // Dithered radial glow behind the picture.
      const d = Math.hypot(x + .5 - 15.5, y + .5 - 14.5) / 15;
      const v = Math.floor(Math.max(0, Math.min(2.99, 3.1 * (1 - d) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5) * .9)));
      put(x, y, bg[v]);
    }
  }
  // 2nd job: gold corner studs. 3rd job: blazing corner gems.
  if (tier >= 2) {
    const studs = tier >= 3 ? [mix('#ff7b2a', '#000000', .1), rgb('#ffd166'), rgb('#fff6c8')] : [rgb('#a8741c'), rgb('#f5c451'), rgb('#fff0b0')];
    for (const [cx, cy] of [[2, 2], [S - 3, 2], [2, S - 3], [S - 3, S - 3]]) {
      if (tier >= 3) {
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) put(cx + dx, cy + dy, studs[0]);
        put(cx, cy, studs[1]); put(cx, cy - 1, studs[2]);
      } else {
        put(cx, cy, studs[1]); put(cx + (cx < 16 ? -1 : 1), cy, studs[0]); put(cx, cy + (cy < 16 ? -1 : 1), studs[0]);
        put(cx + (cx < 16 ? -1 : 1), cy + (cy < 16 ? -1 : 1), studs[2]);
      }
    }
  }
}

function paintArt(k: Art, out: Uint8ClampedArray): void {
  const solid = (x: number, y: number) => k.at(x, y) >= 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, m = k.mat[i];
    if (m < 0) continue;
    let t = 1 + k.tone[i];
    if (!(k.flags[i] & FLAT)) {
      if (!solid(x - 1, y) || !solid(x, y - 1)) t += 1;
      if (!solid(x + 1, y) || !solid(x, y + 1) || k.at(x + 1, y) !== m || k.at(x, y + 1) !== m) t -= 1;
    }
    const c = rgb(RAMPS[m][Math.max(0, Math.min(3, t))]);
    out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255;
  }
  // Selective outline: a dark tint of the neighbouring material, so fire gets a deep red rim and steel a navy one.
  const ink = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return -1;
    const i = y * S + x;
    return k.mat[i] >= 0 && !(k.flags[i] & NO_OUTLINE) ? k.mat[i] : -1;
  };
  for (let y = LO - 1; y <= HI + 1; y++) for (let x = LO - 1; x <= HI + 1; x++) {
    const i = y * S + x;
    if (k.mat[i] >= 0) continue;
    const m = Math.max(ink(x - 1, y), ink(x + 1, y), ink(x, y - 1), ink(x, y + 1));
    if (m < 0) continue;
    const c = mix(RAMPS[m][0], INK, .62);
    out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255;
  }
}

const rasterCache = new Map<string, Uint8ClampedArray>();

/** 32×32 RGBA pixels for a skill icon (pure, cached); null for an unknown id. */
export function skillIconRaster(id: string): Uint8ClampedArray | null {
  const cached = rasterCache.get(id);
  if (cached) return cached;
  const draw = DRAWERS[id];
  if (!draw) return null;
  const { frame, tier } = frameFor(id);
  const out = new Uint8ClampedArray(S * S * 4);
  paintFrame(out, frame, tier);
  const k = new Art();
  draw(k);
  paintArt(k, out);
  rasterCache.set(id, out);
  return out;
}

const urlCache = new Map<string, string | null>();

/** Lazy, cached PNG data URL for a skill icon; null without a canvas (SSR, tests) or for an unknown id. */
export function skillIconUrl(id: string): string | null {
  const cached = urlCache.get(id);
  if (cached !== undefined) return cached;
  const raster = skillIconRaster(id);
  if (!raster || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) { urlCache.set(id, null); return null; }
  const image = ctx.createImageData(S, S);
  image.data.set(raster);
  ctx.putImageData(image, 0, 0);
  const url = canvas.toDataURL('image/png');
  urlCache.set(id, url);
  return url;
}

const htmlCache = new Map<string, string>();

/** Pixelated <img> for a skill (memoised), falling back to its emoji where no canvas exists. */
export function skillIconHtml(id: string, size = 32, extraClass = ''): string {
  const key = `${id}|${size}|${extraClass}`;
  const cached = htmlCache.get(key);
  if (cached !== undefined) return cached;
  const url = skillIconUrl(id);
  const cls = `skill-icon-img${extraClass ? ' ' + extraClass : ''}`;
  if (!url) return `<span class="${cls} skill-icon-emoji">${SKILL_BY_ID.get(id)?.icon ?? FALLBACK_EMOJI[id] ?? '✦'}</span>`;
  const html = `<img class="${cls}" src="${url}" width="${size}" height="${size}" alt="" draggable="false">`;
  htmlCache.set(key, html);
  return html;
}
