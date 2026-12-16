import * as THREE from 'three';
import type {GameRenderer} from './scene';

type CastMesh=THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
const pools=new WeakMap<THREE.BufferGeometry,CastMesh[]>();
export function acquire(geo:THREE.BufferGeometry,mat:THREE.MeshBasicMaterial){
  let pool=pools.get(geo);
  if(!pool)pools.set(geo,pool=[]);
  const mesh=pool.pop();
  if(!mesh)return new THREE.Mesh(geo,mat.clone());
  mesh.material.copy(mat);mesh.rotation.set(0,0,0);mesh.scale.setScalar(1);
  return mesh;
}
export function release(mesh:THREE.Mesh){
  const pool=pools.get(mesh.geometry);
  if(pool&&pool.length<24)pool.push(mesh as CastMesh);
  else (mesh.material as THREE.Material).dispose();
}
export function warmCombat(r:GameRenderer){
  const warm=()=>{
    const group=new THREE.Group();
    const geo=new THREE.PlaneGeometry();
    const map=new THREE.Texture();
    const mats=[false,true].map(textured=>new THREE.MeshBasicMaterial({map:textured?map:null,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
    for(const mat of mats)group.add(new THREE.Mesh(geo,mat));
    void r.renderer.compileAsync(group,r.cameraController.camera,r.scene).finally(()=>{
      geo.dispose();map.dispose();for(const mat of mats)mat.dispose();
    }).catch(()=>undefined);
  };
  if(typeof requestIdleCallback==='function')requestIdleCallback(warm);
}
