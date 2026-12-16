import {grantPlayerXp} from './playerStats';
import {addItemToInventory} from './playerInventory';
import {ITEM_BY_ID} from '../data/items';
import type {PlayerState,SimEvent} from './types';

export function roadReward(id:string,p:PlayerState,events:SimEvent[]){
  const give=(item:string,n:number)=>{
    addItemToInventory(p,item,n);
    return ' + '+n+' × '+ITEM_BY_ID[item].name;
  };
  if(id==='road-dune')return give(Math.random()<.5?'hp_pot_l':'mp_pot_l',4+Math.floor(Math.random()*4))+give(Math.random()<.5?'weapon_scroll_30':'weapon_scroll_60',1);
  if(id!=='road-ferry'&&id!=='road-frost')return '';
  const ferry=id==='road-ferry',xp=ferry?1000:800;
  grantPlayerXp(p,xp,events);
  return ' + '+xp+' XP'+(ferry?give('hp_pot_l',5):'');
}
