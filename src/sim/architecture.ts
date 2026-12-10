import type { MapProp, ZoneInfo } from './types';

export type HouseForm = 'gable'|'shed'|'hut'|'tiered'|'hall'|'pod'|'spire';
export interface Architecture {
  form:HouseForm;
  floors:number;
  theme:string;
  variation:number;
}
const forms:Record<string,readonly HouseForm[]> = {
  'training-meadow':['gable','shed','hut','tiered'],
  'havenbrook-town':['tiered','gable','shed','hall'],
  'frostpeak-mountains':['gable','shed','gable','tiered'],
  'glacier-ridge':['hut','gable','tiered','shed'],
  'east-wilds':['hut','shed','gable','tiered'],
  'whispering-woods':['hut','gable','shed','spire'],
  'obsidian-cinderlands':['shed','spire','hall','hut'],
  'ignis-caldera':['hall','spire','shed','hut'],
  'aethermoor-ruins':['hall','spire','gable','hut'],
  'storm-sanctuary':['spire','hall','gable','shed'],
  'brineglass-reach':['shed','hut','tiered','hall'],
  'dusk-orrery':['spire','hall','pod','tiered'],
  'reed-ferry':['shed','gable','tiered','hut'],
  'kingfisher-grove':['hut','tiered','gable','shed'],
  'cloudstep-tea':['tiered','shed','gable','hall'],
  'vermilion-kilns':['shed','hall','spire','hut'],
  'nine-bells':['tiered','spire','hall','gable'],
  'xenon-expanse':['pod','spire','shed','hall'],
  'hot-dog-kingdom':['hut','shed','gable','hall'],
  'frankfurt-city':['tiered','gable','hall','tiered'],
};

export function dressBuilding(prop:MapProp,zone:ZoneInfo):void {
  const ale = Array.from(prop.id).reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,17)>>>0;
  const variation=ale%4;
  const ordinary=prop.kind==='house'||prop.kind==='xenon_home';
  const options=forms[zone.id]??forms['training-meadow'];
  const form=ordinary?options[variation]:
    prop.kind.includes('tower')?'spire':prop.kind.includes('hut')?'hut':
    prop.kind.includes('castle')||prop.kind.includes('hall')?'hall':
    prop.kind.includes('smithy')?'shed':prop.kind.includes('inn')?'tiered':'gable';
  const floors=form==='tiered' ? 2+variation%2 : form==='spire'?3 : form==='hall'?2 : 1;
  prop.architecture={form,floors,theme:zone.id,variation};
  if(ordinary)prop.height=form==='spire'?5.35:floors===3?5.4:floors===2?4.05:form==='shed'?2.42:2.85;
}

