import * as T from 'three';
import {modern} from './jade';
import {Puppet} from './jadeActors';
import type {CharacterAppearance,CoreSlot,EquippedGear} from '../sim/types';

let renderer:T.WebGLRenderer|undefined;
export function fitting(app:CharacterAppearance,gear?:Pick<EquippedGear,CoreSlot>,portrait=false){
  if(!modern)return;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.14,1.14,1.14,-1.14,.1,20);
  cam.position.set(0,1.28,5);cam.lookAt(0,1,0);
  if(portrait){cam.zoom=2.67;cam.position.y=1.84;cam.lookAt(0,1.647,0);cam.updateProjectionMatrix();}
  const sun=new T.DirectionalLight(0xfff6ec,2.12);
  sun.position.set(-4,6,6);
  const actor=new Puppet(app.gender==='female'?'Lark':'Flint',app,gear);
  actor.pose(0);
  actor.root.rotation.y=.32;
  actor.parts.head.rotation.x=-.06;
  actor.root.scale.x=app.build==='slim'?.91:app.build==='broad'?1.16:1;
  scene.add(sun,new T.HemisphereLight(0xfff7ea,0xc9ddff,2.05),actor.root);
  renderer??=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(portrait?128:480,portrait?128:480,false);
  renderer.render(scene,cam);
  actor.dispose();
  return renderer.domElement.toDataURL();
}
