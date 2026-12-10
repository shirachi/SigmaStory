import * as THREE from 'three';
import { Direction8, PlayerAnimState } from '../sim/types';
import { canvasToPixelTexture, createPixelSurface } from './pixelArt';

// 5 rows on the custom sheet (S, SE, E, NE, N) × 4 columns (idle, walk1, walk2, jump)
const ROWS = 5;
const COLS = 4;
const CELL_SIZE = 256;

const DIRECTION_MAP: Record<Direction8, { row: number; flipX: boolean }> = {
  S: { row: 0, flipX: false },
  SE: { row: 1, flipX: false },
  E: { row: 2, flipX: false },
  NE: { row: 3, flipX: false },
  N: { row: 4, flipX: false },
  NW: { row: 3, flipX: true },
  W: { row: 2, flipX: true },
  SW: { row: 1, flipX: true },
};

export interface WarriorSpriteSheet {
  texture: THREE.CanvasTexture;
  portraitDataUrl: string;
  onPortraitReady(cb: (dataUrl: string) => void): void;
  setFrame(facing: Direction8, animState: PlayerAnimState, animTime: number): void;
}

/**
 * Finds the 5 horizontal row bands dynamically by scanning empty transparent rows,
 * preventing any tall jump frame (especially N/NE/NW) from ever getting its head clipped!
 */
function detectBands(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  expectedCount: number,
  vertical: boolean,
): Array<[number, number]> {
  const limit = vertical ? height : width;
  const cross = vertical ? width : height;
  const occupied = new Uint8Array(limit);

  for (let i = 0; i < limit; i++) {
    for (let j = 0; j < cross; j++) {
      const idx = vertical ? (i * width + j) * 4 + 3 : (j * width + i) * 4 + 3;
      if (data[idx] > 20) {
        occupied[i] = 1;
        break;
      }
    }
  }

  const bands: Array<[number, number]> = [];
  let inBand = false;
  let start = 0;
  for (let i = 0; i < limit; i++) {
    if (occupied[i] && !inBand) {
      inBand = true;
      start = i;
    } else if (!occupied[i] && inBand) {
      inBand = false;
      if (i - start >= 24) {
        bands.push([start, i]);
      }
    }
  }
  if (inBand && limit - start >= 24) {
    bands.push([start, limit]);
  }

  if (bands.length === expectedCount) {
    return bands;
  }

  // Fallback to uniform slicing with generous margin if bands merged
  const step = limit / expectedCount;
  const fallback: Array<[number, number]> = [];
  for (let k = 0; k < expectedCount; k++) {
    fallback.push([Math.floor(k * step), Math.floor((k + 1) * step)]);
  }
  return fallback;
}

/**
 * Normalizes a 5x4 sprite sheet into uniform 256x256 cells with:
 * 1) Dynamic band detection so NO frame's head is ever cut off on jump frames.
 * 2) Generous top headroom (26px) and consistent foot baseline.
 * 3) Horizontal centering by the FEET (bottom 20% of pixels) so the Warrior stands
 *    dead-center on its ground shadow regardless of cape/sword overhang!
 */
function buildAlignedSheet(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  portraitDataUrl: string;
} {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const srcSurface = createPixelSurface(w, h);
  srcSurface.ctx.drawImage(img, 0, 0);
  const srcData = srcSurface.ctx.getImageData(0, 0, w, h).data;

  const rowBands = detectBands(srcData, w, h, ROWS, true);
  const colBands = detectBands(srcData, w, h, COLS, false);

  const out = createPixelSurface(CELL_SIZE * COLS, CELL_SIZE * ROWS);
  let portraitBounds: { x: number; y: number; w: number; h: number } | null = null;

  // Use a single consistent scale across all frames based on the tallest sprite
  let maxSpriteH = 1;
  let maxSpriteW = 1;
  const cellBoxes: Array<
    Array<{ minX: number; minY: number; maxX: number; maxY: number; footCenterX: number } | null>
  > = [];

  for (let row = 0; row < ROWS; row++) {
    cellBoxes[row] = [];
    const [ry0, ry1] = rowBands[row];
    for (let col = 0; col < COLS; col++) {
      const [rx0, rx1] = colBands[col];
      let minX = rx1;
      let minY = ry1;
      let maxX = rx0;
      let maxY = ry0;

      for (let y = ry0; y < ry1; y++) {
        for (let x = rx0; x < rx1; x++) {
          if (srcData[(y * w + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX <= minX || maxY <= minY) {
        cellBoxes[row][col] = null;
        continue;
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (bh > maxSpriteH) maxSpriteH = bh;
      if (bw > maxSpriteW) maxSpriteW = bw;

      // Compute horizontal center of the Warrior's FEET (bottom 22% of sprite height)
      // so billowing cape or extended sword never shifts the boots off the ground shadow!
      const footBandTop = Math.floor(maxY - bh * 0.22);
      let footMinX = maxX;
      let footMaxX = minX;
      for (let y = footBandTop; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (srcData[(y * w + x) * 4 + 3] > 30) {
            if (x < footMinX) footMinX = x;
            if (x > footMaxX) footMaxX = x;
          }
        }
      }
      const footCenterX = footMaxX >= footMinX ? (footMinX + footMaxX) / 2 : (minX + maxX) / 2;

      cellBoxes[row][col] = { minX, minY, maxX, maxY, footCenterX };
      if (row === 0 && col === 0) {
        portraitBounds = { x: minX, y: minY, w: bw, h: bh };
      }
    }
  }

  // Reserve generous headroom & side margin so no pixel ever touches cell boundaries
  const uniformScale = Math.min((CELL_SIZE - 32) / maxSpriteH, (CELL_SIZE - 28) / maxSpriteW, 1.0);

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const box = cellBoxes[row][col];
      if (!box) continue;

      const bw = box.maxX - box.minX + 1;
      const bh = box.maxY - box.minY + 1;
      const drawW = Math.round(bw * uniformScale);
      const drawH = Math.round(bh * uniformScale);

      // Align footCenterX strictly to CELL_SIZE / 2 (clamped inside cell so nothing clips)
      const footOffsetInSprite = (box.footCenterX - box.minX) * uniformScale;
      const idealDestX = Math.round(CELL_SIZE / 2 - footOffsetInSprite);
      const clampedLocalX = Math.max(4, Math.min(CELL_SIZE - drawW - 4, idealDestX));
      const destX = col * CELL_SIZE + clampedLocalX;
      const destY = (row + 1) * CELL_SIZE - drawH - 8;

      out.ctx.drawImage(img, box.minX, box.minY, bw, bh, destX, destY, drawW, drawH);
    }
  }

  // Generate crisp HUD portrait zoomed on the South-facing idle Warrior's head & shoulders
  const portrait = createPixelSurface(64, 64);
  portrait.ctx.fillStyle = '#1e2738';
  portrait.ctx.fillRect(0, 0, 64, 64);
  if (portraitBounds) {
    const cropSize = Math.round(portraitBounds.w * 0.78);
    const cropX = portraitBounds.x + Math.round((portraitBounds.w - cropSize) / 2);
    const cropY = Math.max(0, portraitBounds.y - Math.round(cropSize * 0.04));
    portrait.ctx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, 64, 64);
  }

  return {
    canvas: out.canvas,
    portraitDataUrl: portrait.canvas.toDataURL('image/png'),
  };
}

export function createWarriorSpriteSheet(sheetUrl = '/assets/warrior.png'): WarriorSpriteSheet {
  const placeholder = createPixelSurface(CELL_SIZE * COLS, CELL_SIZE * ROWS);
  const texture = canvasToPixelTexture(placeholder.canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1 / COLS, 1 / ROWS);
  texture.offset.set(0, 1 - 1 / ROWS);

  const portraitCallbacks: Array<(url: string) => void> = [];
  let portraitDataUrl = '';

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const aligned = buildAlignedSheet(img);
    texture.image = aligned.canvas;
    texture.needsUpdate = true;
    portraitDataUrl = aligned.portraitDataUrl;
    for (const cb of portraitCallbacks) {
      cb(portraitDataUrl);
    }
  };
  img.src = sheetUrl;

  return {
    texture,
    get portraitDataUrl() {
      return portraitDataUrl;
    },
    onPortraitReady(cb: (dataUrl: string) => void): void {
      if (portraitDataUrl) {
        cb(portraitDataUrl);
      } else {
        portraitCallbacks.push(cb);
      }
    },
    setFrame(facing: Direction8, animState: PlayerAnimState, animTime: number): void {
      const { row, flipX } = DIRECTION_MAP[facing];

      let col = 0;
      if (animState === 'jump' || animState === 'fall') {
        col = 3;
      } else if (animState === 'walk') {
        const cycle = [1, 0, 2, 0];
        col = cycle[Math.floor(animTime * 9.5) % cycle.length];
      } else {
        col = 0;
      }

      if (flipX) {
        texture.repeat.x = -1 / COLS;
        texture.offset.x = (col + 1) / COLS;
      } else {
        texture.repeat.x = 1 / COLS;
        texture.offset.x = col / COLS;
      }

      texture.offset.y = 1 - (row + 1) / ROWS;
    },
  };
}
