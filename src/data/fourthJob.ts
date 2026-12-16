import type { PlayerClass, SkillDef } from '../sim/types';
import { JOB_TIER_LEVELS } from '../sim/progression';

export const BEAM_SCALE = 1.2;
export const BEAM_RATE = 1.5;
type Table = Record<PlayerClass, [SkillDef, SkillDef, SkillDef, SkillDef]>;

export function fourthJob(third: Table): Table {
  function skill(cls: PlayerClass, slot: SkillDef['slot'], id: string, name: string, description: string,
    reach: number, mpCost: number, cooldown: number, hitLines = 1, shots = 1): SkillDef {
    return { ...third[cls][slot], id, name, description, tier: 4, unlockLevel: JOB_TIER_LEVELS[3],
      reach, mpCost, cooldown, hitLines, shots, kind: id === 'm4_prism' ? 'arcane_beam' : 'ascendant' };
  }
  const beam = third.Mage[0];
  return {
    Warrior: [
      skill('Warrior',0,'w4_flare','Solar Flurry','Hold to cleave a blazing arc every 0.08s. No cooldown.',third.Warrior[1].reach,0,0,3),
      skill('Warrior',1,'w4_eclipse','Eclipse Wheel','Stun a full circle for 2s, or 1s against bosses.',7.5,32,6,4),
      skill('Warrior',2,'w4_regalia','Five Sovereigns','Five blades orbit for 10s, raising attack by 50%, then hunt nearby foes.',5,50,26,1,5),
      skill('Warrior',3,'w4_rift','Heaven Splitter','Cleave the entire screen in two. Strike every visible foe 16 times.',0,85,32,16)
    ],
    Archer: [
      skill('Archer',0,'a4_stream','Starstream','Hold to loose a continuous torrent of arrows at the cursor.',12.8,0,0,1,3),
      skill('Archer',1,'a4_hunt','Hydra Volley','Three venom arrows and eight fire arrows home in and explode.',18,38,5,1,11),
      skill('Archer',2,'a4_gale','Gale Rider','Soar above a moving 16m downpour of arrows.',8,42,10,15),
      skill('Archer',3,'a4_spire','Skyfall Citadel','Pin the ground. Six arrow storms hit a screen-sized area around the marker 12 times each.',0,92,36,12,6)
    ],
    Mage: [
      skill('Mage',0,'m4_prism','Prism Lance','Channel a 20% wider, longer beam with 50% faster hits. Drains 6 MP/s.',beam.reach*BEAM_SCALE,0,beam.cooldown,2),
      skill('Mage',1,'m4_shelf','Glacial Tide','Three rolling breakers seal targets in ice for 2s per hit.',third.Mage[1].reach,36,7,3),
      skill('Mage',2,'m4_wyrm','Solstice Wyrm','A dragon stomps around you for 15s, breathing alternating fire and frost.',10,54,24,1,20),
      skill('Mage',3,'m4_nova','Elemental Reign','Raise your staff and call down an elemental storm on every visible foe for 3s.',0,90,33,12)
    ]
  };
}
