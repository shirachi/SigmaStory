import type { FrontierKind } from '../sim/frontierCombat';
import type { MobAnimFrames } from './mobSprites';
import { canvasToPixelTexture, createPixelSurface, px } from './pixelArt';

type Pose = keyof MobAnimFrames;
type Point = [number, number];
const INK = '#262534';
const GOLD = '#c89b53';
const HONEY = '#ffe39a';
const SEA = '#65b4a3';
const FOAM = '#bdf2d8';
const ROSE = '#f39a89';
const VIOLET = '#8271ad';

function paintFrame(kind: FrontierKind, pose: Pose) {
  const { ctx, canvas } = createPixelSurface(64, 60);
  const stride = pose === 'move1' ? 2 : pose === 'move2' ? -2 : 0;
  const thrust = pose === 'attack' ? 7 : pose === 'windup' ? -4 : 0;
  const recoil = pose === 'hit' ? -2 : 0;
  ctx.translate(recoil, pose === 'windup' ? 1 : 0);

  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let row = -ry; row <= ry; row++) {
      const w = Math.floor(Math.sqrt(Math.max(0, 1 - (row / ry) ** 2)) * rx);
      px(ctx, x - w, y + row, 2 * w + 1, 1, color);
    }
  }
  function polygon(points: Point[], color: string) {
    const ys = points.map(p => p[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs: number[] = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        const row = y + 0.5;
        if ((y0 > row) !== (y1 > row)) xs.push(x0 + (row - y0) * (x1 - x0) / (y1 - y0));
      });
      xs.sort((a, b) => a - b);
      for (let n = 0; n + 1 < xs.length; n += 2) {
        const left = Math.ceil(xs[n]);
        px(ctx, left, y, Math.ceil(xs[n + 1]) - left, 1, color);
      }
    }
  }
  function line(x0: number, y0: number, x1: number, y1: number, size: number, color: string) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) px(ctx, Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), size, size, color);
  }
  function jewel(x: number, y: number, radius: number, color: string) {
    polygon([[x,y-radius],[x+radius,y],[x,y+radius],[x-radius,y]], color);
    px(ctx, x-1, y-radius+2, 2, 2, '#fff4dd');
  }

  if (kind === 'tide_crab' || kind === 'pearl_regent') {
    const royal = kind === 'pearl_regent';
    const body = royal ? '#895b78' : '#40887d';
    const hi = royal ? '#efb4b7' : SEA;
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const knee = 32 + dir * (15 + i * 3);
        const foot = knee + dir * 4 + (i % 2 ? stride : -stride);
        line(32 + dir * 8, 40 + i * 2, knee, 42 + i, 3, INK);
        line(knee, 42 + i, foot, 49 + i * 2, 2, INK);
        line(knee, 42 + i, foot, 47 + i * 2, 1, hi);
      }
    }
    oval(32, 38, 16, 11, INK);
    oval(32, 37, 15, 9, body);
    oval(31, 34, 12, 5, hi);
    for (const dir of [-1, 1]) {
      const clawX = 32 + dir * 21 + (dir === 1 ? Math.floor(thrust / 2) : 0);
      const clawY = 36 - (dir === 1 ? thrust : -stride);
      line(32 + dir * 11, 39, clawX, clawY, 4, body);
      oval(clawX, clawY, 6, 5, INK);
      oval(clawX, clawY-1, 5, 3, ROSE);
      line(clawX-3, clawY-2, clawX-5, clawY-9, 2, ROSE);
      line(clawX+3, clawY-3, clawX+2, clawY-7, 2, '#ffd5aa');
      px(ctx, 32 + dir * 6, 36, 3, 2, INK);
    }
    if (royal) {
      // The tall scallop fan frames a pearl set in a three-point crown.
      for (let i = -3; i <= 3; i++) {
        const x = 32 + i * 4, y = 10 + i * i;
        oval(x, y + 4, 5, 6, INK);
        oval(x, y + 4, 4, 5, '#c68494');
        line(x, y + 3, 32 + i, 29, 3, '#edb6b2');
      }
      oval(32, 25, 7, 7, '#81657c');
      oval(32, 24, 6, 6, '#ffe7d7');
      px(ctx, 29, 20, 3, 2, '#ffffff');
      polygon([[22,22],[24,16],[28,21],[32,13],[36,21],[41,16],[40,25],[24,25]], GOLD);
      jewel(32,22,3,'#74cfb6');
    } else {
      for (let i = 0; i < 3; i++) jewel(27+i*5,32+(i%2)*2,2, FOAM);
    }
  } else if (kind === 'reef_lancer' || kind === 'brass_knight') {
    const brass = kind === 'brass_knight';
    const plate = brass ? GOLD : SEA;
    const lit = brass ? HONEY : FOAM;
    for (const dir of [-1, 1]) {
      const x = 28 + dir * (5 + stride);
      line(27 + dir*4, 36, x, 49, 5, INK);
      line(27 + dir*4, 36, x, 47, 3, plate);
      px(ctx, x-1, 50, 8, 4, INK);
    }
    polygon([[20,24],[34,23],[39,30],[34,42],[21,42],[17,29]], INK);
    polygon([[21,25],[33,25],[36,29],[32,38],[22,38],[19,29]], plate);
    polygon([[21,25],[33,25],[32,28],[24,31],[20,29]], lit);
    oval(28,19,9,9,INK);
    oval(28,18,8,7,plate);
    px(ctx, 25,18,12,4,INK);
    px(ctx, 31,19,4,1,lit);
    if (brass) {
      polygon([[20,14],[15,4],[24,8],[28,13]], GOLD);
      oval(17,33,8,9,INK); oval(17,32,6,7,GOLD); jewel(17,32,4,HONEY);
      const y = 29 - thrust;
      line(35,31,45,y,4,INK); line(36,30,45,y,2,GOLD);
      line(46,y,50,y-9,3,'#805843'); oval(51,y-10,6,6,INK); oval(51,y-11,5,4,GOLD);
      line(48,y-14,53,y-14,1,HONEY);
    } else {
      polygon([[20,16],[14,16],[17,12],[12,11],[24,9],[31,12]], ROSE);
      const dx = thrust, tilt = pose === 'attack' ? 7 : 0;
      line(17+dx,45-tilt,47+dx,12+tilt,3,INK); line(17+dx,45-tilt,47+dx,12+tilt,1,GOLD);
      for(let i=-1;i<=1;i++) line(43+dx+i*3,17+tilt+i*2,47+dx+i*3,10+tilt+i*2,2,FOAM);
      px(ctx,33+dx,27,5,4,plate);
    }
  } else if (kind === 'brine_seer') {
    const bob = stride;
    for (let i = -2; i <= 2; i++) {
      const x = 32+i*5, tip = x + (i%2 ? 3 : -2) + stride + thrust;
      line(x,32+bob,x-2,43+bob,3,'#426875');
      line(x-2,43+bob,tip,49+Math.abs(i)-bob,2,SEA);
      px(ctx,tip,49+Math.abs(i)-bob,2,3,FOAM);
    }
    oval(32,27+bob,16,12,INK); oval(32,26+bob,15,11,'#647f98');
    oval(31,23+bob,12,7,SEA); oval(29,21+bob,8,3,FOAM);
    for(let i=-2;i<=2;i++) oval(32+i*6,30+bob+Math.abs(i)%2,4,3,ROSE);
    oval(33,27+bob,5,4,INK); oval(34,27+bob,2,3,'#b3fcdd');
  } else if (kind === 'eclipse_moth') {
    for(const dir of [-1,1]) {
      const wing = 15+stride*3+(pose === 'attack' ? 4 : 0);
      polygon([[32,32],[32+dir*wing,13],[32+dir*(wing+6),9],[32+dir*(wing+8),25],[32+dir*13,35],[32+dir*19,45],[32+dir*9,48]], INK);
      polygon([[32,32],[32+dir*wing,16],[32+dir*(wing+4),13],[32+dir*(wing+5),24],[32+dir*11,32],[32+dir*5,35]], VIOLET);
      oval(32+dir*14,26,5,4,GOLD); oval(32+dir*14,25,3,3,INK);
      polygon([[34,34],[32+dir*12,35],[32+dir*15,43],[32+dir*8,44]], '#b294c8');
      line(32,25,32+dir*6,18,1,HONEY);
    }
    oval(32,33,3,9,INK); oval(32,29,3,4,GOLD); px(ctx,32,27,2,2,HONEY);
  } else if (kind === 'dial_wisp') {
    const y = 29+stride;
    oval(32,y,14,14,INK); oval(32,y,12,12,GOLD); oval(32,y,10,10,'#393955');
    for(const [dx,dy] of [[0,-13],[12,0],[0,12],[-13,0]]) px(ctx,31+dx,y+dy,3,3,HONEY);
    polygon([[25,y+5],[26,y-2],[30,y-5],[32,y-11],[37,y-3],[39,y+3],[34,y+7]], '#8ab6bd');
    jewel(33,y+1,5, pose === 'windup' ? HONEY : FOAM);
    line(30,y+15,32,y+21,2,GOLD); jewel(32,y+23,3,VIOLET);
    if (thrust > 0) jewel(49,y,4,HONEY);
  } else {
    const bob = stride === 2 ? -1 : 0;
    ctx.translate(0,bob);
    oval(31,18,17,14,GOLD); oval(31,18,15,12,'#403852');
    oval(31,18,14,11,'#61526a'); oval(31,18,13,10,'#393148');
    for (const [x,y] of [[31,3],[47,14],[16,14],[42,8],[20,8]]) px(ctx,x,y,2,3,HONEY);
    polygon([[25,23],[36,23],[40,30],[45+stride,47],[51,51],[39,52],[36,55],[28,52],[19,55],[11,52],[18,46]], INK);
    polygon([[25,25],[36,25],[39,32],[44+stride,48],[48,50],[37,50],[35,53],[28,50],[19,53],[15,51]], '#61517b');
    polygon([[26,27],[32,28],[31,37],[35,49],[29,48],[20,51]], '#9881aa');
    line(25,31,20,48,2,GOLD); line(34,31,39,48,2,GOLD);
    oval(30,20,7,8,INK); oval(30,20,5,6,'#b59169'); px(ctx,26,18,9,4,'#39324a'); px(ctx,31,19,3,1,HONEY);
    polygon([[20,16],[25,11],[29,5],[36,10],[40,16]], '#4d405e'); px(ctx,20,16,20,2,GOLD);
    const handY = 31-thrust;
    line(38,29,45,handY,4,'#9f87b0'); line(47,handY+16,50,handY-12,2,GOLD);
    oval(50,handY-14,6,6,HONEY); oval(50,handY-14,4,4,'#332f44'); jewel(50,handY-14,3,VIOLET);
    jewel(30,30,4,HONEY);
  }
  return canvasToPixelTexture(canvas);
}

export function frontierFrames(kind: FrontierKind): MobAnimFrames {
  return {
    idle: paintFrame(kind, 'idle'), move1: paintFrame(kind, 'move1'), move2: paintFrame(kind, 'move2'),
    windup: paintFrame(kind, 'windup'), attack: paintFrame(kind, 'attack'), hit: paintFrame(kind, 'hit'),
  };
}
