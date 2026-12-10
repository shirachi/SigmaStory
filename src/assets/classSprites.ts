import * as THREE from 'three';
import { CharacterAppearance, DEFAULT_APPEARANCE, Direction8, EquippedGear, PlayerClass } from '../sim/types';
import { ITEM_BY_ID } from '../data/items';
import {
  ATLAS_COLUMNS, DIRECTIONS, DIRECTION_ROWS, FRAME_HEIGHT, FRAME_WIDTH, heroPose, POSE_COUNT,
} from './heroAnimation';
import { makeHeroArtist, PixelFrame } from './heroArt';
import { canvasToPixelTexture, createPixelSurface } from './pixelArt';

export const SKIN_SWATCHES = [
  { name: 'Porcelain', hex: '#fde0c8' },
  { name: 'Peach', hex: '#f1c29b' },
  { name: 'Warm Tan', hex: '#d99e6e' },
  { name: 'Olive', hex: '#b88354' },
  { name: 'Chestnut', hex: '#8c5838' },
  { name: 'Deep', hex: '#593622' },
];

export const HAIR_COLORS = [
  { name: 'Espresso', hex: '#3a2618' },
  { name: 'Midnight', hex: '#1c202c' },
  { name: 'Golden', hex: '#d9a841' },
  { name: 'Auburn', hex: '#9e3b24' },
  { name: 'Silver', hex: '#cfd9e6' },
  { name: 'Cobalt', hex: '#2f52a3' },
];

export function isWearingRags(armor: string | null): boolean {
  return !armor || ['warrior_rags', 'mage_rags', 'archer_rags'].includes(armor);
}

export interface HeroSpriteSheet {
  readonly texture: THREE.CanvasTexture;
  portraitDataUrl: string;
  onPortraitReady(cb: (url: string) => void): void;
  setFrame(facing: Direction8, pose: number): void;
}

type Artist = ReturnType<typeof makeHeroArtist>;

function standingFrame(cls: PlayerClass, artist: Artist): HTMLCanvasElement {
  const { ctx, canvas } = createPixelSurface(FRAME_WIDTH, FRAME_HEIGHT);
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  artist(new PixelFrame(pixels), 1, heroPose(cls, 0));
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

const portraitColors: Record<PlayerClass, [string, string]> = {
  Warrior: ['#47313d', '#bc745d'], Mage: ['#303452', '#8d96cb'], Archer: ['#263f3c', '#8fa67b'],
};

function framePortrait(cls: PlayerClass, image: HTMLCanvasElement, fullBody: boolean, framed = true): string {
  const size = fullBody ? 96 : 64;
  const { ctx, canvas } = createPixelSurface(size, size);
  const [base, rim] = portraitColors[cls];
  if (framed) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1e2433';
    ctx.fillRect(4, size - 7, size - 8, 2);
    ctx.fillStyle = rim;
    for (const x of [3, size - 8]) {
      ctx.fillRect(x, 3, 5, 1);
      ctx.fillRect(x, size - 4, 5, 1);
    }
  }
  if (fullBody) ctx.drawImage(image, 15, 9, 59, 59, 4, 3, 88, 88);
  else ctx.drawImage(image, 29, 14, 31, 31, 1, 1, 62, 62);
  return canvas.toDataURL('image/png');
}

function bakeTexture(cls: PlayerClass, artist: Artist): THREE.CanvasTexture {
  const rows = 5 * DIRECTION_ROWS;
  const { canvas, ctx } = createPixelSurface(FRAME_WIDTH * ATLAS_COLUMNS, FRAME_HEIGHT * rows);
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const frame = new PixelFrame(pixels);
  for (let poseId = 0; poseId < POSE_COUNT; poseId++) {
    const pose = heroPose(cls, poseId);
    frame.x = poseId % ATLAS_COLUMNS * FRAME_WIDTH;
    for (let facing = 0; facing < 5; facing++) {
      frame.y = (facing * DIRECTION_ROWS + Math.floor(poseId / ATLAS_COLUMNS)) * FRAME_HEIGHT;
      artist(frame, facing, pose);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = canvasToPixelTexture(canvas);
  texture.repeat.set(1 / ATLAS_COLUMNS, 1 / rows);
  texture.offset.set(0, 1 - 1 / rows);
  return texture;
}

export function createCustomHeroSheet(
  cls: PlayerClass, appearance = DEFAULT_APPEARANCE, wearingRags = true,
): HeroSpriteSheet {
  const artist = makeHeroArtist(cls, appearance, wearingRags);
  const portraitDataUrl = framePortrait(cls, standingFrame(cls, artist), false);
  let texture: THREE.CanvasTexture | undefined;
  let lastPose = -1, lastFacing: Direction8 | undefined;
  return {
    get texture() { return texture ??= bakeTexture(cls, artist); },
    portraitDataUrl,
    onPortraitReady(cb) { cb(portraitDataUrl); },
    setFrame(facing, pose) {
      if (pose === lastPose && facing === lastFacing) return;
      const [direction, flip] = DIRECTIONS[facing];
      const column = pose % ATLAS_COLUMNS, rows = 5 * DIRECTION_ROWS;
      this.texture.repeat.x = (flip ? -1 : 1) / ATLAS_COLUMNS;
      this.texture.offset.set(
        (column + (flip ? 1 : 0)) / ATLAS_COLUMNS,
        1 - (direction * DIRECTION_ROWS + Math.floor(pose / ATLAS_COLUMNS) + 1) / rows,
      );
      lastPose = pose;
      lastFacing = facing;
    },
  };
}

export function renderCharacterPreviewDataUrl(
  cls: PlayerClass,
  appearance: CharacterAppearance,
  wearingRags = true,
  equipped?: EquippedGear,
  framed = true,
): string {
  const frame = standingFrame(cls, makeHeroArtist(cls, appearance, wearingRags));
  if (equipped) {
    const fctx = frame.getContext('2d');
    if (fctx) {
      fctx.imageSmoothingEnabled = false;
      const rarityTint = (id: string | null): string | null => {
        if (!id) return null;
        const item = ITEM_BY_ID[id];
        if (!item) return null;
        if (item.rarity === 'legendary') return '#f5c451';
        if (item.rarity === 'epic') return '#c084fc';
        if (item.rarity === 'rare') return '#60a5fa';
        if (item.rarity === 'uncommon') return '#5ce1a5';
        return '#b8c4d9';
      };
      // Render crisp pixel helmet crest/crown on head when helmet equipped
      const helmCol = rarityTint(equipped.helmet);
      if (helmCol) {
        fctx.fillStyle = '#192032';
        fctx.fillRect(36, 17, 17, 6);
        fctx.fillStyle = helmCol;
        fctx.fillRect(37, 18, 15, 4);
        fctx.fillStyle = '#fff5cf';
        fctx.fillRect(42, 16, 5, 2);
      }
      // Subtle breastplate trim tint matching equipped armor rarity
      const armCol = rarityTint(equipped.armor);
      if (armCol && !wearingRags) {
        fctx.fillStyle = armCol;
        fctx.fillRect(40, 41, 9, 2);
        fctx.fillRect(43, 43, 3, 4);
      }
      // Boots trim glint when boots equipped
      const bootCol = rarityTint(equipped.boots);
      if (bootCol) {
        fctx.fillStyle = bootCol;
        fctx.fillRect(38, 63, 4, 2);
        fctx.fillRect(46, 63, 4, 2);
      }
    }
  }
  return framePortrait(cls, frame, true, framed);
}

export function createClassSpriteSheets(): Record<PlayerClass, HeroSpriteSheet> {
  return {
    Warrior: createCustomHeroSheet('Warrior'),
    Mage: createCustomHeroSheet('Mage'),
    Archer: createCustomHeroSheet('Archer'),
  };
}
