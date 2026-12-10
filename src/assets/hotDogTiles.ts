import * as THREE from 'three';
import { canvasToPixelTexture, createPixelSurface, px, seededRand } from './pixelArt';

/**
 * Hot Dog Kingdom ground tiles (32x32, seamless). Every feature is placed with
 * wrap-around coordinates so neighbouring tiles line up without seams.
 */

const N = 32;

type Rand = () => number;

function wrap(v: number): number {
  return ((v % N) + N) % N;
}

class Tile {
  readonly c: string[] = new Array<string>(N * N).fill('#000000');
  fill(color: string): void {
    this.c.fill(color);
  }
  set(x: number, y: number, color: string): void {
    this.c[wrap(y) * N + wrap(x)] = color;
  }
  get(x: number, y: number): string {
    return this.c[wrap(y) * N + wrap(x)];
  }
  toTexture(): THREE.CanvasTexture {
    const surf = createPixelSurface(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px(surf.ctx, x, y, 1, 1, this.c[y * N + x]);
    return canvasToPixelTexture(surf.canvas);
  }
}

/** Wrapped soft blob: darkens/lightens a region by painting tones when noise passes a threshold. */
function blob(t: Tile, cx: number, cy: number, rx: number, ry: number, color: string, rand: Rand): void {
  for (let y = -ry - 1; y <= ry + 1; y++) {
    for (let x = -rx - 1; x <= rx + 1; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d < 1 - rand() * 0.45) t.set(cx + x, cy + y, color);
    }
  }
}

// ---------------- bun turf ----------------

function makeBunTurf(seed: number): THREE.CanvasTexture {
  const r = seededRand(seed);
  const t = new Tile();
  const tones = ['#d9a24e', '#cf9644', '#c68c3c', '#b87c32'];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = r();
      t.set(x, y, v < 0.55 ? tones[0] : v < 0.8 ? tones[1] : v < 0.94 ? tones[2] : tones[3]);
    }
  }
  // toasted brown patches
  for (let i = 0; i < 5; i++) blob(t, Math.floor(r() * N), Math.floor(r() * N), 3 + Math.floor(r() * 3), 2 + Math.floor(r() * 2), '#a8692a', r);
  for (let i = 0; i < 4; i++) blob(t, Math.floor(r() * N), Math.floor(r() * N), 2 + Math.floor(r() * 3), 2, '#e8b866', r);
  // crumb pores (dark holes with a lit rim)
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(r() * N);
    const y = Math.floor(r() * N);
    t.set(x, y, '#8a5a24');
    t.set(x + 1, y, '#9a6a2c');
    t.set(x, y - 1, '#f0c47a');
  }
  // crust cracks
  for (let i = 0; i < 3; i++) {
    let x = Math.floor(r() * N);
    let y = Math.floor(r() * N);
    for (let k = 0; k < 5 + Math.floor(r() * 4); k++) {
      t.set(x, y, '#8a5a24');
      x += r() < 0.5 ? 1 : 0;
      y += r() < 0.6 ? 1 : 0;
    }
  }
  // sesame seeds: cream grain with a dark underside
  const seeds = 3 + Math.floor(r() * 2);
  for (let i = 0; i < seeds; i++) {
    const x = Math.floor(r() * N);
    const y = Math.floor(r() * N);
    const horiz = r() < 0.5;
    t.set(x, y, '#fff2c8');
    t.set(x + (horiz ? 1 : 0), y + (horiz ? 0 : 1), '#f0d896');
    t.set(x + (horiz ? 0 : 1), y + (horiz ? 1 : 0), '#7a4a1c');
    t.set(x + 1, y + 1, '#7a4a1c');
  }
  return t.toTexture();
}

// ---------------- mustard cobble ----------------

function makeMustardCobble(seed: number): THREE.CanvasTexture {
  const r = seededRand(seed);
  const t = new Tile();
  const CELL = 8;
  const G = N / CELL;
  const pts: { x: number; y: number; hue: number }[] = [];
  for (let gy = 0; gy < G; gy++) {
    for (let gx = 0; gx < G; gx++) {
      pts.push({
        x: gx * CELL + CELL / 2 + (r() - 0.5) * 3.2,
        y: gy * CELL + CELL / 2 + (r() - 0.5) * 3.2,
        hue: r(),
      });
    }
  }
  const stone = [
    ['#fbe46a', '#f2d02c', '#d9ae1a', '#b88a14'],
    ['#f6dc52', '#e8c524', '#cfa418', '#aa7e12'],
  ];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let d1 = 1e9, d2 = 1e9, best = pts[0];
      for (const p of pts) {
        // wrapped distance for seamless tiling
        let dx = Math.abs(x + 0.5 - p.x);
        let dy = Math.abs(y + 0.5 - p.y);
        if (dx > N / 2) dx = N - dx;
        if (dy > N / 2) dy = N - dy;
        const d = Math.hypot(dx * 1.0, dy * 1.12);
        if (d < d1) { d2 = d1; d1 = d; best = p; } else if (d < d2) d2 = d;
      }
      const edge = d2 - d1;
      if (edge < 1.1) { t.set(x, y, '#a8231f'); continue; } // ketchup mortar
      if (edge < 2.0) { t.set(x, y, '#b8861a'); continue; } // toasted rim
      const sx = x + 0.5 - best.x;
      const sy = y + 0.5 - best.y;
      const light = -(sx * 0.6 + sy * 0.8) / 4 + (r() - 0.5) * 0.35;
      const pal = stone[best.hue < 0.5 ? 0 : 1];
      t.set(x, y, light > 0.45 ? pal[0] : light > -0.2 ? pal[1] : light > -0.7 ? pal[2] : pal[3]);
    }
  }
  // mortar highlights and a little toast scorch
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r() * N);
    const y = Math.floor(r() * N);
    if (t.get(x, y) === '#f2d02c' || t.get(x, y) === '#e8c524') t.set(x, y, '#b8861a');
  }
  return t.toTexture();
}

// ---------------- grill plate ----------------

function makeGrillPlate(seed: number): THREE.CanvasTexture {
  const r = seededRand(seed);
  const t = new Tile();
  const iron = ['#2a2e3a', '#232733', '#1c1f2a', '#151822'];
  const phase = Math.floor(r() * 4);
  const barH = 8; // 4 bars across 32px
  const glowBase = 0.75 + (seed % 3) * 0.08;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = r();
      t.set(x, y, v < 0.5 ? iron[0] : v < 0.8 ? iron[1] : v < 0.95 ? iron[2] : iron[3]);
    }
  }
  for (let b = 0; b < N / barH; b++) {
    const y0 = b * barH + phase;
    // bar rows: glow rim, hot core, glow rim
    const rows = ['#7a2c0e', '#c4430f', '#ff7a1a', '#ffb347', '#ff7a1a', '#c4430f'];
    for (let k = 0; k < rows.length; k++) {
      for (let x = 0; x < N; x++) {
        // flicker along the bar
        const f = Math.sin((x + b * 5 + seed) * 0.7) * 0.5 + r() * 0.4;
        let c = rows[k];
        if (f > 0.55 * glowBase + 0.2 && k > 0 && k < rows.length - 1) c = rows[Math.max(0, k - 1)];
        if (f < -0.35 && k === 3) c = '#ffd27a';
        t.set(x, y0 + 1 + k, c);
      }
    }
    // soft ember glow bleeding on the iron
    for (let x = 0; x < N; x++) {
      if (r() < 0.6) t.set(x, y0, '#3a2224');
      if (r() < 0.6) t.set(x, y0 + 7, '#3a2224');
    }
  }
  // cross-bar brace with rivets (period 16 -> seamless)
  const bx = (seed * 5) % 16;
  for (const cx of [bx, bx + 16]) {
    for (let y = 0; y < N; y++) {
      t.set(cx, y, '#3a3f50');
      t.set(cx + 1, y, '#2c303d');
      t.set(cx - 1, y, '#11151d');
      t.set(cx + 2, y, '#11151d');
    }
    for (let y = 2; y < N; y += 8) {
      t.set(cx, y, '#8d93a3');
      t.set(cx + 1, y, '#5f6577');
      t.set(cx, y + 1, '#262a38');
    }
  }
  // scorch flecks
  for (let i = 0; i < 6; i++) t.set(Math.floor(r() * N), Math.floor(r() * N), '#ff9a3a');
  return t.toTexture();
}

export function createHotDogTiles(): {
  bun_turf: THREE.CanvasTexture[];
  mustard_cobble: THREE.CanvasTexture[];
  grill_plate: THREE.CanvasTexture[];
} {
  return {
    bun_turf: [11, 29, 47, 83].map(makeBunTurf),
    mustard_cobble: [5, 17, 41].map(makeMustardCobble),
    grill_plate: [3, 8, 14].map(makeGrillPlate),
  };
}
