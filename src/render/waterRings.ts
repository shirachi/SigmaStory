import * as THREE from 'three';
import type { GameMap } from '../sim/types';
import { getTileAt, isInsidePond } from '../sim/mapCollision';
import { pondSurface } from './pondMeshes';

function riverTiles(map:GameMap,x:number,z:number,y:number) {
  const vertices:number[]=[];
  const pending=[[Math.floor(x),Math.floor(z)]];
  const visited=new Set<number>();
  while(pending.length){
    const [a,b]=pending.pop()!;
    const key=b*map.width+a;
    if(visited.has(key)||Math.abs(a-x)>14||Math.abs(b-z)>14)continue;
    visited.add(key);
    const tile=getTileAt(map,a,b);
    if(!tile||!['river_jade','water'].includes(tile.surface)||Math.abs(tile.height+.05-y)>.15)continue;
    vertices.push(a,0,b,a,0,b+1,a+1,0,b,a+1,0,b,a,0,b+1,a+1,0,b+1);
    pending.push([a+1,b],[a-1,b],[a,b+1],[a,b-1]);
  }
  return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
}

export function waterRings(map:GameMap,x:number,y:number,z:number,scale:number){
  const pond=map.ponds.find(p=>!p.lava&&isInsidePond(x,z,p));
  const surface=pond?pondSurface(pond,.935):riverTiles(map,x,z,y);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{age:{value:0},center:{value:new THREE.Vector2(x,z)},size:{value:scale}},
    vertexShader:`
      varying vec2 place;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        place=world.xz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec2 place;
      uniform float age,size;
      uniform vec2 center;
      float ring(float delay,float life,float reach,float d){
        float t=(age-delay)/life;
        if(t<0.||t>=1.)return 0.;
        float radius=.2+size*reach*t*(2.-t);
        return (1.-smoothstep(.04,.11,abs(d-radius)))*(1.-t);
      }
      void main(){
        float d=distance(place,center);
        float a=ring(0.,.85,2.2,d)+ring(.14,1.05,3.1,d)+ring(.3,1.25,4.1,d)+ring(.48,1.4,5.,d);
        if(a<.01)discard;
        gl_FragColor=vec4(.64,.94,1.,min(.92,a));
      }`
  });
  const mesh=new THREE.Mesh(surface,material);
  mesh.position.set(pond?.cx??0,pond?pond.waterY+.09:y+.04,pond?.cz??0);
  return mesh;
}
