import type * as THREE from 'three';
import type { MobAnimFrames } from './mobSprites';
import { canvasToPixelTexture, createPixelSurface, px } from './pixelArt';

type Pose = keyof MobAnimFrames;

const INK = '#141b2a';
const ICE_DARK = '#3d7fae';
const ICE_MID = '#79c3ea';
const ICE_LIGHT = '#c6f0ff';
const FROST = '#f2fcff';
const GLOW = '#9bf6ff';
const CLOTH = '#e9e4d6';
const STITCH = '#b8433f';

/**
 * Rimebound Yaroslav: a man swallowed by a shell of shrine ice. A hunched frost giant with
 * crystal shoulders and glowing eyes, still wearing the torn, red-stitched shirt underneath.
 */
function rimeboundFrame(pose: Pose): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(48, 56);
  const cx = pose === 'attack' ? 26 : pose === 'hit' ? 22 : 24;
  const bob = pose === 'move1' ? -1 : pose === 'move2' ? 1 : pose === 'windup' ? 1 : 0;
  const base = 54;
  const rect = (x: number, y: number, w: number, h: number, c: string) => px(ctx, cx + x, y + bob, w, h, c);

  // Legs: thick ice pillars with a frost rime at the feet.
  const stride = pose === 'move1' ? 2 : pose === 'move2' ? -2 : 0;
  rect(-10 + stride, base - 14, 8, 14, INK);
  rect(-9 + stride, base - 13, 6, 12, ICE_DARK);
  rect(-8 + stride, base - 13, 2, 9, ICE_MID);
  rect(2 - stride, base - 14, 8, 14, INK);
  rect(3 - stride, base - 13, 6, 12, ICE_DARK);
  rect(4 - stride, base - 13, 2, 9, ICE_MID);
  rect(-12, base - 3, 24, 3, ICE_LIGHT);

  // Torso: a barrel of ice over the remains of an embroidered shirt.
  rect(-14, base - 36, 28, 24, INK);
  rect(-13, base - 35, 26, 22, ICE_MID);
  rect(-7, base - 33, 14, 18, CLOTH);
  for (let i = 0; i < 4; i++) rect(-5 + i * 3, base - 33, 2, 2, STITCH);
  rect(-1, base - 31, 2, 12, STITCH);
  rect(-13, base - 35, 6, 22, ICE_DARK);
  rect(7, base - 35, 6, 22, ICE_LIGHT);
  rect(-4, base - 22, 9, 6, ICE_LIGHT);
  rect(-3, base - 21, 3, 2, FROST);

  // Crystal shoulders.
  for (const side of [-1, 1]) {
    const sx = side < 0 ? -20 : 12;
    rect(sx, base - 38, 8, 8, INK);
    rect(sx + 1, base - 37, 6, 6, ICE_LIGHT);
    rect(sx + (side < 0 ? 1 : 3), base - 44, 3, 7, INK);
    rect(sx + (side < 0 ? 2 : 4), base - 43, 1, 6, FROST);
  }

  // Arms: the attack frame swings a fist of ice forward, the windup draws it back.
  const reach = pose === 'attack' ? 6 : pose === 'windup' ? -3 : 0;
  rect(-21, base - 31, 7, 16, INK);
  rect(-20, base - 30, 5, 14, ICE_DARK);
  rect(14 + reach, base - 31, 7, 16, INK);
  rect(15 + reach, base - 30, 5, 14, ICE_MID);
  rect(13 + reach, base - 17, 10, 8, INK);
  rect(14 + reach, base - 16, 8, 6, ICE_LIGHT);
  rect(-22, base - 17, 9, 7, INK);
  rect(-21, base - 16, 7, 5, ICE_MID);

  // Head: a bald dome of ice, a frost beard and two cold lights for eyes.
  rect(-8, base - 48, 16, 14, INK);
  rect(-7, base - 47, 14, 12, ICE_MID);
  rect(-6, base - 47, 9, 3, ICE_LIGHT);
  rect(-6, base - 39, 12, 5, FROST);
  rect(-5, base - 43, 3, 2, pose === 'hit' ? FROST : GLOW);
  rect(2, base - 43, 3, 2, pose === 'hit' ? FROST : GLOW);
  rect(-3, base - 38, 6, 1, ICE_DARK);
  // Icicle crown.
  for (const [x, h] of [[-6, 4], [-2, 6], [2, 5], [5, 3]] as const) {
    rect(x, base - 48 - h, 2, h, INK);
    rect(x, base - 47 - h, 1, h - 1, FROST);
  }

  if (pose === 'hit') {
    rect(-14, base - 30, 3, 2, FROST);
    rect(11, base - 24, 3, 2, FROST);
  }
  if (pose === 'windup') {
    rect(-4, base - 52, 8, 2, GLOW);
  }
  return canvasToPixelTexture(canvas);
}

export function rimeboundFrames(): MobAnimFrames {
  return {
    idle: rimeboundFrame('idle'),
    move1: rimeboundFrame('move1'),
    move2: rimeboundFrame('move2'),
    windup: rimeboundFrame('windup'),
    attack: rimeboundFrame('attack'),
    hit: rimeboundFrame('hit'),
  };
}
