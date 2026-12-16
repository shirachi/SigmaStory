import {createRoomMob} from './mobs';
import type {GameMap} from './types';

export function hollowPack(room:GameMap){
  const spots=[[7,31],[18,29],[35,32],[42,24],[19,19],[8,21],[38,14],[27,10],[4,6],[14,13],[30,21],[42,5],[22,5],[31,5],[6,15]];
  return spots.map(([x,z],i)=>{
    const kind=(['fault_maw','chime_fiend','bell_strigoi'] as const)[i%3];
    const mob=createRoomMob('hollow_'+i,kind,x,z,room,{minX:2,maxX:room.width-2,minZ:2,maxZ:room.depth-4});
    mob.fieldZoneId='nine-bells';
    return mob;
  });
}
