import type { NpcDef, PizzaLook } from '../sim/types';
import { px } from './pixelArt';

/**
 * Pizza-slice folk for the Pizza Outpost (36 × 44 NPC frame): a crust band on top, a cheese-and-sauce
 * slice body narrowing to the tip, little arms and breadstick legs, plus the gear of each camp role.
 * Shapes are painted on a cell grid, then every shape gets a 1-pixel ink outline like the hot dog art.
 */

const W = 36, H = 44, CX = 18;
const OUT = '#11151d';
const CRUST = ['#f0bd66', '#d9973f', '#b06a2c'] as const;
const CHEESE = ['#ffe68a', '#f6cf4a', '#e0aa2e'] as const;
const SAUCE = '#c8452e';
const TOPPING: Record<NonNullable<PizzaLook['topping']>, readonly [string, string]> = {
  pepperoni: ['#b8322a', '#8e2420'],
  mushroom: ['#efe3c6', '#a89070'],
  olive: ['#2b2b2b', '#4a4a4a'],
  pepper: ['#5aa83c', '#3c7a28'],
};
const BANDAGE = ['#fbf7ec', '#d6cfc0'] as const;

/** Half-width of the slice body at row y (crust sits above row 11, the tip is at row 33). */
const sliceHalf = (y: number) => 12.5 - (y - 11) * (11 / 22);

export function drawPizzaNpc(ctx: CanvasRenderingContext2D, npc: NpcDef, look: PizzaLook): void {
  const grid: (string | null)[] = new Array(W * H).fill(null);
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < W && y < H) grid[y * W + x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, c);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, c: string, thick = 1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      rect(x, y, thick, thick, c);
    }
  };
  const kind = look.kind;
  const topping = TOPPING[look.topping ?? 'pepperoni'];

  // Behind the body: the captain's cape and the archer's quiver.
  if (kind === 'captain') for (let y = 12; y <= 35; y++) { const hw = 9 + (y - 12) * 0.22; rect(Math.round(CX - hw), y, Math.round(hw * 2), 1, npc.shirtColor); }
  if (kind === 'archer') {
    rect(CX - 13, 9, 4, 13, '#6b4a2a');
    for (const fx of [CX - 13, CX - 11]) { rect(fx, 6, 1, 3, '#f4f1e8'); rect(fx + 1, 7, 1, 2, SAUCE); }
  }

  // Legs and boots.
  for (const lx of [CX - 5, CX + 2]) {
    rect(lx, 32, 3, 8, '#c98f4a');
    rect(lx + 2, 32, 1, 8, '#a36c34');
    rect(lx - 1, 39, 5, 3, '#4a3525');
  }
  // Slice body: cheese with a sauce rim and a darker shaded right flank.
  for (let y = 11; y <= 33; y++) {
    const hw = sliceHalf(y);
    const x0 = Math.round(CX - hw), x1 = Math.round(CX + hw);
    for (let x = x0; x < x1; x++) {
      const edge = x === x0 || x === x1 - 1;
      set(x, y, edge ? SAUCE : x > CX + hw * 0.45 ? CHEESE[2] : x < CX - hw * 0.5 && y < 22 ? CHEESE[0] : CHEESE[1]);
    }
  }
  // Toppings, kept clear of the face.
  for (const [tx, ty] of [[CX - 7, 24], [CX + 4, 23], [CX - 2, 28], [CX + 7, 15]] as const) {
    rect(tx, ty, 3, 2, topping[0]);
    rect(tx + 1, ty - 1, 1, 1, topping[0]);
    rect(tx + 2, ty + 1, 1, 1, topping[1]);
    if (look.topping === 'olive') set(tx + 1, ty, CHEESE[1]);
  }
  // Crust band with rounded ends.
  for (let y = 6; y <= 11; y++) {
    const inset = y === 6 ? 3 : y === 7 ? 1 : 0;
    rect(CX - 13 + inset, y, 26 - inset * 2, 1, y <= 7 ? CRUST[0] : y >= 10 ? CRUST[2] : CRUST[1]);
  }
  for (const bx of [CX - 8, CX - 1, CX + 6]) set(bx, 8, CRUST[2]);
  // Arms with little mitts.
  const armY = 18;
  line(Math.round(CX - sliceHalf(armY)) - 1, armY, CX - 15, armY + 6, CRUST[1], 2);
  line(Math.round(CX + sliceHalf(armY)), armY, CX + 14, armY + 6, CRUST[1], 2);
  rect(CX - 16, armY + 6, 3, 3, CRUST[2]);
  rect(CX + 13, armY + 6, 3, 3, CRUST[2]);
  // Face.
  const dir = npc.facing === 'right' ? 1 : npc.facing === 'left' ? -1 : 0;
  for (const ex of [CX - 5 + dir, CX + 2 + dir]) { rect(ex, 14, 3, 3, OUT); set(ex, 14, '#ffffff'); }
  rect(CX - 3 + dir, 19, 6, 1, OUT);
  if (kind === 'survivor' && !look.bandaged) { set(CX - 4 + dir, 18, OUT); set(CX + 3 + dir, 18, OUT); }
  else { set(CX - 4 + dir, 20, OUT); set(CX + 3 + dir, 20, OUT); }

  // Role gear.
  if (kind === 'guard') {
    for (let y = 2; y <= 7; y++) { const hw = y === 2 ? 6 : y === 3 ? 9 : 12; rect(CX - hw, y, hw * 2, 1, y <= 3 ? '#c9d2dc' : '#9aa6b2'); }
    rect(CX - 1, 0, 2, 3, npc.accentColor);
    rect(CX + 15, 1, 2, 40, '#7a4a2a');
    rect(CX + 14, 0, 4, 2, '#c9d2dc'); set(CX + 15, -1, '#c9d2dc');
    rect(CX - 17, 20, 6, 9, '#7d8794'); rect(CX - 16, 21, 4, 7, npc.shirtColor); rect(CX - 15, 23, 2, 3, npc.accentColor);
  } else if (kind === 'archer') {
    for (let y = 3; y <= 8; y++) { const hw = y === 3 ? 5 : y === 4 ? 9 : 13; rect(CX - hw, y, hw * 2, 1, npc.shirtColor); }
    rect(CX + 9, 2, 3, 2, npc.shirtColor);
    for (let y = 10; y <= 32; y++) { const bow = Math.round(3 * Math.sin((y - 10) / 22 * Math.PI)); set(CX + 15 + bow, y, '#8a5a2a'); set(CX + 16 + bow, y, '#6b4220'); }
    line(CX + 15, 10, CX + 15, 32, '#e8e0cc');
  } else if (kind === 'captain') {
    rect(CX - 13, 5, 26, 2, npc.shirtColor);
    rect(CX + 11, 6, 3, 2, npc.shirtColor); rect(CX + 13, 8, 2, 3, npc.shirtColor);
    rect(CX - 15, 26, 2, 11, '#c9d2dc'); rect(CX - 17, 25, 6, 1, '#ffd23c'); rect(CX - 15, 23, 2, 2, '#6b4a2a');
    rect(CX - 9, 12, 3, 2, '#ffd23c'); rect(CX + 6, 12, 3, 2, '#ffd23c');
  } else if (kind === 'medic') {
    for (let y = 2; y <= 6; y++) rect(CX - 7, y, 14, 1, '#fbf7ec');
    rect(CX - 1, 2, 2, 5, SAUCE); rect(CX - 3, 3, 6, 2, SAUCE);
    rect(CX + 8, 22, 6, 6, '#8a6a4a'); rect(CX + 10, 23, 2, 4, '#fbf7ec'); rect(CX + 9, 24, 4, 2, '#fbf7ec');
  } else {
    // Survivors wear a scarf saved from home.
    rect(CX - 12, 11, 24, 2, npc.accentColor);
    rect(CX + 4, 13, 3, 4, npc.accentColor);
  }

  if (look.bandaged) {
    line(CX - 9, 21, CX + 5, 29, BANDAGE[0], 2);
    line(CX - 9, 23, CX + 5, 31, BANDAGE[1]);
    rect(CX + 6, 6, 3, 6, BANDAGE[0]); rect(CX + 8, 6, 1, 6, BANDAGE[1]);
    set(CX - 2, 25, SAUCE);
    // A sling on the left arm.
    line(CX - 14, armY + 4, CX - 8, armY + 9, BANDAGE[1], 2);
  }
  if (look.bitten) {
    for (let y = 2; y <= 10; y++) for (let x = CX + 7; x <= CX + 16; x++) {
      if (Math.hypot(x - (CX + 12), y - 5) < 3.4 || Math.hypot(x - (CX + 9), y - 5) < 2.4) grid[y * W + x] = null;
    }
  }

  // Ink outline around everything, then flush.
  const filled = grid.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (filled[y * W + x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && filled[ny * W + nx]) { grid[y * W + x] = OUT; break; }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = grid[y * W + x];
    if (c) px(ctx, x, y, 1, 1, c);
  }
}
