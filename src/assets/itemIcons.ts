// Procedural 32×32 pixel-art item icons. Each icon is painted into a typed-array raster by material,
// shaded automatically (light from the top-left, three tones plus a highlight), worn or polished by tier,
// then given a black outline last. No DOM until itemIconUrl(), so SSR tests can render rasters.
import type { ItemDef } from '../sim/types';
import { ITEM_BY_ID } from '../data/items';
import { GearPalette, gearPalette, GLINT, ItemLook, itemLook, Ramp, ramp } from './itemLook';

export const ICON_SIZE = 32;
const S = ICON_SIZE;
type Pt = readonly [number, number];

// Material slots in every icon's palette.
const CLOTH = 0, METAL = 1, TRIM = 2, ACCENT = 3, GRIP = 4, GOLD = 5, RUST = 6, GLASS = 7, PAPER = 8, DARK = 9,
  WOOD = 10, SKIN = 11, FOOD = 12, LIQUID = 13, WHITE = 14, LEAF = 15;
const FLAT = 1, NO_OUTLINE = 2;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

class Icon {
  readonly mat = new Int8Array(S * S).fill(-1);
  readonly tone = new Int8Array(S * S);
  readonly flags = new Uint8Array(S * S);
  readonly ramps: Array<Array<[number, number, number]>>;
  readonly tier: number;
  private state: number;

  constructor(readonly look: ItemLook, readonly pal: GearPalette) {
    this.tier = look.tier;
    this.state = look.seed || 1;
    const liquid = look.tint ?? pal.accent[1];
    const wood = look.tier <= 1 ? '#8a6a48' : look.theme === 'wood' || look.theme === 'maple' ? '#9b6b3e' : '#7a5236';
    const list: Ramp[] = [
      pal.cloth, pal.metal, pal.trim, pal.accent, pal.grip, pal.gold,
      ramp('#8a4f30'), ['#5a6e86', '#9fc2d6', '#d6eef6', '#ffffff'], ramp(look.tier <= 1 ? '#c8b48a' : '#e8d8b0'),
      ramp('#2a2236'), ramp(wood), ramp('#e0a882'), ramp(look.theme === 'hotdog' ? '#c0503a' : '#e8c890'),
      ramp(liquid), ['#c8c8d0', '#e8e8ee', '#ffffff', '#ffffff'], ramp('#5aa04a'),
    ];
    this.ramps = list.map(r => r.map(rgb));
  }

  rnd(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  ri(n: number): number { return Math.floor(this.rnd() * n); }
  get broken(): boolean { return this.tier === 0; }
  get worn(): boolean { return this.tier <= 1; }
  get fine(): boolean { return this.tier >= 3; }
  get premium(): boolean { return this.tier >= 4; }
  get legendary(): boolean { return this.tier >= 5; }
  /** Trim colour: gold on premium gear, the theme trim otherwise. */
  get trim(): number { return this.premium ? GOLD : TRIM; }

  at(x: number, y: number): number { return x < 0 || y < 0 || x >= S || y >= S ? -1 : this.mat[y * S + x]; }
  set(x: number, y: number, m: number, flag = 0, tone = 0): void {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = y * S + x;
    this.mat[i] = m; this.flags[i] = flag; this.tone[i] = tone;
  }
  erase(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    this.mat[y * S + x] = -1;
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
  ring(cx: number, cy: number, rx: number, ry: number, th: number, m: number, flag = 0): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
        const ix = (x + .5 - cx) / Math.max(.5, rx - th), iy = (y + .5 - cy) / Math.max(.5, ry - th);
        if (dx * dx + dy * dy <= 1 && ix * ix + iy * iy > 1) this.set(x, y, m, flag);
      }
  }
  /** Volume on round things: lighter toward the top-left, darker toward the bottom-right. */
  sphere(cx: number, cy: number, r: number): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = ((x + .5 - cx) + (y + .5 - cy)) / r;
        if (d < -.75) this.shade(x, y, 1); else if (d > .55) this.shade(x, y, -1);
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
  shadeLine(x0: number, y0: number, x1: number, y1: number, d: number): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const seen = new Set<number>();
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / steps), y = Math.round(y0 + (y1 - y0) * i / steps);
      if (seen.has(y * S + x)) continue;
      seen.add(y * S + x);
      this.shade(x, y, d);
    }
  }

  // Diagonal frame for weapons: u runs from the grip (bottom-left) to the tip (top-right), v across it.
  d(u: number, v: number): Pt { return [3.5 + (u - v) * .7071, 28.5 - (u + v) * .7071]; }
  dpoly(pts: readonly Pt[], m: number, flag = 0, tone = 0): void { this.poly(pts.map(([u, v]) => this.d(u, v)), m, flag, tone); }
  dline(u0: number, v0: number, u1: number, v1: number, w: number, m: number, flag = 0, tone = 0): void {
    const a = this.d(u0, v0), b = this.d(u1, v1);
    this.line(a[0], a[1], b[0], b[1], w, m, flag, tone);
  }
  dshade(u0: number, v0: number, u1: number, v1: number, delta: number): void {
    const a = this.d(u0, v0), b = this.d(u1, v1);
    this.shadeLine(a[0], a[1], b[0], b[1], delta);
  }
  ddisc(u: number, v: number, r: number, m: number, flag = 0): void {
    const [x, y] = this.d(u, v);
    this.ellipse(x, y, r, r, m, flag);
  }

  /** Cut gem: accent body, flat so it keeps its own facets, with a glint. */
  gem(x: number, y: number, size = 2, m = ACCENT): void {
    x = Math.round(x); y = Math.round(y);
    if (size <= 1) { this.set(x, y, m, FLAT, 1); return; }
    if (size === 2) {
      this.set(x, y, m, FLAT, 1); this.set(x + 1, y, m, FLAT, 0);
      this.set(x, y + 1, m, FLAT, 0); this.set(x + 1, y + 1, m, FLAT, -1);
      return;
    }
    this.poly([[x + 1.5, y - .5], [x + 3.5, y + 1.5], [x + 1.5, y + 3.5], [x - .5, y + 1.5]], m, FLAT);
    this.set(x + 1, y + 1, m, FLAT, 2); this.set(x + 2, y + 2, m, FLAT, -1);
  }
  rivet(x: number, y: number): void { this.shade(Math.round(x), Math.round(y), 2); }
}

type Drawer = (k: Icon) => void;

// ---------------------------------------------------------------------------------------------
// Weapons

interface BladeSpec { hilt: number; tip: number; w: number; guard: number; edge?: number; curve?: number; quillon?: number }

// Themes whose blades carry a glowing or frosted cutting edge.
const HOT_EDGE = new Set(['magma', 'obsidian', 'frost', 'plasma', 'holy', 'shadow', 'storm']);

function blade(k: Icon, s: BladeSpec): void {
  const { hilt, w } = s;
  const edge = w + (s.edge ?? 0);
  let tip = s.tip;
  if (k.broken) tip -= 3 + k.ri(3);
  // Grip with wrap bands, pommel.
  k.dline(1.6, 0, hilt, 0, 2, GRIP);
  for (let u = 3; u < hilt; u += 2) k.dshade(u, -1, u, 1, k.worn ? -1 : 1);
  k.ddisc(1.4, 0, k.premium ? 2 : 1.5, k.premium ? GOLD : k.worn ? WOOD : METAL);
  const steel = METAL;
  if (k.broken) {
    // Snapped, jagged tip.
    const j = k.ri(2) ? .8 : -.8;
    k.dpoly([[hilt + 1, -w], [tip, -w], [tip + 1.5, j], [tip - .5, edge * .5], [tip + .8, edge], [hilt + 1, edge]], steel);
  } else if (s.curve) {
    const c = s.curve;
    k.dpoly([[hilt + 1, -w], [tip - 6, -w - c * .5], [tip, -w - c], [tip - 3, edge * .2], [tip - 8, edge], [hilt + 1, edge]], steel);
  } else {
    k.dpoly([[hilt + 1, -w], [tip - w * 2.2, -w], [tip, (edge - w) / 2], [tip - edge * 2.2, edge], [hilt + 1, edge]], steel);
  }
  // Ridge highlight down the blade; fuller groove on wide blades.
  k.dshade(hilt + 2, -w + .7, tip - w * 2.4, -w + .7, 1);
  if (w + edge >= 5) k.dshade(hilt + 2, (edge - w) / 2, tip - w * 3, (edge - w) / 2, -1);
  if (HOT_EDGE.has(k.look.theme) && !k.broken) k.dline(hilt + 2, edge - .6, tip - edge * 2.2, edge - .6, 1, ACCENT, FLAT, k.look.theme === 'frost' ? 1 : 0);
  if (k.legendary) k.dline(hilt + 2, (edge - w) / 2, tip - 3, (edge - w) / 2, 1, ACCENT, FLAT, 1);
  else if (k.premium) k.dline(hilt + 2, (edge - w) / 2, hilt + 7, (edge - w) / 2, 1, GOLD, FLAT, 1);
  // Notches along the edge on cheap blades.
  if (k.worn) for (let i = 0; i < (k.broken ? 3 : 1); i++) {
    const u = hilt + 3 + k.ri(Math.max(2, tip - hilt - 6));
    const [x, y] = k.d(u, edge - .3);
    k.erase(Math.round(x), Math.round(y));
  }
  // Crossguard (quillons curve toward the blade on fancy swords).
  const g = s.guard, q = s.quillon ?? (k.fine ? 1.2 : 0);
  k.dpoly([[hilt - .8, -g], [hilt + .8 + q, -g - .5], [hilt + 1, 0], [hilt + .8 + q, g + .5], [hilt - .8, g], [hilt - 1, 0]], k.trim);
  if (k.premium) k.gem(...k.d(hilt - .5, -.5), 2);
  else if (k.fine) k.rivet(...k.d(hilt, 0));
}

function shaft(k: Icon, from: number, to: number, m = GRIP, w = 2): void {
  k.dline(from, 0, to, 0, w, m);
  if (k.fine) for (const u of [from + 3, (from + to) / 2, to - 2]) k.dshade(u, -1, u, 1, 1);
  if (k.broken) { const u = from + 4 + k.ri(Math.max(1, to - from - 8)); k.dshade(u, -1, u + 1, 1, -2); }
}

function bowDraw(k: Icon, span: number, bulge: number, thick: number, recurve = false): void {
  const base = span - 1.5;
  const limb = k.fine ? METAL : CLOTH;
  const pts: Pt[] = [];
  for (let i = 0; i <= 20; i++) {
    const v = -span + (2 * span * i) / 20;
    const t = v / span;
    let u = base + bulge * (1 - t * t);
    if (recurve && Math.abs(t) > .72) u += (Math.abs(t) - .72) * 14;
    pts.push([u, v]);
  }
  const tipA = pts[0], tipB = pts[pts.length - 1];
  // String first, so the limbs sit on top of it.
  if (k.broken) {
    const mid: Pt = [base - 1, -2];
    k.dline(tipA[0], tipA[1], mid[0], mid[1], 1, PAPER, NO_OUTLINE | FLAT);
    k.dline(tipB[0], tipB[1], base + 1.5, span * .55, 1, PAPER, NO_OUTLINE | FLAT);
  } else {
    k.dline(tipA[0], tipA[1], tipB[0], tipB[1], 1, k.premium ? GOLD : PAPER, NO_OUTLINE | FLAT, k.premium ? 1 : 0);
  }
  for (let i = 1; i < pts.length; i++) k.dline(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], thick, limb);
  // Light along the outer curve.
  for (let i = 1; i < pts.length; i++) k.dshade(pts[i - 1][0] + thick * .4, pts[i - 1][1], pts[i][0] + thick * .4, pts[i][1], 1);
  // Riser grip and nocks.
  const mid = pts[10];
  k.dline(mid[0] - .5, -2.5, mid[0] - .5, 2.5, thick + 1, GRIP);
  for (const tip of [tipA, tipB]) k.ddisc(tip[0], tip[1], 1.2, k.trim);
  if (k.broken) { const p = pts[4 + k.ri(3)]; k.dshade(p[0], p[1], p[0] + 1, p[1] + 1, -2); k.erase(...k.d(p[0] + 1, p[1]).map(Math.round) as [number, number]); }
  if (k.fine) { k.dline(pts[5][0], pts[5][1], pts[8][0], pts[8][1], 1, k.trim, FLAT, 1); k.dline(pts[12][0], pts[12][1], pts[15][0], pts[15][1], 1, k.trim, FLAT, 1); }
  if (k.premium) { k.gem(...k.d(mid[0] + .5, -.5), 2); }
  bowTheme(k, pts, tipA, tipB);
  // Arrow nocked on good bows.
  if (k.tier >= 2) {
    k.dline(base - 1, 1, base + bulge + 9, 1, 1, WOOD, NO_OUTLINE);
    const tipU = base + bulge + 9;
    k.dpoly([[tipU, -.5], [tipU + 3, 1], [tipU, 2.5]], k.legendary ? ACCENT : METAL, k.legendary ? FLAT : 0, k.legendary ? 1 : 0);
    k.dline(base - 1, 2, base + 1, 2.5, 1, k.premium ? GOLD : CLOTH, FLAT);
  }
}

/** Theme marks on bow limbs so bows of one tier still read apart. */
function bowTheme(k: Icon, pts: readonly Pt[], tipA: Pt, tipB: Pt): void {
  const t = k.look.theme;
  if (t === 'star') for (const tip of [tipA, tipB]) { const [x, y] = k.d(tip[0], tip[1]); k.ring(x, y, 2.6, 2.6, 1, GOLD, FLAT); k.set(x + 1, y, -1); }
  else if (t === 'plasma') for (let i = 3; i < pts.length - 3; i += 2) k.set(...k.d(pts[i][0] - .3, pts[i][1]), ACCENT, FLAT, 1);
  else if (t === 'magma') for (const tip of [tipA, tipB]) k.dpoly([[tip[0], tip[1] - 1], [tip[0] + 3, tip[1]], [tip[0], tip[1] + 1]], ACCENT, FLAT, 1);
  else if (t === 'frost') for (const tip of [tipA, tipB]) k.dline(tip[0], tip[1], tip[0] + 2.5, tip[1] * 1.12, 1, WHITE);
  else if (t === 'rust') for (const i of [6, 7, 13, 14]) k.dline(pts[i][0] - 1.5, pts[i][1], pts[i][0] + 1.5, pts[i][1], 1, WOOD);
  else if (t === 'wood' || t === 'maple') { const p = pts[6]; k.dpoly([[p[0] + 1, p[1] - 1], [p[0] + 4, p[1] + 1], [p[0] + 1, p[1] + 2]], LEAF); }
  else if (t === 'brass') { const [x, y] = k.d(pts[10][0] + 1, 0); k.ring(x, y, 2.6, 2.6, 1, GOLD); }
  else if (t === 'tide') for (const i of [5, 15]) k.set(...k.d(pts[i][0] + .5, pts[i][1]), WHITE, FLAT, 1);
  else if (t === 'shadow' || t === 'bone') for (const tip of [tipA, tipB]) k.dline(tip[0], tip[1], tip[0] - 1.5, tip[1] * 1.1, 1, t === 'bone' ? WHITE : DARK);
}

/** Theme crowns on staff heads: leaves, icicles, cut gems, cloud puffs, flame wings. */
function staffTheme(k: Icon, x: number, y: number, r: number): void {
  const t = k.look.theme;
  if (t === 'maple') { k.poly([[x + r - 1, y - r], [x + r + 4, y - r - 3], [x + r + 2, y - r + 2], [x + r + 5, y - r + 1], [x + r, y + 1]], LEAF); }
  else if (t === 'frost') for (const [dx, dy] of [[0, -r - 3], [r + 3, 0], [r + 2, -r - 2]]) k.line(x, y, x + dx, y + dy, 1, WHITE);
  else if (t === 'crystal') { k.poly([[x, y - r - 1.5], [x + r + 1.5, y], [x, y + r + 1.5], [x - r - 1.5, y]], ACCENT, FLAT); k.set(x - 1, y - 1, ACCENT, FLAT, 2); k.shadeLine(x + 1, y, x, y + r, -1); }
  else if (t === 'storm') { k.ellipse(x - r, y - r, 2.4, 1.8, WHITE); k.ellipse(x + r, y - r - 1, 2, 1.6, WHITE); }
  else if (t === 'magma') for (const s of [-1, 1]) k.poly([[x, y], [x + s * (r + 4), y - r - 2], [x + s * (r + 1), y + 1]], ACCENT, FLAT, 1);
  else if (t === 'plasma' && k.legendary) for (let i = 0; i < 3; i++) k.line(x + i - 1, y + r, x + i * 2 - 3, y + r + 4, 1, k.trim);
}

function staffHead(k: Icon, at: number, r: number, prongs: boolean): void {
  if (prongs) {
    k.dline(at - 3, -1, at - 1, -r - 1.2, 1, k.trim);
    k.dline(at - 3, 1, at - 1, r + 1.2, 1, k.trim);
  }
  const [x, y] = k.d(at + r * .4, 0);
  if (k.broken) {
    k.ellipse(x, y, r * .8, r * .8, ACCENT);
    k.shadeLine(x - 1, y - 1, x + 1, y + 1, -2);
  } else {
    k.ellipse(x, y, r, r, ACCENT, FLAT);
    k.sphere(x, y, r);
    k.set(x - r * .4, y - r * .4, ACCENT, FLAT, 2);
    if (k.legendary) for (const [dx, dy] of [[-r - 2, 0], [r + 2, 0], [0, -r - 2], [0, r + 2]]) k.set(x + dx, y + dy, ACCENT, FLAT | NO_OUTLINE, 2);
  }
  staffTheme(k, x, y, r);
  if (prongs && k.fine) {
    k.dline(at + r * 1.2, -1, at + r * 1.5 + 1, 0, 1, k.trim);
    k.dline(at + r * 1.2, 1, at + r * 1.5 + 1, 0, 1, k.trim);
  }
}

const WEAPONS: Record<string, Drawer> = {
  dagger: k => blade(k, { hilt: 9, tip: 24, w: 1.6, guard: 3 }),
  shortsword: k => blade(k, { hilt: 9, tip: 28, w: 1.8, guard: 3.5 }),
  sword: k => blade(k, { hilt: 9, tip: 34, w: 2, guard: 4.5 }),
  broadsword: k => blade(k, { hilt: 9, tip: 33, w: 2.4, edge: .8, guard: 5 }),
  greatsword: k => blade(k, { hilt: 10, tip: 36, w: 2.8, edge: 1, guard: 6 }),
  claymore: k => {
    blade(k, { hilt: 10, tip: 36, w: 2.6, edge: .6, guard: 6, quillon: 2.4 });
    for (const v of [-6.5, 6.5]) k.ddisc(12.4, v, 1, k.trim);
  },
  blade: k => blade(k, { hilt: 9, tip: 35, w: 1.6, edge: 1.4, guard: 4, curve: 2 }),
  cleaver: k => {
    k.dline(1.6, 0, 11, 0, 2, GRIP);
    k.ddisc(1.4, 0, 1.4, METAL);
    const tip = k.broken ? 25 : 29;
    k.dpoly([[11, -2], [tip, -2], [tip + 1, 0], [tip, 5.5], [13, 6], [11, 3]], METAL);
    k.dshade(12, -1.3, tip - 1, -1.3, 1);
    k.dshade(12, 5, tip - 1, 5, 1);
    const [hx, hy] = k.d(tip - 2.5, 3.2);
    k.erase(Math.round(hx), Math.round(hy));
    if (k.worn) { const [x, y] = k.d(17 + k.ri(6), 5.6); k.erase(Math.round(x), Math.round(y)); k.erase(Math.round(x) + 1, Math.round(y)); }
    if (k.premium) k.dline(13, 3.5, tip - 4, 3.5, 1, GOLD, FLAT, 1);
    k.dline(11, -2.6, 11, 3, 2, k.trim);
  },
  pendulum: k => {
    shaft(k, 1, 24, GOLD, 2);
    const [x, y] = k.d(28, 0);
    k.ellipse(x, y, 6, 6, METAL);
    k.ring(x, y, 6, 6, 1.4, GOLD);
    k.sphere(x, y, 6);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.set(x + Math.cos(a) * 3, y + Math.sin(a) * 3, DARK, FLAT); }
    k.line(x, y, x + 2, y - 3, 1, GOLD, FLAT, 1);
    k.gem(x - 1, y - 1, 2);
  },
  axe: k => {
    shaft(k, 1, 32, k.worn ? WOOD : GRIP);
    const big = k.tier >= 2 ? 1.2 : 1;
    const top = k.broken ? 29 : 31;
    k.dpoly([[21, 1], [top, 1], [top + 2.5, 5 * big], [top, 9 * big], [27, 10 * big], [23, 7 * big], [20, 3]], METAL);
    k.dshade(top + 1, 3, top - .5, 8.5 * big, 2);
    if (k.fine) k.dpoly([[24, -1], [29, -1], [30, -4], [26, -5]], METAL);
    if (k.premium) k.dline(22, 3, 27, 7.5, 1, GOLD, FLAT, 1);
    if (HOT_EDGE.has(k.look.theme)) k.dline(top + 1.6, 3.5, top - .2, 8.5 * big, 1, ACCENT, FLAT, 1);
    if (k.worn) { const [x, y] = k.d(top + 1.5, 4 + k.ri(4)); k.erase(Math.round(x), Math.round(y)); }
    k.dline(23, -1.5, 23, 1.5, 2, k.trim);
  },
  hammer: k => {
    shaft(k, 1, 30, k.worn ? WOOD : GRIP);
    k.dpoly([[24, -5], [32, -5], [32, 5], [24, 5]], METAL);
    k.dline(24.5, -5, 24.5, 5, 1, k.trim);
    k.dline(31.5, -5, 31.5, 5, 1, k.trim);
    if (k.look.theme === 'magma') k.dline(28, -3, 28, 3, 1, ACCENT, FLAT, 1);
    if (k.premium) k.gem(...k.d(28, 0), 2);
    if (k.broken) { k.dshade(26, -5, 29, 1, -2); const [x, y] = k.d(32, 4); k.erase(Math.round(x), Math.round(y)); }
  },
  club: k => {
    k.dpoly([[1, -1.2], [10, -1.6], [31, -4], [34, -1], [33, 3], [10, 1.6], [1, 1.2]], k.worn ? WOOD : GRIP);
    k.dshade(6, -.8, 30, -2.6, 1);
    const spikes: Pt[] = [[20, -3.2], [25, -4], [29, -4.5], [23, 2.8], [28, 3.4], [32, 3]];
    for (const [u, v] of spikes) k.dline(u, v, u + (v < 0 ? -1 : 1) * .6, v + (v < 0 ? -1.8 : 1.8), 1, METAL);
    k.dline(4, -1.5, 4, 1.5, 2, CLOTH);
  },
  pike: k => {
    shaft(k, -1, 29);
    k.dpoly([[28, -1.6], [32, -1.8], [37, 0], [32, 1.8], [28, 1.6]], METAL);
    k.dpoly([[29, 1.5], [31, 4.5], [32, 4], [31, 1.5]], METAL);
    k.dshade(29, -1, 35, -.4, 1);
    k.dline(27.5, -2, 27.5, 2, 2, k.trim);
    if (k.premium) k.gem(...k.d(27.5, -.5), 2);
  },
  spear: k => {
    shaft(k, -1, 28);
    k.dpoly([[27, -1], [30, -3], [37, 0], [30, 3], [27, 1]], METAL);
    k.dshade(29, -2, 35, -.5, 1);
    k.dline(26.5, -1.6, 26.5, 1.6, 2, k.trim);
  },
  lance: k => {
    k.dpoly([[11, -2.6], [36, -.4], [36, .4], [11, 2.6]], METAL);
    k.dshade(12, -1.8, 34, -.4, 1);
    for (let u = 15; u < 34; u += 5) k.dshade(u, -2.4, u + 2, 2.4, k.fine ? 1 : -1);
    const [x, y] = k.d(10, 0);
    k.ellipse(x, y, 5, 5, k.trim);
    k.sphere(x, y, 5);
    shaft(k, 1, 9);
    if (k.premium) { k.gem(x - 1, y - 1, 2); k.dline(14, -2, 33, -.4, 1, GOLD, FLAT, 1); }
  },
  anchor: k => {
    shaft(k, 4, 31, METAL, 2);
    const [rx, ry] = k.d(33, 0);
    k.ring(rx, ry, 2.6, 2.6, 1.2, METAL);
    k.dline(27, -5, 27, 5, 2, METAL);
    for (const v of [-5, 5]) k.ddisc(27, v, 1.1, k.trim);
    const arc: Pt[] = [];
    for (let i = 0; i <= 12; i++) { const t = -1 + i / 6; arc.push([3 + 5 * t * t, t * 9]); }
    for (let i = 1; i < arc.length; i++) k.dline(arc[i - 1][0], arc[i - 1][1], arc[i][0], arc[i][1], 2, METAL);
    for (const s of [-1, 1]) k.dpoly([[8, s * 9], [11, s * 10.5], [7.5, s * 11.5]], METAL);
    if (k.premium) k.dline(6, 0, 30, 0, 1, GOLD, FLAT, 1);
  },
  wand: k => {
    k.dline(5, 0, 23, 0, 2, k.worn ? WOOD : GRIP);
    k.dshade(6, -.6, 22, -.6, 1);
    k.ddisc(5, 0, 1.4, k.trim);
    if (k.broken) { k.dline(23, 0, 25, -1.6, 1, WOOD); k.dshade(15, 0, 16, 0, -2); k.set(...k.d(26, -1), ACCENT, FLAT); }
    else { const [x, y] = k.d(25.5, 0); k.ellipse(x, y, 2.2, 2.2, ACCENT, FLAT); k.set(x - 1, y - 1, ACCENT, FLAT, 2); }
    k.dline(21, -1.4, 21, 1.4, 1, k.trim);
  },
  rod: k => {
    shaft(k, 2, 26, k.worn ? WOOD : GRIP);
    const [x, y] = k.d(29, 0);
    if (k.look.theme === 'brass') {
      k.ring(x, y, 3.6, 3.6, 1.4, GOLD);
      k.ellipse(x, y, 2.3, 2.3, GLASS, FLAT);
      k.set(x - 1, y - 1, GLASS, FLAT, 2);
    } else {
      k.ellipse(x, y, k.broken ? 2.4 : 3, k.broken ? 2.4 : 3, ACCENT, k.broken ? 0 : FLAT);
      if (!k.broken) { k.sphere(x, y, 3); k.set(x - 1, y - 1, ACCENT, FLAT, 2); }
      if (k.look.theme === 'fur') for (const [dx, dy] of [[-3, -2], [2, -3]]) k.line(x, y, x + dx, y + dy, 1, WHITE);
    }
    k.dline(25.5, -2, 25.5, 2, 2, k.trim);
  },
  staff: k => {
    shaft(k, -1, 28, k.worn ? WOOD : GRIP);
    staffHead(k, 30, k.tier >= 2 ? 3.2 : 2.6, !k.broken);
    if (k.broken) k.dline(26, 0, 29, 2.4, 1, WOOD);
    if (k.premium) k.dline(24, -1.6, 24, 1.6, 2, GOLD);
  },
  scepter: k => {
    shaft(k, 3, 25, k.fine ? GOLD : METAL);
    const [x, y] = k.d(28.5, 0);
    k.ellipse(x, y, 4, 4, k.trim);
    k.sphere(x, y, 4);
    for (let i = 0; i < 5; i++) { const a = -Math.PI * .75 + i * Math.PI * .25 - Math.PI / 4; k.line(x, y, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 1, k.trim); }
    k.gem(x - 1, y - 1, 2);
    k.ddisc(3, 0, 1.4, k.trim);
  },
  crozier: k => {
    shaft(k, -1, 26, k.fine ? METAL : GRIP);
    const [cx, cy] = k.d(29, -2.5);
    for (let i = 0; i < 18; i++) {
      const a = Math.PI * .25 - i * .33, r = 4.5 - i * .17;
      k.rect(Math.round(cx + Math.cos(a) * r), Math.round(cy - Math.sin(a) * r), 2, 2, k.trim);
    }
    k.gem(cx - .5, cy - .5, 2, ACCENT);
    if (k.premium) k.dline(22, -1.6, 22, 1.6, 2, GOLD);
  },
  catalyst: k => {
    k.ring(16, 16, 12, 5, 1.2, k.trim);
    k.poly([[16, 4], [21, 13], [16, 28], [11, 13]], ACCENT);
    k.shadeLine(16, 5, 16, 26, 1);
    k.shadeLine(17, 14, 20, 14, -1);
    k.ellipse(16, 16, 11, 4, -1);
    for (let x = 4; x <= 28; x++) {
      const dy = Math.sqrt(Math.max(0, 1 - ((x + .5 - 16) / 12) ** 2)) * 5;
      if (x < 12 || x > 20) { k.set(x, Math.floor(16 + dy - .5), k.trim); }
    }
    if (k.premium) for (const [x, y] of [[5, 10], [27, 21], [24, 6]]) k.gem(x, y, 1);
  },
  siphon: k => {
    shaft(k, 1, 20, METAL);
    const [x, y] = k.d(25, 0);
    k.ellipse(x, y, 5, 5, GLASS);
    k.ellipse(x + .5, y + 1, 3.6, 3, LIQUID, FLAT);
    k.set(x - 2, y - 2, GLASS, FLAT, 2);
    k.dline(29, 0, 34, 0, 2, METAL);
    k.dline(20, -2.4, 20, 2.4, 2, k.trim);
  },
  axis: k => {
    shaft(k, -1, 28, k.fine ? METAL : GRIP);
    const [x, y] = k.d(30.5, 0);
    k.ring(x, y, 7, 3, 1, GOLD);
    k.ellipse(x, y, 2.6, 2.6, ACCENT, FLAT);
    k.set(x - 1, y - 1, ACCENT, FLAT, 2);
    k.set(x + 6, y - 2, WHITE, FLAT); k.set(x - 6, y + 2, ACCENT, FLAT, 1);
    k.ellipse(x - 6.5, y + 1.5, 1.4, 1.4, METAL);
  },
  shortbow: k => bowDraw(k, 10, 6, 2),
  bow: k => bowDraw(k, 12, 7, 2),
  longbow: k => bowDraw(k, 13.5, 5.5, 2),
  greatbow: k => bowDraw(k, 13, 8, 3),
  recurve: k => bowDraw(k, 12, 6, 2, true),
  crossbow: k => {
    k.dline(2, 0, 26, 0, 3, GRIP);
    k.dline(22, -10, 22, 10, 2, METAL);
    k.dline(22, -10, 14, 0, 1, PAPER, FLAT | NO_OUTLINE);
    k.dline(22, 10, 14, 0, 1, PAPER, FLAT | NO_OUTLINE);
  },
};

// ---------------------------------------------------------------------------------------------
// Helmets (front view)

function helmDome(k: Icon, m: number): void {
  k.ellipse(16, 17, 11, 11, m);
  k.rect(5, 17, 22, 7, m);
  k.sphere(16, 15, 10);
}

const HELMETS: Record<string, Drawer> = {
  bandana: k => {
    k.poly([[4, 12], [16, 10], [28, 12], [28, 18], [16, 16], [4, 18]], CLOTH);
    k.shadeLine(5, 13, 27, 13, 1);
    // Knot with two tails.
    k.ellipse(26, 16, 2.6, 2.6, CLOTH);
    const fr = k.broken ? 3 : 0;
    k.poly([[25, 17], [30, 25 - fr], [27, 26 - fr], [24, 19]], CLOTH);
    k.poly([[26, 17], [31, 21], [29, 23], [25, 19]], CLOTH);
    if (k.worn) { for (let x = 6; x < 24; x += 4 + k.ri(3)) k.erase(x, 17 + k.ri(2)); }
    if (k.broken) { k.erase(10 + k.ri(8), 14); k.erase(28, 25 - fr); }
    if (k.look.theme === 'crystal') k.gem(15, 12, 3);
    else if (k.look.theme === 'maple') { k.poly([[14, 11], [16, 13], [18, 11], [17, 15], [15, 15]], ACCENT, FLAT); }
    else k.shadeLine(8, 15, 20, 14, -1);
  },
  cap: k => {
    k.ellipse(16, 18, 10, 10, CLOTH);
    k.rect(0, 18, 32, 14, -1);
    for (let y = 18; y < 32; y++) for (let x = 0; x < 32; x++) k.erase(x, y);
    k.sphere(16, 15, 9);
    const fur = k.look.theme === 'frost' || k.look.theme === 'fur';
    if (fur) { k.rect(5, 17, 22, 5, WHITE); for (let x = 6; x < 26; x += 2) k.shade(x, 21, -1); }
    else { k.poly([[6, 17], [26, 17], [30, 21], [22, 22], [6, 20]], k.look.theme === 'slime' ? ACCENT : TRIM); }
    k.ellipse(16, 8, 1.5, 1.5, k.trim);
    k.shadeLine(16, 9, 16, 16, -1);
    if (k.look.theme === 'slime') { k.ellipse(11, 13, 1.6, 2.2, ACCENT, FLAT, 1); k.ellipse(21, 12, 1.2, 1.8, ACCENT, FLAT, 1); }
    if (k.worn) { k.erase(8 + k.ri(4), 11 + k.ri(3)); k.shadeLine(18, 10, 21, 15, -2); }
  },
  hat: k => {
    if (k.look.theme === 'bamboo') {
      k.poly([[16, 5], [30, 21], [16, 24], [2, 21]], CLOTH);
      for (let i = -3; i <= 3; i++) k.shadeLine(16, 6, 16 + i * 4, 22, i % 2 ? -1 : 1);
      k.rect(13, 13, 6, 2, TRIM);
      k.line(9, 22, 14, 29, 1, PAPER, NO_OUTLINE);
      k.line(23, 22, 18, 29, 1, PAPER, NO_OUTLINE);
      if (k.worn) { k.erase(5, 20); k.erase(6, 20); k.erase(25, 21); k.shadeLine(20, 11, 23, 18, -2); }
      return;
    }
    k.ellipse(16, 20, 15, 5, CLOTH);
    k.ellipse(16, 13, 8, 8, CLOTH);
    k.rect(8, 13, 16, 7, CLOTH);
    k.rect(8, 16, 16, 3, k.trim);
    k.sphere(16, 12, 8);
  },
  wizardhat: k => {
    k.ellipse(16, 23, 14, 5, CLOTH);
    k.poly([[8, 22], [14, 10], [19, 3], [26, 2], [21, 7], [24, 22]], CLOTH);
    k.shadeLine(15, 10, 20, 4, 1);
    k.rect(8, 19, 16, 3, k.trim);
    if (k.look.theme === 'storm') { k.ellipse(10, 9, 3, 2, WHITE); k.ellipse(13, 8, 2.4, 2, WHITE); }
    if (k.fine || k.look.theme === 'storm') { k.set(13, 15, ACCENT, FLAT, 2); k.set(19, 13, ACCENT, FLAT, 1); }
    if (k.premium) k.gem(15, 19, 2);
    if (k.worn) { k.erase(24, 3); k.shadeLine(20, 12, 22, 20, -2); }
  },
  hood: k => {
    k.poly([[16, 3], [25, 7], [28, 17], [27, 28], [5, 28], [4, 17], [7, 7]], CLOTH);
    k.ellipse(16, 18, 7, 8, DARK, FLAT);
    k.rect(9, 24, 14, 4, CLOTH);
    k.shadeLine(9, 6, 5, 18, 1);
    k.shadeLine(23, 9, 26, 26, -1);
    k.ring(16, 18, 8, 9, 1.2, k.look.theme === 'frost' || k.look.theme === 'fur' ? WHITE : TRIM);
    if (k.look.theme === 'star') { k.set(12, 8, ACCENT, FLAT, 2); k.set(20, 6, ACCENT, FLAT, 1); k.set(24, 12, ACCENT, FLAT, 1); }
    if (k.look.theme === 'spore') { k.ellipse(16, 6, 8, 4, ACCENT); k.set(12, 5, WHITE, FLAT); k.set(19, 4, WHITE, FLAT); k.set(16, 7, WHITE, FLAT); }
    if (k.look.theme === 'tide') { k.poly([[4, 13], [0, 8], [6, 9]], WHITE); k.poly([[28, 13], [32, 8], [26, 9]], WHITE); }
    if (k.look.theme === 'obsidian') { k.poly([[9, 4], [11, 0], [13, 4], [16, 0], [19, 4], [21, 0], [23, 4]], GOLD); }
    if (k.look.archetype === 'hood' && k.look.tier >= 4) { k.line(9, 6, 5, 0, 1, GOLD); k.line(23, 6, 27, 0, 1, GOLD); k.line(6, 3, 4, 3, 1, GOLD); k.line(26, 3, 28, 3, 1, GOLD); }
    k.set(14, 18, ACCENT, FLAT, 1); k.set(18, 18, ACCENT, FLAT, 1);
    if (k.worn) { k.erase(6 + k.ri(3), 27); k.erase(20 + k.ri(4), 27); k.erase(22, 10); }
  },
  coif: k => {
    k.poly([[16, 3], [25, 7], [28, 17], [27, 29], [5, 29], [4, 17], [7, 7]], METAL);
    for (let y = 4; y < 29; y++) for (let x = (y % 2); x < 32; x += 2) k.shade(x, y, -1);
    k.ellipse(16, 17, 6.5, 7, SKIN, FLAT);
    k.ellipse(16, 14, 6, 3, DARK, FLAT);
    k.set(13, 14, ACCENT, FLAT, 1); k.set(19, 14, ACCENT, FLAT, 1);
    k.ellipse(16, 5, 6, 2.5, k.trim);
    for (const x of [8, 24]) { k.ellipse(x, 10, 2.5, 3, ACCENT); k.set(x - 1, 9, ACCENT, FLAT, 2); }
  },
  helm: k => {
    helmDome(k, METAL);
    k.rect(7, 18, 18, 3, DARK, FLAT);
    k.rect(14, 18, 4, 9, METAL);
    k.rect(5, 15, 22, 2, k.trim);
    k.shadeLine(9, 9, 13, 6, 2);
    if (k.fine) for (let x = 7; x < 26; x += 3) k.rivet(x, 16);
    if (k.tier >= 1 && !k.premium) { k.poly([[14, 6], [16, 0], [19, 1], [18, 6]], k.look.theme === 'magma' ? ACCENT : CLOTH); }
    if (k.premium) { k.poly([[5, 12], [0, 4], [3, 12]], GOLD); k.poly([[27, 12], [32, 4], [29, 12]], GOLD); k.gem(15, 9, 2); }
    if (k.look.theme === 'storm') { k.poly([[5, 14], [0, 8], [1, 15]], WHITE); k.poly([[27, 14], [32, 8], [31, 15]], WHITE); }
    if (k.broken) { k.shadeLine(20, 7, 23, 12, -2); k.erase(26, 22); k.erase(26, 23); k.erase(5, 23); }
  },
  visor: k => {
    if (k.look.theme === 'plasma') {
      helmDome(k, METAL);
      k.poly([[7, 12], [25, 12], [24, 21], [8, 21]], ACCENT, FLAT);
      k.shadeLine(9, 13, 13, 13, 2);
      k.shadeLine(8, 20, 24, 20, -1);
      k.rect(5, 23, 22, 2, GOLD);
      for (const x of [4, 27]) k.rect(x, 14, 2, 6, ACCENT, FLAT, 1);
      return;
    }
    helmDome(k, METAL);
    k.poly([[6, 14], [26, 14], [27, 24], [5, 24]], METAL);
    k.rect(8, 16, 16, 2, DARK, FLAT);
    for (let x = 10; x < 23; x += 3) k.set(x, 21, DARK, FLAT);
    k.line(16, 4, 16, 14, 1, k.trim);
    k.shadeLine(7, 15, 25, 15, 1);
    if (k.look.theme === 'magma') { k.rect(9, 16, 14, 2, ACCENT, FLAT, 1); }
    if (k.look.theme === 'brass') { k.rect(8, 16, 16, 2, ACCENT, FLAT, 1); for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; k.set(16 + Math.cos(a) * 14, 12 + Math.sin(a) * 10, GOLD, FLAT, 1); } }
    if (k.fine) for (const x of [7, 25]) k.rivet(x, 20);
    if (k.worn) { k.shadeLine(18, 6, 21, 11, -2); k.erase(27, 23); }
  },
  crown: k => {
    const pts = k.broken ? 3 : 5;
    k.rect(6, 18, 20, 7, k.tier >= 2 ? GOLD : k.look.theme === 'magma' ? METAL : GOLD);
    for (let i = 0; i < pts; i++) {
      const x = 6 + (i + .5) * 20 / pts;
      const h = i === Math.floor(pts / 2) ? 12 : 8;
      k.poly([[x - 2.6, 19], [x, 19 - h], [x + 2.6, 19]], GOLD);
      k.set(x, 19 - h, ACCENT, FLAT, 1);
    }
    k.shadeLine(6, 19, 26, 19, 1);
    k.rect(6, 23, 20, 2, CLOTH);
    k.gem(15, 20, 2);
    if (k.look.theme === 'magma') for (const x of [9, 22]) { k.set(x, 21, ACCENT, FLAT, 1); k.set(x, 15, ACCENT, FLAT | NO_OUTLINE, 2); }
    if (k.worn) { k.shadeLine(20, 18, 22, 24, -2); }
  },
  circlet: k => {
    k.ring(16, 18, 13, 6, 2, k.premium ? GOLD : METAL);
    for (let x = 0; x < 32; x++) for (let y = 10; y < 18; y++) if (k.at(x, y) >= 0 && x > 6 && x < 26) k.erase(x, y);
    k.poly([[16, 14], [19, 19], [16, 24], [13, 19]], k.premium ? GOLD : METAL);
    k.gem(15, 18, 2);
    if (k.look.theme === 'frost') { k.poly([[11, 22], [13, 15], [14, 22]], WHITE); k.poly([[18, 22], [19, 15], [21, 22]], WHITE); }
    if (k.premium) { k.poly([[3, 18], [1, 10], [6, 16]], GOLD); k.poly([[29, 18], [31, 10], [26, 16]], GOLD); k.set(16, 11, ACCENT, FLAT | NO_OUTLINE, 2); for (const x of [8, 24]) k.gem(x, 22, 1); }
  },
  halo: k => {
    k.ring(16, 8, 11, 4, 1.6, GOLD, FLAT);
    k.shadeLine(6, 7, 26, 7, 1);
    k.ring(16, 22, 12, 5, 2, METAL);
    for (let x = 6; x < 26; x++) for (let y = 16; y < 22; y++) if (k.at(x, y) >= 0) k.erase(x, y);
    for (const x of [10, 22]) { k.ring(x, 22, 3.4, 3.4, 1.2, GOLD); k.ellipse(x, 22, 2.2, 2.2, GLASS, FLAT); k.set(x - 1, 21, GLASS, FLAT, 2); }
    k.line(13, 22, 19, 22, 1, GOLD);
  },
  divingbell: k => {
    k.ellipse(16, 15, 12, 12, METAL);
    k.sphere(16, 14, 12);
    k.rect(5, 25, 22, 4, k.trim);
    k.ellipse(16, 15, 6, 6, k.trim);
    k.ellipse(16, 15, 4.6, 4.6, GLASS, FLAT);
    k.set(14, 13, GLASS, FLAT, 2); k.set(15, 13, GLASS, FLAT, 2);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.rivet(16 + Math.cos(a) * 5.6, 15 + Math.sin(a) * 5.6); }
    for (const x of [6, 26]) { k.ellipse(x, 17, 2, 2, k.trim); k.ellipse(x, 17, 1.2, 1.2, GLASS, FLAT); }
    k.rect(14, 2, 4, 2, k.trim);
  },
  sight: k => {
    k.ring(16, 18, 13, 6, 2, CLOTH);
    for (let x = 6; x < 26; x++) for (let y = 11; y < 18; y++) if (k.at(x, y) >= 0) k.erase(x, y);
    k.line(20, 20, 22, 12, 2, GOLD);
    k.ring(22, 10, 5, 5, 1.6, GOLD);
    k.ellipse(22, 10, 3.6, 3.6, ACCENT, FLAT);
    k.set(21, 8, ACCENT, FLAT, 2);
    k.poly([[17, 7], [22, 3], [19, 8]], GOLD);
    k.ellipse(10, 21, 2, 2, ACCENT);
  },
};

// ---------------------------------------------------------------------------------------------
// Body armor (front view)

function torso(k: Icon, m: number, hem: number, sleeves: number): void {
  // Shoulders, sleeves and body.
  k.poly([[10, 5], [22, 5], [27, 8], [27 + sleeves * .2, 9 + sleeves], [23, 10 + sleeves * .6], [23, hem], [9, hem], [9, 10 + sleeves * .6], [5 - sleeves * .2, 9 + sleeves], [5, 8]], m);
  k.shadeLine(10, 6, 6, 9, 1);
  k.shadeLine(22, 11, 22, hem - 1, -1);
}

function neckline(k: Icon, m = DARK): void { k.poly([[13, 5], [19, 5], [16, 10]], m, FLAT); }

function belt(k: Icon, y: number, m = GRIP): void {
  k.rect(9, y, 14, 2, m);
  k.rect(15, y, 3, 2, k.premium ? GOLD : k.worn ? WOOD : METAL);
}

function wearHoles(k: Icon, m: number, n: number): void {
  for (let i = 0, tries = 0; i < n && tries < 60; tries++) {
    const x = 6 + k.ri(20), y = 8 + k.ri(18);
    if (k.at(x, y) !== m || k.at(x - 1, y) < 0 || k.at(x + 1, y) < 0 || k.at(x, y - 1) < 0 || k.at(x, y + 1) < 0) continue;
    k.erase(x, y);
    if (k.rnd() < .5) k.erase(x + 1, y);
    i++;
  }
}

function raggedHem(k: Icon, y: number, x0 = 6, x1 = 26): void {
  for (let x = x0; x <= x1; x++) {
    const cut = (x * 7 + k.look.seed) % 4;
    for (let yy = y - cut; yy <= y + 2; yy++) k.erase(x, yy);
  }
}

function patch(k: Icon, x: number, y: number): void {
  k.rect(x, y, 4, 3, mixedPatch(k));
  k.set(x, y, mixedPatch(k), FLAT, -1); k.set(x + 3, y + 2, mixedPatch(k), FLAT, -1);
}
function mixedPatch(k: Icon): number { return k.look.classReq === 'Mage' ? WOOD : TRIM; }

function plateTrim(k: Icon, hem: number): void {
  if (k.fine) for (let y = 12; y < hem - 2; y += 4) { k.rivet(10, y); k.rivet(22, y); }
  if (k.premium) { k.line(16, 9, 16, hem - 3, 1, GOLD, FLAT, 1); k.gem(15, 12, 2); }
}

function pauldrons(k: Icon, m: number): void {
  for (const x of [6, 26]) { k.ellipse(x, 9, 5, 4.4, m); k.sphere(x, 8, 4.4); }
  if (k.premium) for (const x of [6, 26]) k.ring(x, 9, 5, 4.4, 1, GOLD);
  else if (k.fine) for (const x of [4, 8, 24, 28]) k.rivet(x, 10);
}

const ARMOR: Record<string, Drawer> = {
  rags: k => {
    torso(k, CLOTH, 28, 4);
    neckline(k);
    k.line(9, 19, 23, 21, 1, WOOD);
    raggedHem(k, 26);
    raggedHem(k, 12, 2, 7); raggedHem(k, 12, 25, 30);
    wearHoles(k, CLOTH, 4);
    patch(k, 11 + k.ri(6), 13 + k.ri(4));
    for (let i = 0; i < 6; i++) k.shade(9 + k.ri(14), 8 + k.ri(16), -1);
  },
  tunic: k => {
    torso(k, CLOTH, 27, 5);
    neckline(k);
    k.line(13, 5, 16, 10, 1, TRIM); k.line(19, 5, 16, 10, 1, TRIM);
    belt(k, 19);
    k.rect(9, 26, 14, 1, TRIM);
    if (k.worn) { wearHoles(k, CLOTH, 1); k.shadeLine(11, 22, 13, 25, -1); }
    if (k.look.theme === 'cloth' && k.look.classReq === 'Warrior') for (let y = 11; y < 18; y += 3) for (let x = 11; x < 22; x += 4) k.rivet(x, y);
    plateTrim(k, 26);
  },
  vest: k => {
    torso(k, CLOTH, 27, 0);
    k.poly([[14, 5], [18, 5], [17, 27], [15, 27]], DARK, FLAT);
    for (let y = 9; y < 25; y += 3) { k.set(14, y, TRIM, FLAT, 1); k.set(18, y, TRIM, FLAT, 1); }
    if (k.look.theme === 'leather') for (let y = 9; y < 26; y += 3) for (const x of [11, 20]) k.rivet(x, y);
    if (k.look.theme === 'bone') for (let y = 10; y < 22; y += 3) { k.line(10, y, 13, y + 1, 1, WHITE); k.line(19, y + 1, 22, y, 1, WHITE); }
    belt(k, 21);
    if (k.worn) wearHoles(k, CLOTH, 1);
  },
  robe: k => {
    k.poly([[10, 4], [22, 4], [27, 8], [30, 18], [25, 19], [24, 13], [27, 30], [5, 30], [8, 13], [7, 19], [2, 18], [5, 8]], CLOTH);
    k.shadeLine(9, 5, 4, 16, 1);
    k.shadeLine(23, 14, 26, 29, -1);
    neckline(k);
    k.line(16, 10, 16, 30, 2, k.trim);
    k.rect(9, 17, 14, 2, k.premium ? GOLD : TRIM);
    k.rect(5, 29, 22, 1, k.trim);
    if (k.look.theme === 'star' || k.look.theme === 'plasma') for (const [x, y] of [[11, 23], [21, 21], [12, 12], [24, 27], [8, 27]]) k.set(x, y, ACCENT, FLAT, 2);
    if (k.look.theme === 'magma') for (let x = 6; x < 27; x += 3) k.poly([[x, 30], [x + 1.5, 25 + (x % 2) * 2], [x + 3, 30]], ACCENT, FLAT);
    if (k.look.theme === 'tide') for (let x = 6; x < 26; x += 4) k.line(x, 27, x + 2, 26, 1, ACCENT, FLAT, 1);
    if (k.premium) { k.gem(15, 13, 2); k.line(5, 28, 27, 28, 1, GOLD, FLAT, 1); }
    if (k.worn) { raggedHem(k, 29, 5, 27); wearHoles(k, CLOTH, k.broken ? 2 : 1); }
  },
  mantle: k => {
    k.poly([[9, 8], [23, 8], [25, 30], [7, 30]], CLOTH);
    k.shadeLine(22, 10, 24, 29, -1);
    k.ellipse(16, 10, 13, 7, CLOTH);
    k.shadeLine(5, 8, 12, 4, 1);
    k.ring(16, 10, 13, 7, 1.2, k.trim);
    neckline(k);
    k.gem(15, 9, 2);
    k.line(16, 17, 16, 30, 1, k.trim);
    if (k.look.theme === 'star') for (const [x, y] of [[8, 9], [24, 11], [12, 14]]) k.set(x, y, ACCENT, FLAT, 2);
    if (k.look.theme === 'storm') { k.ellipse(6, 13, 3, 2, WHITE); k.ellipse(26, 13, 3, 2, WHITE); }
    if (k.look.theme === 'tide') for (let x = 6; x < 27; x += 3) k.set(x, 16, ACCENT, FLAT, 1);
    if (k.worn) raggedHem(k, 29, 7, 25);
  },
  cloak: k => {
    k.poly([[16, 2], [23, 6], [29, 30], [3, 30], [9, 6]], CLOTH);
    k.ellipse(16, 9, 5, 6, DARK, FLAT);
    k.shadeLine(9, 7, 4, 28, 1);
    for (let x = 6; x < 28; x += 5) k.shadeLine(x + 3, 14, x + 2, 29, -1);
    k.gem(15, 15, 2, k.premium ? ACCENT : TRIM);
    if (k.look.theme === 'shadow') { k.poly([[3, 30], [0, 22], [6, 26]], CLOTH); k.poly([[29, 30], [32, 22], [26, 26]], CLOTH); }
    if (k.worn) raggedHem(k, 29, 4, 28);
  },
  cape: k => {
    k.rect(7, 4, 18, 3, k.trim);
    k.poly([[7, 6], [25, 6], [29, 28], [24, 30], [20, 28], [16, 30], [12, 28], [8, 30], [3, 28]], CLOTH);
    k.shadeLine(8, 8, 4, 27, 1);
    for (const x of [12, 17, 22]) k.shadeLine(x, 9, x + 1, 27, -1);
    for (const x of [8, 24]) k.ellipse(x, 5, 2, 2, k.premium ? GOLD : METAL);
    if (k.worn) { raggedHem(k, 28, 4, 28); wearHoles(k, CLOTH, 1); }
  },
  coat: k => {
    torso(k, CLOTH, 30, 6);
    for (let y = 22; y <= 30; y++) k.erase(16, y);
    k.poly([[13, 5], [16, 14], [19, 5]], DARK, FLAT);
    k.poly([[12, 5], [15, 14], [13, 15], [10, 7]], k.trim);
    k.poly([[20, 5], [17, 14], [19, 15], [22, 7]], k.trim);
    for (let y = 15; y < 22; y += 3) k.rivet(18, y);
    if (k.look.seed % 3 === 1) k.line(10, 8, 22, 22, 1, k.trim, FLAT);
    else if (k.look.seed % 3 === 2) for (let y = 15; y < 22; y += 3) k.rivet(14, y);
    belt(k, 20);
    if (k.look.theme === 'frost') { k.rect(9, 28, 14, 2, WHITE); k.rect(3, 13, 4, 2, WHITE); k.rect(25, 13, 4, 2, WHITE); }
    if (k.look.theme === 'star') for (const [x, y] of [[11, 25], [21, 24], [24, 11]]) k.set(x, y, ACCENT, FLAT, 2);
    if (k.premium) k.line(9, 29, 23, 29, 1, GOLD, FLAT, 1);
    if (k.worn) wearHoles(k, CLOTH, 1);
  },
  jack: k => {
    torso(k, CLOTH, 27, 5);
    for (let i = -16; i < 32; i += 4) k.shadeLine(i, 6, i + 20, 26, -1);
    neckline(k);
    k.rect(15, 10, 2, 17, k.trim);
    belt(k, 22);
  },
  brigandine: k => {
    torso(k, CLOTH, 27, 3);
    k.rect(9, 8, 14, 17, METAL);
    for (let y = 10; y < 24; y += 3) for (let x = 10; x < 23; x += 3) k.rivet(x, y);
    neckline(k);
    if (k.look.theme === 'tide') for (const [x, y] of [[11, 12], [20, 17]]) { k.ellipse(x, y, 1.6, 1.6, ACCENT, FLAT); }
    belt(k, 24);
  },
  suit: k => {
    torso(k, METAL, 29, 7);
    k.ring(16, 6, 6, 3, 2, k.trim);
    k.rect(12, 11, 8, 6, DARK, FLAT);
    k.rect(13, 12, 2, 2, ACCENT, FLAT, 1); k.rect(17, 12, 2, 1, ACCENT, FLAT); k.rect(16, 15, 3, 1, ACCENT, FLAT, 1);
    for (const x of [5, 27]) k.rect(x - 1, 15, 2, 3, ACCENT, FLAT, 1);
    k.line(16, 18, 16, 29, 1, DARK, FLAT);
    belt(k, 21, k.trim);
    k.rivet(10, 24); k.rivet(22, 24);
  },
  mail: k => {
    torso(k, METAL, 27, 4);
    for (let y = 6; y < 27; y++) for (let x = (y % 2) + 6; x < 27; x += 2) k.shade(x, y, -1);
    neckline(k);
    k.rect(8, 26, 16, 1, k.trim);
    if (k.look.theme === 'bamboo') { for (let y = 9; y < 25; y += 4) k.rect(9, y, 14, 2, CLOTH); }
    if (k.look.theme === 'royal') { k.poly([[11, 8], [21, 8], [21, 18], [16, 22], [11, 18]], CLOTH); k.gem(15, 12, 2); }
    belt(k, 20);
    plateTrim(k, 26);
  },
  plate: k => {
    torso(k, METAL, 27, 3);
    k.poly([[9, 8], [23, 8], [23, 18], [16, 22], [9, 18]], METAL);
    k.shadeLine(16, 9, 16, 21, -1);
    k.shadeLine(10, 9, 14, 9, 2);
    k.line(9, 19, 16, 23, 1, k.trim); k.line(16, 23, 23, 19, 1, k.trim);
    for (let y = 24; y < 27; y += 2) k.shadeLine(9, y, 23, y, -1);
    pauldrons(k, METAL);
    neckline(k);
    if (k.look.theme === 'magma') { k.line(12, 12, 14, 17, 1, ACCENT, FLAT, 1); k.line(20, 11, 18, 16, 1, ACCENT, FLAT, 1); }
    if (k.look.theme === 'plasma') { k.rect(13, 12, 6, 2, ACCENT, FLAT, 1); k.set(6, 9, ACCENT, FLAT, 2); k.set(26, 9, ACCENT, FLAT, 2); }
    if (k.look.theme === 'royal' || k.look.theme === 'brass') { k.poly([[14, 11], [18, 11], [18, 15], [16, 17], [14, 15]], k.look.theme === 'brass' ? GOLD : CLOTH); }
    if (k.look.theme === 'frost') { k.poly([[3, 7], [5, 1], [7, 7]], WHITE); k.poly([[25, 7], [27, 1], [29, 7]], WHITE); }
    if (k.look.theme === 'storm') { k.poly([[2, 9], [0, 3], [6, 6]], WHITE); k.poly([[30, 9], [32, 3], [26, 6]], WHITE); }
    plateTrim(k, 26);
    if (k.worn) { k.shadeLine(19, 10, 21, 16, -2); k.erase(23, 26); k.erase(9, 25); }
  },
  shell: k => {
    torso(k, METAL, 27, 2);
    for (let y = 9; y < 26; y += 4) { k.shadeLine(9, y, 23, y, -1); k.shadeLine(9, y + 1, 23, y + 1, 1); }
    k.ellipse(16, 15, 6, 8, ACCENT);
    k.sphere(16, 14, 7);
    for (let i = -2; i <= 2; i++) k.shadeLine(16, 8, 16 + i * 3, 22, i ? -1 : 1);
    pauldrons(k, METAL);
    neckline(k);
  },
  cuirass: k => {
    torso(k, METAL, 26, 0);
    k.shadeLine(16, 8, 16, 18, -1);
    k.line(10, 13, 15, 14, 1, METAL, 0, -1); k.line(17, 14, 22, 13, 1, METAL, 0, -1);
    for (let y = 18; y < 25; y += 3) k.shadeLine(12, y, 20, y, -1);
    k.shadeLine(10, 8, 14, 8, 2);
    if (k.look.theme === 'tide') { k.ellipse(16, 11, 3, 3, ACCENT, FLAT); k.set(15, 10, ACCENT, FLAT, 2); }
    if (k.look.theme === 'brass') { k.ring(16, 12, 4, 4, 1, GOLD); k.line(16, 12, 18, 10, 1, GOLD, FLAT); }
    k.rect(7, 6, 3, 2, GRIP); k.rect(22, 6, 3, 2, GRIP);
    neckline(k);
    plateTrim(k, 25);
  },
};

// ---------------------------------------------------------------------------------------------
// Boots (side view, a pair)

interface BootSpec { top: number; toe: number; sole: number; cuff?: boolean; m?: number; curl?: boolean }

function oneBoot(k: Icon, x: number, y: number, s: BootSpec, back: boolean): void {
  const m = s.m ?? CLOTH;
  const t = back ? -1 : 0;
  const footY = y + 18;
  k.poly([[x, y + s.top], [x + 7, y + s.top], [x + 7, footY - 4], [x + 9 + s.toe, footY - 2], [x + 9 + s.toe, footY], [x, footY]], m, 0, t);
  if (s.curl) k.poly([[x + 8 + s.toe, footY - 3], [x + 12 + s.toe, footY - 6], [x + 10 + s.toe, footY]], m, 0, t);
  k.rect(x - .4, footY, 10 + s.toe, s.sole, s.sole > 1 ? GRIP : DARK, 0, t);
  if (s.cuff) k.rect(x - 1, y + s.top, 9, 3, k.trim, 0, t);
  k.shadeLine(x + 1, y + s.top + 3, x + 1, footY - 1, 1);
}

function pair(k: Icon, s: BootSpec, extra?: (x: number, y: number, back: boolean) => void): void {
  oneBoot(k, 13, 3, s, true);
  extra?.(13, 3, true);
  oneBoot(k, 5, 7, s, false);
  extra?.(5, 7, false);
}

const BOOTS: Record<string, Drawer> = {
  wraps: k => {
    const s: BootSpec = { top: 7, toe: 3, sole: 0 };
    pair(k, s, (x, y) => {
      const tilt = (k.look.seed % 3 - 1) * 2;
      for (let i = 0; i < 6; i++) k.shadeLine(x, y + 9 + i * 2, x + 7 + (i > 3 ? 4 : 0), y + 9 + i * 2 + tilt, -1);
      k.line(x + 7, y + 8, x + 10, y + 12, 1, CLOTH);
      // Each class ties its wraps differently: rope for Warriors, a ribbon for Mages, a leather sole for Archers.
      if (k.look.classReq === 'Warrior') k.rect(x - .5, y + 9, 8, 1, WOOD);
      else if (k.look.classReq === 'Mage') k.poly([[x + 6, y + 9], [x + 10, y + 7], [x + 9, y + 11]], TRIM);
      else if (k.look.classReq === 'Archer') k.rect(x, y + 17, 11, 1, GRIP);
      if (k.broken) { k.erase(x + 3, y + 13); k.set(x + 3, y + 14, SKIN, FLAT); k.set(x + 10, y + 17, SKIN, FLAT); }
    });
    raggedHem(k, 9, 4, 22);
  },
  sandals: k => pair(k, { top: 14, toe: 4, sole: 2 }, (x, y) => { k.line(x, y + 15, x + 9, y + 16, 1, TRIM); }),
  slippers: k => pair(k, { top: 11, toe: 4, sole: 1, curl: true }, (x, y) => {
    k.rect(x, y + 11, 8, 2, k.trim);
    if (k.look.theme === 'slime') k.ellipse(x + 4, y + 15, 2.4, 1.6, ACCENT, FLAT, 1);
    if (k.look.theme === 'plasma') k.rect(x + 2, y + 15, 8, 1, ACCENT, FLAT, 1);
    if (k.premium || k.look.theme === 'crystal') k.set(x + 12 + 4, y + 12, ACCENT, FLAT, 2);
  }),
  softshoes: k => pair(k, { top: 11, toe: 3, sole: 1 }, (x, y) => { k.line(x + 2, y + 13, x + 9, y + 14, 1, GOLD); k.rivet(x + 6, y + 13); }),
  boots: k => pair(k, { top: 4, toe: 3, sole: 2, cuff: true }, (x, y, back) => {
    if (k.look.theme === 'iron') { k.rect(x + 8, y + 15, 4, 3, METAL); k.rect(x + 1, y + 8, 5, 6, METAL); }
    else if (k.look.theme === 'leather') for (let yy = 8; yy < 15; yy += 2) k.line(x + 5, y + yy, x + 7, y + yy + 1, 1, PAPER, FLAT);
    const v = k.look.seed % 3;
    if (v === 1) { k.rect(x, y + 12, 7, 1, GRIP); k.set(x + 5, y + 12, METAL, FLAT, 1); }
    else if (v === 2) k.rect(x + 9, y + 15, 3, 3, METAL);
    if (k.look.theme === 'plasma') { k.rect(x + 1, y + 21, 9, 2, ACCENT, FLAT, back ? 0 : 1); k.rect(x + 2, y + 24, 7, 2, ACCENT, FLAT | NO_OUTLINE, 2); }
    if (k.look.theme === 'storm') k.poly([[x, y + 7], [x - 4, y + 3], [x, y + 10]], WHITE);
    if (k.look.theme === 'slime') k.ellipse(x + 4, y + 20, 4, 1.6, ACCENT, FLAT);
    if (k.fine) k.rivet(x + 6, y + 9);
    if (k.worn) k.shadeLine(x + 3, y + 10, x + 5, y + 14, -2);
  }),
  striders: k => pair(k, { top: 2, toe: 4, sole: 2 }, (x, y) => {
    for (const yy of [6, 11]) { k.rect(x, y + yy, 7, 1, GRIP); k.set(x + 5, y + yy, METAL, FLAT, 1); }
    if (k.look.theme === 'frost') k.rect(x - 1, y + 2, 9, 2, WHITE);
  }),
  treads: k => pair(k, { top: 5, toe: 4, sole: 3, cuff: true }, (x, y) => {
    for (let i = 0; i < 6; i++) k.shade(x + i * 2, y + 20, -2);
    if (k.look.theme === 'star') k.set(x + 3, y + 10, ACCENT, FLAT, 2);
    if (k.look.theme === 'royal') k.rect(x, y + 12, 7, 1, GOLD);
  }),
  sabatons: k => pair(k, { top: 6, toe: 4, sole: 1, m: METAL }, (x, y) => {
    for (let i = 0; i < 4; i++) k.shadeLine(x + 7 + i, y + 14 + i * .5, x + 7 + i, y + 18, -1);
    for (let yy = 9; yy < 15; yy += 3) k.shadeLine(x, y + yy, x + 7, y + yy, -1);
    if (k.fine) k.rivet(x + 3, y + 10);
  }),
  greaves: k => pair(k, { top: 2, toe: 3, sole: 1, m: METAL }, (x, y) => {
    k.ellipse(x + 4, y + 7, 3.4, 2.6, k.trim);
    k.shadeLine(x + 2, y + 3, x + 2, y + 16, 1);
    if (k.look.theme === 'obsidian') k.line(x + 4, y + 10, x + 5, y + 15, 1, ACCENT, FLAT, 1);
    if (k.look.theme === 'plasma') k.rect(x + 7, y + 10, 1, 6, ACCENT, FLAT, 1);
    if (k.look.theme === 'brass') k.ring(x + 4, y + 12, 2.2, 2.2, 1, GOLD);
  }),
  waders: k => pair(k, { top: 0, toe: 3, sole: 2 }, (x, y) => {
    k.line(x + 3, y, x + 3, y - 3, 1, GRIP);
    k.rect(x, y + 4, 7, 1, TRIM);
  }),
  soles: k => pair(k, { top: 12, toe: 4, sole: 3 }, (x, y) => { for (let i = 0; i < 5; i++) k.set(x + 1 + i * 2, y + 19, ACCENT, FLAT, 1); }),
  spurs: k => pair(k, { top: 4, toe: 3, sole: 2, cuff: true }, (x, y) => {
    k.line(x - 1, y + 17, x - 3, y + 17, 1, GOLD);
    k.ring(x - 4, y + 17, 2, 2, 1, GOLD);
  }),
  snowshoes: k => {
    k.ring(14, 25, 13, 4, 1.4, WOOD);
    for (let x = 3; x < 26; x += 3) k.line(x, 23, x + 2, 27, 1, PAPER, NO_OUTLINE);
    oneBoot(k, 7, 2, { top: 6, toe: 3, sole: 1, cuff: true }, false);
    k.rect(6, 8, 9, 3, WHITE);
  },
};

// ---------------------------------------------------------------------------------------------
// Accessories

function band(k: Icon, cx: number, cy: number, rx: number, ry: number, th: number, m = METAL): void {
  k.ring(cx, cy, rx, ry, th, m);
  k.sphere(cx, cy, rx);
  if (k.broken) { k.erase(Math.round(cx + rx * .7), Math.round(cy + ry * .55)); }
}

function setting(k: Icon, x: number, y: number, size: number): void {
  k.ellipse(x, y, size / 2 + 1.3, size / 2 + 1.1, k.trim);
  if (k.broken) { k.ellipse(x, y, size / 2, size / 2, DARK, FLAT); return; }
  k.gem(x - size / 2, y - size / 2, size);
}

const ACCESSORIES: Record<string, Drawer> = {
  ring: k => { band(k, 16, 20, 9, 8, 2.6); setting(k, 16, 11, k.tier >= 2 ? 3 : 2); },
  signet: k => {
    band(k, 16, 20, 9, 8, 2.8);
    k.rect(11, 7, 10, 7, k.trim);
    k.rect(13, 9, 6, 3, DARK, FLAT);
    k.set(15, 10, ACCENT, FLAT, 1); k.set(16, 10, ACCENT, FLAT, 1);
    if (k.look.theme === 'magma') k.set(16, 9, ACCENT, FLAT, 2);
  },
  band: k => {
    band(k, 16, 17, 10, 8, 3.6);
    // Seed picks the engraving so similar bands still read apart.
    const v = k.look.seed % 3;
    if (v === 1) { setting(k, 16, 9, 2); for (let x = 9; x < 24; x += 4) k.set(x, 23, ACCENT, FLAT, 1); }
    else if (v === 2) for (let x = 7; x < 26; x += 2) { k.shade(x, 22 + (x % 4 ? 1 : 0), -2); k.shade(x, 11 + (x % 4 ? 0 : 1), -2); }
    k.shadeLine(8, 13, 24, 13, -1);
    if (k.look.theme === 'holy') { k.line(14, 22, 18, 22, 1, GOLD, FLAT, 1); k.line(16, 21, 16, 24, 1, GOLD, FLAT, 1); }
    if (k.look.theme === 'storm') { k.line(9, 21, 12, 23, 1, ACCENT, FLAT, 1); k.line(12, 23, 15, 22, 1, ACCENT, FLAT, 1); }
    if (k.look.theme === 'plasma') for (let x = 9; x < 24; x += 3) k.set(x, 23, ACCENT, FLAT, 2);
    if (k.look.theme === 'copper') k.shadeLine(9, 22, 22, 22, -2);
    if (k.premium) k.gem(15, 7, 2);
  },
  loop: k => {
    band(k, 14, 17, 8, 8, 2.2, METAL);
    band(k, 19, 17, 8, 8, 2.2, k.trim);
    if (k.look.theme === 'tide') k.line(4, 26, 10, 21, 1, PAPER, NO_OUTLINE);
    if (k.premium) k.gem(15, 7, 2);
  },
  earring: k => {
    k.ring(12, 8, 4, 4, 1.4, METAL);
    for (let y = 0; y < 8; y++) for (let x = 12; x < 17; x++) k.erase(x, y);
    k.line(16, 10, 16, 15, 1, METAL);
    k.poly([[16, 15], [20, 20], [16, 27], [12, 20]], ACCENT, FLAT);
    k.set(15, 18, ACCENT, FLAT, 2);
    k.shadeLine(17, 21, 17, 25, -1);
  },
  pendant: k => {
    for (let i = 0; i < 9; i++) { k.set(5 + i * 1.3, 3 + i * 1.6, METAL, NO_OUTLINE); k.set(27 - i * 1.3, 3 + i * 1.6, METAL, NO_OUTLINE); }
    k.ellipse(16, 21, 6, 7, k.trim);
    if (k.look.theme === 'holy') { k.ellipse(16, 21, 4, 5, GLASS, FLAT); k.set(16, 22, FOOD, FLAT); k.set(15, 20, GLASS, FLAT, 2); }
    else if (k.look.theme === 'frost') k.poly([[16, 14], [19, 21], [16, 28], [13, 21]], WHITE);
    else { k.ellipse(16, 21, 4, 5, ACCENT, FLAT); k.set(14, 19, ACCENT, FLAT, 2); }
    if (k.look.theme === 'magma') k.poly([[12, 16], [9, 13], [13, 14]], k.trim);
  },
  amulet: k => { ACCESSORIES.pendant(k); k.ring(16, 21, 8, 9, 1.4, GOLD); },
  charm: k => {
    k.line(16, 2, 16, 10, 1, PAPER, NO_OUTLINE);
    if (k.look.theme === 'pizza') {
      // A pizza slice: crust along the top, cheese, pepperoni.
      k.poly([[6, 11], [26, 11], [16, 30]], FOOD);
      k.rect(5, 9, 22, 3, CLOTH);
      for (const [x, y] of [[12, 15], [19, 16], [16, 22]]) { k.ellipse(x, y, 2.2, 2, ACCENT, FLAT); k.set(x - 1, y - 1, ACCENT, FLAT, 2); }
      k.shadeLine(21, 13, 17, 25, -1);
      k.set(10, 18, FOOD, FLAT, -2); k.set(10, 19, FOOD, FLAT, -2);
    } else if (k.look.theme === 'spore') { k.ellipse(16, 16, 8, 6, ACCENT); k.rect(8, 16, 17, 7, -1); for (let y = 16; y < 23; y++) for (let x = 7; x < 26; x++) k.erase(x, y); k.rect(14, 16, 5, 9, PAPER); k.set(12, 13, WHITE, FLAT); k.set(19, 12, WHITE, FLAT); }
    else { k.poly([[16, 10], [22, 18], [16, 28], [10, 18]], ACCENT, FLAT); k.shadeLine(13, 17, 16, 12, 2); k.shadeLine(17, 25, 21, 18, -1); }
    k.ellipse(16, 10, 2, 1.6, k.trim);
  },
  medal: k => {
    k.poly([[9, 2], [14, 2], [17, 14], [12, 14]], CLOTH);
    k.poly([[23, 2], [18, 2], [15, 14], [20, 14]], CLOTH, 0, -1);
    k.ellipse(16, 21, 7, 7, k.tier >= 2 ? GOLD : METAL);
    k.sphere(16, 21, 7);
    k.ring(16, 21, 5, 5, 1, k.tier >= 2 ? GOLD : METAL, 0);
    k.shadeLine(13, 21, 19, 21, -1);
    if (k.look.theme === 'slime') k.ellipse(16, 21, 2.6, 2.2, ACCENT, FLAT, 1);
    if (k.look.theme === 'frost') { k.line(16, 17, 16, 25, 1, WHITE, FLAT); k.line(12, 21, 20, 21, 1, WHITE, FLAT); }
  },
  pin: k => {
    k.line(4, 27, 22, 9, 1, METAL);
    k.ellipse(20, 12, 6, 6, GOLD);
    k.ring(20, 12, 6, 6, 1, GOLD, FLAT);
    k.line(20, 12, 20, 7, 1, DARK, FLAT); k.line(20, 12, 24, 12, 1, DARK, FLAT);
    k.set(20, 12, ACCENT, FLAT, 2);
  },
  feather: k => {
    k.poly([[26, 3], [30, 5], [20, 18], [10, 26], [8, 24], [16, 14]], CLOTH);
    k.line(27, 4, 6, 28, 1, WHITE, FLAT);
    for (let i = 0; i < 6; i++) k.shadeLine(24 - i * 3, 6 + i * 3, 27 - i * 3, 8 + i * 3, -1);
    if (k.look.theme === 'star') { k.ellipse(24, 7, 2.6, 2.6, DARK, FLAT); k.ring(24, 7, 2.6, 2.6, 1, ACCENT, FLAT); k.set(13, 18, ACCENT, FLAT, 2); }
  },
  lens: k => {
    k.ring(14, 14, 9, 9, 2, GOLD);
    k.ellipse(14, 14, 7, 7, GLASS, FLAT);
    k.shadeLine(10, 11, 13, 8, 2);
    k.shadeLine(15, 19, 19, 15, -1);
    for (let i = 0; i < 6; i++) k.set(21 + i, 21 + i * 1.4, GOLD, NO_OUTLINE);
    if (k.look.theme === 'star') { k.ellipse(17, 14, 3, 3, DARK, FLAT); k.ellipse(18, 14, 3, 3, GLASS, FLAT); }
  },
  pearl: k => {
    k.poly([[3, 22], [29, 22], [26, 28], [6, 28]], METAL);
    for (let x = 6; x < 27; x += 3) k.shadeLine(x, 22, x + 1, 27, -1);
    k.ellipse(16, 15, 7, 7, WHITE);
    k.sphere(16, 15, 7);
    k.set(13, 12, WHITE, FLAT, 2); k.set(14, 12, WHITE, FLAT, 2);
    k.shadeLine(12, 19, 20, 19, -1);
    if (k.look.theme === 'tide') k.set(20, 18, ACCENT, FLAT, 1);
  },
  stone: k => {
    k.ellipse(16, 17, 11, 9, METAL);
    k.sphere(16, 17, 10);
    k.line(11, 14, 21, 20, 1, ACCENT, FLAT, 1);
    k.line(11, 20, 16, 13, 1, ACCENT, FLAT, 1);
    k.line(4, 9, 9, 12, 1, PAPER, NO_OUTLINE);
  },
  seal: k => {
    k.ellipse(16, 16, 11, 11, k.trim);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.set(16 + Math.cos(a) * 11.5, 16 + Math.sin(a) * 11.5, k.trim); }
    k.sphere(16, 16, 11);
    k.ring(16, 16, 7, 7, 1, DARK, FLAT);
    if (k.look.theme === 'holy') {
      k.line(12, 12, 14, 20, 1, ACCENT, FLAT, 1); k.line(14, 20, 16, 12, 1, ACCENT, FLAT, 1); k.line(12, 16, 16, 16, 1, ACCENT, FLAT, 1);
      k.line(17, 19, 20, 12, 1, ACCENT, FLAT, 1); k.line(20, 12, 23, 19, 1, ACCENT, FLAT, 1);
    } else k.gem(14, 14, 3);
  },
  token: k => {
    k.ellipse(16, 16, 10, 10, k.look.theme === 'holy' ? WOOD : k.trim);
    k.sphere(16, 16, 10);
    k.ring(16, 16, 10, 10, 1.4, k.look.theme === 'holy' ? WOOD : k.trim);
    if (k.look.theme === 'holy') {
      // A shepherd's crook carved into cedar.
      k.line(16, 11, 16, 22, 1, DARK, FLAT);
      k.line(16, 11, 18, 9, 1, DARK, FLAT); k.line(18, 9, 20, 11, 1, DARK, FLAT); k.set(20, 12, DARK, FLAT);
    } else k.gem(14, 14, 3);
  },
};

// ---------------------------------------------------------------------------------------------
// Rings (the five ring holders). Each shape keys a few details off the theme and seed so same-shape rings read apart.

/** Pepperoni and melted cheese on pizza rings. */
function pizzaToppings(k: Icon, cx: number, cy: number, rx: number, ry: number): void {
  for (const [a, r] of [[.4, .8], [2.1, .9], [3.6, .85], [5.1, .9]] as const) {
    const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
    k.ellipse(x, y, 1.6, 1.4, ACCENT, FLAT);
    k.set(x - .5, y - .5, ACCENT, FLAT, 2);
  }
  for (let x = cx - rx + 2; x < cx + rx - 1; x += 3) k.set(x, cy - ry + 1 + (x % 2), FOOD, FLAT, 1);
}

/** Small theme marks so rings sharing a shape still look different. */
function ringMarks(k: Icon, cx: number, cy: number, rx: number, ry: number): void {
  const t = k.look.theme;
  if (t === 'pizza') pizzaToppings(k, cx, cy, rx, ry);
  else if (t === 'frost') for (const x of [cx - rx + 1, cx + rx - 2]) { k.set(x, cy, WHITE, FLAT, 1); k.set(x, cy + 1, WHITE, FLAT); }
  else if (t === 'magma' || t === 'obsidian') for (let x = cx - rx + 2; x < cx + rx - 1; x += 4) k.set(x, cy + ry - 1, ACCENT, FLAT, 2);
  else if (t === 'storm') { k.line(cx - rx + 1, cy + 2, cx - rx + 4, cy + 4, 1, ACCENT, FLAT, 1); k.line(cx - rx + 4, cy + 4, cx - rx + 6, cy + 3, 1, ACCENT, FLAT, 1); }
  else if (t === 'star') for (const [x, y] of [[cx - rx + 1, cy - 2], [cx + rx - 2, cy + 2]]) k.set(x, y, WHITE, FLAT, 2);
  else if (t === 'plasma') for (let x = cx - rx + 2; x < cx + rx - 1; x += 3) k.set(x, cy + ry - 1, ACCENT, FLAT, 2);
  else if (t === 'tide') k.line(cx - rx - 2, cy + ry + 1, cx - rx + 3, cy + ry - 2, 1, PAPER, NO_OUTLINE);
  else if (t === 'bamboo') for (let y = cy - ry + 3; y < cy + ry - 1; y += 3) k.shade(cx - rx + 1, y, -2);
  else if (t === 'spore' || t === 'slime') k.ellipse(cx + rx - 1, cy - ry + 2, 1.6, 1.6, ACCENT, FLAT, 1);
  else if (t === 'bone' || t === 'fur') for (let x = cx - 3; x <= cx + 3; x += 3) k.set(x, cy + ry, WHITE, FLAT);
  else if (t === 'brass') { k.ring(cx + rx - 2, cy + 1, 2.2, 2.2, 1, GOLD, FLAT); }
}

const RINGS: Record<string, Drawer> = {
  ring: k => { ACCESSORIES.ring(k); ringMarks(k, 16, 20, 9, 8); },
  signet: k => { ACCESSORIES.signet(k); ringMarks(k, 16, 20, 9, 8); },
  band: k => { ACCESSORIES.band(k); ringMarks(k, 16, 17, 10, 8); },
  loop: k => { ACCESSORIES.loop(k); ringMarks(k, 16, 17, 9, 8); },
  coil: k => {
    // Three stacked turns of wire, offset like a spring.
    for (let i = 0; i < 3; i++) band(k, 16, 13 + i * 5, 10 - i, 5, 1.8, i === 1 ? k.trim : METAL);
    k.line(6, 13, 7, 23, 1, METAL);
    if (k.premium) k.gem(24, 11, 2);
    ringMarks(k, 16, 18, 9, 7);
  },
  solitaire: k => {
    band(k, 16, 21, 8, 7, 2.2);
    // Four claws hold one big cut stone.
    for (const x of [11, 20]) k.line(x, 13, x + (x < 16 ? 2 : -2), 7, 1, k.trim);
    k.poly([[16, 2], [22, 8], [16, 15], [10, 8]], ACCENT, FLAT);
    k.shadeLine(12, 8, 16, 4, 2); k.shadeLine(17, 13, 21, 8, -1);
    k.set(15, 6, WHITE, FLAT); k.set(14, 7, WHITE, FLAT);
    ringMarks(k, 16, 21, 8, 7);
  },
  knot: k => {
    // Two strands braided around the finger.
    k.ring(16, 17, 10, 9, 2, METAL);
    k.ring(16, 17, 8, 7, 1.4, k.trim);
    for (let a = 0; a < 12; a++) {
      const r = a * Math.PI / 6;
      k.set(16 + Math.cos(r) * 9, 17 + Math.sin(r) * 8, a % 2 ? k.trim : METAL, FLAT, a % 2 ? 1 : -1);
    }
    k.gem(15, 7, k.tier >= 3 ? 3 : 2);
    ringMarks(k, 16, 17, 10, 9);
  },
  crest: k => {
    band(k, 16, 21, 9, 7, 2.4);
    // A raised shield-shaped bezel.
    k.poly([[9, 5], [23, 5], [23, 11], [16, 17], [9, 11]], k.trim);
    k.poly([[11, 7], [21, 7], [21, 10], [16, 14], [11, 10]], CLOTH, FLAT);
    k.line(16, 7, 16, 13, 1, ACCENT, FLAT, 1);
    if (k.look.seed % 2) k.line(12, 9, 20, 9, 1, ACCENT, FLAT, 1);
    ringMarks(k, 16, 21, 9, 7);
  },
};

// ---------------------------------------------------------------------------------------------
// Consumables

function bottle(k: Icon, body: () => void, neckX: number, neckY: number, neckW: number, neckH: number): void {
  body();
  k.rect(neckX, neckY, neckW, neckH, GLASS);
  const cork = k.tier >= 4 ? GOLD : WOOD;
  k.rect(neckX - .5, neckY - 3, neckW + 1, 3, cork);
  if (k.tier >= 3) k.rect(neckX - 1, neckY + neckH - 1, neckW + 2, 1, GOLD);
}

function liquidBody(k: Icon, cx: number, cy: number, rx: number, ry: number, fill: number): void {
  k.ellipse(cx, cy, rx, ry, GLASS);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    if (y < cy + ry - fill * 2 * ry) continue;
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / (rx - 1), dy = (y + .5 - cy) / (ry - 1);
      if (dx * dx + dy * dy <= 1) k.set(x, y, LIQUID, FLAT);
    }
  }
  k.sphere(cx, cy, Math.max(rx, ry));
  k.set(cx - rx * .5, cy - ry * .5, GLASS, FLAT, 2);
  k.set(cx - rx * .5, cy - ry * .5 + 1, GLASS, FLAT, 2);
}

function steam(k: Icon, x: number, y: number): void {
  for (const dx of [-3, 1]) {
    k.set(x + dx, y, WHITE, FLAT | NO_OUTLINE); k.set(x + dx + 1, y - 1, WHITE, FLAT | NO_OUTLINE);
    k.set(x + dx, y - 2, WHITE, FLAT | NO_OUTLINE); k.set(x + dx + 1, y - 3, WHITE, FLAT | NO_OUTLINE);
  }
}

const CONSUMABLES: Record<string, Drawer> = {
  potion: k => {
    const big = k.tier >= 3 ? 1.2 : 1;
    // Uncommon potions are squat flasks with a ribbon; common ones plain round bottles.
    const squat = k.tier === 2;
    bottle(k, () => liquidBody(k, 16, squat ? 21 : 20, (squat ? 9.5 : 8) * big, (squat ? 7 : 8) * big, squat ? .75 : .62), 13, 8, 6, 5);
    if (squat) { k.rect(12, 12, 8, 2, CLOTH); k.poly([[18, 13], [22, 17], [20, 18], [17, 14]], CLOTH); }
    if (k.tier >= 3) { k.rect(10, 18, 12, 3, PAPER); k.set(15, 19, ACCENT, FLAT); k.set(16, 19, ACCENT, FLAT); }
    if (k.worn) k.shadeLine(20, 15, 22, 19, -1);
  },
  vial: k => {
    bottle(k, () => {
      k.rect(12, 9, 8, 19, GLASS);
      k.rect(13, 14, 6, 13, LIQUID, FLAT);
      k.shadeLine(13, 10, 13, 26, 2);
      k.shadeLine(18, 15, 18, 26, -1);
    }, 12, 6, 8, 3);
    if (k.look.theme === 'star') for (const [x, y] of [[15, 17], [17, 22], [16, 25]]) k.set(x, y, WHITE, FLAT, 2);
    if (k.look.theme === 'herbal') { k.line(15, 16, 17, 20, 1, WHITE, FLAT); k.line(17, 20, 15, 24, 1, WHITE, FLAT); }
  },
  flask: k => {
    bottle(k, () => {
      k.poly([[13, 11], [19, 11], [26, 28], [6, 28]], GLASS);
      k.poly([[11.5, 17], [20.5, 17], [24.5, 27], [7.5, 27]], LIQUID, FLAT);
      k.shadeLine(13, 12, 8, 26, 2);
    }, 13, 7, 6, 4);
    if (k.look.theme === 'tide') { k.line(12, 26, 14, 19, 1, ACCENT, FLAT, -1); k.line(18, 26, 19, 21, 1, ACCENT, FLAT, -1); }
  },
  phial: k => {
    bottle(k, () => { k.poly([[16, 10], [23, 22], [16, 29], [9, 22]], GLASS); k.poly([[16, 15], [21, 22], [16, 27], [11, 22]], LIQUID, FLAT); k.shadeLine(12, 19, 15, 13, 2); }, 14, 6, 4, 4);
    k.ring(16, 4, 6, 1.6, 1, GOLD, FLAT | NO_OUTLINE);
  },
  elixir: k => {
    bottle(k, () => { liquidBody(k, 16, 21, 9, 7, .7); k.poly([[10, 14], [22, 14], [19, 18], [13, 18]], GLASS); }, 13, 8, 6, 6);
    k.ring(16, 21, 9, 7, 1, GOLD);
    if (k.premium) { k.gem(15, 20, 2, WHITE); k.poly([[22, 10], [27, 7], [24, 12]], GOLD); }
  },
  tonic: k => {
    bottle(k, () => { k.rect(9, 12, 14, 16, GLASS); k.rect(10, 15, 12, 12, LIQUID, FLAT); k.shadeLine(10, 13, 10, 26, 2); }, 13, 8, 6, 4);
    k.rect(9, 18, 14, 4, METAL);
    k.set(15, 19, ACCENT, FLAT, 2); k.set(16, 20, ACCENT, FLAT, 2);
  },
  salve: k => {
    k.ellipse(16, 23, 11, 5, METAL);
    k.rect(5, 15, 22, 8, METAL);
    k.ellipse(16, 15, 11, 4, LIQUID, FLAT);
    k.ellipse(16, 14, 7, 2, LIQUID, FLAT, 1);
    k.rect(5, 19, 22, 2, k.trim);
    k.line(18, 12, 22, 4, 2, ACCENT);
  },
  bowl: k => {
    const t = k.look.theme;
    k.ellipse(16, 17, 12, 4, t === 'tide' ? LIQUID : FOOD);
    if (t === 'spore') for (const [x, y] of [[11, 15], [19, 14], [15, 18]]) { k.ellipse(x, y, 2.4, 1.6, CLOTH); k.set(x, y + 1, PAPER, FLAT); }
    else if (t === 'silk') { for (let x = 8; x < 24; x += 2) k.shadeLine(x, 14, x + 2, 19, 1); k.line(19, 3, 23, 16, 1, WOOD); k.line(22, 3, 25, 15, 1, WOOD); }
    else { k.ellipse(12, 16, 2, 1.4, ACCENT, FLAT); k.ellipse(20, 17, 2, 1.4, CLOTH); }
    k.poly([[4, 17], [28, 17], [24, 26], [8, 26]], t === 'silk' ? WHITE : WOOD);
    k.rect(11, 26, 10, 2, WOOD);
    k.shadeLine(5, 18, 9, 25, 1);
    if (t === 'silk') { k.line(8, 21, 24, 21, 1, ACCENT, FLAT); }
    steam(k, 16, 10);
  },
  cup: k => {
    k.ellipse(16, 26, 12, 3, k.look.theme === 'star' ? DARK : WHITE);
    k.poly([[7, 13], [25, 13], [22, 25], [10, 25]], k.look.theme === 'star' ? DARK : WHITE);
    k.ellipse(16, 13, 9, 2, LIQUID, FLAT);
    k.ring(26, 18, 3.4, 3.6, 1.4, k.look.theme === 'star' ? DARK : WHITE);
    k.rect(8, 17, 16, 2, k.look.theme === 'star' ? GOLD : CLOTH);
    if (k.look.theme === 'star') for (const [x, y] of [[12, 21], [19, 22], [16, 13]]) k.set(x, y, GOLD, FLAT, 2);
    steam(k, 16, 9);
  },
  mug: k => {
    k.rect(7, 10, 15, 18, k.look.theme === 'steel' ? GLASS : CLOTH);
    k.ring(23, 18, 4, 5, 1.6, k.look.theme === 'steel' ? GLASS : CLOTH);
    k.rect(7, 12, 15, 2, k.trim); k.rect(7, 24, 15, 2, k.trim);
    if (k.look.theme === 'steel') { k.rect(8, 14, 13, 10, LIQUID, FLAT); for (const [x, y] of [[11, 20], [16, 17], [18, 22]]) k.set(x, y, WHITE, FLAT); k.ellipse(14, 9, 8, 3, WHITE); }
    else { k.ellipse(14, 10, 7, 2, FOOD, FLAT, -1); k.ellipse(12, 8, 2, 1.6, WHITE); k.ellipse(16, 8, 2, 1.6, WHITE); steam(k, 15, 5); }
    k.shadeLine(8, 14, 8, 26, 1);
  },
  fruit: k => {
    if (k.look.theme === 'star') {
      k.poly([[16, 4], [19, 12], [28, 13], [21, 19], [23, 28], [16, 23], [9, 28], [11, 19], [4, 13], [13, 12]], ACCENT);
      k.sphere(16, 16, 11);
      k.set(13, 13, WHITE, FLAT, 2);
      return;
    }
    k.ellipse(16, 18, 10, 9, CLOTH);
    k.sphere(16, 17, 10);
    k.set(11, 13, CLOTH, FLAT, 3); k.set(12, 13, CLOTH, FLAT, 2);
    k.line(16, 10, 17, 5, 1, WOOD);
    k.ellipse(20, 6, 3, 1.6, LEAF);
  },
  dumpling: k => {
    k.ellipse(16, 20, 12, 8, WHITE);
    k.poly([[10, 15], [16, 6], [22, 15]], WHITE);
    for (const dx of [-4, -2, 0, 2, 4]) k.shadeLine(16, 8, 16 + dx * 1.6, 15, -1);
    k.sphere(16, 18, 11);
    k.ellipse(16, 27, 12, 2, FOOD);
    steam(k, 16, 4);
  },
  skewer: k => {
    k.line(4, 28, 28, 4, 1, WOOD);
    for (let i = 0; i < 3; i++) { const x = 10 + i * 6, y = 22 - i * 6; k.ellipse(x, y, 3.4, 3.4, FOOD); k.sphere(x, y, 3.4); k.set(x + 1, y - 2, ACCENT, FLAT, 1); }
    k.poly([[22, 3], [25, 0], [24, 4], [28, 2], [26, 7]], ACCENT, FLAT, 1);
  },
  cake: k => {
    k.poly([[4, 20], [24, 10], [28, 14], [28, 26], [4, 28]], FOOD);
    k.rect(4, 22, 24, 2, ACCENT); k.shadeLine(4, 19, 28, 13, 2);
    k.ellipse(18, 10, 4, 3, WHITE); k.ellipse(22, 9, 3, 2.4, WHITE); k.ellipse(14, 12, 3, 2.4, WHITE);
    k.set(20, 6, ACCENT, FLAT, 1);
  },
  ration: k => {
    k.rect(6, 9, 20, 16, METAL);
    k.rect(6, 7, 20, 2, k.trim); k.rect(6, 25, 20, 2, k.trim);
    for (let x = 6; x < 26; x += 2) { k.erase(x, 6); k.erase(x + 1, 27); }
    k.ellipse(16, 17, 4, 4, ACCENT, FLAT);
    k.set(15, 16, WHITE, FLAT); k.set(22, 11, WHITE, FLAT); k.set(10, 21, ACCENT, FLAT, 2);
  },
  pill: k => {
    const t = k.look.theme;
    const a = t === 'iron' ? METAL : t === 'storm' ? WHITE : CLOTH;
    k.poly([[6, 20], [18, 8], [24, 14], [12, 26]], a);
    k.ellipse(9, 23, 4.3, 4.3, a);
    k.poly([[15, 11], [18, 8], [24, 14], [21, 17]], ACCENT);
    k.ellipse(21, 11, 4.3, 4.3, ACCENT);
    k.shadeLine(7, 19, 17, 9, 2);
    if (t === 'plasma') k.ring(16, 16, 13, 13, 1, ACCENT, FLAT | NO_OUTLINE);
  },
  juice: k => {
    k.poly([[8, 9], [24, 9], [22, 28], [10, 28]], GLASS);
    k.poly([[9, 13], [23, 13], [21.5, 27], [10.5, 27]], LIQUID, FLAT);
    k.line(18, 13, 23, 3, 1, CLOTH);
    k.ellipse(9, 10, 3.6, 3.6, LIQUID); k.set(9, 10, WHITE, FLAT);
    k.shadeLine(10, 14, 11, 26, 2);
  },
  oilcan: k => {
    k.ellipse(13, 21, 8, 7, METAL);
    k.rect(5, 16, 16, 6, METAL);
    k.sphere(13, 19, 8);
    k.line(19, 16, 29, 5, 2, METAL);
    k.rect(10, 11, 6, 4, k.trim);
    k.ring(5, 18, 3, 4, 1.4, METAL);
    k.set(30, 6, LIQUID, FLAT | NO_OUTLINE, 1); k.set(30, 8, LIQUID, FLAT | NO_OUTLINE);
  },
  scroll: k => {
    k.rect(8, 7, 16, 18, PAPER);
    k.ellipse(16, 7, 10, 2.6, PAPER, 0, -1);
    k.ellipse(16, 25, 10, 2.6, PAPER, 0, -1);
    for (const x of [6, 26]) { k.rect(x - 1, 6, 2, 2, WOOD); k.rect(x - 1, 24, 2, 2, WOOD); }
    const t = k.look.theme;
    if (t === 'crystal' && k.look.seed % 2) { for (let i = 0; i < 9; i++) { const a = i * .9; k.set(16 + Math.cos(a) * (1 + i * .55), 16 + Math.sin(a) * (1 + i * .55), ACCENT, FLAT, 1); } }
    else if (t === 'crystal') { k.rect(12, 12, 7, 7, ACCENT, FLAT); for (const [x, y] of [[13, 13], [17, 13], [15, 15], [13, 17], [17, 17]]) k.set(x, y, WHITE, FLAT); }
    else if (t === 'silk') { k.rect(12, 12, 8, 6, CLOTH); k.poly([[11, 13], [16, 9], [21, 13]], TRIM); }
    else { k.line(12, 20, 20, 12, 1, METAL, FLAT); k.line(13, 15, 17, 19, 1, TRIM, FLAT); }
    k.ellipse(23, 22, 2.6, 2.6, k.premium ? GOLD : CLOTH);
    for (let y = 10; y < 23; y += 3) if (y < 11 || y > 21) k.line(11, y, 21, y, 1, PAPER, FLAT, -1);
  },
  coupon: k => {
    if(k.look.id==='nandino_five_minute_coupon'){
      k.poly([[4,7],[26,7],[29,10],[27,25],[5,25],[3,22]],CLOTH);
      k.rect(6,9,19,13,PAPER);
      k.ellipse(14,16,5.4,3.8,WOOD);
      k.line(11,18,16,14,1,GOLD,FLAT);
      k.rect(22,11,3,10,TRIM);
      k.gem(25,22,3,GOLD);
      return;
    }
    k.rect(3, 9, 26, 14, PAPER);
    for (let y = 10; y < 22; y += 2) k.erase(3, y), k.erase(28, y);
    k.line(21, 10, 21, 22, 1, PAPER, FLAT, -1);
    k.rect(6, 12, 13, 8, ACCENT);
    k.line(8, 14, 11, 18, 1, WHITE, FLAT); k.line(11, 14, 8, 18, 1, WHITE, FLAT);
    k.line(13, 14, 16, 14, 1, WHITE, FLAT); k.line(16, 14, 13, 18, 1, WHITE, FLAT); k.line(13, 18, 16, 18, 1, WHITE, FLAT);
    k.gem(24, 15, 2, GOLD);
  },
  hourglass: k => {
    k.rect(7, 3, 18, 3, GOLD); k.rect(7, 26, 18, 3, GOLD);
    k.poly([[9, 6], [23, 6], [17, 16], [23, 26], [9, 26], [15, 16]], GLASS);
    k.poly([[11, 8], [21, 8], [16, 15]], LIQUID, FLAT);
    k.poly([[16, 19], [21, 25], [11, 25]], LIQUID, FLAT);
    k.line(16, 15, 16, 22, 1, LIQUID, FLAT);
    k.rect(7, 6, 2, 20, WOOD); k.rect(23, 6, 2, 20, WOOD);
  },
  hotdog: k => {
    k.poly([[3, 18], [29, 12], [30, 16], [5, 24]], FOOD);
    k.ellipse(16, 21, 13, 5, CLOTH);
    k.rect(3, 15, 26, 3, -1);
    k.line(4, 17, 28, 13, 3, FOOD);
    for (let x = 5; x < 27; x += 3) k.set(x, 16 - (x - 5) / 6 + (x % 2), ACCENT, FLAT, 1);
  },
  condiment: k => {
    k.rect(10, 10, 12, 18, ACCENT);
    k.ellipse(16, 10, 6, 2, ACCENT);
    k.poly([[13, 9], [19, 9], [17, 3], [15, 3]], WHITE);
    k.rect(10, 16, 12, 6, PAPER);
    k.shadeLine(11, 11, 11, 26, 2);
  },
};

// ---------------------------------------------------------------------------------------------
// Monster materials and quest items

function shardShape(k: Icon, m: number): void {
  k.poly([[14, 2], [22, 9], [24, 22], [16, 30], [9, 24], [8, 10]], m);
  k.shadeLine(14, 3, 10, 22, 2);
  k.shadeLine(16, 6, 17, 27, -1);
  k.shadeLine(22, 10, 18, 16, -1);
}

function keyShape(k: Icon, bow: number): void {
  k.ring(10, 10, 6, 6, 2.2, bow);
  k.line(14, 14, 27, 27, 2, bow);
  k.line(22, 22, 25, 19, 2, bow); k.line(25, 25, 28, 22, 1, bow);
  k.gem(9, 9, 2);
}

const MATERIALS: Record<string, Drawer> = {
  gel: k => {
    k.ellipse(16, 20, 12, 9, ACCENT);
    k.poly([[10, 14], [16, 4], [22, 14]], ACCENT);
    k.rect(4, 22, 24, 7, -1);
    for (let y = 23; y < 30; y++) for (let x = 0; x < 32; x++) k.erase(x, y);
    k.ellipse(16, 23, 12, 3, ACCENT);
    k.sphere(16, 17, 10);
    k.set(11, 13, ACCENT, FLAT, 2); k.set(12, 12, ACCENT, FLAT, 2);
    if (k.look.theme === 'storm') { k.poly([[4, 16], [0, 12], [6, 13]], WHITE); k.poly([[28, 16], [32, 12], [26, 13]], WHITE); }
  },
  scale: k => {
    k.poly([[16, 3], [27, 9], [26, 20], [16, 29], [6, 20], [5, 9]], ACCENT);
    for (let y = 8; y < 26; y += 5) k.shadeLine(8, y, 24, y + 3, -1);
    k.shadeLine(15, 4, 7, 10, 2);
  },
  plate: k => {
    k.poly([[3, 20], [8, 9], [16, 5], [24, 9], [29, 20], [24, 24], [8, 24]], ACCENT);
    for (const x of [10, 16, 22]) k.shadeLine(x, 7, x - 1, 23, -1);
    k.shadeLine(5, 18, 14, 7, 2);
    for (const x of [6, 26]) k.poly([[x - 2, 22], [x, 28], [x + 2, 22]], ACCENT);
  },
  tip: k => { k.poly([[4, 28], [26, 4], [28, 6], [9, 29]], ACCENT); k.shadeLine(6, 27, 26, 5, 2); k.poly([[11, 18], [7, 14], [13, 16]], ACCENT); k.poly([[17, 14], [21, 9], [19, 15]], ACCENT); },
  lens: k => { k.ellipse(16, 16, 11, 11, GLASS); k.ring(16, 16, 11, 11, 2, METAL); k.ellipse(16, 16, 6, 6, LIQUID, FLAT); k.set(12, 11, GLASS, FLAT, 2); k.set(13, 11, GLASS, FLAT, 2); },
  filament: k => {
    for (let i = 0; i < 40; i++) { const a = i * .5, r = 3 + i * .26; k.rect(Math.round(16 + Math.cos(a) * r), Math.round(16 + Math.sin(a) * r * .8), 2, 1, GOLD); }
    k.set(16, 16, ACCENT, FLAT, 2);
  },
  tooth: k => {
    k.poly([[8, 5], [22, 5], [24, 9], [20, 18], [14, 29], [12, 20], [9, 10]], WHITE);
    k.shadeLine(10, 7, 13, 26, 1);
    k.shadeLine(21, 8, 15, 27, -1);
    k.rect(8, 4, 15, 3, k.look.theme === 'brass' ? GOLD : FOOD);
    if (k.look.theme === 'frost') { k.set(15, 14, ACCENT, FLAT, 2); k.line(17, 10, 15, 22, 1, ACCENT, FLAT); }
  },
  pearl: k => { k.ellipse(16, 16, 10, 10, WHITE); k.sphere(16, 16, 10); k.set(12, 11, WHITE, FLAT, 3); k.set(13, 11, WHITE, FLAT, 2); k.shadeLine(9, 20, 20, 25, -1); k.set(20, 20, ACCENT, FLAT, 1); },
  shard: k => {
    if (k.look.theme === 'wood') { k.poly([[6, 27], [22, 3], [26, 6], [13, 29]], WOOD); for (let i = 0; i < 4; i++) k.shadeLine(9 + i * 3, 25, 21 + i, 6, -1); k.poly([[22, 3], [25, 0], [24, 5]], WOOD); return; }
    shardShape(k, ACCENT);
    if (k.look.theme === 'star') { k.line(9, 10, 3, 4, 2, PAPER); k.line(5, 6, 3, 9, 1, PAPER); }
  },
  core: k => {
    k.ellipse(16, 16, 8, 8, ACCENT, FLAT);
    k.sphere(16, 16, 8);
    k.set(13, 13, ACCENT, FLAT, 2);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; k.line(16 + Math.cos(a) * 7, 16 + Math.sin(a) * 7, 16 + Math.cos(a) * 12, 16 + Math.sin(a) * 12, 2, METAL); }
    k.ring(16, 16, 10, 10, 1.4, METAL);
    if (k.look.theme === 'storm') { k.line(14, 12, 18, 16, 1, WHITE, FLAT); k.line(18, 16, 15, 20, 1, WHITE, FLAT); }
  },
  cell: k => {
    k.rect(9, 6, 14, 22, METAL);
    k.rect(13, 3, 6, 3, k.trim);
    k.rect(11, 9, 10, 15, ACCENT, FLAT);
    k.line(17, 10, 13, 17, 1, WHITE, FLAT); k.line(13, 17, 18, 17, 1, WHITE, FLAT); k.line(18, 17, 14, 23, 1, WHITE, FLAT);
    k.shadeLine(10, 7, 10, 27, 2);
  },
  bone: k => {
    k.line(9, 23, 23, 9, 3, WHITE);
    for (const [x, y] of [[6, 22], [10, 26], [22, 6], [26, 10]]) k.ellipse(x, y, 3, 3, WHITE);
    k.shadeLine(8, 22, 22, 8, 1);
    if (k.look.theme === 'bone' && k.tier >= 3) for (const [x, y] of [[12, 19], [18, 13]]) k.set(x, y, ACCENT, FLAT, 2);
  },
  wing: k => {
    k.poly([[4, 6], [28, 4], [26, 12], [22, 10], [20, 18], [15, 14], [11, 24], [8, 16]], CLOTH);
    k.line(4, 6, 28, 4, 2, DARK);
    for (const [x, y] of [[22, 10], [15, 14], [8, 16]]) k.line(6, 7, x, y, 1, DARK, FLAT);
  },
  pelt: k => {
    k.poly([[8, 4], [24, 4], [28, 10], [26, 20], [29, 28], [20, 25], [16, 29], [12, 25], [3, 28], [6, 20], [4, 10]], CLOTH);
    for (let i = 0; i < 14; i++) { const x = 7 + k.ri(18), y = 7 + k.ri(18); k.shade(x, y, -1); k.shade(x + 1, y + 1, 1); }
    k.shadeLine(7, 6, 6, 19, 1);
  },
  mask: k => {
    k.ellipse(16, 15, 11, 12, k.look.theme === 'plasma' ? WHITE : CLOTH);
    k.sphere(16, 14, 11);
    for (const x of [11, 21]) k.ellipse(x, 13, 2.6, 2, DARK, FLAT);
    if (k.look.theme === 'plasma') { k.ellipse(16, 18, 2.6, 2.6, ACCENT); k.line(10, 23, 22, 23, 1, DARK, FLAT); k.set(9, 9, ACCENT, FLAT, 2); }
    else { k.line(11, 22, 21, 22, 1, DARK, FLAT); k.shadeLine(17, 3, 15, 13, -2); k.shadeLine(15, 13, 18, 26, -2); }
  },
  ink: k => {
    k.rect(8, 14, 16, 14, GLASS);
    k.rect(9, 17, 14, 10, LIQUID, FLAT);
    k.rect(12, 9, 8, 5, GLASS);
    k.rect(11, 8, 10, 2, DARK);
    k.line(18, 12, 28, 2, 1, WHITE); k.poly([[23, 7], [29, 0], [30, 2], [25, 8]], WHITE);
    for (const [x, y] of [[12, 20], [18, 24], [20, 19]]) k.set(x, y, WHITE, FLAT, 2);
  },
  key: k => keyShape(k, GOLD),
  mushroom: k => {
    k.rect(13, 16, 6, 12, PAPER);
    k.ellipse(16, 15, 12, 8, ACCENT);
    for (let y = 16; y < 24; y++) for (let x = 3; x < 30; x++) if (k.at(x, y) === ACCENT) k.erase(x, y);
    k.sphere(16, 12, 11);
    for (const [x, y] of [[10, 11], [16, 9], [21, 12]]) k.ellipse(x, y, 1.6, 1.6, WHITE, FLAT, 1);
    k.rect(13, 16, 6, 12, PAPER);
  },
  ear: k => { k.poly([[6, 26], [10, 14], [28, 3], [20, 16], [16, 27]], LEAF); k.poly([[10, 22], [13, 15], [23, 8], [17, 17], [14, 23]], LEAF, 0, -1); k.set(12, 24, GOLD, FLAT, 1); },
  heart: k => {
    k.ellipse(11, 12, 6, 6, ACCENT); k.ellipse(21, 12, 6, 6, ACCENT);
    k.poly([[5, 13], [27, 13], [16, 28]], ACCENT);
    k.sphere(16, 15, 11);
    k.poly([[14, 8], [16, 2], [18, 8]], k.trim);
    k.set(9, 10, ACCENT, FLAT, 2);
    if (k.look.theme === 'magma') { k.line(13, 15, 16, 20, 1, k.trim, FLAT, 1); k.line(19, 13, 16, 20, 1, k.trim, FLAT, 1); }
  },
  shroud: k => {
    k.poly([[8, 3], [24, 3], [28, 26], [22, 29], [18, 25], [14, 29], [9, 25], [4, 28]], CLOTH);
    for (const x of [11, 16, 21]) k.shadeLine(x, 5, x + 1, 25, -1);
    k.shadeLine(9, 4, 5, 26, 1);
    wearHoles(k, CLOTH, 3);
  },
  crystal: k => {
    k.poly([[14, 3], [19, 8], [18, 28], [11, 28], [10, 8]], ACCENT);
    k.poly([[22, 12], [26, 15], [25, 28], [19, 28], [19, 15]], ACCENT, 0, -1);
    k.poly([[6, 16], [9, 18], [9, 28], [4, 28], [4, 18]], ACCENT, 0, -1);
    k.shadeLine(11, 9, 11, 27, 2);
    if (k.look.theme === 'holy') { k.line(14, 10, 14, 22, 1, GOLD, FLAT, 1); k.line(11, 14, 17, 14, 1, GOLD, FLAT, 1); }
    if (k.look.theme === 'frost') k.ellipse(16, 27, 12, 2, WHITE);
  },
  ore: k => { k.poly([[5, 20], [9, 9], [20, 6], [28, 14], [26, 26], [10, 28]], METAL); k.line(10, 14, 22, 22, 1, ACCENT, FLAT, 1); k.line(16, 10, 18, 26, 1, ACCENT, FLAT); },
  sausage: k => { k.line(6, 22, 26, 10, 6, FOOD); k.shadeLine(7, 19, 25, 8, 2); for (const x of [4, 28]) k.set(x, x === 4 ? 24 : 8, WOOD); },
  bun: k => { k.ellipse(16, 18, 13, 8, CLOTH); k.sphere(16, 16, 12); for (const [x, y] of [[11, 13], [17, 12], [21, 15]]) k.set(x, y, PAPER, FLAT, 1); },
};

const QUESTS: Record<string, Drawer> = {
  key: k => keyShape(k, k.look.theme === 'plasma' ? METAL : GOLD),
  seal: k => {
    k.rect(4, 7, 24, 17, PAPER);
    k.line(4, 7, 16, 16, 1, PAPER, FLAT, -1); k.line(28, 7, 16, 16, 1, PAPER, FLAT, -1);
    k.ellipse(16, 19, 6, 6, CLOTH);
    k.sphere(16, 19, 6);
    k.ring(16, 19, 4, 4, 1, CLOTH, FLAT);
    k.set(16, 19, GOLD, FLAT, 1);
  },
  emblem: k => {
    k.ellipse(16, 16, 12, 12, WOOD);
    k.sphere(16, 16, 12);
    k.ring(16, 16, 12, 12, 1.6, k.trim);
    k.line(11, 21, 21, 11, 2, METAL); k.line(11, 11, 21, 21, 2, METAL);
    k.ellipse(16, 16, 2.4, 2.4, ACCENT);
  },
  sigil: k => {
    k.poly([[16, 2], [29, 16], [16, 30], [3, 16]], METAL);
    k.poly([[16, 7], [24, 16], [16, 25], [8, 16]], DARK, FLAT);
    k.line(16, 10, 16, 22, 1, ACCENT, FLAT, 1); k.line(12, 14, 20, 14, 1, ACCENT, FLAT, 1); k.line(13, 19, 19, 19, 1, ACCENT, FLAT);
    k.shadeLine(16, 3, 4, 16, 2);
  },
  crest: k => {
    k.poly([[5, 4], [27, 4], [27, 16], [16, 29], [5, 16]], METAL);
    k.poly([[8, 7], [24, 7], [24, 16], [16, 25], [8, 16]], CLOTH);
    k.shadeLine(6, 5, 6, 16, 2);
    if (k.look.theme === 'royal') { k.poly([[11, 15], [11, 10], [13.5, 12], [16, 9], [18.5, 12], [21, 10], [21, 15]], GOLD); k.gem(15, 17, 2); }
    else { k.ellipse(16, 14, 4, 4, DARK, FLAT); k.set(14, 13, ACCENT, FLAT, 1); k.set(18, 13, ACCENT, FLAT, 1); }
  },
  totem: k => {
    k.rect(10, 3, 12, 26, WOOD);
    for (let y = 9; y < 29; y += 9) k.rect(9, y, 14, 1, DARK, FLAT);
    for (const y of [5, 14, 23]) { k.set(13, y, ACCENT, FLAT, 1); k.set(18, y, ACCENT, FLAT, 1); k.line(13, y + 2, 18, y + 2, 1, DARK, FLAT); }
    k.poly([[10, 4], [4, 0], [9, 8]], WHITE); k.poly([[22, 4], [28, 0], [23, 8]], WHITE);
  },
  shard: k => { shardShape(k, ACCENT); if (k.look.theme === 'frost') k.ellipse(16, 4, 4, 2, WHITE); },
  letter: k => {
    k.poly([[6, 4], [24, 4], [27, 8], [27, 28], [6, 28]], PAPER);
    k.poly([[24, 4], [27, 8], [24, 8]], PAPER, 0, -1);
    for (let y = 10; y < 26; y += 3) k.line(9, y, 23 - (y % 2) * 3, y, 1, DARK, FLAT);
    k.poly([[14, 6], [19, 6], [16.5, 2]], k.look.theme === 'cloth' ? CLOTH : TRIM);
  },
  blueprint: k => {
    k.rect(4, 6, 24, 20, GLASS);
    for (let x = 6; x < 27; x += 4) k.line(x, 7, x, 24, 1, WHITE, FLAT, -1);
    k.line(8, 20, 14, 10, 1, WHITE, FLAT); k.line(14, 10, 24, 20, 1, WHITE, FLAT); k.line(8, 20, 24, 20, 1, WHITE, FLAT);
    k.rect(2, 4, 3, 24, WOOD); k.rect(27, 4, 3, 24, WOOD);
  },
  banner: k => {
    k.line(5, 2, 5, 30, 2, WOOD);
    k.ellipse(5, 2, 1.6, 1.6, GOLD);
    k.poly([[6, 4], [28, 4], [26, 12], [28, 20], [6, 20]], CLOTH);
    k.ellipse(16, 12, 3, 3, DARK, FLAT);
    raggedHem(k, 20, 7, 27);
    wearHoles(k, CLOTH, 2);
  },
  vial: k => CONSUMABLES.vial(k),
  essence: k => {
    bottle(k, () => { k.ellipse(16, 20, 9, 9, GLASS); k.ellipse(16, 20, 5, 5, ACCENT, FLAT, 1); k.ellipse(16, 20, 2.4, 2.4, WHITE, FLAT); k.set(11, 15, GLASS, FLAT, 2); }, 13, 8, 6, 4);
    if (k.look.theme === 'holy') for (const [x, y] of [[3, 12], [29, 14], [6, 28], [26, 4]]) k.set(x, y, GOLD, FLAT | NO_OUTLINE, 2);
  },
  grillplate: k => {
    k.rect(4, 8, 24, 18, METAL);
    for (let x = 6; x < 27; x += 3) k.line(x, 9, x, 24, 1, DARK, FLAT);
    k.rect(27, 14, 4, 4, GRIP);
  },
};

const DRAWERS: Record<string, Record<string, Drawer>> = {
  weapon: WEAPONS, helmet: HELMETS, armor: ARMOR, boots: BOOTS, accessory: ACCESSORIES, ring: RINGS,
  consumable: CONSUMABLES, material: MATERIALS, quest: QUESTS,
};

// ---------------------------------------------------------------------------------------------
// Finishing passes

/** Rarity never changes the tier, it only sets small gems into the item's metal and trim (one per rank above common). */
function applyOrnaments(k: Icon): void {
  if (k.look.slot === 'consumable' || k.look.slot === 'material' || k.look.slot === 'quest') return;
  // Gems sit in trim, gold and cloth (bands of metal on rings); never polka-dot a blade or a breastplate.
  const small = k.look.slot === 'weapon' || k.look.slot === 'boots';
  const n = Math.min(small ? 2 : 4, k.look.ornament);
  const metalOk = k.look.slot === 'accessory' || k.look.slot === 'ring';
  const clothOk = k.look.slot !== 'boots';
  const spots: number[] = [];
  for (let y = 3; y < S - 3; y++) for (let x = 3; x < S - 3; x++) {
    const m = k.at(x, y);
    if ((m !== TRIM && m !== GOLD && !(clothOk && m === CLOTH) && !(metalOk && m === METAL)) || k.flags[y * S + x] & FLAT) continue;
    if (k.at(x - 1, y) !== m || k.at(x + 1, y) !== m || k.at(x, y - 1) !== m || k.at(x, y + 1) !== m || k.at(x + 1, y + 1) !== m) continue;
    spots.push(y * S + x);
  }
  for (let i = 0; i < n && spots.length; i++) {
    const at = spots.splice(k.ri(spots.length), 1)[0];
    const x = at % S, y = Math.floor(at / S);
    k.set(x, y, ACCENT, FLAT, 2); k.set(x + 1, y, ACCENT, FLAT, 0); k.set(x, y + 1, ACCENT, FLAT, 0); k.set(x + 1, y + 1, ACCENT, FLAT, -1);
    // Keep later gems from touching this one.
    for (let j = spots.length - 1; j >= 0; j--) if (Math.abs(spots[j] % S - x) < 4 && Math.abs(Math.floor(spots[j] / S) - y) < 4) spots.splice(j, 1);
  }
}

function applyWear(k: Icon): void {
  const { look } = k;
  const hard = (m: number) => m === METAL || m === GOLD || m === TRIM;
  // Rust and grime on the cheapest gear.
  if (k.tier <= 1 && look.slot !== 'consumable') {
    const spots = Math.round(look.wear * (k.tier === 0 ? 16 : 6));
    for (let i = 0, tries = 0; i < spots && tries < 400; tries++) {
      const x = k.ri(S), y = k.ri(S);
      const m = k.at(x, y);
      if (m < 0) continue;
      if (hard(m)) {
        k.set(x, y, RUST, 0, k.ri(2) - 1);
        if (k.rnd() < .5 && hard(k.at(x + 1, y))) k.set(x + 1, y, RUST, 0, -1);
      } else if (m === CLOTH || m === WOOD || m === GRIP) k.shade(x, y, -1);
      i++;
    }
  }
  // Chips knocked off the silhouette.
  const chips = look.slot === 'consumable' || look.slot === 'quest' ? 0 : Math.round(look.wear * 4);
  for (let i = 0, tries = 0; i < chips && tries < 400; tries++) {
    const x = k.ri(S), y = k.ri(S);
    if (k.at(x, y) < 0 || k.flags[y * S + x] & FLAT) continue;
    const edge = k.at(x - 1, y) < 0 || k.at(x + 1, y) < 0 || k.at(x, y - 1) < 0 || k.at(x, y + 1) < 0;
    if (!edge) continue;
    k.erase(x, y);
    i++;
  }
  // A hairline crack.
  if (k.tier === 0 && look.slot !== 'consumable') {
    for (let tries = 0; tries < 60; tries++) {
      let x = 4 + k.ri(24), y = 4 + k.ri(24);
      if (k.at(x, y) < 0) continue;
      for (let s = 0; s < 5; s++) { k.shade(x, y, -2); x += k.ri(3) - 1; y += 1; }
      break;
    }
  }
}

function applyShading(k: Icon, out: Uint8ClampedArray): void {
  const filled = (x: number, y: number) => k.at(x, y) >= 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, m = k.mat[i];
    if (m < 0) continue;
    let t = 1 + k.tone[i];
    if (!(k.flags[i] & FLAT)) {
      const lit = !filled(x - 1, y) || !filled(x, y - 1);
      const dark = !filled(x + 1, y) || !filled(x, y + 1) || k.at(x + 1, y) !== m || k.at(x, y + 1) !== m;
      if (lit) t += 1;
      if (dark) t -= 1;
    }
    const c = k.ramps[m][Math.max(0, Math.min(3, t))];
    out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255;
  }
}

function applyOutline(k: Icon, out: Uint8ClampedArray): Uint8Array {
  const edge = new Uint8Array(S * S);
  const solid = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return false;
    const i = y * S + x;
    return k.mat[i] >= 0 && !(k.flags[i] & NO_OUTLINE);
  };
  const ink = rgb(k.pal.ink);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    if (k.mat[i] >= 0) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
      edge[i] = 1;
      out[i * 4] = ink[0]; out[i * 4 + 1] = ink[1]; out[i * 4 + 2] = ink[2]; out[i * 4 + 3] = 255;
    }
  }
  return edge;
}

/** Legendary gear gets a baked two-pixel aura and sparkles; premium gear a single sparkle. */
function applyGlow(k: Icon, out: Uint8ClampedArray, edge: Uint8Array): void {
  const glow = rgb(k.pal.accent[2]), glint = rgb(GLINT);
  const empty = (i: number) => out[i * 4 + 3] === 0;
  if (k.legendary) {
    const near = new Uint8Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      if (!empty(i)) continue;
      let best = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= S || yy >= S || !edge[yy * S + xx]) continue;
        best = Math.max(best, Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 2 : 1);
      }
      near[i] = best;
    }
    for (let i = 0; i < S * S; i++) if (near[i]) {
      out[i * 4] = glow[0]; out[i * 4 + 1] = glow[1]; out[i * 4 + 2] = glow[2]; out[i * 4 + 3] = near[i] === 2 ? 120 : 52;
    }
  }
  if (k.premium) {
    const count = k.legendary ? 3 : 1;
    for (let n = 0, tries = 0; n < count && tries < 200; tries++) {
      const x = 2 + k.ri(S - 4), y = 2 + k.ri(S - 4);
      const ok = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => {
        const i = (y + dy) * S + x + dx;
        return out[i * 4 + 3] < 200;
      });
      if (!ok) continue;
      for (const [dx, dy, a] of [[0, 0, 255], [1, 0, 170], [-1, 0, 170], [0, 1, 170], [0, -1, 170]]) {
        const i = (y + dy) * S + x + dx;
        out[i * 4] = glint[0]; out[i * 4 + 1] = glint[1]; out[i * 4 + 2] = glint[2]; out[i * 4 + 3] = a;
      }
      n++;
    }
  }
}

export function renderLookRaster(look: ItemLook): Uint8ClampedArray {
  const k = new Icon(look, gearPalette(look));
  const drawer = DRAWERS[look.slot]?.[look.archetype] ?? DRAWERS.material.shard;
  drawer(k);
  applyOrnaments(k);
  applyWear(k);
  const out = new Uint8ClampedArray(S * S * 4);
  applyShading(k, out);
  const edge = applyOutline(k, out);
  applyGlow(k, out, edge);
  return out;
}

const rasterCache = new Map<string, Uint8ClampedArray>();

/** 32×32 RGBA pixels for an item (pure, cached). */
export function itemIconRaster(item: ItemDef): Uint8ClampedArray {
  let raster = rasterCache.get(item.id);
  if (!raster) { raster = renderLookRaster(itemLook(item)); rasterCache.set(item.id, raster); }
  return raster;
}

const urlCache = new Map<string, string | null>();

/** Lazy, cached PNG data URL for an item icon; null without a canvas (SSR, tests). */
export function itemIconUrl(id: string): string | null {
  const cached = urlCache.get(id);
  if (cached !== undefined) return cached;
  const item = ITEM_BY_ID[id];
  if (!item || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = S; canvas.height = S;
  const ctx = canvas.getContext('2d');
  if (!ctx) { urlCache.set(id, null); return null; }
  const image = ctx.createImageData(S, S);
  image.data.set(itemIconRaster(item));
  ctx.putImageData(image, 0, 0);
  const url = canvas.toDataURL('image/png');
  urlCache.set(id, url);
  return url;
}

/** Pixelated <img> for an item, falling back to its emoji where no canvas exists. */
export function itemIconHtml(item: ItemDef, size = 32): string {
  const url = itemIconUrl(item.id);
  if (!url) return `<span class="item-icon-emoji">${item.icon}</span>`;
  return `<img class="item-icon" src="${url}" width="${size}" height="${size}" alt="" draggable="false">`;
}

