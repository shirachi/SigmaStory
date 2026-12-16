import {
  GameMap,
  MobState,
  PlayerClass,
  PlayerState,
  ProjectileState,
  SimEvent,
  SkillDef,
  SummonState,
  WorldDrop,
} from './types';
import { getActiveClassSkills } from '../data/items';
import { releaseArcherSkill } from './archerSkills';
import { releaseFourth } from './fourthCombat';
import { releaseMageSkill } from './mageSkills';
import { releaseWarriorSkill } from './warriorSkills';
export interface SkillCast {
  player: PlayerState;
  map: GameMap;
  mobs: MobState[];
  drops: WorldDrop[];
  projectiles: ProjectileState[];
  summons: SummonState[];
  strike: NonNullable<PlayerState['pendingStrike']>;
  events: SimEvent[];
  skill: SkillDef;
  evolved: boolean;
  hitLines: number;
  min: number;
  max: number;
  angle: number;
  dirX: number;
  dirZ: number;
}
const RELEASE: Record<PlayerClass, (cast: SkillCast) => void> = {
  Warrior: releaseWarriorSkill,
  Mage: releaseMageSkill,
  Archer: releaseArcherSkill,
};

export function releaseSkill(player: PlayerState, map: GameMap, mobs: MobState[], drops: WorldDrop[],
  projectiles: ProjectileState[], summons: SummonState[],
  strike: NonNullable<PlayerState['pendingStrike']>, events: SimEvent[]): void {
  const { min, max } = strike;
  const skill = getActiveClassSkills(player.className, strike.tier ?? player.jobTier)[player.lastSkillSlot];
  const evolved = (skill.tier ?? 1) >= 2;
  const hitLines = skill.hitLines ?? 1;
  const angle = player.lastAttackAngle;
  const dirX = Math.cos(angle), dirZ = Math.sin(angle);
  if (skill.tier===4) return releaseFourth({player,map,mobs,drops,projectiles,summons,strike,events,skill,evolved,hitLines,min,max,angle,dirX,dirZ});
  if (!['wing_scissor','tidal_wave','summon_spirit','fire_pulse'].includes(skill.kind)) {
    events.push({type:'cast_art',id:skill.id,x:player.x,y:player.y+.38,z:player.z,angle,reach:skill.reach});
  }
  RELEASE[player.className]({
    player, map, mobs, drops, projectiles, summons, strike, events, skill, evolved, hitLines, min, max, angle, dirX, dirZ,
  });
}
