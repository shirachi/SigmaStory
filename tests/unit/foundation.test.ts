import {it,expect,describe} from 'vitest';
import {tinyMap} from './helpers/tinyMap';
import {createInitialPlayer} from '../../src/sim/newPlayer';
import {restoreJournal} from '../../src/sim/fieldJournal';
import {chooseQuest,tracked,destination} from '../../src/sim/questRoute';
import {bagAction} from '../../src/sim/bagActions';
import {sellInventoryItem} from '../../src/sim/playerInventory';
import {Neighborhood} from '../../src/sim/neighborhood';
import {groupedEvents} from '../../src/render/combatBudget';
import {ITEM_BY_ID} from '../../src/data/items';
import type {NpcDef,MobState,SimEvent} from '../../src/sim/types';

describe('Foundation',()=>{
  it('sleeps distant actors while keeping active timers, bosses and the original order',()=>{
    const mobs=Array.from({length:1000},(_,i)=>({x:i,z:0,alive:true} as MobState));
    mobs[950].alive=false;mobs[980].isBoss=true;
    const grid=new Neighborhood();
    const list=grid.query(mobs,0,0,1);
    expect(list).toHaveLength(98);
    expect(list.slice(-2)).toEqual([mobs[950],mobs[980]]);
    expect(grid.query(mobs,520,0,2)).toContain(mobs[530]);
    console.log('Spatial candidates 1000 → 98, persistent timers retained');
  });
  it('preserves individual events and total damage through aggregation',()=>{
    const events=Array.from({length:16},(_,i)=>({type:'mob_hit',mobId:'g',damage:100,isCrit:i===2,killed:i===15} as SimEvent));
    const result=groupedEvents(events);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({damage:1600,isCrit:true,killed:true});
    expect(events[0]).toMatchObject({damage:100,killed:false});
    console.log('Damage 16 × 100 → one 1600 label, simulation still has 16 hits');
  });
  it('prevents protected bulk actions and preserves flags on load',()=>{
    const p=createInitialPlayer(tinyMap(),'Warrior');
    const apple='apple_snack',gear='oak_wand';
    p.inventory=[{itemId:apple,qty:2},{itemId:gear,qty:1}];
    expect(bagAction(p,'locks',[gear],[])).toBe(true);
    p.journal=restoreJournal(p.journal);
    expect(bagAction(p,'sell',[apple,gear],[])).toBe(false);
    expect(sellInventoryItem(p,gear,[])).toBe(false);
    expect(p.inventory[0].qty).toBe(2);
    const before=p.gold;
    expect(bagAction(p,'sell',[apple,apple],[])).toBe(true);
    expect(p.gold).toBe(before+2*ITEM_BY_ID[apple].sellValue);
    expect(bagAction(p,'place',[gear],[],'weapon')).toBe(false);
    bagAction(p,'locks',[gear],[]);
    expect(bagAction(p,'salvage',[gear],[])).toBe(true);
    expect(p.inventory[0].itemId).toBe('forge_scrap');
  });
  it('tracks up to three quests, remembers navigation and reroutes on turn-in',()=>{
    const map=tinyMap(),p=createInitialPlayer(map,'Warrior');
    map.npcs.push({id:'npc_mentor',name:'Marcus',x:3,z:4} as NpcDef);
    const ids=['q_slime_squish','q_mushroom_harvest','q_goblin_menace','q_first_steps'];
    p.quests=ids.map(questId=>({questId,status:'active',count:0}));
    p.journal.tracked=[];
    for(const id of ids)chooseQuest(p,id,false);
    chooseQuest(p,ids[0],true);
    p.journal=restoreJournal(p.journal);
    expect(tracked(p)).toEqual(ids.slice(0,3));
    expect(destination(p,map,[])?.name).toContain('East Wilds');
    p.quests[0].count=3;
    expect(destination(p,map,[])?.name).toBe('Marcus');
    p.quests[0].status='completed';
    expect(destination(p,map,[])).toBeNull();
    expect(tracked(p)).toHaveLength(2);
    console.log('Quest capacity 2 automatic → 3 selectable, East Wilds → Marcus → complete');
  });
});
