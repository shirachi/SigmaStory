// Puts every prop on the map into its chunk, merging the static ones into one draw call per chunk.
import { GameMap } from '../../sim/types';
import { COURTYARD_MATERIAL, courtyardPropGeometry } from '../courtyardArt';
import { addBlackOutline, OUTLINE_MAT } from '../outline';
import { pizzaPropGeometry } from '../pizzaArt';
import { isTallLandmark, placeLandmarkGeometry } from '../placeLandmarks';
import { regionalScenery } from '../regionScenery';
import { regionalBuildingGeometry } from '../regionalBuildings';
import { batchStaticProps } from '../staticBatches';
import { PROP_CHUNK, WorldChunks } from '../worldChunks';
import { buildBuildingProp } from './buildings';
import { buildMonumentProp } from './monuments';
import { buildNatureProp } from './nature';
import { createPropKit, PropWorld } from './propKit';
import { buildRuinOrAlienProp } from './ruinsAndAliens';
import { buildTownFurnitureProp } from './townFurniture';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function buildWorldProps(map: GameMap, chunks: WorldChunks, world: PropWorld): void {
  const getChunkGroup = (x: number, z: number): THREE.Group => {
    const cx = Math.floor(x / PROP_CHUNK);
    const cz = Math.floor(z / PROP_CHUNK);
    const key = cz * 256 + cx;
    let grp = chunks.propChunks.get(key);
    if (!grp) {
      grp = new THREE.Group();
      chunks.propChunks.set(key, grp);
    }
    return grp;
  };

  const kit = createPropKit(world.tiles);

  // Batch ALL static courtyardArt props per 32×32 chunk into 1 merged draw call (huge Cloudstep/Havenbrook FPS boost!)
  const courtyardChunkGeos = new Map<number, THREE.BufferGeometry[]>();
  const courtyardOutlines = new Map<number,THREE.BufferGeometry[]>();
  const staticRoots=new Map<THREE.Group,THREE.Object3D[]>();
  const batchable=new Set(['tree','tree_pine','tree_snow_pine','tree_dead','bush','rock','rock_spire','boulder_large','flower_bed','fence_h','fence_v']);

  for (let pi = 0; pi < map.props.length; pi++) {
    const prop = map.props[pi];
    const propsGroup = getChunkGroup(prop.x, prop.z);
    const landmarkGeo = placeLandmarkGeometry(prop);
    if (landmarkGeo && isTallLandmark(prop)) {
      const tall = new THREE.Group();
      tall.userData = { x: prop.x, z: prop.z };
      // Local to its base, so the outline shell scales about the tower's own axis.
      const body = new THREE.Mesh(landmarkGeo.translate(-prop.x, -prop.baseY, -prop.z), COURTYARD_MATERIAL);
      body.position.set(prop.x, prop.baseY, prop.z);
      body.castShadow = true;
      body.receiveShadow = true;
      tall.add(body);
      addBlackOutline(body, 1.06, 1.012, 1.06);
      chunks.tallLandmarks.push(tall);
      continue;
    }
    const courtyardGeo = landmarkGeo ?? regionalBuildingGeometry(prop) ?? regionalScenery(prop) ?? courtyardPropGeometry(prop) ?? pizzaPropGeometry(prop);
    if (courtyardGeo) {
      const cx = Math.floor(prop.x / PROP_CHUNK);
      const cz = Math.floor(prop.z / PROP_CHUNK);
      const key = cz * 256 + cx;
      let arr = courtyardChunkGeos.get(key);
      if (!arr) {
        arr = [];
        courtyardChunkGeos.set(key, arr);
      }
      arr.push(courtyardGeo);
      courtyardGeo.computeBoundingBox();
      const bounds=courtyardGeo.boundingBox!;
      const px0=(bounds.min.x+bounds.max.x)*.5,py0=(bounds.min.y+bounds.max.y)*.5,pz0=(bounds.min.z+bounds.max.z)*.5;
      const outline=new THREE.BufferGeometry();
      const positions=courtyardGeo.getAttribute('position').clone();
      outline.setAttribute('position',positions);
      outline.translate(-px0,-py0,-pz0).scale(1.047,1.035,1.047).translate(px0,py0,pz0);
      let outlines=courtyardOutlines.get(key);
      if(!outlines){outlines=[];courtyardOutlines.set(key,outlines);}
      outlines.push(outline);
      continue;
    }
    const offset=propsGroup.children.length;
    // The group that knows the kind draws it.
    buildNatureProp(prop, propsGroup, kit, pi, world)
      || buildBuildingProp(prop, propsGroup, kit)
      || buildRuinOrAlienProp(prop, propsGroup, kit, pi, world)
      || buildTownFurnitureProp(prop, propsGroup, kit, pi, world)
      || buildMonumentProp(prop, propsGroup, kit, pi, world);
    const added=propsGroup.children.slice(offset);
    for(const root of added){
      if (prop.scale && prop.scale !== 1) {
        root.scale.multiplyScalar(prop.scale);
      }
      const detail:THREE.Mesh[]=[];
      root.traverse(node=>{
        if(!(node instanceof THREE.Mesh)||Array.isArray(node.material)||node.material===OUTLINE_MAT||
          node.material.transparent||node.geometry.type==='PlaneGeometry'||
          node.children.some(child=>child instanceof THREE.Mesh&&child.material===OUTLINE_MAT))return;
        detail.push(node);
      });
      for(const mesh of detail)addBlackOutline(mesh,1.035,1.035,1.035);
    }
    if(batchable.has(prop.kind)){
      let roots=staticRoots.get(propsGroup);
      if(!roots){roots=[];staticRoots.set(propsGroup,roots);}
      roots.push(...added);
    }
  }

  for(const [chunk,roots] of staticRoots)batchStaticProps(chunk,roots);

  // Each chunk shares a draw call for courtyard and themed scenery.
  for (const [ck, geos] of courtyardChunkGeos.entries()) {
    if (geos.length === 0) continue;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, COURTYARD_MATERIAL);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const grp = chunks.propChunks.get(ck);
    if (grp) grp.add(mesh);
  }

  for(const [key,geos] of courtyardOutlines){
    const outline=mergeGeometries(geos);
    for(const geo of geos)geo.dispose();
    if(outline)chunks.propChunks.get(key)?.add(new THREE.Mesh(outline,OUTLINE_MAT));
  }
  chunks.update(map.spawn.x, map.spawn.z);
}
