import { Direction8, PlayerClass, PlayerState } from '../sim/types';
import { WING_CHARGE_TIME } from '../data/items';

export const FRAME_WIDTH = 88;
export const FRAME_HEIGHT = 72;
export const SOLE = 65;
export const ATLAS_COLUMNS = 16;
export const POSE_COUNT = 60;
export const DIRECTION_ROWS = Math.ceil(POSE_COUNT / ATLAS_COLUMNS);
const attackStart = 20;
const attackFrames = 5;

export const DIRECTIONS: Record<Direction8, [number, boolean]> = {
  S: [0, false], SE: [1, false], E: [2, false], NE: [3, false], N: [4, false],
  NW: [3, true], W: [2, true], SW: [1, true],
};

export function currentHeroPose(player: Readonly<PlayerState>, landing: number, reduceMotion: boolean): number {
  if (player.attackAnimTimer > 0) {
    const elapsed = player.attackAnimDuration - player.attackAnimTimer;
    // Warrior pulse skills replay the swing per pulse: triple cleaves (tier 2 and 3) and Tempest Thrust (tier 3).
    const warrior = player.className === 'Warrior';
    const triple = warrior && player.jobTier >= 2 && player.lastSkillSlot === 1;
    const thrust = warrior && player.jobTier === 3 && player.lastSkillSlot === 0;
    const period = triple ? .115 : thrust ? .08 : 0;
    // Twin Wing Scissor holds the wind-up (phases 0-1) through the whole charge, then swings 2-4 as the swords shear.
    const wing = warrior && player.jobTier === 3 && player.lastSkillSlot === 3 && player.attackAnimDuration > WING_CHARGE_TIME;
    const swing = player.attackAnimDuration - WING_CHARGE_TIME;
    const progress = wing
      ? (elapsed < WING_CHARGE_TIME ? (elapsed / WING_CHARGE_TIME) * .3 : .32 + ((elapsed - WING_CHARGE_TIME) / swing) * .68)
      : period && elapsed < period * 3 ? (elapsed % period) / period : period ? .9 : elapsed / player.attackAnimDuration;
    const phase = progress < 0.13 ? 0 : progress < 0.32 ? 1 : progress < 0.56 ? 2 : progress < 0.81 ? 3 : 4;
    return attackStart + (player.grounded ? 0 : 20) + player.lastSkillSlot * attackFrames + phase;
  }
  if (player.hitFlashTimer > 0.13) return 19;
  if (!player.grounded) {
    if (player.doubleJumpAnimTimer > 0.15) return 15;
    if (player.doubleJumpAnimTimer > 0.04) return 16;
    if (Math.abs(player.vy) < 2.3) return 13;
    if (player.vy > 0) return player.animTime < 0.075 ? 11 : 12;
    return 14;
  }
  if (landing > 0) return landing > 0.07 ? 17 : 18;
  if (player.animState === 'walk') return 3 + Math.floor(player.animTime * 13) % 8;
  if (reduceMotion) return 0;
  const beat = player.animTime % 3.8;
  return beat > 3.64 ? 2 : beat % 1.8 < 0.9 ? 0 : 1;
}

// Poses in the character's local profile: body lean and dip, weapon hand, free hand,
// weapon angle (zero points forward) and bowstring draw.
type Gesture = readonly [number, number, number, number, number, number, number, number];
type Clip = readonly [Gesture, Gesture, Gesture, Gesture, Gesture];
const gestures: Record<PlayerClass, readonly [Clip, Clip, Clip, Clip]> = {
  Warrior: [
    [[-2,1,2,-6,-6,3,-142,0], [0,1,8,-4,-7,2,-80,0], [3,2,15,2,-7,6,-12,0], [4,3,13,8,-5,8,34,0], [1,1,9,8,-4,6,-47,0]],
    [[-3,3,-2,-5,-4,4,-166,0], [-2,2,1,-8,-4,-2,-117,0], [4,2,12,-3,-2,2,-24,0], [5,4,14,6,1,6,35,0], [2,2,9,8,-4,6,-36,0]],
    [[-2,4,3,7,-7,3,-30,0], [2,3,9,4,-7,5,-12,0], [5,3,15,3,-9,7,-3,0], [6,2,16,3,-8,8,2,0], [2,3,10,7,-4,6,-35,0]],
    [[-1,4,6,7,-6,5,-50,0], [-2,2,3,-5,-8,-2,-97,0], [-1,-1,6,-9,-10,-7,-83,0], [0,0,9,-8,-11,-7,-67,0], [0,2,9,2,-7,4,-65,0]],
  ],
  Mage: [
    [[-1,1,7,6,-2,5,-98,0], [-2,1,5,1,2,1,-105,0], [2,2,12,1,7,3,-24,0], [3,1,13,4,5,5,-11,0], [0,1,10,6,-2,6,-68,0]],
    [[-2,3,5,7,1,8,-115,0], [-2,2,4,-3,3,0,-97,0], [2,2,10,-4,8,-1,-58,0], [4,3,14,2,7,4,-18,0], [1,2,9,7,-1,5,-64,0]],
    [[-2,3,2,4,-1,2,-145,0], [-1,4,1,-1,2,-1,-128,0], [2,1,10,-4,-8,-4,-56,0], [3,0,12,0,-10,2,-42,0], [1,1,9,5,-4,4,-71,0]],
    [[0,3,8,6,0,4,-60,0], [-2,2,8,-4,-6,-3,-78,0], [-1,-1,8,-10,-9,-8,-80,0], [2,1,11,-5,5,-5,-43,0], [1,1,10,4,0,1,-69,0]],
  ],
  Archer: [
    [[-1,2,8,6,3,5,-10,0], [-1,1,11,1,1,1,-6,4], [0,1,14,0,-4,-1,-5,9], [1,1,15,0,-8,-1,-3,0], [0,2,10,5,-3,5,-9,0]],
    [[-2,3,7,6,3,7,-16,0], [-2,2,10,0,1,-1,-17,5], [0,2,14,-2,-5,-1,-16,10], [2,2,15,-2,-8,0,-13,0], [0,2,11,4,-4,5,-10,0]],
    [[1,4,8,5,3,4,6,2], [-2,4,12,1,-3,2,8,6], [-4,1,14,-1,-4,0,13,8], [-4,0,15,1,-8,0,16,0], [-1,3,10,6,-4,5,3,0]],
    [[-1,3,9,3,2,4,-29,2], [-2,2,9,-3,-1,2,-46,5], [-3,1,9,-8,-4,2,-62,9], [-2,0,9,-9,-8,4,-66,0], [0,1,11,-2,-3,6,-35,0]],
  ],
};

export interface HeroPose {
  lean: number;
  dip: number;
  hand: [number, number];
  free: [number, number];
  angle: number;
  draw: number;
  nearFoot: [number, number];
  farFoot: [number, number];
  cloth: number;
  blink: boolean;
  skill: number;
  phase: number;
}

const stride = [[6,0], [3,0], [-1,0], [-5,0], [-6,-2], [-3,-5], [1,-5], [5,-2]];

export function heroPose(cls: PlayerClass, frame: number): HeroPose {
  const pose: HeroPose = {
    lean: 0, dip: 0, hand: [9,7], free: [-6,7], angle: cls === 'Archer' ? -15 : -73,
    draw: 0, nearFoot: [2,0], farFoot: [-2,-1], cloth: 0, blink: frame === 2, skill: -1, phase: 0,
  };
  if (frame < 3) {
    if (frame === 1) { pose.dip = 1; pose.angle -= 4; pose.free[0]--; }
  } else if (frame <= 10) {
    const i = frame - 3;
    const near = stride[i], far = stride[(i + 4) % 8];
    pose.nearFoot = [near[0], near[1]];
    pose.farFoot = [far[0], far[1] - 1];
    pose.dip = [1,0,-1,0][i % 4];
    pose.lean = 1;
    pose.hand = [8 - near[0] / 2, 6 - Math.abs(near[0]) / 3];
    pose.free = [-5 - far[0] / 2, 6 - Math.abs(far[0]) / 3];
    pose.angle += near[0] * 2;
    pose.cloth = -3 - (i % 4);
  } else if (frame < attackStart) {
    // Takeoff, rise, apex, descent, boost launch, boost trail, landing, stand, flinch.
    const movement = [
      [1,-1,4,-2,-4,0,2,-2,-2], [2,-1,6,-7,-5,-3,2,-5,-5],
      [1,0,6,-8,-5,-6,0,-6,-7], [-1,0,4,-1,-5,-4,2,-3,-6],
      [4,1,8,-8,-9,-5,2,-5,-9], [3,0,6,-6,-8,-3,3,-3,-8],
      [2,5,4,0,-4,-1,-2,2,-3], [1,2,3,0,-3,-1,-1,1,-1],
      [-3,3,3,-2,-5,-3,-4,-3,3],
    ][frame - 11];
    const [lean,dip,nx,ny,fx,fy,hx,hy,cloth] = movement;
    pose.lean = lean; pose.dip = dip;
    pose.nearFoot = [nx,ny]; pose.farFoot = [fx,fy];
    pose.hand = [8 + hx,6 + hy]; pose.free = [-6 - hx,6 + hy];
    pose.cloth = cloth;
    pose.angle += hy * 3;
  } else {
    const index = (frame - attackStart) % 20;
    const skill = Math.floor(index / attackFrames), phase = index % attackFrames;
    const [lean,dip,hx,hy,fx,fy,angle,draw] = gestures[cls][skill][phase];
    pose.lean = lean; pose.dip = dip; pose.hand = [hx,hy]; pose.free = [fx,fy];
    pose.angle = angle; pose.draw = draw; pose.skill = skill; pose.phase = phase;
    pose.cloth = -Math.abs(lean) - phase;
    const airborne = frame >= attackStart + 20;
    pose.nearFoot = [airborne ? 7 : 3 + Math.max(0,lean), airborne ? -7 : 0];
    pose.farFoot = [airborne ? -6 : -4 - Math.max(0,lean / 2), airborne ? -4 : -1];
  }
  return pose;
}
