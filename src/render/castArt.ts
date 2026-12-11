import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SimEvent } from '../sim/types';

type Shape = 'cut'|'wing'|'wake'|'crest'|'sigil'|'flare'|'snow'|'bolt'|'feather'|'fan'|'gale'|'shower'|'lance'|'shield';
type Palette = readonly [Shape,number,number,number];
const ink: Record<string,Palette> = {
  w_slash:['cut',0x4da5b9,0xecffff,1], w_flaming_slash:['cut',0xdc4325,0xffe992,2],
  w_vanguard_charge:['wake',0x378782,0xf6f1ad,1], w_war_cry:['crest',0xcc893c,0xfff3a9,1],
  w2_greatslash:['cut',0x9a264d,0xffb198,3], w2_solar_cleave:['cut',0xee731c,0xffffad,3],
  w2_cataclysm_rush:['wake',0xb83d35,0xffcc63,3], w2_colossus_quake:['crest',0x94643d,0xffcb79,3],
  w3_tempest_thrust:['lance',0x4b82c1,0xdffdff,3], w3_inferno_cleave:['cut',0xc52820,0xffdf74,4],
  w3_iron_bastion:['shield',0x507b9f,0xffdc86,3],
  m_arcane_bolt:['sigil',0x8154ce,0xd6f7ff,1], m_fireball_nova:['flare',0xe63f20,0xffe29c,1],
  m_frost_blink:['snow',0x4991b8,0xe0ffff,1], m_chain_lightning:['bolt',0x518ecc,0xe9ffff,1],
  m2_astral_lance:['sigil',0x5253be,0xe0ceff,3], m2_supernova_meteor:['flare',0xce344b,0xffd682,3],
  m2_glacial_rift:['snow',0x4196b2,0xeeffff,3], m2_tempest_storm:['bolt',0x7753ca,0xf1e4ff,3],
  m3_aether_beam:['sigil',0xa164de,0xfff4ff,4],
  a_quick_shot:['feather',0xa17a48,0xf6efc0,1], a_blazing_volley:['fan',0xdf562c,0xffd46f,1],
  a_vault_shot:['gale',0x4aad96,0xe4ffd1,1], a_arrow_rain:['shower',0x867857,0xffe799,1],
  a2_starlight_piercer:['feather',0x627bab,0xffe7a1,3], a2_phoenix_volley:['wing',0xcf4631,0xffdf86,3],
  a2_phantom_vault:['gale',0x558d9c,0xcefff4,3], a2_celestial_barrage:['shower',0x826daf,0xffefa6,3],
  a3_storm_burst:['feather',0x327aa2,0xd7fbff,3], a3_venom_volley:['fan',0x608a31,0xd1ff61,3],
  a3_skyfall_ring:['gale',0x597ca9,0xe2e0ff,4], a3_ricochet_comet:['feather',0xd58537,0xffeba6,4],
};

type Point = readonly [number, number, number];
const tau=Math.PI*2;

/** Loft a tapered two-colour ribbon along an authored path. Every cast layer shares one draw call. */
function motif(shape:Shape, base:number, edge:number, tier:number): THREE.BufferGeometry {
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const a = new THREE.Color(base), b = new THREE.Color(edge);
  const ribbon=(path:(u:number)=>Point,width:number,vertical=false,segments=32) => {
    const first=positions.length/3;
    for(let i=0;i<=segments;i++){
      const u=i/segments, [x,y,z]=path(u), prev=path(Math.max(0,u-.002)), next=path(Math.min(1,u+.002));
      const dx=next[0]-prev[0], dz=next[2]-prev[2], len=Math.hypot(dx,dz)||1;
      const w=width*(.025+.975*Math.pow(Math.sin(u*Math.PI),.68));
      const nx=vertical?0:-dz/len, ny=vertical?1:0, nz=vertical?0:dx/len;
      positions.push(x,y,z,x+w*nx,y+w*ny,z+w*nz);
      colors.push(b.r,b.g,b.b,a.r,a.g,a.b);
      if(i){const j=first+2*i;indices.push(j-2,j-1,j,j,j-1,j+1);}
    }
  };
  const arc=(r:number,lo:number,hi:number,y:number,w:number,rise=0) =>
    ribbon(u=>[r*Math.cos(lo+(hi-lo)*u),y+rise*Math.sin(Math.PI*u),r*Math.sin(lo+(hi-lo)*u)],w);
  const spokes=(count:number,fn:(angle:number,i:number)=>void)=>{for(let i=0;i<count;i++)fn(tau*i/count,i);};
  const line=(start:Point,end:Point,w:number)=>ribbon(u=>[start[0]+(end[0]-start[0])*u,start[1]+(end[1]-start[1])*u,start[2]+(end[2]-start[2])*u],w,false,8);
  switch(shape){
    case 'cut':
      for(let j=0;j<tier+1;j++)arc(.98-j*.09,-1.22+j*.06,1.22-j*.17,j*.026,.12/(1+j*.45),.09+j*.025);
      break;
    case 'wake': case 'lance': case 'feather':
      for(const s of [-1,1]) for(let j=0;j<tier+1;j++) {
        ribbon(u=>[u*1.24-.22,j*.04+.13*Math.sin(u*Math.PI),s*(1-u)*(.11+j*.12)*Math.sin(u*Math.PI)],.05+j*.009);
        if(shape==='feather') line([-.12,.04,s*(.1+j*.1)],[.44+j*.08,.09,0],.06);
      }
      if(shape==='wake')arc(.78,.55,5.7,0,.09,.18);
      break;
    case 'wing': case 'fan':
      for(const s of [-1,1])for(let j=0;j<tier+3;j++)
        ribbon(u=>[.85*u-.22*j/(tier+2),.12+.36*Math.sin(Math.PI*u),s*(.72-.09*j)*Math.pow(u,.74)],.12-.01*j);
      break;
    case 'bolt':
      spokes(4+tier,(ang,i)=>{let prev:Point=[0,.06,0];
        for(let j=1;j<=5;j++){const t=j/5,v=ang+.14*Math.sin(i+j*2.4);const end:Point=[t*Math.cos(v),.06+.14*Math.sin(t*3),t*Math.sin(v)];line(prev,end,.055);prev=end;}});
      break;
    case 'snow':
      spokes(6,(v)=>{const pt=(r:number,o:number):Point=>[r*Math.cos(v)-o*Math.sin(v),.05,r*Math.sin(v)+o*Math.cos(v)];
        line(pt(.08,0),pt(.98,0),.049);for(const s of [-1,1]) for(let j=0;j<tier+1;j++)line(pt(.33+j*.14,0),pt(.48+j*.14,s*.14),.04);}); break;
    case 'shield':
      spokes(6,(v)=>{ribbon(u=>[.7*Math.cos(v+(u-.5)*.78),.83*Math.sin(Math.PI*u),.7*Math.sin(v+(u-.5)*.78)],.21,true);});
      arc(.82,0,tau,.07,.065);break;
    case 'gale': case 'flare':
      spokes(3+tier,(v)=>ribbon(u=>{const t=v+u*(shape==='gale'?3:1.35),r=1-u*.55;return [r*Math.cos(t),u*(shape==='gale'?.7:.98),r*Math.sin(t)];},.14,true));break;
    case 'shower': case 'crest': case 'sigil':
      spokes(5+tier,(v)=>{arc(.87,v+.025,v+tau/(5+tier)-.035,.04,.065);
        const c=Math.cos(v),s=Math.sin(v);
        ribbon(u=>{const r=.65+.31*Math.sin(u*Math.PI),off=(u-.5)*.23;return [r*c-off*s,shape==='crest'?.42*Math.sin(u*Math.PI):.06,r*s+off*c];},.07,shape==='crest');
        if(shape==='sigil')line([.58*c,.04,.58*s],[.58*Math.cos(v+tau*2/(5+tier)),.04,.58*Math.sin(v+tau*2/(5+tier))],.028);
      });
      arc(.52,0,tau,.02,.036);break;
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);return geo;
}

type Cast = Extract<SimEvent,{type:'cast_art'}>;
export class CastArt {
  private readonly geometries=new Map<string,THREE.BufferGeometry>();
  private readonly active:{mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;age:number;life:number;size:number;angle:number;shape:Shape}[]=[];
  constructor(private readonly scene:THREE.Scene){}
  play(ev:Cast){
    const palette=ink[ev.id]; if(!palette || this.active.length>=32)return;
    const [shape,base,edge,tier]=palette;
    let geo=this.geometries.get(ev.id);if(!geo){geo=motif(shape,base,edge,tier);this.geometries.set(ev.id,geo);}
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,depthWrite:false,transparent:true});
    const mesh=new THREE.Mesh(geo,mat);mesh.position.set(ev.x,ev.y,ev.z);mesh.rotation.y=-ev.angle;mesh.renderOrder=2;
    const size=shape==='cut'||shape==='lance'?ev.reach:shape==='crest'||shape==='snow'||shape==='shower'?Math.min(5,ev.reach):1.1+tier*.24;
    mesh.scale.setScalar(size*.55);this.scene.add(mesh);
    this.active.push({mesh,age:0,life:shape==='cut'||shape==='lance'?.24:.48,size,angle:ev.angle,shape});
  }
  update(dt:number){
    for(let i=this.active.length-1;i>=0;i--){const f=this.active[i];f.age+=dt;const t=f.age/f.life;
      if(t>=1){this.scene.remove(f.mesh);f.mesh.material.dispose();this.active.splice(i,1);continue;}
      f.mesh.scale.setScalar(f.size*(.45+.55*Math.sin(Math.min(1,t*1.9)*Math.PI/2)));
      f.mesh.rotation.y=-f.angle+(f.shape==='cut'?(t-.45)*1.05:['flare','gale','sigil','crest'].includes(f.shape)?t*.85:0);
      f.mesh.material.opacity=Math.min(1,(1-t)*2.4);
    }
  }
}

/** Ash shaft, steel broadhead, socket, nock binding and three swept vanes, baked into a single coloured mesh. */
export function arrowGeometry(plume:number):THREE.BufferGeometry {
  const pieces:THREE.BufferGeometry[]=[];
  const put=(g:THREE.BufferGeometry,tint:number)=>{
    const p=g.index?g.toNonIndexed():g; p.deleteAttribute('uv');p.deleteAttribute('normal');
    const color=new THREE.Color(tint),rgb=new Float32Array(p.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    p.setAttribute('color',new THREE.BufferAttribute(rgb,3));pieces.push(p);
  };
  const rod=(r:number,len:number,x:number,c:number)=>put(new THREE.CylinderGeometry(r,r,len,8).rotateZ(-Math.PI/2).translate(x,0,0),c);
  rod(.035,1.18,-.08,0xba8650);rod(.053,.13,.47,0x8c9baa);rod(.045,.09,-.63,0xe8cb94);
  put(new THREE.OctahedronGeometry(1).scale(.23,.11,.07).translate(.65,0,0),0xd6e8ec);
  for(let i=0;i<3;i++){
    const fin=new THREE.BufferGeometry();fin.setAttribute('position',new THREE.Float32BufferAttribute([-.62,.02,0,-.68,.15,0,-.46,.14,0,-.62,.02,0,-.46,.14,0,-.31,.02,0],3));
    put(fin.rotateX(i*tau/3),plume);
  }
  const g=mergeGeometries(pieces)!;pieces.forEach(p=>p.dispose());return g;
}
