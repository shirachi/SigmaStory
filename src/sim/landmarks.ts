import type { GameMap, MapProp, MapTile, NpcDef, PropKind, SurfaceType } from './types';
import { legacyWorldX as worldX, worldZ } from './worldLayout';

type TerrainMap = Pick<GameMap,'width'|'depth'|'tiles'|'props'|'npcs'|'settlements'>;
type Landscape = {at:readonly [number,number]; size:readonly [number,number]; height:number; surface:SurfaceType; prop:PropKind};
const ridges: Landscape[] = [
  {at:[111,186],size:[39,13],height:5.4,surface:'snow_hill',prop:'tree_snow_pine'},
  {at:[130,217],size:[40,13],height:5.8,surface:'mountain_rock',prop:'boulder_large'},
  {at:[131,277],size:[46,21],height:5.7,surface:'mountain_rock',prop:'tree_snow_pine'},
  {at:[178,292],size:[44,24],height:3.6,surface:'grass_hill',prop:'tree'},
  {at:[276,293],size:[41,18],height:4.3,surface:'grass_hill',prop:'tree_pine'},
  {at:[382,262],size:[32,21],height:4.7,surface:'grass_hill',prop:'tree'},
  {at:[395,208],size:[38,14],height:3.9,surface:'obsidian',prop:'obsidian_crystal'},
  {at:[305,306],size:[30,22],height:4.1,surface:'kiln_clay',prop:'rock_spire'},
  {at:[405,338],size:[26,20],height:3.8,surface:'mountain_rock',prop:'tree_pine'},
  {at:[156,368],size:[46,26],height:4.5,surface:'grass_hill',prop:'bamboo'},
  {at:[311,401],size:[55,30],height:5.5,surface:'alien_crater',prop:'alien_spire'},
  {at:[142,420],size:[38,38],height:6.1,surface:'alien_crater',prop:'alien_spire'},
  {at:[348,441],size:[43,52],height:8.2,surface:'alien_crater',prop:'obsidian_crystal'},
  {at:[234,460],size:[36,32],height:4.4,surface:'alien_crater',prop:'alien_spire'},
];

const hamlets = [
  ['snowline',41,183,5,'human'],['frostfold',130,261,4,'elder'],
  ['wildwood',351,262,6,'goblin'],['bone-hollow',475,260,4,'skeleton'],
  ['basalt-houses',367,178,5,'golem'],['bamboo-court',153,300,5,'human'],
  ['reed-bank',40,295,3,'elder'],['tea-court',244,324,6,'human'],
  ['clay-workers',370,309,4,'golem'],['bell-village',452,321,5,'elder'],
  ['salt-quay',69,60,4,'human'],['star-houses',416,71,4,'golem'],
  ['xenon-harbor',158,413,6,'alien'],['xenon-aurora',344,427,5,'alien'],
  ['xenon-crown',260,442,7,'alien'],
] as const;

function unit(x:number,z:number):number {
  const value=Math.sin(x*72.941+z*159.31)*43531.327;
  return value-Math.floor(value);
}

export function addLandmarks(map:TerrainMap, zoneAt:(x:number,z:number)=>string): void {
  const tile = (x:number,z:number):MapTile|undefined =>
    x>=0&&z>=0&&x<map.width&&z<map.depth ? map.tiles[z*map.width+x] : undefined;
  const place = (kind:PropKind,x:number,z:number,w:number,d:number,h:number,id:string,
    options:Partial<MapProp> = {}) => {
    map.props.push({id,kind,x,z,baseY:tile(Math.floor(x),Math.floor(z))!.height,halfWidth:w,halfDepth:d,height:h,
      solid:true,standable:false,...options});
  };

  const streets = new Set<SurfaceType>(['dirt','wood_bridge','wood_deck','cloud_step','stone_ledge','cobble','cobble_mosaic','town_plaza']);
  for (const [i,landscape] of ridges.entries()) {
    const [sx,sz]=landscape.at;
    const x=worldX(sx,sz),z=worldZ(sz);
    const [rx,rz]=landscape.size;
    const localProps=map.props.filter(p=>Math.abs(p.x-x)<rx+8&&Math.abs(p.z-z)<rz+8);
    for(let dz=-rz;dz<=rz;dz++) for(let dx=-rx;dx<=rx;dx++){
      const tx=Math.floor(x+dx),tz=Math.floor(z+dz),t=tile(tx,tz);
      if(!t?.walkable||t.height>7.5||streets.has(t.surface)||t.surface==='water'||t.surface==='lava')continue;
      if(localProps.some(p=>Math.abs(p.x-tx)<p.halfWidth+4&&Math.abs(p.z-tz)<p.halfDepth+4))continue;
      const bend=Math.sin(dz*.12)*rx*.18;
      const r=Math.hypot((dx+bend)/rx,dz/rz) + Math.sin(dx*.18+dz*.19)*.038;
      if(r>=1)continue;
      const hump=(1-r*r)**2;
      t.height+=Math.round(hump*landscape.height*16)/16;
      if(hump>.22) t.surface=landscape.surface;
      if(tx%4===0&&tz%5===0&&r>.33&&r<.97&&unit(tx,tz)>.45) {
        const scale=.65+unit(tz,tx);
        const radiusScale=landscape.prop==='boulder_large'?1.05:landscape.prop==='rock_spire'?.72:.65;
        place(landscape.prop,tx+.22+unit(tx,tz)*.54,tz+.20+unit(tz,tx)*.56,scale*radiusScale,scale*radiusScale,scale*2.9,'ridge-'+i+'-'+tx+'-'+tz,
          {standable:landscape.prop==='boulder_large'||landscape.prop==='rock_spire'});
      }
    }
  }

  for(const [id,sx,sz,homes,people] of hamlets){
    const x0=worldX(sx,sz),z0=worldZ(sz);
    const targetZone=zoneAt(x0,z0);
    const isCastle=id==='xenon-crown';
    let center:{x:number;z:number}|undefined;
    const radius=isCastle?19:13;
    const natural = new Set<PropKind>(['tree','tree_pine','tree_snow_pine','tree_dead','bamboo','bush','rock','boulder_large','rock_spire','reeds','tea_bush','alien_spire','obsidian_crystal']);
    const fixed = map.props.filter(p=>!natural.has(p.kind));
    for(let n=0;n<650&&!center;n++){
      const x=Math.floor(x0+(n===0?0:(unit(n,sx)-.5)*176));
      const z=Math.floor(z0+(n===0?0:(unit(sz,n)-.5)*98));
      const base=tile(x,z);
      if(!base?.walkable||streets.has(base.surface)||zoneAt(x,z)!==targetZone)continue;
      if(map.settlements.some(s=>Math.hypot(x-s.x,z-s.z)<s.radius+radius+12))continue;
      if(fixed.some(p=>Math.abs(p.x-x)<p.halfWidth+radius&&Math.abs(p.z-z)<p.halfDepth+radius))continue;
      let good=true;
      for(let dz=-radius;dz<=radius&&good;dz+=2) for(let dx=-radius;dx<=radius;dx+=2){
        if(dx*dx+dz*dz>radius*radius)continue;
        const t=tile(x+dx,z+dz);
        if(!t?.walkable||Math.abs(t.height-base.height)>.55||t.surface==='lava'||t.surface==='river_jade')good=false;
      }
      if(good)center={x,z};
    }
    if(!center)continue;
    const {x,z}=center;
    for(let i=map.props.length-1;i>=0;i--){
      const prop=map.props[i];
      if(natural.has(prop.kind)&&Math.hypot(prop.x-x,prop.z-z)<radius-1)map.props.splice(i,1);
    }
    const y=tile(x,z)!.height;
    const alien=people==='alien';
    const frost=targetZone==='glacier-ridge'||targetZone==='frostpeak-mountains';
    const reed=id==='reed-bank'||id==='salt-quay';
    const wooded=id==='wildwood'||id==='bamboo-court'||id==='bone-hollow';
    const ash=id==='basalt-houses'||id==='clay-workers';
    map.settlements.push({id,x,z,radius:radius+9,household:people});
    for(let dz=-radius;dz<=radius;dz++) for(let dx=-radius;dx<=radius;dx++){
      const t=tile(x+dx,z+dz)!;
      const d=Math.hypot(dx,dz);
      if(d>radius||!t.walkable)continue;
      if(d<radius-3){
        t.height=y;
        const lane=Math.abs(dx)<2||Math.abs(dz)<2;
        t.surface=alien?(lane?'obsidian':'alien_turf'):frost?(lane?'cobble':d>6?'snow':'mountain_rock'):
          reed?(lane?'wood_deck':d>6?'reed_silt':'cobble'):wooded?(lane?'dirt':id==='bone-hollow'?'stone_ruin':'grass_flower'):
          ash?(lane?'cobble':'kiln_clay'):(lane?'cobble_mosaic':targetZone==='dusk-orrery'?'dusk_slate':'town_plaza');
      }
      else t.height+=(y-t.height)*Math.max(0,(radius-d)/3);
    }
    const circle=isCastle?13:8;
    for(let i=0;i<homes;i++){
      const layout=frost||isCastle?1:reed?.79:wooded?1.15:alien?.76:.90;
      const a=(i+.5)*2*Math.PI/homes+(wooded?.22:0);
      const hx=x+Math.sin(a)*circle*layout,hz=z+Math.cos(a)*circle/layout;
      const castle=isCastle&&i===0;
      place(castle?'xenon_castle':alien?'xenon_home':'house',hx,hz,castle?5.7:1.75,castle?3.7:1.35,castle?8.3:3.05,
        'hamlet-'+id+'-'+i,{rotationY:Math.atan2(x-hx,z-hz),settlementId:id});
      if(!castle)place(alien?'alien_spire':'lantern',hx+Math.cos(a)*2.8,hz-Math.sin(a)*2.8,.24,.24,1.7,'hamlet-light-'+id+'-'+i,{solid:alien});
    }
    const square:PropKind=alien?'alien_spire':frost||wooded?'brazier':reed?'barrel':ash?'pottery_rack':id==='star-houses'?'crystal_lamp':'town_well';
    place(square,x,z,.70,.70,2.1,'hamlet-well-'+id);
    place('healing_shrine',x-2.6,z-2,.48,.48,1.75,'hamlet-shrine-'+id);
    const resident:NpcDef={id:'hamlet-host-'+id,name:alien?'Envoy '+['Siril','Orix','Numa'][homes%3]:'Neighbour '+['Yan','Miri','Tao'][homes%3],
      title:alien?'Xenon resident':'Hamlet resident',resident:people,role:'resident',facing:'front',x:x+2.2,z:z+1.6,baseY:y,
      shirtColor:alien?'#684495':'#406b6c',accentColor:alien?'#b8e7a9':'#dabc75',
      greeting:alien?'The violet lamps mark a place to rest. You are welcome inside.':'Follow the lanterns if the road grows dark. We leave them burning for travellers.',lines:[]};
    map.npcs.push(resident);
  }
}

export function inSettlement(map:Pick<GameMap,'settlements'>,x:number,z:number):boolean {
  return map.settlements.some(s=>Math.abs(s.x-x)<s.radius&&Math.abs(s.z-z)<s.radius&&Math.hypot(s.x-x,s.z-z)<s.radius);
}

