import type { GameMap, MapProp } from './types';
import { legacyWorldX as worldX, worldZ } from './worldLayout';

export const XENON_CRATERS = [[136,412,16],[254,426,20],[374,414,17],[186,446,12],[326,446,13]] as const;
const cardinal = [[1,0],[-1,0],[0,1],[0,-1]] as const;
const climb=.31;

// Work backwards from the gate. This catches one-way falls into hollows,
// including basins enclosed by procedural ridges rather than hand-painted craters.
export function addXenonEscapes(map:GameMap, gateZ:number, entrance:{x:number;z:number}): void {
  const {width,depth,tiles,props}=map;
  const startRow=Math.ceil(gateZ+3);
  const index=(x:number,z:number)=>z*width+x;
  const blocked=new Uint8Array(tiles.length);
  for(const prop of props){
    if(!prop.solid||prop.z<startRow-8)continue;
    const c=Math.cos(prop.rotationY??0),s=Math.sin(prop.rotationY??0);
    const bound=Math.ceil(Math.hypot(prop.halfWidth,prop.halfDepth)+1);
    for(let z=Math.max(startRow,Math.floor(prop.z)-bound);z<Math.min(depth,prop.z+bound);z++){
      for(let x=Math.max(1,Math.floor(prop.x)-bound);x<Math.min(width-1,prop.x+bound);x++){
        const u=x+.5-prop.x,v=z+.5-prop.z;
        if(Math.abs(u*c-v*s)<prop.halfWidth+.39&&Math.abs(u*s+v*c)<prop.halfDepth+.39)blocked[index(x,z)]=1;
      }
    }
  }
  const pass=(x:number,z:number)=>x>0&&x<width-1&&z>=startRow&&z<depth-1&&
    tiles[index(x,z)].walkable&&!blocked[index(x,z)];
  const entry=index(Math.floor(entrance.x),Math.floor(entrance.z));
  type Ramp={x:number;z:number;dx:number;dz:number;length:number;from:number;to:number};
  let serial=0;
  function paint(ramp:Ramp){
    const {x,z,dx,dz,length,from,to}=ramp;
    for(let distance=0;distance<=length;distance++){
      for(const side of [-1,0,1]){
        const t=tiles[index(x+dx*distance+dz*side,z+dz*distance-dx*side)];
        t.height = from+(to-from)*distance/length;
        t.surface='stone_ledge';
      }
      if(length>=8 && distance>0 && distance<length){
        for(const side of [-2,2]){
          const nx=x+dx*distance+dz*side,nz=z+dz*distance-dx*side;
          if(!pass(nx,nz))continue;
          const bank=tiles[index(nx,nz)];
          bank.height=Math.min(bank.height,from+(to-from)*distance/length+.55);
        }
      }
    }
    for(const distance of [0,length]){
      const x1=x+dx*distance+.5,z1=z+dz*distance+.5;
      const marker:MapProp={id:'xenon-escape-'+serial+'-'+distance,kind:'xenon_escape',x:x1,z:z1,
        baseY:tiles[index(Math.floor(x1),Math.floor(z1))].height,
        height:1.5,halfWidth:1.45,halfDepth:.25,rotationY:Math.atan2(dx,dz),solid:false,standable:false};
      props.push(marker);
    }
    serial++;
  }
  function findRamp(x:number,z:number,targets:Uint8Array,maxLength:number): Ramp | undefined {
    const from=tiles[index(x,z)].height;
    let chosen:Ramp|undefined;
    for(const [dx,dz] of cardinal){
      for(let length=0;length<=maxLength;length++){
        const nx=x+dx*length,nz=z+dz*length;
        if(!pass(nx,nz)||!pass(nx+dz,nz-dx)||!pass(nx-dz,nz+dx))break;
        if(length<3||!targets[index(nx,nz)])continue;
        const to=tiles[index(nx,nz)].height;
        const edgesFit=[-1,1].every(side=>Math.abs(tiles[index(nx+dz*side,nz-dx*side)].height-to)<=climb);
        if(!edgesFit||Math.abs(to-from)>climb*length)continue;
        if(!chosen||length<chosen.length)chosen={x,z,dx,dz,length,from,to};
        break;
      }
    }
    return chosen;
  }

  // Signposted cuts through the five crater rims, chosen away from houses and chests.
  for(const [sx,sz,radius] of XENON_CRATERS){
    const cx=Math.floor(worldX(sx,sz)),cz=Math.floor(worldZ(sz));
    const targets=new Uint8Array(tiles.length);
    let ramp:Ramp|undefined;
    for(const [dx,dz] of cardinal){
      const sideX=dx ? Math.abs(worldX(sx+dx*(radius-1),sz)-worldX(sx,sz)) : 0;
      const sideZ=dz ? Math.abs(worldZ(sz+dz*(radius-1))-worldZ(sz)) : 0;
      const distance=Math.round(sideX+sideZ);
      const x=cx+dx*distance,z=cz+dz*distance;
      for(let offset=-4;offset<=4;offset++){
        if(pass(x+dz*offset,z-dx*offset))targets[index(x+dz*offset,z-dx*offset)]=1;
      }
      for(const offset of [0,2,-2,4,-4]){
        const fromX=x-dx*6+dz*offset,fromZ=z-dz*6-dx*offset;
        if(!pass(fromX,fromZ))continue;
        ramp=findRamp(fromX,fromZ,targets,11);
        if(ramp)break;
      }
      if(ramp)break;
    }
    if(ramp)paint(ramp);
  }

  const reachable=new Uint8Array(tiles.length);
  const scan=()=>{
    reachable.fill(0);
    const queue=[entry];
    reachable[entry]=1;
    for(let i=0;i<queue.length;i++){
      const t=tiles[queue[i]];
      for(const [dx,dz] of cardinal){
        const x=t.tx+dx,z=t.tz+dz,n=index(x,z);
        if(reachable[n]||!pass(x,z)||t.height-tiles[n].height>climb)continue;
        reachable[n]=1;queue.push(n);
      }
    }
  };
  scan();
  const examined=new Uint8Array(tiles.length);
  let changed=true;
  while(changed){
  changed=false;
  examined.fill(0);
  for(let z=startRow;z<depth-1;z++)for(let x=1;x<width-1;x++){
    const first=index(x,z);
    if(examined[first]||reachable[first]||!pass(x,z))continue;
    const pocket=[first];
    examined[first]=1;
    let best:Ramp|undefined;
    for(let i=0;i<pocket.length;i++){
      const t=tiles[pocket[i]];
      const ramp=findRamp(t.tx,t.tz,reachable,Math.min(best?.length??42,42));
      if(ramp&&(!best||ramp.length<best.length))best=ramp;
      for(const [dx,dz] of cardinal){
        const nx=t.tx+dx,nz=t.tz+dz,next=index(nx,nz);
        if(examined[next]||reachable[next]||!pass(nx,nz)||Math.abs(t.height-tiles[next].height)>climb)continue;
        examined[next]=1;pocket.push(next);
      }
    }
    if(best&&pocket.length>=3){paint(best);scan();changed=changed||Boolean(reachable[first]);}
  }
  }
}

