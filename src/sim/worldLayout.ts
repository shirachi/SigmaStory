import type { RoamBounds } from './types';

export const BASE_WIDTH = 512;
export const BASE_DEPTH = 476;
// The world was authored 854 tiles wide. Layout 5 adds a strip on the far west
// (the Hot Dog Kingdom, past the snowfields). The map is first built in the
// original 854-wide space, then every position shifts east by WEST_PAD.
export const LEGACY_WORLD_WIDTH = 854;
export const WEST_PAD = 176;
export const WORLD_WIDTH = LEGACY_WORLD_WIDTH + WEST_PAD;
export const WORLD_DEPTH = 563;
export const WORLD_LAYOUT = 5;

// Buildable hubs and arena floors keep their existing depth. Wide approaches and
// the Xenon peninsula take up the extra north/south space.
const anchors = (pairs:number[][]) => pairs.map(([source,target])=>({source,target}));
const legacyDepth = anchors([[0,0],[18,50],[74,106],[109,161],[281,333],[302,419],
  [320,437],[340,513],[366,539],[374,579],[389,594],[394,619],[BASE_DEPTH,1010]]);
const depthAnchors = anchors([[0,0],[18,20],[74,76],[109,105],[281,277],[302,298],
  [320,316],[340,338],[366,364],[374,372],[389,387],[394,394],[BASE_DEPTH,WORLD_DEPTH]]);

export const worldZ = (z:number) => project(depthAnchors,z,false);
export const authoredZ = (z:number) => project(depthAnchors,z,true);

// Horizontal widening protects the existing hubs and arena footprints.
type Strip = { left: number; right: number; north: number; south: number; scale: number; smooth: number };
const strips: Strip[] = [
  {left:150,right:288,north:109,south:205,scale:1,smooth:10}, // Havenbrook
  {left:170,right:260,north:206,south:281,scale:1,smooth:12}, // Training Meadow
  {left:150,right:288,north:0,south:108,scale:1,smooth:7}, // Sky town and approach

  {left:16,right:52,north:34,south:70,scale:.75,smooth:9}, // Pearl Regent
  {left:290,right:342,north:18,south:70,scale:.75,smooth:10}, // Storm Sanctuary
  {left:446,right:488,north:28,south:68,scale:.75,smooth:10}, // Last Astronomer
  {left:406,right:508,north:110,south:206,scale:.75,smooth:15}, // Caldera of Ignis
  {left:344,right:372,north:342,south:366,scale:.75,smooth:8}, // Kilnmaster
  {left:440,right:468,north:340,south:364,scale:.75,smooth:8}, // Bell Keeper
  {left:24,right:70,north:304,south:319,scale:1,smooth:12}, // Reed Ferry market
  {left:120,right:140,north:32,south:60,scale:1,smooth:10}, // Brineglass shops
  {left:372,right:390,north:29,south:60,scale:1,smooth:10}, // Orrery shops
  {left:246,right:262,north:372,south:394,scale:1,smooth:8}, // gate and seal fit
];

function weight(strip: Strip, z: number): number {
  const outside = Math.max(0, strip.north-z, z-strip.south);
  if (!outside) return 1;
  if (!strip.smooth) return 0;
  const t = Math.max(0, 1-outside/strip.smooth);
  return t*t*(3-2*t);
}

const legacyRows = Array.from({length:BASE_DEPTH+1}, (_, z) => {
  const active = strips.filter(strip=>weight(strip,z)>0);
  const sources = [0,BASE_WIDTH,...active.flatMap(strip=>[strip.left,strip.right])].sort((a,b)=>a-b);
  // Protect the north/south road from sideways drift where the town meets the meadow.
  const pivot = 219;
  return sources.map(source => {
    let target = source*3;
    for (const strip of active) {
      const covered = (x:number) => Math.max(0,Math.min(x,strip.right)-strip.left);
      target -= (covered(source)-covered(pivot))*(3-strip.scale)*weight(strip,z);
    }
    return {source,target};
  });
});

function project(row: typeof legacyRows[number], value: number, inverse: boolean): number {
  const from = inverse ? 'target' : 'source';
  const to = inverse ? 'source' : 'target';
  for (let i=1; i<row.length; i++) {
    const a=row[i-1],b=row[i];
    if (value<=b[from] || i===row.length-1) {
      return a[to]+(value-a[from])*(b[to]-a[to])/(b[from]-a[from]);
    }
  }
  return value;
}

// These cores retain their original width. Unprotected adjoining approaches absorb the cuts.
const terrainCores:Strip[] = [
  {left:28,right:60,north:228,south:258,scale:3,smooth:9}, // Frostpeak summit
  {left:58,right:79,north:141,south:176,scale:3,smooth:10}, // Glacier Ridge ledges
  {left:325,right:348,north:128,south:141,scale:3,smooth:8}, // Cinder cliffs
  {left:182,right:206,north:319,south:337,scale:3,smooth:7}, // Tea terraces above the road
];

const pivot=219;
const pivotWorld=364;
const rows=Array.from({length:BASE_DEPTH+1},(_,z)=>{
  const protectedStrips=[...strips,...terrainCores].map(strip=>({strip,strength:weight(strip,z)}))
    .filter(item=>item.strength>0).sort((a,b)=>b.strength-a.strength);
  const points=[...new Set([0,86,100,170,219,260,296,384,450,BASE_WIDTH,
    ...protectedStrips.flatMap(({strip})=>[strip.left,strip.right])])].sort((a,b)=>a-b);
  const bands=points.slice(1).map((end,i)=>{
    const start=points[i], middle=(start+end)/2;
    const match=protectedStrips.find(({strip})=>middle>=strip.left&&middle<strip.right);
    const protectedScale=match ? match.strength*match.strip.scale : 0;
    const flexible=1-(match?.strength??0);
    // The larger forests, foothills and Xenon get more space than the roads between them.
    const priority=z>=394 ? 1+.25*Math.sin(middle/100) :
      middle<86||middle>384 ? 1.23 : middle>260&&middle<384 ? 1.15 : .83;
    return {start,end,protectedScale,flexible:flexible*priority};
  });
  const edge=Math.abs(z-BASE_DEPTH/2)/(BASE_DEPTH/2);
  const margin=Math.round(Math.max(0,edge-.45)**2*54);
  const availableScale=(left:boolean)=>{
    const side=bands.filter(b=>(b.end<=pivot)===left);
    const required=side.reduce((sum,b)=>sum+(b.end-b.start)*b.protectedScale,0);
    const room=side.reduce((sum,b)=>sum+(b.end-b.start)*b.flexible,0);
    return ((left?pivotWorld:LEGACY_WORLD_WIDTH-pivotWorld)-margin-required)/room;
  };
  const west=availableScale(true),east=availableScale(false);
  let target=margin;
  return [{source:0,target},...bands.map(b=>{
    target+=(b.end-b.start)*(b.protectedScale+b.flexible*(b.end<=pivot?west:east));
    return {source:b.end,target};
  })];
});

export function migrateWorldPosition(x:number,z:number,layout:number) {
  if (layout===4) return {x:x+WEST_PAD,z};
  const sourceZ=layout>=3 ? project(legacyDepth,z,true) : z;
  const sourceX=layout>=2 ? project(legacyRows[rowIndex(sourceZ)],x,true) : x;
  return {x:worldX(sourceX,sourceZ),z:worldZ(sourceZ)};
}

function rowIndex(z:number):number {
  return Math.min(BASE_DEPTH,Math.max(0,Math.floor(z)));
}

/** Authored source x to the original 854-wide world (used only while the map is being built). */
export function legacyWorldX(x: number,z: number): number {
  return project(rows[rowIndex(z)],x,false);
}

export function legacyAuthoredX(x: number,z: number): number {
  return project(rows[rowIndex(z)],x,true);
}

export function legacyWorldBounds(bounds: RoamBounds): RoamBounds {
  const middle=(bounds.minZ+bounds.maxZ)/2;
  return {minZ:worldZ(bounds.minZ),maxZ:worldZ(bounds.maxZ),minX:legacyWorldX(bounds.minX,middle),maxX:legacyWorldX(bounds.maxX,middle)};
}

export function worldX(x: number,z: number): number {
  return legacyWorldX(x,z)+WEST_PAD;
}

export function authoredX(x: number,z: number): number {
  return legacyAuthoredX(x-WEST_PAD,z);
}

export function worldBounds(bounds: RoamBounds): RoamBounds {
  const b=legacyWorldBounds(bounds);
  return {...b,minX:b.minX+WEST_PAD,maxX:b.maxX+WEST_PAD};
}

