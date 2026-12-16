import * as T from 'three';
import {models,outlined,changed} from './jade';
import type {MapProp} from '../sim/types';
import type {PropWorld} from './props/propKit';

function skin(parent:T.Object3D,key:string,keep:T.Object3D[]=[]){
  const asset=models.get(key);
  if(!asset)return;
  const previous=parent.children.filter(child=>!keep.includes(child));
  const model=outlined(asset.clone());
  parent.add(model);
  changed(enabled=>{
    model.visible=enabled;
    for(const child of previous)child.visible=!enabled;
  });
}

export function movingModel(prop:MapProp,roots:T.Object3D[],world:PropWorld){
  const root=roots[0],kind=prop.kind;
  if(!root||!models.size)return;
  const {ambience,gates}=world;
  if(kind==='dummy'){
    const target=world.dummies.visuals.get(prop.id);
    const art=models.get('Practice');
    if(!target||!art)return;
    const original=target.mesh.geometry,texture=target.material.map;
    changed(on=>{
      target.mesh.geometry=on?(art as T.Mesh).geometry:original;
      target.material.map=on?null:texture;
      target.material.vertexColors=on;
      target.material.needsUpdate=true;
    });
    return;
  }
  if(kind==='treasure_chest'){
    const chest=ambience.chestVisuals.get(prop.id);
    if(!chest)return;
    const style=prop.id==='road-frost'?'Frost':prop.id==='road-dune'?'Dune':'Amber';
    skin(root,'Chest_'+style,[chest.lidPivot,chest.glow]);
    skin(chest.lidPivot,'Lid_'+style);
    return;
  }
  if(kind==='alien_gate_seal'){
    skin(root,'Base_'+kind,[root.children[0]]);
    return;
  }
  if(kind==='alien_beacon'||kind==='magma_vent'){
    const crystal=ambience.floatingCrystals.at(-1);
    const asset=models.get('Pivot_'+kind);
    if(!crystal||!asset||crystal.mesh.parent!==root)return;
    const pivot=new T.Group(),old=crystal.mesh;
    pivot.position.copy(old.position);
    old.position.set(0,0,0);
    pivot.add(old);root.add(pivot);
    crystal.mesh=pivot;
    skin(root,'Base_'+kind,[pivot]);
    skin(pivot,'Pivot_'+kind);
    return;
  }
  const pivot=kind==='windmill'?ambience.windmillSails.at(-1):
    kind==='golden_bell'?ambience.swingingBells.at(-1):
    kind==='hotdog_gate_guard'?gates.hotDogGuards.at(-1)?.arm:undefined;
  if(pivot?.parent!==root)return;
  const side=kind==='hotdog_gate_guard'?(Math.cos(prop.rotationY??0)>=0?'A':'B'):'';
  skin(root,'Base_'+kind+side,[pivot]);
  skin(pivot,'Pivot_'+kind);
}
