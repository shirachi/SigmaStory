import * as THREE from 'three';
import { CharacterAppearance, CoreSlot, DEFAULT_APPEARANCE, Direction8, EquippedGear, PlayerClass } from '../sim/types';
import { ITEM_BY_ID } from '../data/items';
import { starterEquipment } from '../sim/player';
import { itemLook } from './itemLook';
import {
  ATLAS_COLUMNS, DIRECTIONS, DIRECTION_ROWS, FRAME_HEIGHT, FRAME_WIDTH, heroPose, POSE_COUNT,
} from './heroAnimation';
import { GearLooks, makeHeroArtist, PixelFrame } from './heroArt';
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

/** Looks for each equipped slot; ids that are unknown or empty draw the class default. */
export function gearLooks(equipped?: Readonly<Pick<EquippedGear, CoreSlot>> | null): GearLooks {
  const looks: GearLooks = {};
  if (!equipped) return looks;
  for (const slot of ['weapon', 'helmet', 'armor', 'boots', 'accessory'] as const) {
    const item = equipped[slot] ? ITEM_BY_ID[equipped[slot]!] : undefined;
    looks[slot] = item ? itemLook(item) : null;
  }
  return looks;
}

export interface HeroSpriteSheet {
  readonly texture: THREE.CanvasTexture;
  portraitDataUrl: string;
  onPortraitReady(cb: (url: string) => void): void;
  setFrame(facing: Direction8, pose: number): void;
}

type Artist = ReturnType<typeof makeHeroArtist>;

/** First opaque row of a frame: tall hats and crowns lift the portrait crop by the difference. */
export function frameTop(data: Uint8ClampedArray, width: number): number {
  for (let i = 3; i < data.length; i += 4) if (data[i]) return Math.floor((i >> 2) / width);
  return 0;
}

function standingFrame(cls: PlayerClass, artist: Artist): { canvas: HTMLCanvasElement; rise: number } {
  const { ctx, canvas } = createPixelSurface(FRAME_WIDTH, FRAME_HEIGHT);
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  artist(new PixelFrame(pixels), 1, heroPose(cls, 0));
  ctx.putImageData(pixels, 0, 0);
  return { canvas, rise: Math.max(0, 14 - frameTop(pixels.data, canvas.width)) };
}

const portraitColors: Record<PlayerClass, [string, string]> = {
  Warrior: ['#47313d', '#bc745d'], Mage: ['#303452', '#8d96cb'], Archer: ['#263f3c', '#8fa67b'],
};

function framePortrait(cls: PlayerClass, image: HTMLCanvasElement, fullBody: boolean, framed = true, rise = 0): string {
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
  if (fullBody) ctx.drawImage(image, 15, 9 - Math.min(2, rise), 59, 59, 4, 3, 88, 88);
  // Tall hats and crowns lift the head crop so they are not cut off.
  else ctx.drawImage(image, 29, 14 - Math.min(6, rise), 31, 31, 1, 1, 62, 62);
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
  cls: PlayerClass, appearance = DEFAULT_APPEARANCE, equipped?: Readonly<Pick<EquippedGear, CoreSlot>> | null,
): HeroSpriteSheet {
  const looks = gearLooks(equipped);
  const artist = makeHeroArtist(cls, appearance, looks);
  const standing = standingFrame(cls, artist);
  const portraitDataUrl = framePortrait(cls, standing.canvas, false, true, standing.rise);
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
  equipped?: Readonly<Pick<EquippedGear, CoreSlot>> | null,
  framed = true,
): string {
  const looks = gearLooks(equipped);
  const standing = standingFrame(cls, makeHeroArtist(cls, appearance, looks));
  return framePortrait(cls, standing.canvas, true, framed, standing.rise);
}

export function createClassSpriteSheets(): Record<PlayerClass, HeroSpriteSheet> {
  return {
    Warrior: createCustomHeroSheet('Warrior', DEFAULT_APPEARANCE, starterEquipment('Warrior')),
    Mage: createCustomHeroSheet('Mage', DEFAULT_APPEARANCE, starterEquipment('Mage')),
    Archer: createCustomHeroSheet('Archer', DEFAULT_APPEARANCE, starterEquipment('Archer')),
  };
}
