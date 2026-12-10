import { createHotDogTiles } from './hotDogTiles';
import { roadTiles } from './silkRoadArt';
import * as THREE from 'three';
import { SurfaceType } from '../sim/types';
import { canvasToPixelTexture, createPixelSurface, px, seededRand } from './pixelArt';

export interface TileTextureSet {
  surfaces: Record<SurfaceType, THREE.CanvasTexture[]>;
  cliffEarthWall: THREE.CanvasTexture;
  mountainRockWall: THREE.CanvasTexture;
  snowCliffWall: THREE.CanvasTexture;
  obsidianWall: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  ruinWall: THREE.CanvasTexture;
  cloudWallSide: THREE.CanvasTexture;
  woodSide: THREE.CanvasTexture;
  iceWater: THREE.CanvasTexture;
  lavaTex: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  barrelSide: THREE.CanvasTexture;
  barrelTop: THREE.CanvasTexture;
  barkTex: THREE.CanvasTexture;
  deadBarkTex: THREE.CanvasTexture;
  oakLeafTex: THREE.CanvasTexture;
  pineLeafTex: THREE.CanvasTexture;
  snowPineLeafTex: THREE.CanvasTexture;
  bushLeafTex: THREE.CanvasTexture;
  pillarStoneTex: THREE.CanvasTexture;
  mossyRockTex: THREE.CanvasTexture;
  houseWallTex: THREE.CanvasTexture;
  houseRoofTex: THREE.CanvasTexture;
  ruinedWallTex: THREE.CanvasTexture;
  ruinedRoofTex: THREE.CanvasTexture;
  dummy: THREE.CanvasTexture;
  signpost: THREE.CanvasTexture;
  fence: THREE.CanvasTexture;
  lantern: THREE.CanvasTexture;
}

function makeGrassTile(seed: number, style: 'meadow' | 'flower' | 'hill'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);

  // Rich 32-bit layered greens
  const base = style === 'hill' ? '#4d9646' : '#529b47';
  const dark1 = style === 'hill' ? '#3d7d3c' : '#43853c';
  const dark2 = '#356b34';
  const hi1 = style === 'hill' ? '#63b052' : '#67b354';
  const hi2 = '#82c962';

  px(ctx, 0, 0, 32, 32, base);

  // Soft mottled organic patches (breaks flat look)
  for (let i = 0; i < 18; i++) {
    const bx = Math.floor(rand() * 28);
    const by = Math.floor(rand() * 28);
    const bw = 2 + Math.floor(rand() * 5);
    const bh = 2 + Math.floor(rand() * 4);
    px(ctx, bx, by, bw, bh, rand() > 0.5 ? dark1 : hi1);
  }

  // Pixel micro-texture dithering
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const r = rand();
      if (r < 0.08) px(ctx, x, y, 1, 1, dark1);
      else if (r < 0.13) px(ctx, x, y, 1, 1, hi1);
      else if (r < 0.15) px(ctx, x, y, 1, 1, hi2);
    }
  }

  // Hand-drawn 32-bit grass blade tufts
  const tuftCount = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < tuftCount; i++) {
    const tx = 2 + Math.floor(rand() * 27);
    const ty = 3 + Math.floor(rand() * 26);
    px(ctx, tx, ty + 1, 2, 1, dark2);
    px(ctx, tx, ty - 1, 1, 2, dark1);
    px(ctx, tx + 1, ty - 2, 1, 3, hi1);
    px(ctx, tx + 2, ty - 1, 1, 2, hi2);
  }

  if (style === 'flower') {
    const flowerPalettes: Array<[string, string]> = [
      ['#ffe066', '#f08c00'],
      ['#e7f5ff', '#74c0fc'],
      ['#ffc9c9', '#ff6b6b'],
      ['#eebefa', '#ae3ec9'],
    ];
    const count = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const fx = 3 + Math.floor(rand() * 25);
      const fy = 3 + Math.floor(rand() * 25);
      const [petal, core] = flowerPalettes[Math.floor(rand() * flowerPalettes.length)];
      px(ctx, fx, fy + 2, 2, 1, dark2); // tiny stem shadow
      px(ctx, fx - 1, fy, 3, 1, petal);
      px(ctx, fx, fy - 1, 1, 3, petal);
      px(ctx, fx, fy, 1, 1, core);
    }
  }

  return canvasToPixelTexture(canvas);
}

function makeCobbleTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#474e5c'); // cool dark mortar

  // Two interlocking 32-bit stone masonry layouts
  const stones: Array<[number, number, number, number]> =
    seed % 2 === 0
      ? [
          [1, 1, 9, 7],
          [11, 1, 10, 6],
          [22, 1, 9, 7],
          [1, 9, 6, 7],
          [8, 8, 11, 8],
          [20, 9, 11, 7],
          [1, 17, 10, 6],
          [12, 17, 9, 7],
          [22, 17, 9, 6],
          [1, 24, 7, 7],
          [9, 25, 11, 6],
          [21, 24, 10, 7],
        ]
      : [
          [1, 1, 11, 6],
          [13, 1, 9, 7],
          [23, 1, 8, 6],
          [1, 8, 8, 8],
          [10, 9, 12, 7],
          [23, 8, 8, 8],
          [1, 17, 11, 7],
          [13, 17, 8, 6],
          [22, 17, 9, 7],
          [1, 25, 9, 6],
          [11, 24, 10, 7],
          [22, 25, 9, 6],
        ];

  const tones = ['#8a92a3', '#969eb0', '#7e8696', '#9ea6b8'];
  for (const [x, y, w, h] of stones) {
    const base = tones[Math.floor(rand() * tones.length)];
    px(ctx, x, y, w, h, base);
    // Warm sunlit top-left bevel
    px(ctx, x, y, w, 1, '#bcc4d4');
    px(ctx, x, y, 1, h, '#aeb7c9');
    // Cool bottom-right shadow bevel
    px(ctx, x, y + h - 1, w, 1, '#636b7a');
    px(ctx, x + w - 1, y, 1, h, '#636b7a');
    // Surface grain
    px(ctx, x + 2, y + 2, 2, 1, '#a9b2c4');
    if (rand() < 0.28) {
      px(ctx, x + w - 2, y + h - 2, 2, 1, '#4f8245'); // subtle mortar moss
    }
  }

  return canvasToPixelTexture(canvas);
}

function makeCobbleMosaicTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  // Subtle weathered antique sandstone/slate flagstones with natural variation (no loud repeating squares!)
  px(ctx, 0, 0, 32, 32, '#5e6678');
  const tones = ['#9aa4b6', '#8d97aa', '#a6afc0', '#858fa2', '#b0a695'];
  const variant = seed % 4;

  // Varied interlocking flagstone slab layout per seed variant
  const slabs: Array<[number, number, number, number]> =
    variant === 0
      ? [[1, 1, 18, 13], [20, 1, 11, 19], [1, 15, 11, 16], [13, 15, 6, 16], [20, 21, 11, 10]]
      : variant === 1
        ? [[1, 1, 13, 18], [15, 1, 16, 11], [15, 13, 16, 18], [1, 20, 13, 11]]
        : variant === 2
          ? [[1, 1, 15, 14], [17, 1, 14, 14], [1, 16, 10, 15], [12, 16, 19, 15]]
          : [[1, 1, 20, 11], [22, 1, 9, 17], [1, 13, 12, 18], [14, 13, 7, 18], [22, 19, 9, 12]];

  for (const [x, y, w, h] of slabs) {
    const base = tones[Math.floor(rand() * tones.length)];
    px(ctx, x, y, w, h, base);
    px(ctx, x, y, w, 1, '#c5cee0');
    px(ctx, x, y, 1, h, '#b4bfd4');
    px(ctx, x, y + h - 1, w, 1, '#6d7587');
    px(ctx, x + w - 1, y, 1, h, '#6d7587');
    // Subtle carved sandstone speckles
    for (let k = 0; k < 4; k++) {
      px(ctx, x + 1 + Math.floor(rand() * Math.max(1, w - 2)), y + 1 + Math.floor(rand() * Math.max(1, h - 2)), 1, 1, rand() > 0.5 ? '#c8d0df' : '#747d91');
    }
  }

  // Only occasional subtle weathered brass inlay pin or moss tuft (breaks visual repetition!)
  if (variant === 0) {
    px(ctx, 13, 13, 5, 5, '#7c6f52');
    px(ctx, 14, 14, 3, 3, '#c7ab6c');
  } else if (variant === 2) {
    px(ctx, 15, 14, 3, 2, '#51874a');
    px(ctx, 16, 14, 1, 1, '#73b364');
  } else if (variant === 3) {
    px(ctx, 19, 11, 3, 2, '#51874a');
    px(ctx, 6, 22, 2, 2, '#918365');
  }
  return canvasToPixelTexture(canvas);
}

function makeDirtTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#b08454');

  // Layered earthy patches
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rand() * 27);
    const y = Math.floor(rand() * 27);
    const w = 3 + Math.floor(rand() * 5);
    const h = 2 + Math.floor(rand() * 4);
    px(ctx, x, y, w, h, rand() > 0.5 ? '#9c7144' : '#c29663');
  }

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const r = rand();
      if (r < 0.1) px(ctx, x, y, 1, 1, '#8c6238');
      else if (r < 0.16) px(ctx, x, y, 1, 1, '#cfa674');
    }
  }

  // Scattered 32-bit pebbles with tiny shadows
  for (let i = 0; i < 5; i++) {
    const px0 = 2 + Math.floor(rand() * 27);
    const py0 = 2 + Math.floor(rand() * 27);
    px(ctx, px0, py0 + 1, 3, 2, '#734e2a');
    px(ctx, px0, py0, 3, 2, '#9fa6b0');
    px(ctx, px0, py0, 2, 1, '#cfd6e0');
  }

  return canvasToPixelTexture(canvas);
}

function makeStoneLedgeTop(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#8b97ab');

  // Chiseled edge bevels
  px(ctx, 0, 0, 32, 2, '#c0cde0');
  px(ctx, 0, 0, 2, 32, '#b0bdd1');
  px(ctx, 0, 30, 32, 2, '#5e697a');
  px(ctx, 30, 0, 2, 32, '#5e697a');

  // Carved flagstone seams
  px(ctx, 2, 15, 28, 1, '#687487');
  px(ctx, 16, 2, 1, 13, '#687487');
  px(ctx, 10, 16, 1, 14, '#687487');
  px(ctx, 2, 16, 28, 1, '#a8b5c9');

  for (let i = 0; i < 18; i++) {
    const x = 3 + Math.floor(rand() * 26);
    const y = 3 + Math.floor(rand() * 26);
    px(ctx, x, y, 2, 1, rand() > 0.5 ? '#a2afc2' : '#768296');
  }

  return canvasToPixelTexture(canvas);
}

function makeStoneRuinTop(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#7c8799');
  px(ctx, 0, 0, 32, 2, '#aeb9cc');
  px(ctx, 0, 30, 32, 2, '#4f5869');

  // Weathered cracks
  px(ctx, 4, 10, 10, 1, '#4b5463');
  px(ctx, 14, 11, 5, 1, '#4b5463');
  px(ctx, 19, 12, 1, 8, '#4b5463');
  px(ctx, 20, 20, 8, 1, '#4b5463');

  // Ancient mossy patches
  const mossSpots = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < mossSpots; i++) {
    const mx = 2 + Math.floor(rand() * 25);
    const my = 2 + Math.floor(rand() * 25);
    px(ctx, mx, my, 4, 3, '#3f7a40');
    px(ctx, mx + 1, my, 2, 2, '#5ca350');
  }

  return canvasToPixelTexture(canvas);
}

function makeCliffEarthWall(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(3312);
  // Rich earthy cliff face with overhanging grass fringe at top
  px(ctx, 0, 0, 32, 32, '#694c34');

  // Layered horizontal strata
  for (let y = 5; y < 32; y += 5) {
    px(ctx, 0, y, 32, 2, '#543b27');
    px(ctx, 0, y + 2, 32, 2, '#7d5b3f');
  }

  // Embedded rocks in cliff face
  for (let i = 0; i < 8; i++) {
    const rx = Math.floor(rand() * 26);
    const ry = 7 + Math.floor(rand() * 20);
    px(ctx, rx, ry, 5, 4, '#545e6e');
    px(ctx, rx + 1, ry, 3, 2, '#758296');
  }

  // Lush overhanging grass lip at top
  px(ctx, 0, 0, 32, 4, '#4b9444');
  px(ctx, 0, 0, 32, 2, '#6bc058');
  for (let x = 0; x < 32; x += 3) {
    const drop = 4 + Math.floor(rand() * 3);
    px(ctx, x, 3, 3, drop - 2, '#3a7838');
    px(ctx, x + 1, 3, 2, drop - 3, '#529b47');
  }

  return canvasToPixelTexture(canvas);
}

function makeStoneWallSide(mossy: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(mossy ? 6109 : 5109);
  px(ctx, 0, 0, 32, 32, '#3c4554');

  // 4 rows of detailed chiseled masonry blocks
  for (let row = 0; row < 4; row++) {
    const y = row * 8 + 1;
    const offset = (row % 2) * 6;
    for (let x = -offset; x < 32; x += 11) {
      const bx = Math.max(1, x);
      const bw = Math.min(10, 31 - bx);
      if (bw < 3) continue;
      const shade = rand() > 0.5 ? '#687487' : '#5c677a';
      px(ctx, bx, y, bw, 6, shade);
      px(ctx, bx, y, bw, 1, '#8c99ad');
      px(ctx, bx, y + 5, bw, 1, '#475161');
    }
  }

  if (mossy) {
    for (let x = 1; x < 30; x += 5) {
      const len = 3 + Math.floor(rand() * 7);
      px(ctx, x, 0, 3, len, '#3a753d');
      px(ctx, x + 1, 0, 2, len - 1, '#58a34b');
    }
  }

  return canvasToPixelTexture(canvas);
}

function makeWoodDeckTop(isBridge: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(isBridge ? 8812 : 8412);
  px(ctx, 0, 0, 32, 32, isBridge ? '#9e6c3c' : '#8f5f34');

  // 4 rich timber planks with grain & iron bolts
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    px(ctx, 0, y, 32, 1, '#be8952');
    px(ctx, 0, y + 1, 32, 5, row % 2 === 0 ? '#9c6b3b' : '#916236');
    px(ctx, 0, y + 6, 32, 1, '#6e4724');
    px(ctx, 0, y + 7, 32, 1, '#472d16');

    // Wood grain streaks
    for (let g = 0; g < 3; g++) {
      const gx = Math.floor(rand() * 24);
      px(ctx, gx, y + 2 + (g % 3), 5 + Math.floor(rand() * 5), 1, '#7d522a');
    }

    // Iron bolt heads
    px(ctx, 3, y + 3, 2, 2, '#3d4654');
    px(ctx, 3, y + 3, 1, 1, '#7a879c');
    px(ctx, 27, y + 3, 2, 2, '#3d4654');
    px(ctx, 27, y + 3, 1, 1, '#7a879c');
  }

  if (isBridge) {
    // Side rail trims along East/West edges of north-south bridge
    px(ctx, 0, 0, 2, 32, '#59371a');
    px(ctx, 30, 0, 2, 32, '#59371a');
  }

  return canvasToPixelTexture(canvas);
}

function makeWoodSide(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  px(ctx, 0, 0, 32, 32, '#4a2e16');
  // Vertical support beams & cross timber
  for (let x = 2; x < 30; x += 7) {
    px(ctx, x, 0, 5, 32, '#734a24');
    px(ctx, x + 1, 0, 2, 32, '#8c5d30');
  }
  px(ctx, 0, 0, 32, 3, '#3b2411');
  px(ctx, 0, 14, 32, 3, '#5c3a1c');
  px(ctx, 0, 14, 32, 1, '#7d522a');
  return canvasToPixelTexture(canvas);
}

function makeWaterTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#1f6aa0');

  // Layered pixel water depths & subtle caustic bands
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rand() * 26);
    const y = Math.floor(rand() * 28);
    px(ctx, x, y, 5 + Math.floor(rand() * 6), 2, rand() > 0.45 ? '#2980bd' : '#185685');
  }

  // Crisp 32-bit surface ripples & bright specular glints
  px(ctx, 3, 5, 8, 1, '#5cbef2');
  px(ctx, 5, 6, 4, 1, '#b8e8ff');
  px(ctx, 17, 13, 9, 1, '#5cbef2');
  px(ctx, 19, 14, 4, 1, '#dff6ff');
  px(ctx, 6, 22, 8, 1, '#5cbef2');
  px(ctx, 8, 23, 3, 1, '#ffffff');
  px(ctx, 20, 27, 7, 1, '#154b75');

  return canvasToPixelTexture(canvas);
}

function makeCrateTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  px(ctx, 0, 0, 32, 32, '#472b14');
  px(ctx, 2, 2, 28, 28, '#a6703a');
  px(ctx, 4, 4, 24, 24, '#8f5d2d');

  // Plank seams & woodgrain
  for (let y = 9; y <= 22; y += 6) {
    px(ctx, 4, y, 24, 1, '#613c1b');
    px(ctx, 4, y + 1, 24, 1, '#b88046');
  }

  // Outer beveled wooden frame
  px(ctx, 2, 2, 28, 3, '#c78f52');
  px(ctx, 2, 27, 28, 3, '#734820');
  px(ctx, 2, 2, 3, 28, '#c78f52');
  px(ctx, 27, 2, 3, 28, '#734820');

  // Diagonal reinforcement brace
  for (let i = 5; i < 25; i++) {
    px(ctx, i, i, 3, 2, '#bd8548');
    px(ctx, i, i + 2, 2, 1, '#5e3b1b');
  }

  // Iron corner brackets & rivets
  const corners: Array<[number, number]> = [
    [1, 1],
    [26, 1],
    [1, 26],
    [26, 26],
  ];
  for (const [cx, cy] of corners) {
    px(ctx, cx, cy, 5, 5, '#3b4554');
    px(ctx, cx + 1, cy + 1, 3, 3, '#5d6b80');
    px(ctx, cx + 1, cy + 1, 1, 1, '#98a8bf');
  }
  return canvasToPixelTexture(canvas);
}

function makeBarrelSide(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  px(ctx, 0, 0, 32, 32, '#69401f');
  for (let x = 1; x < 31; x += 5) {
    px(ctx, x, 0, 4, 32, '#996333');
    px(ctx, x + 1, 0, 2, 32, '#b37840');
    px(ctx, x + 4, 0, 1, 32, '#4a2b13');
  }
  // Iron hoops
  for (const hy of [5, 22]) {
    px(ctx, 0, hy, 32, 4, '#363f4d');
    px(ctx, 0, hy, 32, 1, '#778599');
    px(ctx, 0, hy + 3, 32, 1, '#202630');
  }
  return canvasToPixelTexture(canvas);
}

function makeBarrelTop(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  px(ctx, 0, 0, 32, 32, '#4a2b13');
  px(ctx, 2, 2, 28, 28, '#9c6635');
  for (let y = 6; y < 28; y += 6) {
    px(ctx, 3, y, 26, 1, '#633d1c');
    px(ctx, 3, y + 1, 26, 1, '#b87f48');
  }
  px(ctx, 2, 2, 28, 2, '#c78f56');
  return canvasToPixelTexture(canvas);
}

function makeDummyTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 44);
  // Sturdy wooden base & post
  px(ctx, 9, 39, 14, 4, '#3d2412');
  px(ctx, 10, 40, 12, 2, '#734824');
  px(ctx, 14, 26, 4, 15, '#4d2e17');
  px(ctx, 15, 26, 2, 14, '#87562b');

  // Crossbar arms
  px(ctx, 4, 16, 24, 4, '#4d2e17');
  px(ctx, 5, 17, 22, 2, '#996433');
  px(ctx, 5, 17, 22, 1, '#b87e46');

  // Straw torso with leather trim
  px(ctx, 9, 13, 14, 16, '#5e431a');
  px(ctx, 10, 14, 12, 14, '#cfa34c');
  px(ctx, 11, 14, 10, 13, '#e6bd65');

  // Painted bullseye target on chest
  px(ctx, 12, 17, 8, 8, '#f8f9fa');
  px(ctx, 13, 18, 6, 6, '#e03131');
  px(ctx, 15, 20, 2, 2, '#ffffff');

  // Rope belt
  px(ctx, 9, 26, 14, 2, '#59371a');
  px(ctx, 10, 26, 12, 1, '#8c5a2b');

  // Straw head with burlap shading
  px(ctx, 11, 4, 10, 10, '#5e431a');
  px(ctx, 12, 5, 8, 8, '#cfa34c');
  px(ctx, 13, 5, 6, 6, '#edd07b');
  px(ctx, 13, 2, 6, 3, '#b88c3b');
  return canvasToPixelTexture(canvas);
}

function makeLanternTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(28, 44);
  // Iron base & post
  px(ctx, 10, 40, 8, 3, '#232a36');
  px(ctx, 12, 14, 4, 27, '#2a3240');
  px(ctx, 13, 14, 2, 27, '#465266');
  // Cross bracket
  px(ctx, 8, 12, 12, 2, '#2a3240');
  // Lantern roof
  px(ctx, 9, 5, 10, 3, '#232a36');
  px(ctx, 11, 3, 6, 2, '#3b4557');
  // Glowing warm amber lantern glass
  px(ctx, 10, 8, 8, 7, '#2a3240');
  px(ctx, 11, 9, 6, 5, '#ffae33');
  px(ctx, 12, 10, 4, 3, '#ffe885');
  px(ctx, 13, 10, 2, 2, '#ffffff');
  return canvasToPixelTexture(canvas);
}

function makeSignpostTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 36);
  px(ctx, 14, 18, 4, 17, '#472b14');
  px(ctx, 15, 18, 2, 16, '#87562b');
  px(ctx, 4, 6, 24, 14, '#472b14');
  px(ctx, 5, 7, 22, 12, '#b37d46');
  px(ctx, 5, 7, 22, 2, '#cfa06b');
  px(ctx, 8, 11, 16, 2, '#4f3218');
  px(ctx, 8, 15, 11, 2, '#4f3218');
  return canvasToPixelTexture(canvas);
}

function makeFenceTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 28);
  px(ctx, 3, 4, 5, 24, '#472b14');
  px(ctx, 4, 5, 3, 23, '#8c5a2b');
  px(ctx, 4, 5, 1, 22, '#b37b42');
  px(ctx, 24, 4, 5, 24, '#472b14');
  px(ctx, 25, 5, 3, 23, '#8c5a2b');
  px(ctx, 25, 5, 1, 22, '#b37b42');

  for (const ry of [8, 17]) {
    px(ctx, 0, ry, 32, 5, '#472b14');
    px(ctx, 0, ry + 1, 32, 3, '#9c6734');
    px(ctx, 0, ry + 1, 32, 1, '#c28a52');
  }
  return canvasToPixelTexture(canvas);
}

function makeSnowTile(seed: number, isHill: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, isHill ? '#dcebf7' : '#e8f3fc');

  // Soft icy blue snowdrifts & wind ripples
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rand() * 26);
    const y = Math.floor(rand() * 28);
    px(ctx, x, y, 4 + Math.floor(rand() * 5), 2, rand() > 0.45 ? '#c6def2' : '#f7fbff');
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(rand() * 30);
    const y = Math.floor(rand() * 30);
    px(ctx, x, y, 1, 1, rand() > 0.5 ? '#ffffff' : '#9cc2e3');
  }
  return canvasToPixelTexture(canvas);
}

function makeMountainRockTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#697485');
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(rand() * 26);
    const y = Math.floor(rand() * 26);
    const w = 3 + Math.floor(rand() * 5);
    const h = 2 + Math.floor(rand() * 4);
    px(ctx, x, y, w, h, rand() > 0.5 ? '#555f70' : '#818ea1');
  }
  // Craggy highlight streaks & frost dust
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rand() * 28);
    const y = Math.floor(rand() * 28);
    px(ctx, x, y, 3, 1, '#a9b6c9');
    if (rand() < 0.35) px(ctx, x, y + 1, 2, 1, '#d8ebf7');
  }
  return canvasToPixelTexture(canvas);
}

function makeSnowCliffWall(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(9941);
  px(ctx, 0, 0, 32, 32, '#4d586b');
  for (let y = 6; y < 32; y += 6) {
    px(ctx, 0, y, 32, 2, '#3a4354');
    px(ctx, 0, y + 2, 32, 3, '#637187');
  }
  // Thick overhanging alpine snowdrift lip at top
  px(ctx, 0, 0, 32, 5, '#e8f3fc');
  px(ctx, 0, 0, 32, 2, '#ffffff');
  for (let x = 0; x < 32; x += 3) {
    const drop = 5 + Math.floor(rand() * 4);
    px(ctx, x, 4, 3, drop - 3, '#b8d4eb');
    px(ctx, x + 1, 4, 2, drop - 4, '#e8f3fc');
  }
  return canvasToPixelTexture(canvas);
}

function makeIceWaterTile(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  px(ctx, 0, 0, 32, 32, '#5ca8d6');
  px(ctx, 2, 5, 11, 2, '#9cd6f7');
  px(ctx, 16, 12, 12, 2, '#bfe8ff');
  px(ctx, 5, 21, 10, 2, '#9cd6f7');
  px(ctx, 18, 26, 8, 1, '#e6f7ff');
  px(ctx, 10, 10, 2, 2, '#ffffff');
  px(ctx, 24, 18, 2, 2, '#ffffff');
  return canvasToPixelTexture(canvas);
}

function makePixelBarkTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  px(ctx, 0, 0, 16, 16, '#5c3a21');
  for (let x = 0; x < 16; x += 4) {
    px(ctx, x, 0, 1, 16, '#3d2412');
    px(ctx, x + 1, 0, 2, 16, '#754b2a');
    px(ctx, x + 2, (x * 3) % 12, 1, 5, '#8f5e36');
  }
  return canvasToPixelTexture(canvas);
}

function makePixelFoliageTex(
  seed: number,
  dark: string,
  mid: string,
  hi: string,
  accent?: string,
): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 16, 16, mid);
  for (let y = 0; y < 16; y += 2) {
    for (let x = 0; x < 16; x += 2) {
      const r = rand();
      if (r < 0.3) px(ctx, x, y, 2, 2, dark);
      else if (r < 0.65) px(ctx, x, y, 2, 2, hi);
      else if (accent && r > 0.88) px(ctx, x, y, 2, 2, accent);
    }
  }
  // Crisp pixel leaf clusters
  for (let i = 0; i < 14; i++) {
    px(ctx, Math.floor(rand() * 15), Math.floor(rand() * 15), 2, 1, rand() > 0.5 ? hi : dark);
  }
  return canvasToPixelTexture(canvas);
}

function makePixelPillarStoneTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 32);
  px(ctx, 0, 0, 16, 32, '#8692a6');
  // Vertical fluted grooves + weathered pixel cracks + moss specks
  for (let x = 0; x < 16; x += 4) {
    px(ctx, x, 0, 1, 32, '#5c6678');
    px(ctx, x + 1, 0, 1, 32, '#b2bed1');
  }
  px(ctx, 0, 10, 16, 1, '#545e70');
  px(ctx, 0, 22, 16, 1, '#545e70');
  px(ctx, 3, 6, 3, 6, '#3f7d41');
  px(ctx, 4, 7, 2, 4, '#5eb356');
  px(ctx, 10, 18, 3, 7, '#3f7d41');
  return canvasToPixelTexture(canvas);
}

function makePixelMossyRockTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  const rand = seededRand(8123);
  px(ctx, 0, 0, 16, 16, '#6e7a8f');
  for (let y = 0; y < 16; y += 2) {
    for (let x = 0; x < 16; x += 2) {
      const r = rand();
      if (r < 0.28) px(ctx, x, y, 2, 2, '#515c6e');
      else if (r < 0.52) px(ctx, x, y, 2, 2, '#919eb5');
      else if (y < 6 && r > 0.65) px(ctx, x, y, 2, 2, '#4c9448');
    }
  }
  return canvasToPixelTexture(canvas);
}

function makeObsidianTile(seed: number, isAsh: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, isAsh ? '#3d363e' : '#26212b');
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(rand() * 26);
    const y = Math.floor(rand() * 26);
    px(ctx, x, y, 3 + Math.floor(rand() * 4), 2 + Math.floor(rand() * 3), rand() > 0.5 ? '#4c434f' : '#1d1921');
  }
  // Subtle glowing magma fissure cracks
  if (rand() < 0.65) {
    px(ctx, 6, 14, 12, 1, '#ff5400');
    px(ctx, 9, 14, 5, 1, '#ffbe0b');
  }
  return canvasToPixelTexture(canvas);
}

function makeLavaTile(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(9771);
  // Deep glowing crimson-orange magma base
  px(ctx, 0, 0, 32, 32, '#c92a14');

  // Dark cooled volcanic crust rafts floating on molten magma
  const crusts: Array<[number, number, number, number]> = [
    [2, 2, 7, 4],
    [18, 4, 8, 5],
    [9, 13, 8, 4],
    [22, 19, 7, 5],
    [3, 23, 8, 5],
  ];
  for (const [cx, cy, cw, ch] of crusts) {
    px(ctx, cx, cy, cw, ch, '#5c1710');
    px(ctx, cx + 1, cy + 1, cw - 2, ch - 2, '#361314');
  }

  // Bright molten rivers & golden-white hot bubbles
  px(ctx, 10, 5, 6, 2, '#ff6d00');
  px(ctx, 11, 5, 4, 1, '#ffdd57');
  px(ctx, 2, 11, 6, 2, '#ff5400');
  px(ctx, 18, 12, 10, 2, '#ff7b00');
  px(ctx, 20, 12, 5, 1, '#fff3b0');
  px(ctx, 12, 21, 8, 2, '#ff6d00');
  px(ctx, 14, 21, 4, 1, '#ffdd57');
  px(ctx, 13, 28, 9, 2, '#ff5400');
  for (let i = 0; i < 8; i++) {
    px(ctx, Math.floor(rand() * 30), Math.floor(rand() * 30), 2, 1, rand() > 0.5 ? '#ffbe0b' : '#ff6d00');
  }
  return canvasToPixelTexture(canvas);
}

function makeTownPlazaTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#8a7e6e');
  for (let y = 1; y < 31; y += 8) {
    for (let x = 1; x < 31; x += 8) {
      const shade = rand() > 0.5 ? '#d9ccb8' : '#cbbca6';
      px(ctx, x, y, 7, 7, shade);
      px(ctx, x, y, 7, 1, '#efe5d6');
      px(ctx, x, y + 6, 7, 1, '#a89a86');
    }
  }
  return canvasToPixelTexture(canvas);
}

function makeHouseWallTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  px(ctx, 0, 0, 16, 16, '#e6dac5');
  px(ctx, 0, 0, 2, 16, '#5c3b20');
  px(ctx, 14, 0, 2, 16, '#5c3b20');
  px(ctx, 0, 0, 16, 2, '#5c3b20');
  px(ctx, 0, 14, 16, 2, '#5c3b20');
  // Warm lit window
  px(ctx, 5, 5, 6, 6, '#3d2817');
  px(ctx, 6, 6, 4, 4, '#ffd166');
  px(ctx, 7, 6, 1, 4, '#5c3b20');
  px(ctx, 6, 8, 4, 1, '#5c3b20');
  return canvasToPixelTexture(canvas);
}

function makeHouseRoofTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  px(ctx, 0, 0, 16, 16, '#8f342c');
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 0, y, 16, 1, '#b8463b');
    px(ctx, 0, y + 3, 16, 1, '#5e201b');
  }
  return canvasToPixelTexture(canvas);
}

function makeCloudStoneTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#c8d6e6');
  px(ctx, 0, 0, 32, 2, '#eef5ff');
  px(ctx, 0, 30, 32, 2, '#8fa1b8');
  // Weathered marble joints & century-old cracks
  px(ctx, 0, 15, 32, 1, '#7c8ea6');
  px(ctx, 15, 0, 1, 15, '#7c8ea6');
  px(ctx, 8, 16, 1, 16, '#7c8ea6');
  for (let i = 0; i < 16; i++) {
    px(ctx, Math.floor(rand() * 28), Math.floor(rand() * 28), 3, 2, rand() > 0.5 ? '#dce6f5' : '#a9bad0');
  }
  // Faint mossy cracks from 100 years of abandonment
  px(ctx, 4, 14, 5, 2, '#628a73');
  px(ctx, 21, 24, 4, 2, '#628a73');
  return canvasToPixelTexture(canvas);
}

function makeBrokenPlazaTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#5c6678');
  for (let y = 1; y < 31; y += 8) {
    for (let x = 1; x < 31; x += 8) {
      if (rand() < 0.16) {
        // Missing/broken flagstone revealing overgrown pale moss & rubble
        px(ctx, x, y, 7, 7, '#4f6d63');
        px(ctx, x + 2, y + 2, 3, 2, '#7da18f');
      } else {
        const shade = rand() > 0.5 ? '#9fa9ba' : '#8e98ab';
        px(ctx, x, y, 7, 7, shade);
        px(ctx, x, y, 7, 1, '#c4cede');
        px(ctx, x, y + 6, 7, 1, '#667082');
        if (rand() < 0.4) px(ctx, x + 2, y + 3, 3, 1, '#4b5466'); // crack
      }
    }
  }
  return canvasToPixelTexture(canvas);
}

function makeCloudStepTile(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  px(ctx, 0, 0, 32, 32, '#dce8f7');
  px(ctx, 0, 0, 32, 3, '#ffffff');
  px(ctx, 0, 29, 32, 3, '#98adc9');
  // Subtle sky-gold inlay trim along stairs
  px(ctx, 2, 0, 2, 32, '#c9b36b');
  px(ctx, 28, 0, 2, 32, '#c9b36b');
  px(ctx, 4, 15, 24, 1, '#b6c9e0');
  return canvasToPixelTexture(canvas);
}

function makeCloudTurfTile(seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, '#9ebdb8');
  for (let i = 0; i < 20; i++) {
    px(ctx, Math.floor(rand() * 27), Math.floor(rand() * 27), 4, 3, rand() > 0.5 ? '#c4deda' : '#7ea39e');
  }
  for (let i = 0; i < 8; i++) {
    px(ctx, Math.floor(rand() * 28), Math.floor(rand() * 28), 3, 2, '#e8f4fa');
  }
  return canvasToPixelTexture(canvas);
}

function makeCloudWallSide(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(8441);
  px(ctx, 0, 0, 32, 32, '#7d92ad');
  px(ctx, 0, 0, 32, 5, '#e8f2fc');
  px(ctx, 0, 5, 32, 3, '#bfd1e6');
  for (let y = 10; y < 30; y += 6) {
    px(ctx, 0, y, 32, 2, '#5c6f87');
    px(ctx, 0, y + 2, 32, 2, '#90a6c2');
  }
  for (let x = 2; x < 30; x += 6) {
    px(ctx, x, 4, 2, 6 + Math.floor(rand() * 8), '#587d6b'); // hanging 100-year vines
  }
  return canvasToPixelTexture(canvas);
}

function makeRuinedWallTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  px(ctx, 0, 0, 16, 16, '#878d96');
  px(ctx, 0, 0, 2, 16, '#484d54');
  px(ctx, 14, 0, 2, 16, '#484d54');
  px(ctx, 0, 0, 16, 2, '#484d54');
  px(ctx, 0, 14, 16, 2, '#484d54');
  // Dark shattered unlit window (uninhabited 100 years)
  px(ctx, 5, 5, 6, 6, '#232830');
  px(ctx, 6, 6, 4, 4, '#14171c');
  // Cracks & hanging moss
  px(ctx, 2, 3, 3, 1, '#3a404a');
  px(ctx, 11, 10, 3, 2, '#517360');
  px(ctx, 3, 11, 2, 3, '#517360');
  return canvasToPixelTexture(canvas);
}

function makeRuinedRoofTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  px(ctx, 0, 0, 16, 16, '#4f5a69');
  for (let y = 0; y < 16; y += 4) {
    px(ctx, 0, y, 16, 1, '#6c798c');
    px(ctx, 0, y + 3, 16, 1, '#323a45');
  }
  // Missing shingle holes & moss
  px(ctx, 4, 4, 3, 3, '#232830');
  px(ctx, 10, 9, 3, 2, '#4f7360');
  return canvasToPixelTexture(canvas);
}

function makeDeadBarkTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(16, 16);
  px(ctx, 0, 0, 16, 16, '#6e737a');
  for (let x = 0; x < 16; x += 4) {
    px(ctx, x, 0, 1, 16, '#454a52');
    px(ctx, x + 1, 0, 2, 16, '#878e96');
  }
  return canvasToPixelTexture(canvas);
}

function makeFrontierTile(seed: number, brine: boolean, charged: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  const shadow = brine ? '#498782' : '#393547';
  const mid = brine ? '#74a99c' : '#59546a';
  const light = brine ? '#b2d3b8' : '#81778c';
  const glow = brine ? '#c1fff0' : '#ffe59d';
  px(ctx, 0, 0, 32, 32, mid);
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(rand() * 29), y = Math.floor(rand() * 30);
    px(ctx, x, y, 2 + rand() * 4, 1, i % 3 ? shadow : light);
  }
  if (brine) {
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(rand() * 23), y = Math.floor(rand() * 25);
      px(ctx, x, y + 2, 5, 1, light);
      px(ctx, x + 4, y, 5, 2, light);
    }
  } else {
    px(ctx, 0, 0, 32, 1, shadow);
    px(ctx, 0, 16, 32, 1, shadow);
    px(ctx, 8, 1, 1, 15, shadow);
    px(ctx, 24, 17, 1, 15, shadow);
  }
  if (charged) {
    const accent = brine ? '#2a777f' : '#bd924f';
    for (let d = -7; d <= 7; d++) {
      const w = 7 - Math.abs(d);
      px(ctx, 16 - w, 16 + d, w * 2 + 1, 1, accent);
      if (Math.abs(d) < 5) px(ctx, 16 - Math.floor(w / 2), 16 + d, w, 1, glow);
    }
    px(ctx, 15, 4, 2, 5, glow);
    px(ctx, 15, 24, 2, 4, glow);
    px(ctx, 4, 15, 5, 2, glow);
    px(ctx, 24, 15, 4, 2, glow);
  }
  return canvasToPixelTexture(canvas);
}

function makeAlienTile(seed: number, crater: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const rand = seededRand(seed);
  px(ctx, 0, 0, 32, 32, crater ? '#1d1438' : '#261b47');
  for (let i = 0; i < 20; i++) {
    const bx = Math.floor(rand() * 28);
    const by = Math.floor(rand() * 28);
    px(ctx, bx, by, 2 + Math.floor(rand() * 4), 2 + Math.floor(rand() * 4), crater ? '#331d5c' : '#352463');
  }
  for (let i = 0; i < 10; i++) {
    const gx = Math.floor(rand() * 30);
    const gy = Math.floor(rand() * 30);
    px(ctx, gx, gy, 2, 1, rand() > 0.45 ? '#3ef7ff' : '#ff3df2');
  }
  if (crater) {
    px(ctx, 9, 9, 14, 14, '#130b29');
    px(ctx, 11, 11, 10, 10, '#2a1854');
    px(ctx, 13, 13, 6, 6, '#3ef7ff');
    px(ctx, 14, 14, 4, 4, '#ff77f7');
  }
  return canvasToPixelTexture(canvas);
}

export function createTileTextures(): TileTextureSet {
  const lavaTex = makeLavaTile();
  const cloudStone0 = makeCloudStoneTile(9601);
  return {
    surfaces: {
      ...roadTiles(),
      ...createHotDogTiles(),
      saltstone: [14, 22, 75].map(seed => makeFrontierTile(seed, true, false)),
      brine_vent: [makeFrontierTile(39, true, true)],
      dusk_slate: [19, 53, 77].map(seed => makeFrontierTile(seed, false, false)),
      star_inlay: [makeFrontierTile(51, false, true)],
      grass: [
        makeGrassTile(4041, 'meadow'),
        makeGrassTile(4049, 'meadow'),
        makeGrassTile(4057, 'meadow'),
        makeGrassTile(4073, 'meadow'),
        makeGrassTile(4111, 'meadow'),
        makeGrassTile(4159, 'meadow'),
      ],
      grass_flower: [
        makeGrassTile(9021, 'flower'),
        makeGrassTile(9053, 'flower'),
        makeGrassTile(9097, 'flower'),
        makeGrassTile(9133, 'flower'),
      ],
      grass_hill: [
        makeGrassTile(5113, 'hill'),
        makeGrassTile(5147, 'hill'),
        makeGrassTile(5189, 'hill'),
        makeGrassTile(5227, 'hill'),
      ],
      snow: [
        makeSnowTile(7001, false),
        makeSnowTile(7019, false),
        makeSnowTile(7039, false),
        makeSnowTile(7069, false),
      ],
      snow_hill: [
        makeSnowTile(7043, true),
        makeSnowTile(7079, true),
        makeSnowTile(7103, true),
        makeSnowTile(7129, true),
      ],
      mountain_rock: [
        makeMountainRockTile(8201),
        makeMountainRockTile(8219),
        makeMountainRockTile(8243),
        makeMountainRockTile(8273),
      ],
      cobble: [
        makeCobbleTile(1002),
        makeCobbleTile(1003),
        makeCobbleTile(1014),
        makeCobbleTile(1027),
      ],
      cobble_mosaic: [
        makeCobbleMosaicTile(4100),
        makeCobbleMosaicTile(4101),
        makeCobbleMosaicTile(4102),
        makeCobbleMosaicTile(4103),
      ],
      dirt: [
        makeDirtTile(7711),
        makeDirtTile(7741),
        makeDirtTile(7789),
        makeDirtTile(7823),
      ],
      stone_ledge: [
        makeStoneLedgeTop(2201),
        makeStoneLedgeTop(2209),
        makeStoneLedgeTop(2237),
        makeStoneLedgeTop(2267),
      ],
      stone_ruin: [
        makeStoneRuinTop(3101),
        makeStoneRuinTop(3119),
        makeStoneRuinTop(3163),
        makeStoneRuinTop(3191),
      ],
      wood_deck: [makeWoodDeckTop(false)],
      wood_bridge: [makeWoodDeckTop(true)],
      water: [makeWaterTile(6601), makeWaterTile(6617)],
      obsidian: [
        makeObsidianTile(9101, false),
        makeObsidianTile(9119, false),
        makeObsidianTile(9151, false),
        makeObsidianTile(9187, false),
      ],
      volcanic_ash: [
        makeObsidianTile(9201, true),
        makeObsidianTile(9217, true),
        makeObsidianTile(9257, true),
        makeObsidianTile(9293, true),
      ],
      lava: [lavaTex],
      town_plaza: [
        makeTownPlazaTile(5501),
        makeTownPlazaTile(5519),
        makeTownPlazaTile(5557),
        makeTownPlazaTile(5581),
      ],
      sky_void: [cloudStone0],
      cloud_stone: [
        cloudStone0,
        makeCloudStoneTile(9619),
        makeCloudStoneTile(9643),
        makeCloudStoneTile(9679),
      ],
      broken_plaza: [
        makeBrokenPlazaTile(9701),
        makeBrokenPlazaTile(9723),
        makeBrokenPlazaTile(9749),
        makeBrokenPlazaTile(9781),
      ],
      cloud_step: [makeCloudStepTile()],
      cloud_turf: [
        makeCloudTurfTile(9801),
        makeCloudTurfTile(9817),
        makeCloudTurfTile(9851),
        makeCloudTurfTile(9883),
      ],
      alien_turf: [
        makeAlienTile(9901, false),
        makeAlienTile(9917, false),
        makeAlienTile(9941, false),
      ],
      alien_crater: [
        makeAlienTile(9967, true),
        makeAlienTile(9983, true),
      ],
    },
    cliffEarthWall: makeCliffEarthWall(),
    mountainRockWall: makeStoneWallSide(false),
    snowCliffWall: makeSnowCliffWall(),
    obsidianWall: makeObsidianTile(9301, false),
    stoneWall: makeStoneWallSide(false),
    ruinWall: makeStoneWallSide(true),
    cloudWallSide: makeCloudWallSide(),
    woodSide: makeWoodSide(),
    iceWater: makeIceWaterTile(),
    lavaTex,
    crate: makeCrateTexture(),
    barrelSide: makeBarrelSide(),
    barrelTop: makeBarrelTop(),
    barkTex: makePixelBarkTex(),
    deadBarkTex: makeDeadBarkTex(),
    oakLeafTex: makePixelFoliageTex(1201, '#235e32', '#378742', '#5cb554', '#7ed468'),
    pineLeafTex: makePixelFoliageTex(1301, '#164239', '#236652', '#388c6c', '#52ad85'),
    snowPineLeafTex: makePixelFoliageTex(1401, '#20524c', '#337568', '#c8e4f5', '#f2f9ff'),
    bushLeafTex: makePixelFoliageTex(1501, '#225e30', '#388c43', '#5cb554', '#ffe066'),
    pillarStoneTex: makePixelPillarStoneTex(),
    mossyRockTex: makePixelMossyRockTex(),
    houseWallTex: makeHouseWallTex(),
    houseRoofTex: makeHouseRoofTex(),
    ruinedWallTex: makeRuinedWallTex(),
    ruinedRoofTex: makeRuinedRoofTex(),
    dummy: makeDummyTexture(),
    signpost: makeSignpostTexture(),
    fence: makeFenceTexture(),
    lantern: makeLanternTexture(),
  };
}
