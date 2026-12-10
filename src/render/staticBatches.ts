import * as THREE from 'three';

// Matching geometry and material can share one draw call without copying vertices.
export function batchStaticProps(chunk:THREE.Group, roots:THREE.Object3D[]):void {
  const batches=new Map<string,{source:THREE.Mesh; matrices:THREE.Matrix4[]; meshes:THREE.Mesh[]}>();
  for(const root of roots){
    root.updateMatrixWorld(true);
    root.traverse(node=>{
      if(!(node instanceof THREE.Mesh)||Array.isArray(node.material)||node.material.transparent)return;
      const key=[node.geometry.id,node.material.id,node.castShadow,node.receiveShadow].join('/');
      let batch=batches.get(key);
      if(!batch){batch={source:node,matrices:[],meshes:[]};batches.set(key,batch);}
      batch.matrices.push(node.matrixWorld.clone());
      batch.meshes.push(node);
    });
  }
  // Keep hierarchy links until all transforms have been read. Mesh children can be outlines.
  for(const {source,matrices,meshes} of batches.values()){
    if(matrices.length===1 || meshes.some(mesh=>mesh.children.some(child=>!(child instanceof THREE.Mesh))))continue;
    const instances=new THREE.InstancedMesh(source.geometry,source.material,matrices.length);
    for(const [i,matrix] of matrices.entries())instances.setMatrixAt(i,matrix);
    instances.instanceMatrix.needsUpdate=true;
    instances.computeBoundingSphere();
    instances.castShadow=source.castShadow;
    instances.receiveShadow=source.receiveShadow;
    chunk.add(instances);
    // An original parent with an unbatched child stays in the graph so that child
    // keeps its inherited transforms. A zero-count draw range would affect all instances.
    for (const mesh of meshes) {
      const anchor=new THREE.Object3D();
      anchor.position.copy(mesh.position);
      anchor.quaternion.copy(mesh.quaternion);
      anchor.scale.copy(mesh.scale);
      mesh.parent?.add(anchor);
      for (const child of [...mesh.children]) anchor.add(child);
      mesh.removeFromParent();
    }
  }
  for(const root of roots){
    // Remove empty transform nodes left by objects whose entire model was instanced.
    const levels:THREE.Object3D[]=[];
    root.traverse(n=>levels.push(n));
    for(let i=levels.length-1;i>=0;i--){
      const node=levels[i];
      if(!(node instanceof THREE.Mesh)&&node.children.length===0)node.removeFromParent();
    }
  }
}

