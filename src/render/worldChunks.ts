// The world is cut into square chunks, and only the ones around the hero are in the scene.
import * as THREE from 'three';

export const PROP_CHUNK = 16;
export const TERRAIN_CHUNK = 16;

export class WorldChunks {
  readonly propChunks = new Map<number, THREE.Group>();
  readonly terrainChunks = new Map<number, THREE.Group>();
  readonly terrainRoot = new THREE.Group();
  /** Landmarks too tall for the chunk window (the Mason's Tower): mounted while within TALL_RANGE. */
  readonly tallLandmarks: THREE.Group[] = [];
  private readonly activeTerrainChunks = new Set<THREE.Group>();
  private readonly activePropChunks = new Set<THREE.Group>();
  private lastVisibilityX = -1;
  private lastVisibilityZ = -1;

  constructor(readonly outdoors: THREE.Group) {}

  update(playerX: number, playerZ: number): void {
    const qx=Math.floor(playerX/4)*4, qz=Math.floor(playerZ/4)*4;
    if(qx===this.lastVisibilityX && qz===this.lastVisibilityZ)return;
    this.lastVisibilityX=qx; this.lastVisibilityZ=qz;
    const mountNearby=(chunks:Map<number,THREE.Group>,active:Set<THREE.Group>,parent:THREE.Group,size:number)=>{
      const minX=Math.max(0,Math.floor((qx-22)/size)), maxX=Math.floor((qx+26)/size);
      const minZ=Math.max(0,Math.floor((qz-22)/size)), maxZ=Math.floor((qz+26)/size);
      const next=new Set<THREE.Group>();
      for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
        const group=chunks.get(z*256+x);
        if(!group)continue;
        next.add(group);
        if(!active.has(group))parent.add(group);
      }
      for(const group of active)if(!next.has(group))group.removeFromParent();
      active.clear();
      for(const group of next)active.add(group);
    };
    mountNearby(this.propChunks,this.activePropChunks,this.outdoors,PROP_CHUNK);
    mountNearby(this.terrainChunks,this.activeTerrainChunks,this.terrainRoot,TERRAIN_CHUNK);
    // A tall tower's top projects far up-screen of its base, so it stays mounted well past the chunk window.
    const TALL_RANGE=64;
    for(const tall of this.tallLandmarks){
      const near=Math.abs(tall.userData.x-qx)<=TALL_RANGE && Math.abs(tall.userData.z-qz)<=TALL_RANGE;
      if(near&&!tall.parent)this.outdoors.add(tall);
      else if(!near&&tall.parent)tall.removeFromParent();
    }
  }
}
