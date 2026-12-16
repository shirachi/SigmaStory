import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

export const models=new Map<string,T.Object3D>();
export const ink=new T.MeshBasicMaterial({color:0x191625,side:T.BackSide});
export const paint=new T.MeshLambertMaterial({vertexColors:true,emissive:0x161322});
const listeners:Array<(on:boolean)=>void>=[];
export let modern=false;
export function changed(fn:(on:boolean)=>void){
  listeners.push(fn);
  fn(modern);
}
export function switchArt(){
  if(!models.size)return;
  modern=!modern;
  for(const fn of listeners)fn(modern);
}
export async function loadJade(){
  const file=await new GLTFLoader().loadAsync('/models/jade.glb?v=sunrise2');
  for(const obj of file.scene.children){
    obj.traverse(n=>{
      if(n instanceof T.Mesh){
        if(!n.geometry.hasAttribute('color'))throw Error(n.name+' missing palette');
        n.material=paint;
        n.castShadow=n.receiveShadow=true;
      }
    });
    models.set(obj.name,obj);
  }
  modern=true;
}
export function outlined(obj:T.Object3D){
  const meshes:T.Mesh[]=[];
  obj.traverse(n=>{if(n instanceof T.Mesh)meshes.push(n);});
  for(const mesh of meshes){
    const edge=new T.Mesh(mesh.geometry,ink);
    edge.scale.setScalar(/^(Sol|Ray)_/.test(mesh.name)?1.014:mesh.name==='teaHouse'?1.012:1.039);
    mesh.add(edge);
  }
  return obj;
}
