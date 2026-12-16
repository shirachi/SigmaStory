import { expect,it } from 'vitest';
import { tinyMap } from './helpers/tinyMap';
import { createInitialPlayer } from '../../src/sim/newPlayer';
import { skillHeight } from '../../src/sim/skillHeight';
import { applyCircleHit } from '../../src/sim/skillHits';
import { syncMainLine } from '../../src/sim/mainLine';
import { getQuestStatus,completeQuest,acceptQuest } from '../../src/sim/playerQuests';
import { MAIN_QUESTS } from '../../src/data/mainQuests';
import type { MobState } from '../../src/sim/types';

it('requires separate acceptance after a story hand-in',()=>{
  const p=createInitialPlayer(tinyMap(),'Mage');
  const [first,next]=MAIN_QUESTS;
  expect(acceptQuest(p,first.id,[])).toBe(true);
  expect(completeQuest(p,first.id,[])).toBe(true);
  syncMainLine(p,[],first.id);
  syncMainLine(p,[]);
  expect(getQuestStatus(p,next.id)).toBe('available');
  expect(completeQuest(p,next.id,[])).toBe(false);
  expect(acceptQuest(p,next.id,[])).toBe(true);
  expect(acceptQuest(p,next.id,[])).toBe(false);
  console.log('After turn-in: automatic → available. One explicit acceptance allowed.');
});

it('triples vertical reach both ways without extra horizontal reach',()=>{
  const map=tinyMap();
  for(const c of ['Warrior','Mage','Archer'] as const){
    const p=createInitialPlayer(map,c);
    const mobs=[-4.6,-4,0,4,4.6,0].map((y,i)=>({alive:true,hp:200,x:i===5?6:1,y,z:0,radius:.3,height:1} as MobState));
    applyCircleHit(p,map,mobs,[],0,0,0,2,10,10,false,[],1,1.5);
    expect(mobs.map(m=>m.hp<200)).toEqual([false,true,true,true,false,false]);
    console.log(c,'vertical limit 1.5 →',skillHeight(1.5),'hits ±4, misses ±4.6, horizontal limit unchanged');
  }
});
