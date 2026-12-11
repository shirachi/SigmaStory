import * as THREE from 'three';
import { MobKind, NpcDef } from '../sim/types';
import { canvasToPixelTexture, createPixelSurface, px } from './pixelArt';
import { roadFrames } from './silkRoadArt';
import { frontierFrames } from './frontierSprites';
import { createHotDogMobSprites } from './hotDogSprites';
import { drawPizzaNpc } from './pizzaSprites';
import { rimeboundFrames } from './placeSprites';

export interface MobAnimFrames {
  idle: THREE.CanvasTexture;
  move1: THREE.CanvasTexture;
  move2: THREE.CanvasTexture;
  windup: THREE.CanvasTexture;
  attack: THREE.CanvasTexture;
  hit: THREE.CanvasTexture;
}

export type MobSpriteSet = Record<MobKind, MobAnimFrames>;

function drawEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      const nx = x / rx;
      const ny = y / ry;
      if (nx * nx + ny * ny <= 1.0) {
        px(ctx, cx + x, cy + y, 1, 1, color);
      }
    }
  }
}

function makeSlimeFrame(pose: 'idle' | 'hop' | 'attack' | 'hit', snow: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 28);
  const cx = pose === 'attack' ? 18 : 16;
  const rx = pose === 'hop' ? 9.5 : pose === 'attack' ? 12.2 : pose === 'hit' ? 12.0 : 11.2;
  const ry = pose === 'hop' ? 10.5 : pose === 'attack' ? 7.8 : pose === 'hit' ? 7.2 : 8.5;
  const cy = pose === 'hop' ? 16 : 19;

  const outline = snow ? '#162d47' : '#13301f';
  const baseDark = snow ? '#3a86c4' : '#1f7a44';
  const bodyMid = snow ? '#6ec3f5' : '#38b85c';
  const topHi = snow ? '#c7ecff' : '#6ce07c';

  drawEllipse(ctx, cx, cy, rx + 1.3, ry + 1.3, outline);
  drawEllipse(ctx, cx, cy, rx, ry, baseDark);
  drawEllipse(ctx, cx, cy - 1, rx - 1.2, ry - 1.3, bodyMid);
  drawEllipse(ctx, cx - 1, cy - 3, rx - 3.6, ry - 3.8, topHi);
  px(ctx, cx - 6, cy - 5, 3, 2, '#ffffff');
  if (snow) {
    px(ctx, cx - 2, cy - ry - 2, 2, 3, '#e8f7ff');
    px(ctx, cx + 1, cy - ry - 3, 2, 4, '#ffffff');
  }

  if (pose === 'hit') {
    px(ctx, cx - 5, cy - 1, 2, 2, outline);
    px(ctx, cx + 3, cy - 1, 2, 2, outline);
  } else if (pose === 'attack') {
    px(ctx, cx - 5, cy - 2, 3, 2, outline);
    px(ctx, cx + 2, cy - 2, 3, 2, outline);
    px(ctx, cx - 2, cy + 2, 5, 2, outline);
  } else {
    px(ctx, cx - 5, cy - 1, 2, 3, outline);
    px(ctx, cx + 3, cy - 1, 2, 3, outline);
    px(ctx, cx - 5, cy - 1, 1, 1, '#ffffff');
    px(ctx, cx + 3, cy - 1, 1, 1, '#ffffff');
  }
  return canvasToPixelTexture(canvas);
}

function makeGoblinFrame(
  pose: 'idle' | 'walk1' | 'walk2' | 'windup' | 'attack' | 'hit',
  snow: boolean,
): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 36);
  const cx = pose === 'attack' ? 17 : 16;
  const bob = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
  const baseY = 34 + bob;

  const outline = '#161b22';
  const skinDark = snow ? '#5c8aa6' : '#3e7335';
  const skinMid = snow ? '#82b6d4' : '#5ca148';
  const skinHi = snow ? '#b4dcf2' : '#84c965';
  const tunicMid = snow ? '#3f5d87' : '#785030';
  const tunicHi = snow ? '#e8f3fc' : '#9c6a42';
  const clubMid = snow ? '#7cc6f5' : '#7a4d26';

  const lx = pose === 'walk1' ? cx - 5 : cx - 4;
  const rx = pose === 'walk2' ? cx + 4 : cx + 2;
  px(ctx, lx, baseY - 6, 4, 6, outline);
  px(ctx, lx + 1, baseY - 5, 2, 4, skinDark);
  px(ctx, rx, baseY - 6, 4, 6, outline);
  px(ctx, rx + 1, baseY - 5, 2, 4, skinMid);

  px(ctx, cx - 6, baseY - 16, 12, 11, outline);
  px(ctx, cx - 5, baseY - 15, 10, 9, tunicMid);
  px(ctx, cx - 4, baseY - 15, 8, 3, tunicHi);

  // Club
  if (pose === 'windup') {
    px(ctx, cx + 5, baseY - 29, 5, 13, outline);
    px(ctx, cx + 6, baseY - 28, 3, 11, clubMid);
  } else if (pose === 'attack') {
    px(ctx, cx + 4, baseY - 15, 11, 5, outline);
    px(ctx, cx + 5, baseY - 14, 9, 3, clubMid);
  } else {
    px(ctx, cx + 6, baseY - 20, 4, 11, outline);
    px(ctx, cx + 7, baseY - 19, 2, 9, clubMid);
  }

  // Ears & Head
  px(ctx, cx - 12, baseY - 23, 6, 4, outline);
  px(ctx, cx - 11, baseY - 22, 5, 2, skinMid);
  px(ctx, cx + 6, baseY - 23, 6, 4, outline);
  px(ctx, cx + 6, baseY - 22, 5, 2, skinMid);

  px(ctx, cx - 6, baseY - 27, 12, 12, outline);
  px(ctx, cx - 5, baseY - 26, 10, 10, skinMid);
  px(ctx, cx - 4, baseY - 26, 8, 3, skinHi);

  px(ctx, cx - 4, baseY - 22, 3, 2, '#ffe066');
  px(ctx, cx + 1, baseY - 22, 3, 2, '#ffe066');
  px(ctx, cx - 2, baseY - 18, 5, 1, outline);
  return canvasToPixelTexture(canvas);
}

// --- NEW MOB 1: FOREST MUSHROOM (35 HP) ---
function makeMushroomFrame(pose: 'idle' | 'move' | 'attack' | 'hit'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 32);
  const cx = 16;
  const bob = pose === 'move' ? -2 : pose === 'attack' ? -1 : 0;
  const baseY = 30 + bob;
  const out = '#1a151c';

  // Plump cream stem
  px(ctx, cx - 6, baseY - 13, 12, 12, out);
  px(ctx, cx - 5, baseY - 12, 10, 10, '#f2e4c9');
  px(ctx, cx - 4, baseY - 11, 4, 8, '#fff7e6');
  // Cute eyes on stem
  px(ctx, cx - 3, baseY - 8, 2, 2, out);
  px(ctx, cx + 1, baseY - 8, 2, 2, out);
  if (pose === 'attack') {
    px(ctx, cx - 1, baseY - 5, 2, 2, '#c92a2a');
  }

  // Wide crimson-orange spotted mushroom cap!
  drawEllipse(ctx, cx, baseY - 17, 13, 8, out);
  drawEllipse(ctx, cx, baseY - 17, 11.5, 6.8, '#d9483b');
  drawEllipse(ctx, cx - 1, baseY - 19, 9.5, 4.5, '#ff6b57');
  // White spots
  drawEllipse(ctx, cx - 6, baseY - 19, 2.2, 1.8, '#fff5e6');
  drawEllipse(ctx, cx + 4, baseY - 20, 2.5, 2.0, '#fff5e6');
  drawEllipse(ctx, cx, baseY - 15, 2.0, 1.5, '#fff5e6');
  return canvasToPixelTexture(canvas);
}

// --- NEW MOB 2: SHADOW BAT (55 HP) ---
function makeBatFrame(pose: 'idle' | 'flap' | 'attack' | 'hit'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 28);
  const cx = 16;
  const cy = pose === 'flap' ? 12 : 15;
  const out = '#120d1c';
  const wingUp = pose === 'flap' || pose === 'attack';

  // Spread dark purple bat wings
  const wy = wingUp ? cy - 5 : cy + 1;
  px(ctx, cx - 14, wy, 10, 7, out);
  px(ctx, cx - 13, wy + 1, 8, 5, '#4c2d73');
  px(ctx, cx - 11, wy + 1, 5, 2, '#7348ab');

  px(ctx, cx + 4, wy, 10, 7, out);
  px(ctx, cx + 5, wy + 1, 8, 5, '#4c2d73');
  px(ctx, cx + 6, wy + 1, 5, 2, '#7348ab');

  // Round fuzzy body & pointed ears
  px(ctx, cx - 5, cy - 8, 3, 4, out);
  px(ctx, cx + 2, cy - 8, 3, 4, out);
  drawEllipse(ctx, cx, cy, 6.5, 6, out);
  drawEllipse(ctx, cx, cy, 5.2, 4.8, '#32204a');
  drawEllipse(ctx, cx - 1, cy - 1, 3.5, 3, '#4c3270');

  // Glowing crimson eyes & tiny white fangs
  px(ctx, cx - 3, cy - 1, 2, 2, '#ff4d6d');
  px(ctx, cx + 1, cy - 1, 2, 2, '#ff4d6d');
  px(ctx, cx - 2, cy + 2, 1, 2, '#ffffff');
  px(ctx, cx + 1, cy + 2, 1, 2, '#ffffff');
  return canvasToPixelTexture(canvas);
}

// --- NEW MOB 3: FROST WOLF (80 HP) ---
function makeFrostWolfFrame(pose: 'idle' | 'run1' | 'run2' | 'attack' | 'hit'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(36, 32);
  const cx = 18;
  const baseY = 30;
  const out = '#131d29';
  const furDark = '#5d7a99';
  const furMid = '#8eb3d6';
  const furHi = '#dceeff';

  // Fluffy ice-tipped tail
  px(ctx, cx - 15, baseY - 16, 7, 5, out);
  px(ctx, cx - 14, baseY - 15, 5, 3, furHi);

  // 4 legs
  const legOff = pose === 'run1' ? 2 : pose === 'run2' ? -2 : 0;
  for (const lx of [cx - 9 + legOff, cx - 5 - legOff, cx + 3 + legOff, cx + 7 - legOff]) {
    px(ctx, lx, baseY - 8, 3, 8, out);
    px(ctx, lx + 1, baseY - 7, 1, 6, furMid);
  }

  // Wolf body
  px(ctx, cx - 10, baseY - 17, 19, 10, out);
  px(ctx, cx - 9, baseY - 16, 17, 8, furMid);
  px(ctx, cx - 8, baseY - 16, 14, 3, furHi);
  px(ctx, cx - 9, baseY - 10, 17, 2, furDark);

  // Wolf head, snout & ice mane
  const hx = pose === 'attack' ? cx + 6 : cx + 4;
  px(ctx, hx, baseY - 24, 11, 10, out);
  px(ctx, hx + 1, baseY - 23, 9, 8, furHi);
  px(ctx, hx + 1, baseY - 27, 3, 4, out); // ear
  px(ctx, hx + 5, baseY - 27, 3, 4, out);
  px(ctx, hx + 6, baseY - 20, 2, 2, '#00e5ff'); // icy cyan eye
  if (pose === 'attack') {
    px(ctx, hx + 8, baseY - 17, 4, 3, '#ffffff'); // biting fangs
  }
  return canvasToPixelTexture(canvas);
}

// --- NEW MOB 4: ARMORED SKELETON (95 HP) ---
function makeSkeletonFrame(pose: 'idle' | 'walk1' | 'walk2' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(32, 38);
  const cx = 16;
  const baseY = 36;
  const out = '#12151c';
  const bone = '#e6e8ec';
  const boneShade = '#adb5bd';
  const steel = '#5c6b80';
  const steelHi = '#9eb0cc';

  // Skeletal legs
  const s = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
  px(ctx, cx - 4 + s, baseY - 9, 3, 9, out);
  px(ctx, cx - 3 + s, baseY - 8, 1, 7, bone);
  px(ctx, cx + 1 - s, baseY - 9, 3, 9, out);
  px(ctx, cx + 2 - s, baseY - 8, 1, 7, bone);

  // Ribcage & rusted breastplate
  px(ctx, cx - 6, baseY - 21, 12, 13, out);
  px(ctx, cx - 5, baseY - 20, 10, 11, steel);
  px(ctx, cx - 4, baseY - 20, 8, 3, steelHi);
  px(ctx, cx - 3, baseY - 16, 6, 5, boneShade);
  px(ctx, cx - 2, baseY - 15, 4, 1, bone);
  px(ctx, cx - 2, baseY - 13, 4, 1, bone);

  // Shield on left, Rusty Sword on right
  px(ctx, cx - 10, baseY - 20, 5, 10, out);
  px(ctx, cx - 9, baseY - 19, 3, 8, steelHi);

  if (pose === 'windup') {
    px(ctx, cx + 6, baseY - 34, 3, 14, out);
    px(ctx, cx + 7, baseY - 33, 1, 12, '#dce6f5');
  } else if (pose === 'attack') {
    px(ctx, cx + 5, baseY - 18, 11, 3, out);
    px(ctx, cx + 6, baseY - 17, 9, 1, '#dce6f5');
  } else {
    px(ctx, cx + 6, baseY - 24, 3, 13, out);
    px(ctx, cx + 7, baseY - 23, 1, 11, '#dce6f5');
  }

  // Skull & iron helmet crest
  px(ctx, cx - 6, baseY - 33, 12, 12, out);
  px(ctx, cx - 5, baseY - 32, 10, 10, bone);
  px(ctx, cx - 5, baseY - 32, 10, 4, steel);
  px(ctx, cx - 4, baseY - 27, 3, 3, out); // eye sockets
  px(ctx, cx + 1, baseY - 27, 3, 3, out);
  px(ctx, cx - 3, baseY - 26, 1, 1, '#ff5400'); // glowing ember eyes!
  px(ctx, cx + 2, baseY - 26, 1, 1, '#ff5400');
  return canvasToPixelTexture(canvas);
}

// --- NEW MOB 5: MAGMA GOLEM (135 HP) ---
function makeMagmaGolemFrame(pose: 'idle' | 'walk' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(40, 42);
  const cx = 20;
  const baseY = 40;
  const out = '#140f12';
  const rockDark = '#363038';
  const rockMid = '#524954';
  const lavaHi = '#ffbe0b';
  const lavaMid = '#ff5400';

  // Heavy basalt legs
  px(ctx, cx - 9, baseY - 10, 7, 10, out);
  px(ctx, cx - 8, baseY - 9, 5, 8, rockDark);
  px(ctx, cx + 2, baseY - 10, 7, 10, out);
  px(ctx, cx + 3, baseY - 9, 5, 8, rockDark);

  // Massive volcanic torso with glowing magma cracks!
  px(ctx, cx - 12, baseY - 29, 24, 20, out);
  px(ctx, cx - 11, baseY - 28, 22, 18, rockMid);
  px(ctx, cx - 10, baseY - 27, 20, 5, '#6c6270');
  // Glowing molten core & veins
  px(ctx, cx - 3, baseY - 22, 6, 6, lavaMid);
  px(ctx, cx - 2, baseY - 21, 4, 4, lavaHi);
  px(ctx, cx - 8, baseY - 19, 5, 2, lavaMid);
  px(ctx, cx + 3, baseY - 17, 6, 2, lavaMid);

  // Giant rocky fists
  const armY = pose === 'windup' ? baseY - 36 : pose === 'attack' ? baseY - 16 : baseY - 24;
  px(ctx, cx - 17, armY, 6, 14, out);
  px(ctx, cx - 16, armY + 1, 4, 12, rockDark);
  px(ctx, cx - 15, armY + 6, 2, 4, lavaHi);

  px(ctx, cx + 11, armY, 6, 14, out);
  px(ctx, cx + 12, armY + 1, 4, 12, rockDark);
  px(ctx, cx + 13, armY + 6, 2, 4, lavaHi);

  // Head embedded in shoulders with blazing eyes
  px(ctx, cx - 6, baseY - 37, 12, 9, out);
  px(ctx, cx - 5, baseY - 36, 10, 7, rockMid);
  px(ctx, cx - 4, baseY - 33, 3, 2, lavaHi);
  px(ctx, cx + 1, baseY - 33, 3, 2, lavaHi);
  return canvasToPixelTexture(canvas);
}

// --- AREA BOSS: IGNIS REX, INFERNO OVERLORD (420 HP) ---
function makeBossIgnisFrame(pose: 'idle' | 'move' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(52, 56);
  const cx = 26;
  const baseY = 54;
  const out = '#140b0e';
  const armorDark = '#291720';
  const armorMid = '#4f242c';
  const gold = '#f5c451';
  const flameHi = '#fff3b0';
  const flameMid = '#ff7b00';
  const flameRed = '#e63946';

  // Flaming cape aura behind boss
  px(ctx, cx - 18, baseY - 38, 36, 30, out);
  px(ctx, cx - 16, baseY - 36, 32, 26, flameRed);
  px(ctx, cx - 13, baseY - 34, 26, 20, flameMid);

  // Armored boots
  px(ctx, cx - 10, baseY - 12, 8, 12, out);
  px(ctx, cx - 9, baseY - 11, 6, 10, armorDark);
  px(ctx, cx + 2, baseY - 12, 8, 12, out);
  px(ctx, cx + 3, baseY - 11, 6, 10, armorDark);

  // Towering Overlord Plate Armor
  px(ctx, cx - 13, baseY - 35, 26, 24, out);
  px(ctx, cx - 12, baseY - 34, 24, 22, armorMid);
  px(ctx, cx - 10, baseY - 34, 20, 4, gold);
  // Molten chest core
  px(ctx, cx - 4, baseY - 27, 8, 8, flameMid);
  px(ctx, cx - 2, baseY - 25, 4, 4, flameHi);

  // Horned Crown & Blazing Visor
  px(ctx, cx - 9, baseY - 49, 18, 15, out);
  px(ctx, cx - 8, baseY - 48, 16, 13, armorDark);
  // Golden Horns
  px(ctx, cx - 13, baseY - 53, 5, 9, out);
  px(ctx, cx - 12, baseY - 52, 3, 7, gold);
  px(ctx, cx + 8, baseY - 53, 5, 9, out);
  px(ctx, cx + 9, baseY - 52, 3, 7, gold);
  // Burning Crown Flames
  px(ctx, cx - 4, baseY - 53, 8, 5, flameMid);
  px(ctx, cx - 2, baseY - 55, 4, 5, flameHi);
  // Glowing Boss Eyes
  px(ctx, cx - 5, baseY - 43, 4, 2, flameHi);
  px(ctx, cx + 1, baseY - 43, 4, 2, flameHi);

  // Giant Flame Greatsword
  if (pose === 'windup') {
    px(ctx, cx + 12, baseY - 54, 6, 26, out);
    px(ctx, cx + 13, baseY - 53, 4, 22, flameMid);
    px(ctx, cx + 14, baseY - 52, 2, 18, flameHi);
  } else if (pose === 'attack') {
    px(ctx, cx + 8, baseY - 26, 18, 7, out);
    px(ctx, cx + 9, baseY - 25, 16, 5, flameMid);
    px(ctx, cx + 10, baseY - 24, 14, 2, flameHi);
  } else {
    px(ctx, cx + 13, baseY - 40, 6, 28, out);
    px(ctx, cx + 14, baseY - 39, 4, 24, flameMid);
    px(ctx, cx + 15, baseY - 38, 2, 20, flameHi);
  }
  return canvasToPixelTexture(canvas);
}

/**
 * Rich, diverse 36×44 32-bit pixel NPC sprites tailored to each role and facing direction!
 */
export function createNpcTexture(npc: NpcDef, gripping=false): THREE.CanvasTexture {
  const { canvas, ctx } = createPixelSurface(36, 44);
  const cx = 18;
  const baseY = 42;
  const out = '#141720';
  const dir = npc.facing ?? 'front';
  const lookShift = dir === 'right' ? 2 : dir === 'left' ? -2 : 0;

  if (npc.id === 'park') {
    const rect=(x:number,y:number,w:number,h:number,c:string)=>px(ctx,x,y,w,h,c);
    for(const x of [13,19]){rect(x,30,2,11,'#705039');rect(x-2,40,5,2,'#412e2a');}
    rect(7,23,17,9,out); rect(8,23,15,7,'#e7dfc5');rect(6,25,10,5,'#7e9392');
    rect(18,13,5,15,out);rect(19,14,3,13,'#f9efd7');rect(18,11,8,6,out);rect(19,12,6,4,'#f8eed8');rect(23,13,1,1,out);
    rect(26,14,8,2,'#b7843b');rect(26,14,5,1,'#ffcf63');
    for(let i=0;i<7;i++){rect(20-i,4+i,2+i*2,1,i%2?'#e3bb70':'#d2a054');}
    rect(12,11,19,2,'#926332');rect(18,13,1,7,'#a6844e');
    return canvasToPixelTexture(canvas);
  }

  if (npc.pizza) {
    drawPizzaNpc(ctx, npc, npc.pizza);
    return canvasToPixelTexture(canvas);
  }

  if(npc.resident){
    const race=npc.resident, child=npc.child===true;
    const skin=npc.id==='daniel'?'#784b36':npc.id==='nandino'?'#bf5636':npc.id==='earth'?'#4d9d80':{human:'#dcab80',elder:'#d5a37f',golem:'#939688',skeleton:'#e1d9bd',goblin:'#75a265',alien:'#b298d4'}[race];
    const y=child?5:0, heavy=race==='golem'?2:0;
    const rect=(x:number,top:number,w:number,h:number,c:string)=>px(ctx,cx+x,top+y,w,h,c);
    rect(-8-heavy,24,16+heavy*2,13,out);rect(-7-heavy,25,14+heavy*2,11,npc.shirtColor);
    rect(-8-heavy,26,3,8,skin);rect(5+heavy,26,3,8,skin);
    rect(-7,13,14,13,out);rect(-6,14,12,11,skin);
    rect(-7,35,5,6-y,out);rect(2,35,5,6-y,out);
    rect(-6,29,12,2,npc.accentColor);
    rect(-4,18,2,2,out);rect(2,18,2,2,out);
    if(race==='elder'){rect(-7,13,14,3,'#e4e2ce');rect(-4,23,8,5,'#e4e2ce');rect(9,29,2,12-y,'#ab8554');}
    if(race==='goblin'){rect(-11,15,5,5,skin);rect(6,15,5,5,skin);rect(-2,23,4,2,'#a4bd76');}
    if(race==='skeleton'){rect(-3,22,6,2,out);rect(-3,28,6,1,skin);rect(-3,32,6,1,skin);}
    if(race==='golem'){rect(-7,14,4,2,'#646f69');rect(1,24,4,3,'#606d5c');rect(-2,27,4,3,npc.accentColor);}
    if(race==='alien'){rect(-5,18,10,2,'#9df0d2');rect(-4,9,1,5,skin);rect(3,9,1,5,skin);}
    if(race==='human'&&npc.look!=='bald'){rect(-7,12,13,4,'#624747');rect(4,14,3,5,'#624747');}
    if(npc.id==='daniel'){rect(-7,11,14,4,'#252321');rect(-5,10,10,2,'#303031');rect(-6,17,5,3,'#28282d');rect(1,17,5,3,'#28282d');rect(-1,18,2,1,'#463932');rect(-4,18,2,1,'#c5d9cc');}
    if(npc.id==='nandino'){rect(-6,13,3,1,'#ffb953');rect(5,20,2,3,'#ffab4b');rect(-5,26,10,10,'#d8b98b');rect(-3,29,6,2,'#713e29');rect(7,26,4,4,'#f7dfb5');}
    if(npc.id==='earth'){rect(-7,12,12,3,'#436e45');rect(-6,10,3,3,'#98bd59');rect(-1,9,2,4,'#79b56c');rect(4,11,3,3,'#b2ce70');rect(-9,17,4,1,'#8bd9ba');rect(5,16,4,1,'#a6e4bf');rect(-5,31,10,2,'#82e0ce');if(gripping){ctx.clearRect(cx-9,26,4,8);ctx.clearRect(cx+5,26,4,8);}}
    if(npc.look==='bald'){rect(-4,14,5,1,'#efc69d');rect(-5,21,10,1,'#7a5a43');rect(-7,24,14,2,'#f1ece0');rect(-5,24,2,1,'#b8433f');rect(-1,24,2,1,'#b8433f');rect(3,24,2,1,'#b8433f');}
    if(npc.look==='tearful'){rect(-4,20,1,3,'#7fd3ff');rect(3,20,1,3,'#7fd3ff');rect(-4,23,1,1,'#bdeaff');rect(3,24,1,1,'#bdeaff');rect(-2,23,4,1,out);}
    return canvasToPixelTexture(canvas);
  }

  // Humanoid boots (skip for four-legged pets, slimes & floating cloud skeletons)
  const isNonBooted =
    npc.role === 'dog' ||
    npc.role === 'cat' ||
    npc.role === 'friendly_slime' ||
    npc.role === 'friendly_wolf' ||
    npc.role === 'cloud_skeleton';
  if (!isNonBooted) {
    const lFootX = dir === 'right' ? cx - 6 : dir === 'left' ? cx - 5 : cx - 6;
    const rFootX = dir === 'right' ? cx + 1 : dir === 'left' ? cx + 2 : cx + 2;
    px(ctx, lFootX, baseY - 6, 4, 6, out);
    px(ctx, lFootX + 1, baseY - 5, 2, 4, '#4a3525');
    px(ctx, rFootX, baseY - 6, 4, 6, out);
    px(ctx, rFootX + 1, baseY - 5, 2, 4, '#5e4430');
  }

  if (npc.role === 'mentor') {
    // ELDER MARCUS (Front-facing Grand Sage with flowing white beard & golden staff!)
    px(ctx, cx - 8, baseY - 23, 16, 18, out);
    px(ctx, cx - 7, baseY - 22, 14, 16, '#2f3e7d');
    px(ctx, cx - 3, baseY - 22, 6, 16, '#f5c451'); // royal gold stole
    px(ctx, cx - 1, baseY - 22, 2, 16, '#fff0a6');
    // Broad sage shoulders & cloak hem
    px(ctx, cx - 9, baseY - 23, 4, 10, out);
    px(ctx, cx - 8, baseY - 22, 3, 8, '#3f52a3');
    px(ctx, cx + 5, baseY - 23, 4, 10, out);
    px(ctx, cx + 5, baseY - 22, 3, 8, '#3f52a3');
    // Head + long white wizard beard
    px(ctx, cx - 6, baseY - 35, 12, 12, out);
    px(ctx, cx - 5, baseY - 34, 10, 10, '#f0c5a0');
    px(ctx, cx - 5, baseY - 27, 10, 8, '#e8eef5');
    px(ctx, cx - 3, baseY - 22, 6, 4, '#ffffff');
    // Eyes & white eyebrows
    px(ctx, cx - 4, baseY - 31, 3, 1, '#ffffff');
    px(ctx, cx + 1, baseY - 31, 3, 1, '#ffffff');
    px(ctx, cx - 3, baseY - 30, 2, 2, out);
    px(ctx, cx + 1, baseY - 30, 2, 2, out);
    // Royal sage circlet & hood
    px(ctx, cx - 7, baseY - 38, 14, 5, out);
    px(ctx, cx - 6, baseY - 37, 12, 3, '#2f3e7d');
    px(ctx, cx - 5, baseY - 35, 10, 2, '#f5c451');
    // Tall golden sage staff in right hand
    px(ctx, cx + 9, baseY - 38, 3, 36, out);
    px(ctx, cx + 10, baseY - 37, 1, 34, '#c78c36');
    px(ctx, cx + 8, baseY - 41, 5, 5, out);
    px(ctx, cx + 9, baseY - 40, 3, 3, '#56f0ff');
  } else if (npc.role === 'blacksmith') {
    // BLACKSMITH BORIN (Burly 3/4 right-facing smith with leather apron, red beard & iron hammer!)
    px(ctx, cx - 9, baseY - 23, 18, 18, out);
    px(ctx, cx - 8, baseY - 22, 16, 16, '#874b2b');
    // Heavy dark leather smith apron + iron buckle
    px(ctx, cx - 5 + lookShift, baseY - 21, 10, 15, '#472c1c');
    px(ctx, cx - 4 + lookShift, baseY - 20, 8, 13, '#5c3a24');
    px(ctx, cx - 3 + lookShift, baseY - 14, 6, 2, '#adb5bd');
    // Muscular exposed arms
    px(ctx, cx - 11, baseY - 21, 4, 9, out);
    px(ctx, cx - 10, baseY - 20, 2, 7, '#e6b28a');
    px(ctx, cx + 7, baseY - 21, 4, 9, out);
    px(ctx, cx + 8, baseY - 20, 2, 7, '#e6b28a');
    // Head + bushy red-brown beard + leather headband
    px(ctx, cx - 6, baseY - 34, 12, 12, out);
    px(ctx, cx - 5, baseY - 33, 10, 10, '#e6b28a');
    px(ctx, cx - 5 + lookShift, baseY - 26, 9, 6, '#9c3e1d');
    px(ctx, cx - 3 + lookShift, baseY - 24, 6, 4, '#c45427');
    px(ctx, cx - 6, baseY - 36, 12, 4, out);
    px(ctx, cx - 5, baseY - 35, 10, 2, '#6e321a');
    px(ctx, cx - 5, baseY - 33, 10, 2, '#ff9f1c'); // forge headband
    // Right-looking eyes
    px(ctx, cx - 2 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 30, 2, 2, out);
    // Heavy forged iron smithing hammer held upright on right!
    px(ctx, cx + 9, baseY - 32, 3, 20, out);
    px(ctx, cx + 10, baseY - 31, 1, 18, '#8c5a2b');
    px(ctx, cx + 6, baseY - 37, 9, 6, out);
    px(ctx, cx + 7, baseY - 36, 7, 4, '#7d8a9c');
    px(ctx, cx + 7, baseY - 36, 7, 1, '#c5d1e0');
  } else if (npc.role === 'alchemist') {
    // ALCHEMIST LYRA (3/4 left-facing herbalist with emerald cloak, auburn hair & glowing potion!)
    px(ctx, cx - 7, baseY - 23, 14, 18, out);
    px(ctx, cx - 6, baseY - 22, 12, 16, '#2b6e52');
    px(ctx, cx - 4, baseY - 21, 8, 15, '#40916c');
    px(ctx, cx - 6, baseY - 14, 12, 2, '#8c5a2b'); // satchel belt
    px(ctx, cx + 2, baseY - 13, 4, 4, '#b87e42'); // herb pouch
    // Long auburn hair behind head
    px(ctx, cx - 7, baseY - 34, 14, 14, out);
    px(ctx, cx - 6, baseY - 33, 12, 12, '#a8442a');
    // Face angled left
    px(ctx, cx - 5 + lookShift, baseY - 33, 9, 10, '#f7d1b0');
    px(ctx, cx - 3 + lookShift, baseY - 29, 2, 2, out);
    px(ctx, cx + 1 + lookShift, baseY - 29, 2, 2, out);
    // Pointed alchemist witch/herbalist hat with leaf plume!
    px(ctx, cx - 9, baseY - 36, 18, 4, out);
    px(ctx, cx - 8, baseY - 35, 16, 2, '#1e4d3a');
    px(ctx, cx - 5, baseY - 41, 10, 6, out);
    px(ctx, cx - 4, baseY - 40, 8, 5, '#2b6e52');
    px(ctx, cx - 4, baseY - 36, 8, 1, '#74c69d');
    // Glowing cyan potion flask held out to the left!
    px(ctx, cx - 13, baseY - 22, 6, 7, out);
    px(ctx, cx - 12, baseY - 21, 4, 5, '#48cae4');
    px(ctx, cx - 11, baseY - 20, 2, 2, '#caf0f8');
    px(ctx, cx - 11, baseY - 24, 2, 2, '#d4a373');
  } else if (npc.role === 'scout') {
    // SCOUT KAEL (Right-facing Frontier Ranger with crimson scarf, quiver & recurve bow!)
    // Quiver slung behind left shoulder
    px(ctx, cx - 10, baseY - 31, 5, 13, out);
    px(ctx, cx - 9, baseY - 30, 3, 11, '#734824');
    px(ctx, cx - 10, baseY - 34, 2, 3, '#fff3b0'); // arrow fletching
    px(ctx, cx - 7, baseY - 34, 2, 3, '#fff3b0');
    // Sleek slate-green ranger armor
    px(ctx, cx - 7, baseY - 23, 14, 18, out);
    px(ctx, cx - 6, baseY - 22, 12, 16, '#3d4c5c');
    px(ctx, cx - 5, baseY - 21, 10, 7, '#4f6275');
    // Flowing crimson frontier scarf!
    px(ctx, cx - 8, baseY - 23, 15, 4, out);
    px(ctx, cx - 7, baseY - 22, 13, 2, '#e03131');
    px(ctx, cx - 11, baseY - 21, 4, 6, '#c92a2a');
    // Head + hooded scout cap looking right
    px(ctx, cx - 5, baseY - 34, 11, 11, out);
    px(ctx, cx - 4, baseY - 33, 9, 9, '#ebb994');
    px(ctx, cx - 6, baseY - 37, 13, 6, out);
    px(ctx, cx - 5, baseY - 36, 11, 4, '#2d3945');
    px(ctx, cx + 1, baseY - 36, 6, 2, '#e03131');
    px(ctx, cx - 1 + lookShift, baseY - 29, 2, 2, out);
    px(ctx, cx + 3 + lookShift, baseY - 29, 2, 2, out);
    // Recurve scout bow held in front (right side)
    px(ctx, cx + 8, baseY - 30, 3, 18, out);
    px(ctx, cx + 9, baseY - 29, 2, 16, '#b87e42');
    px(ctx, cx + 7, baseY - 28, 1, 14, '#e9ecef'); // bowstring
  } else if (npc.role === 'cloud_skeleton') {
    // SIR MARROW THE CLOUDBOUND — Friendly Skeleton Cloud NPC in Aethermoor Ruins!
    // Billowing white-blue cloud pedestal under floating bone robes
    drawEllipse(ctx, cx, baseY - 4, 11, 4.5, out);
    drawEllipse(ctx, cx, baseY - 4, 9.5, 3.4, '#b8d4ed');
    drawEllipse(ctx, cx - 2, baseY - 5, 7, 2.4, '#eef7ff');
    // Flowing tattered cloud-mist cloak & ribcage
    px(ctx, cx - 7, baseY - 23, 14, 17, out);
    px(ctx, cx - 6, baseY - 22, 12, 15, '#7294b8');
    px(ctx, cx - 4, baseY - 21, 8, 12, '#dceeff');
    for (let r = 0; r < 3; r++) {
      px(ctx, cx - 3, baseY - 19 + r * 3, 6, 1, '#263447');
    }
    // Crisp ivory skeleton skull with glowing friendly sky-cyan eyes & grin
    px(ctx, cx - 6, baseY - 36, 12, 12, out);
    px(ctx, cx - 5, baseY - 35, 10, 10, '#f1f5f9');
    px(ctx, cx - 4, baseY - 34, 8, 4, '#ffffff');
    px(ctx, cx - 4 + lookShift, baseY - 31, 3, 3, out);
    px(ctx, cx + 1 + lookShift, baseY - 31, 3, 3, out);
    px(ctx, cx - 3 + lookShift, baseY - 30, 1, 1, '#56f0ff');
    px(ctx, cx + 2 + lookShift, baseY - 30, 1, 1, '#56f0ff');
    px(ctx, cx - 3, baseY - 27, 6, 2, out);
    px(ctx, cx - 2, baseY - 27, 1, 1, '#f1f5f9');
    px(ctx, cx, baseY - 27, 1, 1, '#f1f5f9');
    px(ctx, cx + 2, baseY - 27, 1, 1, '#f1f5f9');
    // Cloud-trimmed ancient hat / halo & lantern staff
    px(ctx, cx - 8, baseY - 39, 16, 4, out);
    px(ctx, cx - 7, baseY - 38, 14, 2, '#eef7ff');
    px(ctx, cx + 8, baseY - 34, 3, 28, out);
    px(ctx, cx + 9, baseY - 33, 1, 26, '#c8d6e5');
    px(ctx, cx + 7, baseY - 38, 5, 5, out);
    px(ctx, cx + 8, baseY - 37, 3, 3, '#56f0ff');
  } else if (npc.role === 'wizard') {
    // WIZARD ALDRIC — Friendly Starlight Wizard Guide in the Spawn Glade!
    // Flowing sapphire-indigo wizard robe with golden star trim
    px(ctx, cx - 8, baseY - 23, 16, 18, out);
    px(ctx, cx - 7, baseY - 22, 14, 16, '#233b7a');
    px(ctx, cx - 5, baseY - 22, 10, 15, '#3152a8');
    px(ctx, cx - 2, baseY - 22, 4, 15, '#f5c451'); // golden arcane sash
    px(ctx, cx - 6, baseY - 9, 2, 2, '#ffe066'); // tiny robe stars
    px(ctx, cx + 4, baseY - 12, 2, 2, '#ffe066');
    // Head + warm flowing silver wizard beard
    px(ctx, cx - 6, baseY - 34, 12, 11, out);
    px(ctx, cx - 5, baseY - 33, 10, 9, '#f5cca6');
    px(ctx, cx - 5 + lookShift, baseY - 27, 10, 7, '#dce7f5');
    px(ctx, cx - 3 + lookShift, baseY - 21, 6, 4, '#ffffff');
    px(ctx, cx - 3 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 30, 2, 2, out);
    // Iconic Tall Pointed Wizard Hat with golden buckle & starlight tip!
    px(ctx, cx - 10, baseY - 36, 20, 4, out);
    px(ctx, cx - 9, baseY - 35, 18, 2, '#1f336b');
    px(ctx, cx - 6, baseY - 41, 12, 6, out);
    px(ctx, cx - 5, baseY - 40, 10, 5, '#2b4794');
    px(ctx, cx - 3, baseY - 44, 7, 4, out);
    px(ctx, cx - 2, baseY - 43, 5, 3, '#3b5ec2');
    px(ctx, cx - 5, baseY - 36, 10, 2, '#f5c451'); // gold hatband
    // Glowing arcane crystal staff held upright!
    px(ctx, cx + 9, baseY - 38, 3, 36, out);
    px(ctx, cx + 10, baseY - 37, 1, 34, '#8c5a2b');
    px(ctx, cx + 7, baseY - 43, 7, 6, out);
    px(ctx, cx + 8, baseY - 42, 5, 4, '#74d7ff');
    px(ctx, cx + 9, baseY - 41, 3, 2, '#ffffff');
  } else if (npc.role === 'pilgrim') {
    // TRAVELING PILGRIM / CHRONICLER (Earth-toned traveler cloak, golden trim, walking staff & lantern!)
    px(ctx, cx - 8, baseY - 23, 16, 18, out);
    px(ctx, cx - 7, baseY - 22, 14, 16, npc.shirtColor || '#8c5a3c');
    px(ctx, cx - 3, baseY - 22, 6, 16, npc.accentColor || '#ffe066');
    px(ctx, cx - 7, baseY - 14, 14, 2, '#4a2e1b');
    // Hooded head & serene face
    px(ctx, cx - 6, baseY - 35, 12, 12, out);
    px(ctx, cx - 5, baseY - 34, 10, 10, '#f3c6a0');
    px(ctx, cx - 7, baseY - 37, 14, 5, out);
    px(ctx, cx - 6, baseY - 36, 12, 3, npc.shirtColor || '#8c5a3c');
    px(ctx, cx - 3 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 30, 2, 2, out);
    // Shepherd's walking staff
    px(ctx, cx + 9, baseY - 36, 3, 34, out);
    px(ctx, cx + 10, baseY - 35, 1, 32, '#8c5a2b');
    px(ctx, cx + 7, baseY - 39, 5, 4, out);
    px(ctx, cx + 8, baseY - 38, 3, 2, '#c89b62');
  } else if (npc.role === 'friendly_slime') {
    // BLOOP THE FRIENDLY SLIME (Cheerful oversized green slime wearing a tiny yellow flower crown!)
    drawEllipse(ctx, cx, baseY - 11, 13.5, 10.5, out);
    drawEllipse(ctx, cx, baseY - 11, 12, 9, '#2b9c52');
    drawEllipse(ctx, cx, baseY - 12, 10.5, 7.6, '#4ad66d');
    drawEllipse(ctx, cx - 2, baseY - 15, 6.5, 4, '#9bf5a9');
    px(ctx, cx - 6, baseY - 17, 3, 2, '#ffffff');
    // Happy eyes & smile
    px(ctx, cx - 5, baseY - 12, 2, 3, out);
    px(ctx, cx + 3, baseY - 12, 2, 3, out);
    px(ctx, cx - 5, baseY - 12, 1, 1, '#ffffff');
    px(ctx, cx + 3, baseY - 12, 1, 1, '#ffffff');
    px(ctx, cx - 2, baseY - 8, 4, 1, out);
    // Cute golden daisy sprout on top!
    px(ctx, cx - 1, baseY - 24, 2, 4, '#2b9c52');
    px(ctx, cx - 4, baseY - 28, 8, 5, out);
    px(ctx, cx - 3, baseY - 27, 6, 3, '#ffd43b');
    px(ctx, cx - 1, baseY - 26, 2, 1, '#ffffff');
  } else if (npc.role === 'friendly_goblin') {
    // CHEF SNAGGLE (Friendly Snow Goblin wearing a tall puffy white chef's hat & holding a wooden spoon!)
    px(ctx, cx - 6, baseY - 19, 12, 14, out);
    px(ctx, cx - 5, baseY - 18, 10, 12, '#ffffff'); // chef apron
    px(ctx, cx - 5, baseY - 18, 10, 3, '#3f5d87');
    px(ctx, cx - 12, baseY - 26, 6, 4, out);
    px(ctx, cx - 11, baseY - 25, 5, 2, '#82b6d4');
    px(ctx, cx + 6, baseY - 26, 6, 4, out);
    px(ctx, cx + 6, baseY - 25, 5, 2, '#82b6d4');
    px(ctx, cx - 6, baseY - 30, 12, 11, out);
    px(ctx, cx - 5, baseY - 29, 10, 9, '#82b6d4');
    px(ctx, cx - 3, baseY - 26, 2, 2, '#ffe066');
    px(ctx, cx + 2, baseY - 26, 2, 2, '#ffe066');
    px(ctx, cx - 2, baseY - 22, 5, 1, out);
    // Tall puffy chef toque hat
    px(ctx, cx - 7, baseY - 39, 14, 9, out);
    px(ctx, cx - 6, baseY - 38, 12, 7, '#f8fbff');
    // Wooden soup spoon
    px(ctx, cx + 8, baseY - 24, 3, 14, out);
    px(ctx, cx + 9, baseY - 23, 1, 12, '#b87e42');
    px(ctx, cx + 7, baseY - 27, 5, 4, out);
    px(ctx, cx + 8, baseY - 26, 3, 2, '#d4a373');
  } else if (npc.role === 'friendly_mushroom') {
    // ELDER CAP (Wise Talking Forest Mushroom with a silver beard & crimson spotted cap!)
    px(ctx, cx - 6, baseY - 17, 12, 14, out);
    px(ctx, cx - 5, baseY - 16, 10, 12, '#f2e4c9');
    px(ctx, cx - 4, baseY - 10, 8, 6, '#e2ebf5'); // wise silver mushroom beard!
    px(ctx, cx - 3, baseY - 13, 2, 2, out);
    px(ctx, cx + 2, baseY - 13, 2, 2, out);
    drawEllipse(ctx, cx, baseY - 22, 14, 9, out);
    drawEllipse(ctx, cx, baseY - 22, 12.5, 7.6, '#d9483b');
    drawEllipse(ctx, cx - 1, baseY - 24, 10, 5, '#ff6b57');
    drawEllipse(ctx, cx - 6, baseY - 24, 2.4, 2, '#fff5e6');
    drawEllipse(ctx, cx + 5, baseY - 25, 2.4, 2, '#fff5e6');
    drawEllipse(ctx, cx, baseY - 20, 2.2, 1.8, '#fff5e6');
  } else if (npc.role === 'friendly_wolf') {
    // FROSTPAW THE SCOUT (Noble sitting Glacier Wolf wearing a warm red explorer scarf!)
    drawEllipse(ctx, cx, baseY - 12, 11, 9, out);
    drawEllipse(ctx, cx, baseY - 12, 9.5, 7.5, '#6c8ebf');
    drawEllipse(ctx, cx, baseY - 10, 6, 5, '#d8eeff');
    // Warm red scarf
    px(ctx, cx - 7, baseY - 20, 14, 4, out);
    px(ctx, cx - 6, baseY - 19, 12, 2, '#e03131');
    // Wolf head & pointed ears
    px(ctx, cx - 7, baseY - 34, 4, 6, out);
    px(ctx, cx - 6, baseY - 33, 2, 4, '#92b4e0');
    px(ctx, cx + 3, baseY - 34, 4, 6, out);
    px(ctx, cx + 4, baseY - 33, 2, 4, '#92b4e0');
    px(ctx, cx - 7, baseY - 29, 14, 10, out);
    px(ctx, cx - 6, baseY - 28, 12, 8, '#7fa3d4');
    px(ctx, cx - 3, baseY - 24, 6, 4, '#eef7ff');
    px(ctx, cx - 4, baseY - 26, 2, 2, '#ffe066');
    px(ctx, cx + 2, baseY - 26, 2, 2, '#ffe066');
    px(ctx, cx - 1, baseY - 23, 2, 2, out);
  } else if (npc.role === 'friendly_golem') {
    // CINDERBLOCK (Friendly Magma Golem with warm amber eyes & glowing crystal crown!)
    px(ctx, cx - 11, baseY - 26, 22, 21, out);
    px(ctx, cx - 10, baseY - 25, 20, 19, '#4a3838');
    px(ctx, cx - 8, baseY - 23, 16, 15, '#664c4a');
    px(ctx, cx - 5, baseY - 18, 10, 4, '#ff7b00'); // warm glowing magma core
    px(ctx, cx - 3, baseY - 17, 6, 2, '#ffe066');
    // Friendly blocky stone head
    px(ctx, cx - 7, baseY - 35, 14, 10, out);
    px(ctx, cx - 6, baseY - 34, 12, 8, '#594444');
    px(ctx, cx - 4, baseY - 31, 3, 2, '#ffe066');
    px(ctx, cx + 1, baseY - 31, 3, 2, '#ffe066');
    // Glowing tiny crystal atop head
    px(ctx, cx - 2, baseY - 40, 4, 5, out);
    px(ctx, cx - 1, baseY - 39, 2, 4, '#56f0ff');
  } else if (npc.role === 'dog') {
    // TOWN / OBSERVATORY DOG (Floppy ears, wagging tail, bright eyes & colored collar!)
    const coat = npc.shirtColor || '#c98a4b';
    const collar = npc.accentColor || '#e03131';
    const belly = '#f5dfb8';
    // Wagging tail
    px(ctx, cx - 13, baseY - 17, 5, 4, out);
    px(ctx, cx - 12, baseY - 16, 3, 2, coat);
    // Cute paws
    for (const pxX of [cx - 8, cx - 4, cx + 2, cx + 6]) {
      px(ctx, pxX, baseY - 6, 3, 6, out);
      px(ctx, pxX + 1, baseY - 5, 1, 4, belly);
    }
    // Torso
    px(ctx, cx - 9, baseY - 15, 18, 10, out);
    px(ctx, cx - 8, baseY - 14, 16, 8, coat);
    px(ctx, cx - 4, baseY - 10, 9, 4, belly);
    // Collar & gold tag
    px(ctx, cx + 2 + lookShift, baseY - 16, 6, 3, out);
    px(ctx, cx + 3 + lookShift, baseY - 15, 4, 2, collar);
    px(ctx, cx + 4 + lookShift, baseY - 13, 2, 2, '#ffd43b');
    // Head + floppy ears + snout
    const hx = cx + 1 + lookShift;
    px(ctx, hx - 3, baseY - 24, 11, 10, out);
    px(ctx, hx - 2, baseY - 23, 9, 8, coat);
    // Floppy ear
    px(ctx, hx - 4, baseY - 22, 3, 7, out);
    px(ctx, hx - 3, baseY - 21, 1, 5, '#7a4d24');
    // Snout, nose, tongue & happy eyes
    px(ctx, hx + 4, baseY - 20, 5, 5, out);
    px(ctx, hx + 4, baseY - 19, 4, 3, belly);
    px(ctx, hx + 7, baseY - 19, 2, 2, out); // wet nose
    px(ctx, hx + 5, baseY - 16, 2, 2, '#ff758f'); // happy pink tongue
    px(ctx, hx + 1, baseY - 21, 2, 2, out);
    px(ctx, hx + 1, baseY - 21, 1, 1, '#ffffff');
  } else if (npc.role === 'cat') {
    // TOWN / HARBOR CAT (Sitting cute tabby/calico with pointed ears, whiskers & curled tail!)
    const fur = npc.shirtColor || '#e8985e';
    const collar = npc.accentColor || '#4cc9f0';
    const cream = '#fff1db';
    // Curled tail behind
    px(ctx, cx - 10, baseY - 16, 4, 11, out);
    px(ctx, cx - 9, baseY - 15, 2, 9, fur);
    px(ctx, cx - 12, baseY - 18, 4, 4, out);
    px(ctx, cx - 11, baseY - 17, 2, 2, cream);
    // Sitting body & front paws
    px(ctx, cx - 6, baseY - 16, 12, 14, out);
    px(ctx, cx - 5, baseY - 15, 10, 12, fur);
    px(ctx, cx - 3, baseY - 11, 6, 8, cream);
    px(ctx, cx - 5, baseY - 4, 4, 4, out);
    px(ctx, cx - 4, baseY - 3, 2, 2, cream);
    px(ctx, cx + 1, baseY - 4, 4, 4, out);
    px(ctx, cx + 2, baseY - 3, 2, 2, cream);
    // Collar + bell
    px(ctx, cx - 5, baseY - 16, 10, 3, out);
    px(ctx, cx - 4, baseY - 15, 8, 2, collar);
    px(ctx, cx - 1, baseY - 14, 2, 2, '#ffd43b');
    // Cat head + pointed ears + bright emerald eyes
    px(ctx, cx - 6, baseY - 25, 12, 10, out);
    px(ctx, cx - 5, baseY - 24, 10, 8, fur);
    px(ctx, cx - 6, baseY - 29, 4, 5, out);
    px(ctx, cx - 5, baseY - 28, 2, 3, '#ff9eb5');
    px(ctx, cx + 2, baseY - 29, 4, 5, out);
    px(ctx, cx + 3, baseY - 28, 2, 3, '#ff9eb5');
    px(ctx, cx - 4 + lookShift, baseY - 21, 2, 2, '#51cf66');
    px(ctx, cx + 2 + lookShift, baseY - 21, 2, 2, '#51cf66');
    px(ctx, cx - 1 + lookShift, baseY - 19, 2, 1, '#ff758f'); // tiny pink nose
  } else if (npc.role === 'chef') {
    // STREET-FOOD CHEF (Crisp white apron, tall pleated toque hat & steaming skewer/ladle!)
    px(ctx, cx - 8, baseY - 23, 16, 18, out);
    px(ctx, cx - 7, baseY - 22, 14, 16, '#f8fafc');
    px(ctx, cx - 6, baseY - 22, 12, 5, npc.accentColor || '#d9483b'); // neckerchief & top trim
    px(ctx, cx - 7, baseY - 14, 14, 2, '#495057'); // apron tie
    // Warm cheerful face
    px(ctx, cx - 6, baseY - 34, 12, 11, out);
    px(ctx, cx - 5, baseY - 33, 10, 9, '#f3c6a0');
    px(ctx, cx - 3 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx - 2 + lookShift, baseY - 26, 5, 2, '#4a2e1b'); // neat mustache
    // Tall puffy chef's toque
    px(ctx, cx - 7, baseY - 43, 14, 10, out);
    px(ctx, cx - 6, baseY - 42, 12, 8, '#ffffff');
    px(ctx, cx - 6, baseY - 36, 12, 2, '#dce4ee');
    // Sizzling skewer / ladle held out!
    px(ctx, cx + 8, baseY - 30, 3, 18, out);
    px(ctx, cx + 9, baseY - 29, 1, 16, '#a6682e');
    px(ctx, cx + 7, baseY - 33, 5, 5, out);
    px(ctx, cx + 8, baseY - 32, 3, 3, '#ff922b');
  } else if (npc.role === 'guard') {
    // HAVENBROOK CITY GUARD (Silver plate armor, royal blue tabard, crested helm & steel halberd!)
    px(ctx, cx - 8, baseY - 23, 16, 18, out);
    px(ctx, cx - 7, baseY - 22, 14, 16, '#8d9db3'); // steel cuirass
    px(ctx, cx - 4, baseY - 21, 8, 15, npc.shirtColor || '#264680'); // royal tabard
    px(ctx, cx - 1, baseY - 19, 2, 6, '#f5c451'); // golden crest
    // Helmeted head + red plume
    px(ctx, cx - 6, baseY - 35, 12, 12, out);
    px(ctx, cx - 5, baseY - 34, 10, 10, '#a5b4c8');
    px(ctx, cx - 4 + lookShift, baseY - 30, 8, 4, '#f0c49d'); // visor opening
    px(ctx, cx - 3 + lookShift, baseY - 29, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 29, 2, 2, out);
    px(ctx, cx - 2, baseY - 41, 4, 7, out);
    px(ctx, cx - 1, baseY - 40, 2, 5, npc.accentColor || '#e03131'); // guard plume
    // Tall gleaming steel halberd
    px(ctx, cx + 9, baseY - 40, 3, 38, out);
    px(ctx, cx + 10, baseY - 39, 1, 36, '#7a4d24');
    px(ctx, cx + 6, baseY - 42, 7, 7, out);
    px(ctx, cx + 7, baseY - 41, 5, 5, '#dce6f5');
  } else if (npc.role === 'villager') {
    // LIVELY TOWNSFOLK (Colorful tunic, warm scarf & flower/satchel accent!)
    const tunic = npc.shirtColor || '#d65a84';
    const accent = npc.accentColor || '#ffd43b';
    px(ctx, cx - 7, baseY - 23, 14, 18, out);
    px(ctx, cx - 6, baseY - 22, 12, 16, tunic);
    px(ctx, cx - 6, baseY - 14, 12, 2, '#5e3c23');
    px(ctx, cx - 7, baseY - 23, 14, 4, out);
    px(ctx, cx - 6, baseY - 22, 12, 2, accent);
    // Friendly face & hair
    px(ctx, cx - 6, baseY - 35, 12, 12, out);
    px(ctx, cx - 5, baseY - 34, 10, 10, '#f4c9a3');
    px(ctx, cx - 6, baseY - 37, 12, 6, out);
    px(ctx, cx - 5, baseY - 36, 10, 4, '#6e4023');
    px(ctx, cx - 3 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 30, 2, 2, out);
    px(ctx, cx - 1 + lookShift, baseY - 26, 3, 1, '#c92a2a');
    // Little bouquet or satchel on the side
    px(ctx, cx - 11, baseY - 19, 5, 6, out);
    px(ctx, cx - 10, baseY - 18, 3, 4, accent);
    px(ctx, cx - 10, baseY - 16, 3, 2, '#40916c');
  } else if (npc.role === 'space_knight') {
    // GIANT 3× SPACE KNIGHT GATE GUARDIAN (Towering cosmic exo-paladin with plasma visor & energy halberd!)
    const plate = npc.shirtColor || '#4c2c85';
    const glow = npc.accentColor || '#3ef7ff';
    // Heavy cosmic pauldrons & armored chestplate
    px(ctx, cx - 11, baseY - 25, 22, 19, out);
    px(ctx, cx - 10, baseY - 24, 20, 17, plate);
    px(ctx, cx - 7, baseY - 23, 14, 15, '#6842ab');
    px(ctx, cx - 3, baseY - 21, 6, 6, out);
    px(ctx, cx - 2, baseY - 20, 4, 4, glow); // glowing chest core
    // Armored space-knight helmet + glowing visor + energy crest
    px(ctx, cx - 7, baseY - 37, 14, 13, out);
    px(ctx, cx - 6, baseY - 36, 12, 11, '#583794');
    px(ctx, cx - 5, baseY - 32, 10, 4, out);
    px(ctx, cx - 4, baseY - 31, 8, 2, glow); // radiant visor!
    px(ctx, cx - 2, baseY - 43, 4, 7, out);
    px(ctx, cx - 1, baseY - 42, 2, 5, '#ff3df2'); // neon crest plume
    // Towering Plasma Great-Lance held upright!
    px(ctx, cx + 10, baseY - 42, 4, 40, out);
    px(ctx, cx + 11, baseY - 41, 2, 38, '#a5b4c8');
    px(ctx, cx + 9, baseY - 44, 6, 9, out);
    px(ctx, cx + 10, baseY - 43, 4, 7, glow);
  } else if (npc.role === 'alien_citizen') {
    // FRIENDLY ZEPHIRA ALIEN CITIZEN (Glowing teal/mint skin, twin antennae, starry robes!)
    const robe = npc.shirtColor || '#4c2c85';
    const trim = npc.accentColor || '#3ef7ff';
    px(ctx, cx - 8, baseY - 23, 16, 18, out);
    px(ctx, cx - 7, baseY - 22, 14, 16, robe);
    px(ctx, cx - 3, baseY - 22, 6, 16, trim);
    // Friendly alien head with big warm eyes & twin glowing antennae!
    px(ctx, cx - 6, baseY - 35, 12, 12, out);
    px(ctx, cx - 5, baseY - 34, 10, 10, '#7bf1d8');
    px(ctx, cx - 4 + lookShift, baseY - 31, 3, 3, out);
    px(ctx, cx + 1 + lookShift, baseY - 31, 3, 3, out);
    px(ctx, cx - 3 + lookShift, baseY - 31, 1, 1, '#ffffff');
    px(ctx, cx + 2 + lookShift, baseY - 31, 1, 1, '#ffffff');
    px(ctx, cx - 1 + lookShift, baseY - 26, 3, 1, '#2b6e52'); // friendly smile
    px(ctx, cx - 5, baseY - 41, 2, 6, out);
    px(ctx, cx - 6, baseY - 43, 4, 3, trim);
    px(ctx, cx + 3, baseY - 41, 2, 6, out);
    px(ctx, cx + 2, baseY - 43, 4, 3, trim);
  } else if (npc.role === 'cultist') {
    // EERIE HOLLOWVALE CULTIST (Deep violet hooded robe + unsettling smiling porcelain mask!)
    px(ctx, cx - 8, baseY - 24, 16, 19, out);
    px(ctx, cx - 7, baseY - 23, 14, 17, '#311847');
    px(ctx, cx - 3, baseY - 23, 6, 17, '#5a287d');
    px(ctx, cx - 2, baseY - 19, 4, 4, '#c77dff'); // counterfeit eye emblem
    // Pointed deep hood & pale creepy porcelain mask
    px(ctx, cx - 7, baseY - 37, 14, 14, out);
    px(ctx, cx - 6, baseY - 36, 12, 12, '#3c1e57');
    px(ctx, cx - 4, baseY - 33, 8, 9, '#f1f5f9');
    px(ctx, cx - 3, baseY - 30, 2, 2, '#9d4edd');
    px(ctx, cx + 1, baseY - 30, 2, 2, '#9d4edd');
    px(ctx, cx - 2, baseY - 26, 4, 1, out);
  } else {
    // BARD PIP (Jaunty right-angled Town Chronicler with feathered violet hat & wooden lute!)
    // Fluttering purple cape behind
    px(ctx, cx - 10, baseY - 22, 5, 14, out);
    px(ctx, cx - 9, baseY - 21, 4, 12, '#5a32a3');
    // Tunic & golden sash
    px(ctx, cx - 7, baseY - 23, 14, 18, out);
    px(ctx, cx - 6, baseY - 22, 12, 16, '#6f42c1');
    px(ctx, cx - 6, baseY - 19, 12, 3, '#f6ad55');
    // Cheerful face looking right
    px(ctx, cx - 5, baseY - 34, 11, 11, out);
    px(ctx, cx - 4, baseY - 33, 9, 9, '#f5cca6');
    px(ctx, cx - 2 + lookShift, baseY - 29, 2, 2, out);
    px(ctx, cx + 2 + lookShift, baseY - 29, 2, 2, out);
    px(ctx, cx + lookShift, baseY - 26, 3, 1, '#c92a2a'); // cheerful grin
    // Feathered bard beret + tall golden plume!
    px(ctx, cx - 7, baseY - 38, 14, 5, out);
    px(ctx, cx - 6, baseY - 37, 12, 3, '#5a32a3');
    px(ctx, cx - 8, baseY - 43, 4, 7, out);
    px(ctx, cx - 7, baseY - 42, 2, 5, '#ffd43b');
    // Wooden pixel lute held across chest!
    drawEllipse(ctx, cx + 4, baseY - 15, 4.5, 4.5, out);
    drawEllipse(ctx, cx + 4, baseY - 15, 3.2, 3.2, '#d48c46');
    px(ctx, cx + 3, baseY - 16, 2, 2, '#5e3514');
    px(ctx, cx + 7, baseY - 22, 5, 3, out);
    px(ctx, cx + 8, baseY - 21, 3, 1, '#a6682e');
  }

  return canvasToPixelTexture(canvas);
}

export function createMobSprites(): MobSpriteSet {
  const slimeIdle = makeSlimeFrame('idle', false);
  const slimeHop = makeSlimeFrame('hop', false);
  const slimeAtk = makeSlimeFrame('attack', false);
  const slimeHit = makeSlimeFrame('hit', false);

  const sSlimeIdle = makeSlimeFrame('idle', true);
  const sSlimeHop = makeSlimeFrame('hop', true);
  const sSlimeAtk = makeSlimeFrame('attack', true);
  const sSlimeHit = makeSlimeFrame('hit', true);

  const mushIdle = makeMushroomFrame('idle');
  const mushMove = makeMushroomFrame('move');
  const mushAtk = makeMushroomFrame('attack');
  const mushHit = makeMushroomFrame('hit');

  const batIdle = makeBatFrame('idle');
  const batFlap = makeBatFrame('flap');
  const batAtk = makeBatFrame('attack');
  const batHit = makeBatFrame('hit');

  const wolfIdle = makeFrostWolfFrame('idle');
  const wolfR1 = makeFrostWolfFrame('run1');
  const wolfR2 = makeFrostWolfFrame('run2');
  const wolfAtk = makeFrostWolfFrame('attack');
  const wolfHit = makeFrostWolfFrame('hit');

  const golemIdle = makeMagmaGolemFrame('idle');
  const golemWalk = makeMagmaGolemFrame('walk');
  const golemWind = makeMagmaGolemFrame('windup');
  const golemAtk = makeMagmaGolemFrame('attack');
  const golemHit = makeMagmaGolemFrame('hit');

  const bossIdle = makeBossIgnisFrame('idle');
  const bossMove = makeBossIgnisFrame('move');
  const bossWind = makeBossIgnisFrame('windup');
  const bossAtk = makeBossIgnisFrame('attack');
  const bossHit = makeBossIgnisFrame('hit');

  // --- CLOUD ZOMBIE (100-year abandoned sky-town undead) ---
  const makeCloudZombieFrame = (pose: 'idle' | 'walk1' | 'walk2' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(32, 38);
    const cx = pose === 'attack' ? 18 : 16;
    const bob = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
    const baseY = 36 + bob;
    const out = '#151b26';
    const skinDark = '#8aa3b5';
    const skinMid = '#b8d0e0';
    const skinHi = '#e1f0fa';
    const ragDark = '#414c5e';
    const ragMid = '#5c6b82';

    // Shambling legs & drifting cloud mist at feet
    const lx = pose === 'walk1' ? cx - 6 : cx - 4;
    const rx = pose === 'walk2' ? cx + 4 : cx + 2;
    drawEllipse(ctx, cx, baseY - 2, 10, 3, 'rgba(210, 232, 248, 0.75)');
    px(ctx, lx, baseY - 9, 4, 7, out);
    px(ctx, lx + 1, baseY - 8, 2, 5, ragDark);
    px(ctx, rx, baseY - 9, 4, 7, out);
    px(ctx, rx + 1, baseY - 8, 2, 5, ragMid);

    // Tattered 100-year-old town coat
    px(ctx, cx - 7, baseY - 21, 14, 13, out);
    px(ctx, cx - 6, baseY - 20, 12, 11, ragMid);
    px(ctx, cx - 5, baseY - 20, 10, 4, '#798aa3');
    px(ctx, cx - 5, baseY - 10, 3, 2, ragDark); // tattered hem
    px(ctx, cx + 1, baseY - 10, 4, 2, ragDark);

    // Outstretched zombie arms
    const armY = pose === 'windup' ? baseY - 24 : pose === 'attack' ? baseY - 17 : baseY - 19;
    const armLen = pose === 'attack' ? 11 : 8;
    px(ctx, cx + 5, armY, armLen, 4, out);
    px(ctx, cx + 6, armY + 1, armLen - 2, 2, skinMid);
    px(ctx, cx - 10, baseY - 18, 4, 7, out);
    px(ctx, cx - 9, baseY - 17, 2, 5, skinDark);

    // Pale misty zombie head + wispy cloud hair
    px(ctx, cx - 6, baseY - 33, 12, 12, out);
    px(ctx, cx - 5, baseY - 32, 10, 10, skinMid);
    px(ctx, cx - 4, baseY - 32, 8, 3, skinHi);
    drawEllipse(ctx, cx, baseY - 33, 6.5, 2.5, '#d7ebf7'); // cloud tuft crown

    // Glowing cyan-white undead eyes & hollow jaw
    px(ctx, cx - 4, baseY - 28, 3, 2, '#56f0ff');
    px(ctx, cx + 1, baseY - 28, 3, 2, '#56f0ff');
    px(ctx, cx - 2, baseY - 24, 5, 2, out);
    if (pose === 'hit') {
      px(ctx, cx - 5, baseY - 31, 10, 9, 'rgba(255,255,255,0.45)');
    }
    return canvasToPixelTexture(canvas);
  };

  // --- WINGED CLOUD SLIME (fluffy sky slime with flapping angel wings!) ---
  const makeWingedCloudSlimeFrame = (pose: 'idle' | 'hop' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(40, 32);
    const cx = pose === 'attack' ? 22 : 20;
    const cy = pose === 'hop' ? 17 : 21;
    const wingUp = pose === 'hop' || pose === 'attack';
    const out = '#1b2c47';

    // Flapping feathered wings on BOTH sides!
    const wy = wingUp ? cy - 8 : cy - 2;
    // Left wing
    px(ctx, cx - 18, wy, 9, 6, out);
    px(ctx, cx - 17, wy + 1, 7, 4, '#ffffff');
    px(ctx, cx - 16, wy + 3, 5, 2, '#b8e0ff');
    px(ctx, cx - 19, wy + (wingUp ? -2 : 4), 5, 3, out);
    px(ctx, cx - 18, wy + (wingUp ? -1 : 5), 3, 2, '#e8f6ff');
    // Right wing
    px(ctx, cx + 9, wy, 9, 6, out);
    px(ctx, cx + 10, wy + 1, 7, 4, '#ffffff');
    px(ctx, cx + 11, wy + 3, 5, 2, '#b8e0ff');
    px(ctx, cx + 14, wy + (wingUp ? -2 : 4), 5, 3, out);
    px(ctx, cx + 15, wy + (wingUp ? -1 : 5), 3, 2, '#e8f6ff');

    // Billowy cloud-slime silhouette (overlapping puffs!)
    const rx = pose === 'hop' ? 9.5 : pose === 'attack' ? 11.5 : 10.5;
    const ry = pose === 'hop' ? 9.5 : pose === 'attack' ? 7.5 : 8.2;
    drawEllipse(ctx, cx, cy, rx + 1.4, ry + 1.4, out);
    drawEllipse(ctx, cx - 5, cy - 3, 6.2, 5.5, out);
    drawEllipse(ctx, cx + 5, cy - 3, 6.2, 5.5, out);
    drawEllipse(ctx, cx, cy - 5, 6.8, 5.4, out);

    drawEllipse(ctx, cx, cy, rx, ry, '#a9d4f5');
    drawEllipse(ctx, cx, cy - 1, rx - 1, ry - 1.2, '#dcefff');
    drawEllipse(ctx, cx - 5, cy - 3, 5, 4.4, '#eef8ff');
    drawEllipse(ctx, cx + 5, cy - 3, 5, 4.4, '#eef8ff');
    drawEllipse(ctx, cx, cy - 5, 5.6, 4.4, '#ffffff');

    // Cute sky-gold eyes
    if (pose === 'hit') {
      px(ctx, cx - 5, cy - 1, 2, 2, out);
      px(ctx, cx + 3, cy - 1, 2, 2, out);
    } else if (pose === 'attack') {
      px(ctx, cx - 5, cy - 2, 3, 2, out);
      px(ctx, cx + 2, cy - 2, 3, 2, out);
      px(ctx, cx - 2, cy + 2, 4, 2, out);
    } else {
      px(ctx, cx - 5, cy - 1, 2, 3, out);
      px(ctx, cx + 3, cy - 1, 2, 3, out);
      px(ctx, cx - 5, cy - 1, 1, 1, '#56f0ff');
      px(ctx, cx + 3, cy - 1, 1, 1, '#56f0ff');
    }
    return canvasToPixelTexture(canvas);
  };

  // --- GIANT CLOUD MONSTER BOSS: STRATUS COLOSSUS (64×60!) ---
  const makeCloudColossusFrame = (pose: 'idle' | 'move' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(64, 60);
    const cx = 32;
    const bob = pose === 'move' ? -2 : pose === 'windup' ? -3 : 0;
    const cy = 33 + bob;
    const out = '#121826';
    const stormDark = '#4a5a78';
    const cloudMid = '#9cb4d4';
    const cloudLight = '#dceaff';
    const cloudHi = '#ffffff';

    // Swirling storm-vortex tail beneath giant cloud torso
    drawEllipse(ctx, cx, cy + 19, 13, 5, out);
    drawEllipse(ctx, cx, cy + 18, 11, 3.8, stormDark);
    px(ctx, cx - 7, cy + 20, 4, 4, '#56f0ff');
    px(ctx, cx + 3, cy + 20, 4, 4, '#ffd43b');

    // Massive billowing thunderhead body & shoulders
    const puffs: Array<[number, number, number, number]> = [
      [cx, cy + 4, 22, 14],
      [cx - 16, cy + 2, 12, 11],
      [cx + 16, cy + 2, 12, 11],
      [cx - 10, cy - 9, 13, 11],
      [cx + 10, cy - 9, 13, 11],
      [cx, cy - 13, 14, 11],
    ];
    for (const [x, y, rx, ry] of puffs) {
      drawEllipse(ctx, x, y, rx + 1.8, ry + 1.8, out);
    }
    for (const [x, y, rx, ry] of puffs) {
      drawEllipse(ctx, x, y, rx, ry, stormDark);
      drawEllipse(ctx, x, y - 2, rx - 1.5, ry - 2, cloudMid);
      drawEllipse(ctx, x - 1, y - 4, rx - 4, ry - 4.5, cloudLight);
    }
    drawEllipse(ctx, cx, cy - 16, 10, 5.5, cloudHi);
    drawEllipse(ctx, cx - 10, cy - 12, 7.5, 4.5, cloudHi);
    drawEllipse(ctx, cx + 10, cy - 12, 7.5, 4.5, cloudHi);

    // Jagged Storm Crown atop head
    px(ctx, cx - 9, cy - 26, 4, 6, '#ffd43b');
    px(ctx, cx - 2, cy - 29, 4, 9, '#fff3b0');
    px(ctx, cx + 5, cy - 26, 4, 6, '#ffd43b');

    // Glowing electric storm-gold eyes & roaring storm maw
    const eyeCol = pose === 'windup' || pose === 'attack' ? '#56f0ff' : '#ffd43b';
    px(ctx, cx - 10, cy - 4, 7, 4, out);
    px(ctx, cx - 9, cy - 3, 5, 2, eyeCol);
    px(ctx, cx + 3, cy - 4, 7, 4, out);
    px(ctx, cx + 4, cy - 3, 5, 2, eyeCol);

    if (pose === 'attack' || pose === 'windup') {
      drawEllipse(ctx, cx, cy + 6, 8, 5, out);
      drawEllipse(ctx, cx, cy + 6, 6, 3.2, '#56f0ff');
      // Crackling lightning arcs around giant fists!
      px(ctx, cx - 28, cy - 2, 6, 3, '#ffd43b');
      px(ctx, cx + 22, cy - 2, 6, 3, '#ffd43b');
      px(ctx, cx - 26, cy + 2, 4, 6, '#56f0ff');
      px(ctx, cx + 22, cy + 2, 4, 6, '#56f0ff');
    } else {
      px(ctx, cx - 6, cy + 5, 12, 3, out);
      px(ctx, cx - 4, cy + 6, 8, 1, '#56f0ff');
    }

    return canvasToPixelTexture(canvas);
  };

  // --- LV.70+ ALIEN EXPANSE MONSTERS (Plasma Monster, Space Reindeer, Clown Astronaut) ---
  const makePlasmaFrame = (pose: 'idle' | 'move' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(36, 40);
    const cx = pose === 'attack' ? 20 : 18;
    const cy = pose === 'move' ? 21 : 23;
    const out = '#150826';
    const coreDark = '#8b19c9';
    const coreMid = '#ff3df2';
    const coreHi = '#ff9ef8';
    const arc = '#3ef7ff';

    drawEllipse(ctx, cx, cy, 11.5, 12.5, out);
    drawEllipse(ctx, cx, cy, 10, 11, coreDark);
    drawEllipse(ctx, cx, cy - 1, 8, 9, coreMid);
    drawEllipse(ctx, cx - 1, cy - 3, 5, 5.5, coreHi);
    // Crackling plasma tendrils & orbiting sparks
    px(ctx, cx - 13, cy - 4 + (pose === 'move' ? -2 : 0), 4, 3, arc);
    px(ctx, cx + 9, cy - 2 + (pose === 'attack' ? -3 : 0), 5, 3, arc);
    px(ctx, cx - 7, cy + 10, 4, 5, coreMid);
    px(ctx, cx + 3, cy + 10, 4, 5, coreMid);
    px(ctx, cx - 2, cy - 15, 4, 4, arc);
    // Fierce electric eyes
    const eyeCol = pose === 'hit' ? '#ffffff' : arc;
    px(ctx, cx - 6, cy - 3, 4, 3, out);
    px(ctx, cx + 2, cy - 3, 4, 3, out);
    px(ctx, cx - 5, cy - 2, 2, 1, eyeCol);
    px(ctx, cx + 3, cy - 2, 2, 1, eyeCol);
    if (pose === 'attack' || pose === 'windup') {
      drawEllipse(ctx, cx, cy + 4, 5, 3, out);
      drawEllipse(ctx, cx, cy + 4, 3, 1.8, arc);
    }
    return canvasToPixelTexture(canvas);
  };

  const makeSpaceReindeerFrame = (pose: 'idle' | 'run1' | 'run2' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(40, 42);
    const cx = pose === 'attack' ? 22 : 20;
    const baseY = 39;
    const out = '#121826';
    const suit = '#e2eef8';
    const suitTrim = '#3ef7ff';
    const fur = '#8c5636';
    const antler = '#ffd43b';

    // Four cosmic-boot legs with neon thrusters
    const stride = pose === 'run1' ? 2 : pose === 'run2' ? -2 : 0;
    for (const [lx, off] of [[cx - 9, stride], [cx - 4, -stride], [cx + 3, stride], [cx + 8, -stride]]) {
      px(ctx, lx + off, baseY - 10, 4, 9, out);
      px(ctx, lx + off + 1, baseY - 9, 2, 6, fur);
      px(ctx, lx + off + 1, baseY - 3, 2, 2, suitTrim);
    }
    // White astro-harness body
    px(ctx, cx - 10, baseY - 21, 20, 12, out);
    px(ctx, cx - 9, baseY - 20, 18, 10, suit);
    px(ctx, cx - 8, baseY - 17, 16, 3, '#3c6e9c');
    px(ctx, cx - 2, baseY - 17, 4, 3, suitTrim);
    // Reindeer neck & astro-helmet head
    px(ctx, cx + 4, baseY - 32, 11, 12, out);
    px(ctx, cx + 5, baseY - 31, 9, 10, fur);
    // Glowing glass space visor & red cosmic nose!
    px(ctx, cx + 7, baseY - 30, 7, 6, '#1a2f4a');
    px(ctx, cx + 8, baseY - 29, 5, 4, '#74e8ff');
    px(ctx, cx + 13, baseY - 26, 3, 3, '#ff4d6d');
    // Glowing starlight golden antlers!
    px(ctx, cx + 4, baseY - 39, 2, 8, antler);
    px(ctx, cx + 1, baseY - 38, 4, 2, antler);
    px(ctx, cx + 9, baseY - 40, 2, 9, antler);
    px(ctx, cx + 10, baseY - 38, 4, 2, antler);
    if (pose === 'attack') {
      px(ctx, cx + 14, baseY - 36, 4, 4, '#fff3b0');
    }
    return canvasToPixelTexture(canvas);
  };

  const makeClownAstronautFrame = (pose: 'idle' | 'walk1' | 'walk2' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(36, 42);
    const cx = pose === 'attack' ? 19 : 18;
    const bob = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
    const baseY = 40 + bob;
    const out = '#121622';
    const suit = '#eef4fa';
    const suitShade = '#b8cce0';

    // Oversized red-and-yellow clown space boots
    const lx = pose === 'walk1' ? cx - 7 : cx - 5;
    const rx = pose === 'walk2' ? cx + 3 : cx + 1;
    px(ctx, lx, baseY - 9, 6, 8, out);
    px(ctx, lx + 1, baseY - 8, 4, 4, suitShade);
    px(ctx, lx + 1, baseY - 4, 5, 3, '#ff4d6d');
    px(ctx, rx, baseY - 9, 6, 8, out);
    px(ctx, rx + 1, baseY - 8, 4, 4, suitShade);
    px(ctx, rx + 1, baseY - 4, 5, 3, '#ffd43b');

    // Bulky spacesuit torso + rainbow clown ruffle collar
    px(ctx, cx - 8, baseY - 23, 16, 15, out);
    px(ctx, cx - 7, baseY - 22, 14, 13, suit);
    px(ctx, cx - 4, baseY - 19, 8, 5, '#3b5bdb');
    px(ctx, cx - 2, baseY - 18, 4, 3, '#3ef7ff');
    // Rainbow collar
    px(ctx, cx - 9, baseY - 25, 18, 4, out);
    px(ctx, cx - 8, baseY - 24, 4, 2, '#ff4d6d');
    px(ctx, cx - 4, baseY - 24, 4, 2, '#ffd43b');
    px(ctx, cx, baseY - 24, 4, 2, '#51cf66');
    px(ctx, cx + 4, baseY - 24, 4, 2, '#339af0');

    // Crystal astro helmet dome with wild clown hair tufts + red nose!
    drawEllipse(ctx, cx, baseY - 32, 8.5, 8, out);
    drawEllipse(ctx, cx, baseY - 32, 7.2, 6.8, '#8be9fd');
    drawEllipse(ctx, cx, baseY - 31, 5.5, 5, '#ffffff');
    // Wild neon red hair puffs sticking inside/around dome
    px(ctx, cx - 9, baseY - 35, 4, 5, '#ff4d6d');
    px(ctx, cx + 5, baseY - 35, 4, 5, '#ff4d6d');
    px(ctx, cx - 4, baseY - 34, 2, 2, out);
    px(ctx, cx + 2, baseY - 34, 2, 2, out);
    px(ctx, cx - 1, baseY - 32, 3, 3, '#ff2a2a'); // bright red clown nose!
    px(ctx, cx - 3, baseY - 28, 6, 2, '#ff4d6d'); // manic clown grin

    // Confetti plasma blaster arm!
    const armY = pose === 'windup' || pose === 'attack' ? baseY - 22 : baseY - 18;
    px(ctx, cx + 7, armY, 7, 4, out);
    px(ctx, cx + 8, armY + 1, 5, 2, '#ffd43b');
    if (pose === 'attack') px(ctx, cx + 13, armY, 3, 4, '#ff3df2');
    return canvasToPixelTexture(canvas);
  };

  // --- CRAG HOPPER (Armored Rock-Horned Ground-Slam Jumper!) ---
  const makeCragHopperFrame = (pose: 'idle' | 'hop' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(40, 38);
    const cx = 20;
    const baseY = pose === 'hop' ? 30 : 36;
    const out = '#14131c';
    const rockDark = '#4a4352';
    const rockMid = '#73687d';
    const rockHi = '#a69ab3';
    const amber = '#ff922b';
    const glow = '#ffe066';

    // Coiled muscular frog-golem hind legs!
    const legH = pose === 'hop' ? 12 : pose === 'windup' ? 5 : 8;
    px(ctx, cx - 15, baseY - legH, 7, legH, out);
    px(ctx, cx - 14, baseY - legH + 1, 5, legH - 2, rockDark);
    px(ctx, cx + 8, baseY - legH, 7, legH, out);
    px(ctx, cx + 9, baseY - legH + 1, 5, legH - 2, rockDark);
    // Heavy stone slamming fists
    const fistY = pose === 'attack' ? baseY - 7 : pose === 'hop' ? baseY - 12 : baseY - 10;
    px(ctx, cx - 12, fistY, 6, 7, out);
    px(ctx, cx - 11, fistY + 1, 4, 5, rockMid);
    px(ctx, cx + 6, fistY, 6, 7, out);
    px(ctx, cx + 7, fistY + 1, 4, 5, rockMid);

    // Wide armored boulder body + glowing magma-amber belly cracks
    const bodyRy = pose === 'windup' ? 8.5 : pose === 'hop' ? 11.5 : 10.2;
    drawEllipse(ctx, cx, baseY - 14, 13.5, bodyRy + 1.4, out);
    drawEllipse(ctx, cx, baseY - 14, 12.2, bodyRy, rockDark);
    drawEllipse(ctx, cx, baseY - 15.5, 10.6, bodyRy - 1.6, rockMid);
    drawEllipse(ctx, cx - 1, baseY - 18, 8.2, bodyRy - 4.2, rockHi);
    // Jagged rock back-horns
    px(ctx, cx - 8, baseY - 27, 4, 5, out);
    px(ctx, cx - 7, baseY - 26, 2, 4, amber);
    px(ctx, cx - 2, baseY - 29, 4, 6, out);
    px(ctx, cx - 1, baseY - 28, 2, 5, glow);
    px(ctx, cx + 4, baseY - 27, 4, 5, out);
    px(ctx, cx + 5, baseY - 26, 2, 4, amber);
    // Glowing fierce amber eyes & slam grin
    const eyeCol = pose === 'hit' ? '#ffffff' : glow;
    px(ctx, cx - 7, baseY - 18, 4, 3, out);
    px(ctx, cx + 3, baseY - 18, 4, 3, out);
    px(ctx, cx - 6, baseY - 17, 2, 2, eyeCol);
    px(ctx, cx + 4, baseY - 17, 2, 2, eyeCol);
    px(ctx, cx - 5, baseY - 12, 10, 3, out);
    px(ctx, cx - 4, baseY - 11, 8, 1, amber);
    return canvasToPixelTexture(canvas);
  };

  const makeHollowGoblinFrame = (pose: 'idle' | 'walk1' | 'walk2' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(32, 36);
    const cx = 16;
    const baseY = 34;
    const out = '#120d1c';
    const skin = pose === 'hit' ? '#ffffff' : '#6c8c62';
    const robe = '#3b1c5a';
    const glow = '#d98bff';
    const step = pose === 'walk1' ? -1 : pose === 'walk2' ? 1 : 0;
    px(ctx, cx - 4 + step, baseY - 6, 3, 6, out);
    px(ctx, cx + 1 - step, baseY - 6, 3, 6, out);
    // Tattered violet cultist cloak over goblin body
    px(ctx, cx - 7, baseY - 18, 14, 13, out);
    px(ctx, cx - 6, baseY - 17, 12, 11, robe);
    px(ctx, cx - 2, baseY - 15, 4, 4, glow);
    // Pointed goblin ears + pale cracked cult mask
    px(ctx, cx - 12, baseY - 25, 6, 4, out);
    px(ctx, cx - 11, baseY - 24, 5, 2, skin);
    px(ctx, cx + 6, baseY - 25, 6, 4, out);
    px(ctx, cx + 6, baseY - 24, 5, 2, skin);
    px(ctx, cx - 6, baseY - 29, 12, 11, out);
    px(ctx, cx - 5, baseY - 28, 10, 9, '#ebe8f5');
    px(ctx, cx - 3, baseY - 25, 2, 2, '#b5179e');
    px(ctx, cx + 2, baseY - 25, 2, 2, '#b5179e');
    if (pose === 'attack' || pose === 'windup') {
      px(ctx, cx + 7, baseY - 22, 6, 4, glow);
    }
    return canvasToPixelTexture(canvas);
  };

  const makeXenonOctopusFrame = (pose: 'idle' | 'move' | 'windup' | 'attack' | 'hit'): THREE.CanvasTexture => {
    const { canvas, ctx } = createPixelSurface(56, 56);
    const cx = 28;
    const baseY = 52;
    const out = '#120821';
    const bodyDark = pose === 'hit' ? '#ffffff' : '#4a1578';
    const bodyMid = pose === 'hit' ? '#ffffff' : '#8325c4';
    const bodyHi = pose === 'hit' ? '#ffffff' : '#c77dff';
    const neonPink = '#ff3df2';
    const neonCyan = '#3ef7ff';
    const sway = pose === 'move' ? 3 : pose === 'attack' ? -3 : 0;

    // 6 Writhing Cosmic Tentacles underneath!
    for (let t = -2.5; t <= 2.5; t += 1) {
      const tx = Math.round(cx + t * 6.5);
      const wave = Math.round(Math.sin(t * 1.4 + sway) * 3);
      px(ctx, tx - 2 + wave, baseY - 20, 5, 18, out);
      px(ctx, tx - 1 + wave, baseY - 19, 3, 16, bodyMid);
      px(ctx, tx + wave, baseY - 8, 2, 4, Math.abs(t) > 1.5 ? neonCyan : neonPink);
    }
    // Massive Bulbous Cosmic Mantle Dome!
    drawEllipse(ctx, cx, baseY - 32, 18, 16, out);
    drawEllipse(ctx, cx, baseY - 32, 16, 14, bodyDark);
    drawEllipse(ctx, cx, baseY - 34, 13, 11, bodyMid);
    drawEllipse(ctx, cx - 3, baseY - 38, 7, 5, bodyHi);
    // Glowing Star-Crown & Cataclysm Core!
    px(ctx, cx - 10, baseY - 49, 4, 7, out);
    px(ctx, cx - 9, baseY - 48, 2, 5, neonCyan);
    px(ctx, cx - 2, baseY - 52, 4, 9, out);
    px(ctx, cx - 1, baseY - 51, 2, 7, neonPink);
    px(ctx, cx + 6, baseY - 49, 4, 7, out);
    px(ctx, cx + 7, baseY - 48, 2, 5, neonCyan);
    // Blazing Tri-Eyes!
    const eyeCol = pose === 'windup' || pose === 'attack' ? '#ffe066' : neonCyan;
    px(ctx, cx - 9, baseY - 31, 5, 4, out);
    px(ctx, cx - 8, baseY - 30, 3, 2, eyeCol);
    px(ctx, cx + 4, baseY - 31, 5, 4, out);
    px(ctx, cx + 5, baseY - 30, 3, 2, eyeCol);
    px(ctx, cx - 2, baseY - 37, 4, 4, out);
    px(ctx, cx - 1, baseY - 36, 2, 2, neonPink);
    return canvasToPixelTexture(canvas);
  };

  const cragIdle = makeCragHopperFrame('idle');
  const cragHop = makeCragHopperFrame('hop');
  const cragWind = makeCragHopperFrame('windup');
  const cragAtk = makeCragHopperFrame('attack');
  const cragHit = makeCragHopperFrame('hit');

  const plasmaIdle = makePlasmaFrame('idle');
  const plasmaMove = makePlasmaFrame('move');
  const plasmaWind = makePlasmaFrame('windup');
  const plasmaAtk = makePlasmaFrame('attack');
  const plasmaHit = makePlasmaFrame('hit');

  const reinIdle = makeSpaceReindeerFrame('idle');
  const reinR1 = makeSpaceReindeerFrame('run1');
  const reinR2 = makeSpaceReindeerFrame('run2');
  const reinAtk = makeSpaceReindeerFrame('attack');
  const reinHit = makeSpaceReindeerFrame('hit');

  const cSlimeIdle = makeWingedCloudSlimeFrame('idle');
  const cSlimeHop = makeWingedCloudSlimeFrame('hop');
  const cSlimeAtk = makeWingedCloudSlimeFrame('attack');
  const cSlimeHit = makeWingedCloudSlimeFrame('hit');

  const colIdle = makeCloudColossusFrame('idle');
  const colMove = makeCloudColossusFrame('move');
  const colWind = makeCloudColossusFrame('windup');
  const colAtk = makeCloudColossusFrame('attack');
  const colHit = makeCloudColossusFrame('hit');

  const pillarTexture = (hit:boolean) => {
    const {canvas,ctx}=createPixelSurface(36,44);
    px(ctx,9,35,18,6,'#211f35');
    px(ctx,11,34,14,4,'#6f6686');
    px(ctx,12,10,12,26,'#211f35');
    px(ctx,14,11,8,23,'#756e9a');
    px(ctx,17,11,4,23,hit?'#fff5d0':'#72d6bd');
    px(ctx,15,4,6,10,'#adfae2');
    px(ctx,12,7,12,5,'#63b9a9');
    px(ctx,16,6,4,4,'#eeffe9');
    return canvasToPixelTexture(canvas);
  };
  const pillar=pillarTexture(false);
  return {
    healing_pillar:{idle:pillar,move1:pillar,move2:pillar,windup:pillar,attack:pillar,hit:pillarTexture(true)},
    slime: { idle: slimeIdle, move1: slimeHop, move2: slimeIdle, windup: slimeAtk, attack: slimeAtk, hit: slimeHit },
    snow_slime: { idle: sSlimeIdle, move1: sSlimeHop, move2: sSlimeIdle, windup: sSlimeAtk, attack: sSlimeAtk, hit: sSlimeHit },
    goblin: {
      idle: makeGoblinFrame('idle', false),
      move1: makeGoblinFrame('walk1', false),
      move2: makeGoblinFrame('walk2', false),
      windup: makeGoblinFrame('windup', false),
      attack: makeGoblinFrame('attack', false),
      hit: makeGoblinFrame('hit', false),
    },
    snow_goblin: {
      idle: makeGoblinFrame('idle', true),
      move1: makeGoblinFrame('walk1', true),
      move2: makeGoblinFrame('walk2', true),
      windup: makeGoblinFrame('windup', true),
      attack: makeGoblinFrame('attack', true),
      hit: makeGoblinFrame('hit', true),
    },
    mushroom: { idle: mushIdle, move1: mushMove, move2: mushIdle, windup: mushAtk, attack: mushAtk, hit: mushHit },
    bat: { idle: batIdle, move1: batFlap, move2: batIdle, windup: batAtk, attack: batAtk, hit: batHit },
    frost_wolf: { idle: wolfIdle, move1: wolfR1, move2: wolfR2, windup: wolfAtk, attack: wolfAtk, hit: wolfHit },
    skeleton: {
      idle: makeSkeletonFrame('idle'),
      move1: makeSkeletonFrame('walk1'),
      move2: makeSkeletonFrame('walk2'),
      windup: makeSkeletonFrame('windup'),
      attack: makeSkeletonFrame('attack'),
      hit: makeSkeletonFrame('hit'),
    },
    magma_golem: { idle: golemIdle, move1: golemWalk, move2: golemIdle, windup: golemWind, attack: golemAtk, hit: golemHit },
    ignis_rex: { idle: bossIdle, move1: bossMove, move2: bossIdle, windup: bossWind, attack: bossAtk, hit: bossHit },
    cloud_zombie: {
      idle: makeCloudZombieFrame('idle'),
      move1: makeCloudZombieFrame('walk1'),
      move2: makeCloudZombieFrame('walk2'),
      windup: makeCloudZombieFrame('windup'),
      attack: makeCloudZombieFrame('attack'),
      hit: makeCloudZombieFrame('hit'),
    },
    cloud_slime: { idle: cSlimeIdle, move1: cSlimeHop, move2: cSlimeIdle, windup: cSlimeAtk, attack: cSlimeAtk, hit: cSlimeHit },
    cloud_colossus: { idle: colIdle, move1: colMove, move2: colIdle, windup: colWind, attack: colAtk, hit: colHit },
    reed_heron: roadFrames('reed_heron'),
    bamboo_marten: roadFrames('bamboo_marten'),
    tea_hare: roadFrames('tea_hare'),
    cinder_gecko: roadFrames('cinder_gecko'),
    bell_crane: roadFrames('bell_crane'),
    kilnmaster: roadFrames('kilnmaster'),
    bell_keeper: roadFrames('bell_keeper'),
    tide_crab: frontierFrames('tide_crab'),
    reef_lancer: frontierFrames('reef_lancer'),
    brine_seer: frontierFrames('brine_seer'),
    pearl_regent: frontierFrames('pearl_regent'),
    dial_wisp: frontierFrames('dial_wisp'),
    brass_knight: frontierFrames('brass_knight'),
    eclipse_moth: frontierFrames('eclipse_moth'),
    last_astronomer: frontierFrames('last_astronomer'),
    plasma_fiend: { idle: plasmaIdle, move1: plasmaMove, move2: plasmaIdle, windup: plasmaWind, attack: plasmaAtk, hit: plasmaHit },
    space_reindeer: { idle: reinIdle, move1: reinR1, move2: reinR2, windup: reinAtk, attack: reinAtk, hit: reinHit },
    clown_astronaut: {
      idle: makeClownAstronautFrame('idle'),
      move1: makeClownAstronautFrame('walk1'),
      move2: makeClownAstronautFrame('walk2'),
      windup: makeClownAstronautFrame('windup'),
      attack: makeClownAstronautFrame('attack'),
      hit: makeClownAstronautFrame('hit'),
    },
    crag_hopper: { idle: cragIdle, move1: cragHop, move2: cragIdle, windup: cragWind, attack: cragAtk, hit: cragHit },
    hollow_goblin: {
      idle: makeHollowGoblinFrame('idle'),
      move1: makeHollowGoblinFrame('walk1'),
      move2: makeHollowGoblinFrame('walk2'),
      windup: makeHollowGoblinFrame('windup'),
      attack: makeHollowGoblinFrame('attack'),
      hit: makeHollowGoblinFrame('hit'),
    },
    ...createHotDogMobSprites(),
    rimebound_yaroslav: rimeboundFrames(),
    xenon_octopus: {
      idle: makeXenonOctopusFrame('idle'),
      move1: makeXenonOctopusFrame('move'),
      move2: makeXenonOctopusFrame('idle'),
      windup: makeXenonOctopusFrame('windup'),
      attack: makeXenonOctopusFrame('attack'),
      hit: makeXenonOctopusFrame('hit'),
    },
  };
}

export function getMobFrameTexture(
  sprites: MobSpriteSet,
  kind: MobKind,
  state: 'idle' | 'move' | 'hop' | 'dash' | 'windup' | 'attack' | 'ranged' | 'special' | 'hurt',
  animTime: number,
  grounded: boolean,
): THREE.CanvasTexture {
  const set = sprites[kind];
  if (state === 'hurt') return set.hit;
  if (state === 'windup' || state === 'special' || state === 'ranged') return set.windup;
  if (state === 'attack') return set.attack;
  if (state === 'dash') return set.move1;
  if (!grounded || state === 'hop') return set.move1;
  if (
    state === 'move' ||
    kind === 'bat' ||
    kind === 'cloud_slime' ||
    kind === 'dial_wisp' ||
    kind === 'eclipse_moth' ||
    kind === 'brine_seer' ||
    kind === 'plasma_fiend' ||
    kind === 'hotdog_dragon'
  ) {
    return Math.floor(animTime * 8) % 2 === 0 ? set.move1 : set.move2;
  }
  return set.idle;
}
