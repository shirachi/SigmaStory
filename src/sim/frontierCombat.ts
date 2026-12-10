import { authoredX, authoredZ } from './worldLayout';
import type { GameMap, HazardTelegraph, MobKind, MobState, PlayerState, ProjectileState, SimEvent } from './types';

export const FRONTIER_LEVELS = {
  kilnmaster:35, bell_keeper:40,
  tide_crab: 40, reef_lancer: 44, brine_seer: 47, pearl_regent: 50,
  dial_wisp: 50, brass_knight: 54, eclipse_moth: 57, last_astronomer: 60,
} as const;
export type FrontierKind = keyof typeof FRONTIER_LEVELS;

export function isFrontierMob(kind: MobKind): kind is FrontierKind {
  return Object.hasOwn(FRONTIER_LEVELS, kind);
}

const SEA = 0x54efd8;
const PEARL = 0xffb7ab;
const BRASS = 0xffc86d;
const ECLIPSE = 0xc59aff;
let nextHazard = 0;
let nextShot = 0;

function mark(hazards: HazardTelegraph[], x: number, z: number, y: number, radius: number,
  timer: number, damage: number, color: number, innerRadius = 0, clearance = 3): void {
  hazards.push({ id: 'frontier_' + nextHazard++, x, z, y, radius, innerRadius, color, clearance,
    timer, maxTimer: timer, damage, detonated: false });
}

export function stepFrontierFloor(map: GameMap, player: PlayerState, tick: number, hazards: HazardTelegraph[]): void {
  if (tick % 120 !== 0) return;
  const sourceZ = authoredZ(player.z);
  if (sourceZ >= 109) return;
  const sourceX = authoredX(player.x,sourceZ);
  if (sourceX >= 158 && sourceX < 352) return;
  const tx = Math.floor(player.x), tz = Math.floor(player.z);
  const tile = map.tiles[tz * map.width + tx];
  if (tile.surface === 'brine_vent') {
    mark(hazards, tx + 0.5, tz + 0.5, tile.height + 0.03, 1.6, 0.9, 155, SEA, 0, 0.85);
  } else if (tile.surface === 'star_inlay') {
    mark(hazards, tx + 0.5, tz + 0.5, tile.height + 0.03, 2.7, 1.2, 220, BRASS);
  }
}

export function startFrontierCast(mob: MobState, player: PlayerState, hazards: HazardTelegraph[], events: SimEvent[]): void {
  const { x, z } = mob;
  const y = mob.groundY + 0.06;
  const damage = mob.maxDmg;
  const angle = Math.atan2(player.z - z, player.x - x);
  const enraged = mob.hp <= mob.maxHp / 2;
  const turn = mob.specialCount++;
  mob.state = 'special';
  mob.stateTimer = 0.72;
  mob.specialCooldown = mob.isBoss ? (enraged ? 3.5 : 4.7) : 5.6;
  mob.attackDirX = Math.cos(angle);
  mob.attackDirZ = Math.sin(angle);
  mob.facingLeft = mob.attackDirX < 0;
  mob.vx = mob.vz = 0;
  switch (mob.kind) {
    case 'kilnmaster': {
      const forward = [mob.attackDirX,mob.attackDirZ];
      if (turn % 2 === 0) {
        events.push({type:'toast',text:'Kiln gates! Find the open lane, then cross the cooled bricks.',tone:'warn'});
        for (let row=0;row<(enraged?3:2);row++) {
          const gap=(row+turn)%3-1;
          for(let lane=-2;lane<=2;lane++) {
            if(lane===gap) continue;
            const side=lane*2.35, ahead=2+row*2.55;
            mark(hazards,x+forward[0]*ahead-forward[1]*side,z+forward[1]*ahead+forward[0]*side,y,1.35,1.1+row*.55,damage,0xe58857);
          }
        }
      } else {
        events.push({type:'toast',text:'Hammerfall! Leave the impact mark, then jump the low heat wave.',tone:'warn'});
        mark(hazards,player.x,player.z,y,2.1,.85,damage,0xfb9354);
        for(let i=0;i<(enraged?3:2);i++) mark(hazards,player.x,player.z,y,4.3+i*2.5,1.43+i*.46,damage,0xde694c,2+i*2.5,.9);
      }
      break;
    }
    case 'bell_keeper': {
      if (turn%2===0) {
        events.push({type:'toast',text:'Antiphon! Step outside the first bell, then into its hollow center.',tone:'warn'});
        for (const sign of [-1,1]) {
          const cx=x+mob.attackDirX*2-sign*mob.attackDirZ*3,cz=z+mob.attackDirZ*2+sign*mob.attackDirX*3;
          const delay=sign===-1?.9:1.45;
          mark(hazards,cx,cz,y,2.2,delay,damage,0xdec078);
          mark(hazards,cx,cz,y,6.4,delay+.8,damage,0x83c6b0,3.1);
        }
      } else {
        events.push({type:'toast',text:'Procession! Move through the gap in the rotating bells.',tone:'warn'});
        for(let beat=0;beat<(enraged?3:2);beat++) for(let i=1;i<10;i++) {
          const a=angle+(i+beat*1.8)*Math.PI/5;
          mark(hazards,x+Math.cos(a)*5,z+Math.sin(a)*5,y,1.7,1.1+beat*.72,damage,0x9bd2bb);
        }
        if(enraged) mark(hazards,x,z,y,2.5,1.4,damage,0xe4bd74);
      }
      break;
    }
    case 'tide_crab':
      mark(hazards, x, z, y, 2.5, 0.85, damage, SEA, 0, 0.75);
      break;
    case 'reef_lancer':
      for (let step = 1; step <= 4; step++) {
        mark(hazards, x + step * mob.attackDirX * 1.55, z + step * mob.attackDirZ * 1.55, y, 0.95, 0.72 + step * 0.08, damage, PEARL, 0, 0.95);
      }
      break;
    case 'brine_seer':
      mark(hazards, player.x, player.z, y, 1.7, 0.95, damage, SEA);
      mark(hazards, player.x, player.z, y, 3.8, 1.8, damage, SEA, 2.2, 0.95);
      break;
    case 'dial_wisp':
      // The wisp locks its aim before releasing a bolt at the end of its cast.
      break;
    case 'brass_knight':
      mark(hazards, x, z, y, 4.2, 1.05, damage, BRASS, 1.5, 0.9);
      break;
    case 'eclipse_moth': {
      const side = turn % 2 === 0 ? 1 : -1;
      for (let i = -1; i <= 1; i++) {
        mark(hazards, player.x + i * 1.7, player.z + i * side * 1.7, y, 1.35, 1 + i * 0.12, damage, ECLIPSE);
      }
      break;
    }
    case 'pearl_regent':
      if (turn % 2 === 0) {
        events.push({ type: 'toast', text: 'High tide! Jump the wave or stay inside the pearl.', tone: 'warn' });
        for (let i = 0; i < 3; i++) {
          mark(hazards, x, z, y, 4 + i * 3, 0.95 + i * 0.44, damage, SEA, 1.7 + i * 3, 0.9);
        }
      } else {
        events.push({ type: 'toast', text: 'Pearl fan! Move across the Regent’s aim.', tone: 'warn' });
      }
      if (enraged) mark(hazards, player.x, player.z, y, 1.8, 1.6, damage, PEARL);
      break;
    case 'last_astronomer':
      if (turn % 2 === 0) {
        events.push({ type: 'toast', text: 'Midnight hands! Move between the spokes.', tone: 'warn' });
        const arms = enraged ? 6 : 4;
        for (let arm = 0; arm < arms; arm++) {
          const dir = angle + arm * Math.PI * 2 / arms;
          for (let i = 1; i <= 5; i++) {
            mark(hazards, x + Math.cos(dir) * i * 1.9, z + Math.sin(dir) * i * 1.9, y, 1.1, 1 + i * 0.1, damage, BRASS);
          }
        }
      } else {
        events.push({ type: 'toast', text: 'Total eclipse! Find the clear orbit between the core and halo.', tone: 'warn' });
        mark(hazards, x, z, y, 2.7, 1.35, damage, ECLIPSE);
        mark(hazards, x, z, y, 10.8, 1.35, damage, ECLIPSE, 5.7);
      }
      break;
  }
  if (mob.isBoss) events.push({ type: 'sfx', sound: 'boss_roar' });
}

export function finishFrontierCast(mob: MobState, projectiles: ProjectileState[]): void {
  mob.state = 'idle';
  mob.stateTimer = 0.4;
  mob.attackCooldown = 0.8;
  let offsets: number[];
  if (mob.kind === 'dial_wisp') offsets = [0];
  else if (mob.kind === 'pearl_regent' && mob.specialCount % 2 === 0) {
    offsets = mob.hp <= mob.maxHp / 2 ? [-0.64, -0.32, 0, 0.32, 0.64] : [-0.38, 0, 0.38];
  } else return;
  const base = Math.atan2(mob.attackDirZ, mob.attackDirX);
  for (const offset of offsets) {
    const dx = Math.cos(base + offset), dz = Math.sin(base + offset);
    projectiles.push({
      id: 'frontier_shot_' + nextShot++, fromPlayer: false,
      style: mob.kind === 'dial_wisp' ? 'dial_bolt' : 'pearl_shot',
      x: mob.x + dx * mob.radius, y: mob.y + 0.8, z: mob.z + dz * mob.radius,
      vx: dx * 7.5, vz: dz * 7.5, damage: mob.maxDmg, radius: 0.3, splashRadius: 0,
      life: 0, maxLife: 2, hitIds: new Set(),
    });
  }
}
