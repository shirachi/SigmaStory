// The ground: every tile's top, cliff walls and ink edges, batched into one mesh per chunk.
import { TileTextureSet } from '../assets/tileTextures';
import { getTileAt } from '../sim/map';
import { GameMap, MapTile } from '../sim/types';
import { authoredX, authoredZ, WEST_PAD } from '../sim/worldLayout';
import { addBlackOutline } from './outline';
import { PondMeshes } from './pondMeshes';
import { createTerrainAtlas } from './terrainAtlas';
import { TERRAIN_CHUNK, WorldChunks } from './worldChunks';
import * as THREE from 'three';

const EDGE_LINE_MAT = new THREE.LineBasicMaterial({ color: 0x11151d });

/**
 * High-FPS Chunk-Culled Split-Pass Terrain Builder:
 * - Splits terrain into 36×36 visibility-culled chunks (only local 3×3 chunks render!)
 * - Splits elevated blocks into 1-material top planes + 1-material 4-wall open skirts
 *   (3× fewer draw calls than 6-material boxes, zero hidden bottom faces, zero terrain self-shadow overhead!)
 */
export function buildTerrain(map: GameMap, tiles: TileTextureSet, chunks: WorldChunks, ponds: PondMeshes): void {
  const terrainGroup = chunks.terrainRoot;
  const getTerrainChunk = (cx: number, cz: number): THREE.Group => {
    const key = cz * 256 + cx;
    let grp = chunks.terrainChunks.get(key);
    if (!grp) {
      grp = new THREE.Group();
      chunks.terrainChunks.set(key, grp);
    }
    return grp;
  };

  const surfaces=tiles.surfaces;
  const cliffTextures=[tiles.cliffEarthWall,tiles.mountainRockWall,tiles.snowCliffWall,
    tiles.obsidianWall,tiles.stoneWall,tiles.ruinWall,tiles.cloudWallSide,tiles.woodSide];
  const atlas=createTerrainAtlas([...Object.values(surfaces).flat(),...cliffTextures]);
  type TerrainInstance={x:number;y:number;z:number;tint:[number,number,number];rect:readonly number[]};
  type WallInstance=TerrainInstance&{h:number;direction:number};
  const flatBuckets=new Map<number,TerrainInstance[]>();
  const sideBuckets=new Map<number,WallInstance[]>();
  const chunkEdgeVerts=new Map<number,number[]>();
  const keyFor=(x:number,z:number)=>Math.floor(z/TERRAIN_CHUNK)*256+Math.floor(x/TERRAIN_CHUNK);
  const bucketFor=<T>(buckets:Map<number,T[]>,x:number,z:number):T[]=>{
    const key=keyFor(x,z);
    let list=buckets.get(key);
    if(!list){list=[];buckets.set(key,list);}
    return list;
  };
  const pushFlat=(texture:THREE.Texture,x:number,y:number,z:number,tint:[number,number,number])=>{
    bucketFor(flatBuckets,x,z).push({x,y,z,tint,rect:atlas.regions.get(texture)!});
  };
  const faces=[[0,1],[1,0],[0,-1],[-1,0]] as const;
  const pushSides=(tile:MapTile,texture:THREE.Texture,y:number,depth:number,tint:[number,number,number],smooth=false)=>{
    const x=tile.tx+.5,z=tile.tz+.5,rect=atlas.regions.get(texture)!;
    for(const [direction,[dx,dz]] of faces.entries()){
      const neighbor=getTileAt(map,tile.tx+dx,tile.tz+dz);
      if(smooth&&neighbor?.surface==='grass_hill')continue;
      const bottom=neighbor&&neighbor.surface!=='sky_void'?Math.max(y-depth,neighbor.height):y-depth;
      const h=y-bottom;
      if(h<.022)continue;
      bucketFor(sideBuckets,x,z).push({x:x+dx*.5,y:(y+bottom)/2,z:z+dz*.5,h,direction,tint,rect});
    }
  };
  const pushBlock=(tile:MapTile,top:THREE.Texture,side:THREE.Texture,depth:number,sky=false)=>{
    const tint=getLayerTint(tile.height,tile.tx,tile.tz,sky);
    pushFlat(top,tile.tx+.5,tile.height,tile.tz+.5,tint);
    pushSides(tile,side,tile.height,depth,tint);
  };
  const pushEdge = (tx: number, tz: number, x0: number, y: number, z0: number, x1: number, z1: number) => {
    const cx = Math.floor((tx + 0.5) / TERRAIN_CHUNK);
    const cz = Math.floor((tz + 0.5) / TERRAIN_CHUNK);
    const key = cz * 256 + cx;
    let arr = chunkEdgeVerts.get(key);
    if (!arr) {
      arr = [];
      chunkEdgeVerts.set(key, arr);
    }
    arr.push(x0, y, z0, x1, y, z1);
  };

  const tileHash = (tx: number, tz: number): number => {
    let h = (tx * 374761393 + tz * 668265263) ^ 0x5bf03635;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  };

  const getLayerTint = (topY: number, tx: number, tz: number, isSky: boolean): [number, number, number] => {
    const jitter = (((tileHash(tx + 17, tz + 31) % 100) / 100) - 0.5) * 0.06;
    if (isSky) {
      if (topY >= 8.0) return [1.18 + jitter, 1.19 + jitter, 1.22 + jitter];
      if (topY >= 7.75) return [1.06 + jitter, 1.07 + jitter, 1.1 + jitter];
      if (topY >= 7.6) return [0.92 + jitter, 0.96 + jitter, 1.0 + jitter];
      const stairBright = 0.86 + Math.min(0.32, (topY / 7.5) * 0.32);
      return [stairBright + jitter, stairBright + jitter, stairBright + 0.04 + jitter];
    }
    if (topY <= 0.05) return [0.84 + jitter, 0.86 + jitter, 0.89 + jitter];
    if (topY <= 0.35) return [0.95 + jitter, 0.95 + jitter, 0.94 + jitter];
    if (topY <= 0.85) return [1.05 + jitter, 1.04 + jitter, 0.99 + jitter];
    if (topY <= 1.55) return [1.15 + jitter, 1.14 + jitter, 1.08 + jitter];
    if (topY <= 2.4) return [1.23 + jitter, 1.23 + jitter, 1.2 + jitter];
    return [1.31 + jitter, 1.32 + jitter, 1.33 + jitter];
  };

  const hillBuckets = new Map<number,{pos:number[]; uv:number[]}>();

  const getCornerY = (vx: number, vz: number, selfHeight: number): number => {
    let sum = 0;
    let count = 0;
    let minH = selfHeight;
    for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      const t = getTileAt(map, vx + dx, vz + dz);
      if (!t || t.surface==='sky_void') continue;
      const h = t.surface === 'water' || t.surface === 'lava' ? Math.max(0, t.height) : t.height;
      sum += h;
      count++;
      if (h < minH) minH = h;
    }
    if (count === 0 || minH >= selfHeight - 0.01) return selfHeight;
    return sum / count;
  };

  for (const tile of map.tiles) {
    if (tile.surface === 'sky_void') continue;
    const cx = tile.tx + 0.5;
    const cz = tile.tz + 0.5;
    const variants = surfaces[tile.surface];
    const vIdx = tileHash(tile.tx, tile.tz) % variants.length;
    const topMat = variants[vIdx];

    if (tile.surface === 'water' || tile.surface === 'lava') {
      const underSurface = tile.surface === 'lava' ? 'volcanic_ash' : tile.tx < WEST_PAD ? 'bun_turf' : authoredX(tile.tx,authoredZ(tile.tz)) < 168 ? (authoredZ(tile.tz) < 206 ? 'snow' : 'mountain_rock') : 'grass';
      pushFlat(surfaces[underSurface][0], cx, tile.height, cz, getLayerTint(tile.height, tile.tx, tile.tz, false));
      continue;
    }

    if (tile.surface === 'wood_bridge') {
      pushBlock(tile,topMat,tiles.woodSide,.16);
      continue;
    }

    if (
      tile.surface === 'cloud_step' ||
      tile.surface === 'cloud_stone' ||
      tile.surface === 'broken_plaza' ||
      tile.surface === 'cloud_turf' ||
      tile.surface === 'saltstone' ||
      tile.surface === 'brine_vent' ||
      tile.surface === 'dusk_slate' ||
      tile.surface === 'star_inlay'
    ) {
      const slabH = tile.surface === 'cloud_step' ? 0.32 : 0.62;
      pushBlock(tile,topMat,tiles.cloudWallSide,slabH,true);
      const y = tile.height + 0.015;
      const x0 = tile.tx;
      const x1 = tile.tx + 1;
      const z0 = tile.tz;
      const z1 = tile.tz + 1;
      const south = getTileAt(map, tile.tx, tile.tz + 1);
      const east = getTileAt(map, tile.tx + 1, tile.tz);
      const north = getTileAt(map, tile.tx, tile.tz - 1);
      const west = getTileAt(map, tile.tx - 1, tile.tz);
      if (!south || south.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z1, x1, z1);
      if (!east || east.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x1, y, z0, x1, z1);
      if (!north || north.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x1, z0);
      if (!west || west.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x0, z1);
      continue;
    }

    if (tile.height > 0.01 && tile.surface === 'grass_hill') {
      const h00 = getCornerY(tile.tx, tile.tz, tile.height);
      const h10 = getCornerY(tile.tx + 1, tile.tz, tile.height);
      const h01 = getCornerY(tile.tx, tile.tz + 1, tile.height);
      const h11 = getCornerY(tile.tx + 1, tile.tz + 1, tile.height);
      const x0 = tile.tx;
      const x1 = tile.tx + 1;
      const z0 = tile.tz;
      const z1 = tile.tz + 1;
      const key=Math.floor(cz/TERRAIN_CHUNK)*256+Math.floor(cx/TERRAIN_CHUNK);
      let hill=hillBuckets.get(key);
      if(!hill){hill={pos:[],uv:[]};hillBuckets.set(key,hill);}
      hill.pos.push(x0, h00, z0, x0, h01, z1, x1, h11, z1, x0, h00, z0, x1, h11, z1, x1, h10, z0);
      const [u,v,w,h]=atlas.regions.get(surfaces.grass_hill[0])!;
      hill.uv.push(u,v+h,u,v,u+w,v,u,v+h,u+w,v,u+w,v+h);

      const minC = Math.min(h00, h10, h01, h11);
      if (minC > 0.05) {
        pushSides(tile,tiles.cliffEarthWall,minC,minC+.4,getLayerTint(minC,tile.tx,tile.tz,false),true);
      }
      continue;
    }

    // Coastal cliff skirt on perimeter tiles bordering sky_void!
    const south = getTileAt(map, tile.tx, tile.tz + 1);
    const east = getTileAt(map, tile.tx + 1, tile.tz);
    const north = getTileAt(map, tile.tx, tile.tz - 1);
    const west = getTileAt(map, tile.tx - 1, tile.tz);
    const onCoastEdge =
      (!south || south.surface === 'sky_void') ||
      (!east || east.surface === 'sky_void') ||
      (!north || north.surface === 'sky_void') ||
      (!west || west.surface === 'sky_void');

    if (tile.height > 0.01 || onCoastEdge) {
      const blockH = (onCoastEdge ? tile.height + 1.2 : tile.height + 0.45);
      const sideMat =
        tile.surface === 'wood_deck'
          ? tiles.woodSide
          : tile.surface === 'snow' || tile.surface === 'snow_hill'
            ? tiles.snowCliffWall
            : tile.surface === 'mountain_rock'
              ? tiles.mountainRockWall
              : tile.surface === 'bun_turf' || tile.surface === 'kiln_clay'
                ? tiles.cliffEarthWall
                : tile.surface === 'obsidian' || tile.surface === 'volcanic_ash' || tile.surface === 'alien_turf' || tile.surface === 'alien_crater' || tile.surface === 'grill_plate'
                ? tiles.obsidianWall
                : tile.surface === 'stone_ruin'
                  ? tiles.ruinWall
                  : tiles.stoneWall;
      pushBlock(tile,topMat,sideMat,blockH);

      if (tile.height >= 0.12 || onCoastEdge) {
        const y = tile.height + 0.015;
        const x0 = tile.tx;
        const x1 = tile.tx + 1;
        const z0 = tile.tz;
        const z1 = tile.tz + 1;
        if (!south || south.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z1, x1, z1);
        if (!east || east.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x1, y, z0, x1, z1);
        if (!north || north.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x1, z0);
        if (!west || west.height < tile.height - 0.08) pushEdge(tile.tx, tile.tz, x0, y, z0, x0, z1);
      }
    } else {
      pushFlat(topMat, cx, 0, cz, getLayerTint(0, tile.tx, tile.tz, false));
    }
  }

  const flatGeo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const faceGeo=new THREE.PlaneGeometry(1,1);
  const transform=new THREE.Object3D(), color=new THREE.Color();
  const addBatch=<T extends TerrainInstance>(key:number,list:T[],plane:THREE.PlaneGeometry,pose:(item:T)=>void)=>{
    const geo=plane.clone();
    const rects=new Float32Array(list.length*4);
    geo.setAttribute('atlasRect',new THREE.InstancedBufferAttribute(rects,4));
    const mesh=new THREE.InstancedMesh(geo,atlas.instanced,list.length);
    mesh.receiveShadow=true;
    for(const [i,item] of list.entries()){
      transform.position.set(item.x,item.y,item.z);
      pose(item);
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      mesh.setColorAt(i,color.setRGB(...item.tint));
      rects.set(item.rect,i*4);
    }
    mesh.computeBoundingSphere();
    const cz=Math.floor(key/256);
    getTerrainChunk(key-cz*256,cz).add(mesh);
  };
  for(const [key,list] of flatBuckets) addBatch(key,list,flatGeo,()=>{
    transform.scale.set(1,1,1);
    transform.rotation.y=0;
  });
  for(const [key,list] of sideBuckets) addBatch(key,list,faceGeo,item=>{
    transform.scale.set(1,item.h,1);
    transform.rotation.y=item.direction*Math.PI/2;
  });

  // Chunked crisp black ink elevation edge lines (only visible within local 3×3 chunks!)
  for (const [ck, verts] of chunkEdgeVerts.entries()) {
    if (verts.length === 0) continue;
    const cz = Math.floor(ck / 256);
    const cx = ck - cz * 256;
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    getTerrainChunk(cx, cz).add(new THREE.LineSegments(eGeo, EDGE_LINE_MAT));
  }

  for(const [key,hill] of hillBuckets){
    const hillGeo=new THREE.BufferGeometry();
    hillGeo.setAttribute('position',new THREE.Float32BufferAttribute(hill.pos,3));
    hillGeo.setAttribute('uv',new THREE.Float32BufferAttribute(hill.uv,2));
    hillGeo.computeVertexNormals();
    const mesh=new THREE.Mesh(hillGeo,atlas.material);
    mesh.receiveShadow=true;
    const cz=Math.floor(key/256);
    getTerrainChunk(key-cz*256,cz).add(mesh);
  }

  for (const pond of map.ponds) {
    ponds.build(pond, terrainGroup, tiles);
  }

  // Sculpted tapered rocky undersides beneath the expanded Floating Sky Archipelago (y = 7.65)!
  const underRockMat = new THREE.MeshLambertMaterial({ color: '#53647a' });
  for (const [ux, uz, ur, uh] of [
    [116, 46, 16.0, 5.8],
    [219, 45, 19.0, 6.2],
    [316, 45, 16.0, 5.8],
    [424, 46, 17.5, 6.0],
  ]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(ur, uh, 8), underRockMat);
    cone.position.set(ux, 7.05 - uh / 2, uz);
    cone.rotation.x = Math.PI;
    addBlackOutline(cone, 1.03, 1.03, 1.03);
    terrainGroup.add(cone);
  }

  chunks.outdoors.add(terrainGroup);
}
