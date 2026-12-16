import * as T from 'three';
import type {CharacterAppearance,CoreSlot,EquippedGear,NpcDef} from '../sim/types';
import {models,outlined} from './jade';

export function dyes(mat:T.MeshLambertMaterial,app:CharacterAppearance,npc?:NpcDef){
  const hair=app.hairColor==='#3a2618'?'#955139':app.hairColor;
  const palette=[app.skinColor,hair,npc?.shirtColor??'#fff6f1',npc?.accentColor??'#ffbf12'].map(c=>new T.Color(c));
  mat.onBeforeCompile=shader=>{
    shader.uniforms.dyes={value:palette};
    shader.vertexShader='uniform vec3 dyes[4];\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 c=vColor.rgb;
      if(c.r>.42 && c.g+c.b<.002) vColor.rgb=dyes[0]*c.r;
      else if(c.g>.42 && c.r+c.b<.002) vColor.rgb=dyes[1]*c.g;
      else if(c.b>.42 && c.r+c.g<.002) vColor.rgb=dyes[2]*c.b;
      else if(c.b>.42 && c.g>.42 && c.r<.001) vColor.rgb=dyes[3]*c.b;
    `);
  };
}
export function attach(parts:Record<string,T.Object3D>,mat:T.MeshLambertMaterial,app:CharacterAppearance,gear?:Partial<EquippedGear>,npc?:NpcDef){
  dyes(mat,app,npc);
  const put=(key:string,parent:string)=>{
    const source=models.get(key);
    if(!source)return;
    const obj=source.clone() as T.Mesh;
    obj.material=mat;
    parts[parent].add(outlined(obj));
    return obj;
  };
  put((npc?'Hair_':'Locks_')+(npc?.look==='bald'?'bald':app.hairStyle),'head');
  if(npc){
    if(npc.pizza)put('Pie_'+(npc.pizza.topping??'pepperoni'),'head');
    else put('Cap_'+npc.role,'head');
    put('Coat_'+npc.role,'body');
  }
  if(!gear)return;
  const kit=(slot:CoreSlot,parent:string)=>put('Kit_'+gear[slot],parent);
  kit('helmet','head');kit('armor','body');kit('accessory','body');
  for(const side of ['L','R']){
    const boot=kit('boots',(parts.shoeL?'shoe':'knee')+side);
    if(boot&&parts.shoeL)boot.position.y=.387;
  }
  const blade=kit('weapon','wristL');
  if(blade){blade.position.set(0,-.275,.052);parts.grip=blade;}
  for(let i=1;i<=5;i++){
    const band=put('Kit_'+gear[('ring'+i) as keyof EquippedGear],i<4?'wristR':'wristL');
    if(band){band.position.set(.024*((i-1)%3-1),-.301,.065);band.rotation.x=1.57;}
  }
}
