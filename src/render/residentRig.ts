import {models} from './jade';
import {Puppet} from './jadeActors';
import type {NpcDef,HairStyle} from '../sim/types';

const creatures:Record<string,string>={friendly_slime:'Slime',friendly_goblin:'Imp',friendly_mushroom:'Cap',friendly_wolf:'Wild_frost_wolf',friendly_golem:'Wild_magma_golem',cloud_skeleton:'Wild_skeleton',golem:'Wild_crag_hopper',skeleton:'Wild_skeleton',goblin:'Imp',alien:'Wild_plasma_fiend'};
export function residentRig(npc:NpcDef){
  if(!models.size)return;
  const guest='Host_'+(npc.id==='dave_calm'?'dave':npc.id);
  if(models.has(guest))return new Puppet(guest);
  if(npc.role==='dog'||npc.role==='cat')return new Puppet('Pet_'+npc.role);
  const creature=creatures[npc.resident??npc.role];
  if(creature)return models.has(creature)?new Puppet(creature):undefined;
  let seed=npc.wardrobe??0;
  for(const c of npc.id)seed=(seed*31+c.charCodeAt(0))>>>0;
  const female=!['npc_spawn_wizard','npc_blacksmith','daniel'].includes(npc.id)&&seed%2===1;
  const elder=npc.resident==='elder'||npc.role==='wizard';
  const style:HairStyle[]=['ponytail','long','short','spiky','mohawk'];
  const rig=new Puppet(female?'Lark':'Flint',{
    gender:female?'female':'male',build:'balanced',hairStyle:elder?'short':style[(seed>>>4)%style.length],
    skinColor:npc.id==='daniel'?'#74412c':['#ffca92','#d99261','#9a5940','#ffe1bc','#bf8558'][(seed>>>7)%5],
    hairColor:elder?'#d8ccbb':['#512d23','#283552','#b3572b','#312230','#e1af64','#683555'][(seed>>>12)%6]
  },{},npc);
  rig.parts.tail.visible=npc.role==='scout'||npc.role==='bard';
  rig.root.scale.set(.86+(seed%7)*.047,npc.id==='daniel'?1.23:.91+((seed>>>4)%6)*.026,1);
  return rig;
}
