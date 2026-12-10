import type { MapProp, MapTile } from './types';

export type SceneryForm = 'fan-tree'|'drift-tree'|'lantern-tree'|'willow'|'bonsai'|'spire'|'geode'|'terrace'|'arch'
  |'monolith'|'mushrooms'|'coral'|'shell'|'grass'|'flowers'|'lichen'|'totem'|'urns'|'racks'|'cairn'
  |'crystal'|'sun-dial'|'telescope'|'obelisk'|'satellite'|'vents';
type Palette = readonly [string,string,string,string];
type Theme = { forms: readonly SceneryForm[]; palette: Palette };

const themes: Record<string,Theme> = {
  'training-meadow': {forms:['fan-tree','flowers','lichen','cairn','racks'],palette:['#54413b','#608153','#a9ba65','#e7a786']},
  'havenbrook-town': {forms:['bonsai','lantern-tree','urns','racks','flowers'],palette:['#59392e','#8a6452','#bf866b','#efba87']},
  'east-wilds': {forms:['fan-tree','mushrooms','lichen','grass','arch','flowers'],palette:['#483a35','#496e43','#7b9756','#e3bf65']},
  'whispering-woods': {forms:['lantern-tree','monolith','mushrooms','totem','vents','lichen'],palette:['#30293e','#4d465f','#738b7e','#c6c869']},
  'frostpeak-mountains': {forms:['drift-tree','geode','cairn','terrace','spire','grass'],palette:['#374b66','#627d96','#9abed0','#d8e4de']},
  'glacier-ridge': {forms:['arch','crystal','drift-tree','geode','lichen','spire'],palette:['#344361','#657494','#8db8c6','#e2f5ee']},
  'obsidian-cinderlands': {forms:['spire','geode','vents','lichen','arch','monolith'],palette:['#302638','#5d4050','#a0604a','#f19a53']},
  'ignis-caldera': {forms:['spire','vents','terrace','geode','cairn'],palette:['#322331','#633d3c','#a85d44','#f5ac5f']},
  'aethermoor-ruins': {forms:['willow','monolith','arch','flowers','terrace','totem'],palette:['#494756','#778884','#b3b9a0','#e3d8a6']},
  'storm-sanctuary': {forms:['drift-tree','crystal','obelisk','sun-dial','cairn'],palette:['#46516e','#7885a2','#a7bbc2','#e5d39e']},
  'brineglass-reach': {forms:['coral','shell','geode','crystal','vents','arch'],palette:['#425867','#528780','#87b7a5','#f2c8ab']},
  'dusk-orrery': {forms:['sun-dial','telescope','obelisk','geode','satellite','terrace'],palette:['#343044','#56536d','#898399','#d8b578']},
  'reed-ferry': {forms:['willow','grass','flowers','racks','shell','urns'],palette:['#525148','#557c63','#83a178','#e3be9c']},
  'kingfisher-grove': {forms:['willow','fan-tree','mushrooms','grass','lichen','totem'],palette:['#364e41','#517954','#85a162','#e4bb68']},
  'cloudstep-tea': {forms:['bonsai','racks','terrace','flowers','urns','cairn'],palette:['#504c38','#65834f','#a8ab67','#e3c887']},
  'vermilion-kilns': {forms:['urns','racks','vents','terrace','spire','cairn'],palette:['#553634','#8c5240','#b97555','#dfae71']},
  'nine-bells': {forms:['bonsai','obelisk','totem','arch','cairn','urns'],palette:['#424951','#617872','#9c9c88','#dcc18a']},
  'xenon-expanse': {forms:['satellite','crystal','geode','coral','telescope','vents'],palette:['#302748','#554686','#7f64af','#82e5d3']},
  'hot-dog-kingdom': {forms:['fan-tree','urns','totem','lantern-tree','mushrooms','flowers'],palette:['#5a2e1f','#b5562b','#e0a148','#ffd23f']},
};

export function furnishRegions(tiles:MapTile[], props:MapProp[], zoneAt:(x:number,z:number)=>string, width:number): MapProp[] {
  const beds = new Map<string, MapTile[]>();
  const excluded = new Set(['cobble','cobble_mosaic','dirt','wood_bridge','cloud_step','stone_ledge','lava','water','brine_vent','star_inlay']);
  for (const tile of tiles) {
    if (tile.tx%3 !== 1 || tile.tz%3 !== 1 || !tile.walkable || excluded.has(tile.surface)) continue;
    const id = zoneAt(tile.tx+.5,tile.tz+.5);
    const bed = beds.get(id) ?? [];
    if (!beds.has(id)) beds.set(id,bed);
    bed.push(tile);
  }
  const newProps:MapProp[] = [];
  for (const [region, theme] of Object.entries(themes)) {
    const bed = beds.get(region) ?? [];
    let seed = [...region].reduce((value, c) => (value*31+c.charCodeAt(0))>>>0,123);
    const rand = () => (seed = (Math.imul(1664525,seed)+1013904223)>>>0) / 0x100000000;
    const compact = region === 'training-meadow' || region === 'havenbrook-town';
    const placed:MapProp[] = [];
    for (let attempt=0;placed.length<32 && attempt<2500 && bed.length;attempt++) {
      const tile=bed[Math.floor(rand()*bed.length)];
      const x=tile.tx+.5,z=tile.tz+.5;
      if (placed.some(p=>Math.hypot(p.x-x,p.z-z)<(compact?3:5))) continue;
      if (props.some(p => Math.abs(p.x-x)<p.halfWidth+1.7 && Math.abs(p.z-z)<p.halfDepth+1.7)) continue;
      const form = theme.forms[placed.length%theme.forms.length];
      const size = .7+rand()*.75;
      placed.push({
        id:'scenery-'+region+'-'+placed.length,kind:'regional_scenery',x,z,baseY:tile.height,
        halfWidth:.55*size,halfDepth:.55*size,height:2*size,rotationY:rand()*Math.PI*2,
        solid:false,standable:false,scenery:{form,palette:theme.palette,variant:Math.floor(rand()*4),size},
      });
    }
    newProps.push(...placed);
  }
  // Small concentrations are visible from a trail and leave open space between landmarks.
  // These props share the renderer's per-chunk geometry batch with the existing set.
  const depth=tiles.length/width;
  for(let cz=24;cz<depth-20;cz+=38)for(let cx=24;cx<width-20;cx+=42){
    const gx=cx+Math.floor(Math.sin(cx*17+cz)*12),gz=cz+Math.floor(Math.cos(cz*11+cx)*13);
    const center=tiles[gz*width+gx];
    if(!center.walkable||excluded.has(center.surface))continue;
    const region=zoneAt(gx+.5,gz+.5);
    if(['training-meadow','havenbrook-town','ignis-caldera','storm-sanctuary'].includes(region))continue;
    const theme=themes[region];
    if(!theme)continue;
    const close=props.filter(p=>Math.abs(p.x-gx)<p.halfWidth+12&&Math.abs(p.z-gz)<p.halfDepth+12);
    for(let i=0;i<6;i++){
      const a=i*Math.PI*2/6+Math.sin(cx+cz),radius=2+i*.6;
      const x=Math.floor(gx+Math.cos(a)*radius)+.5,z=Math.floor(gz+Math.sin(a)*radius)+.5;
      const tile=tiles[Math.floor(z)*width+Math.floor(x)];
      if(!tile.walkable||excluded.has(tile.surface)||Math.abs(tile.height-center.height)>1.5||
        close.some(p=>Math.abs(p.x-x)<p.halfWidth+1.35&&Math.abs(p.z-z)<p.halfDepth+1.35))continue;
      const size=.78+(i%3)*.26;
      const form=theme.forms[(cx+cz+i)%theme.forms.length];
      newProps.push({id:'thicket-'+cx+'-'+cz+'-'+i,kind:'regional_scenery',x,z,baseY:tile.height,
        halfWidth:.52*size,halfDepth:.52*size,height:2*size,rotationY:a,solid:false,standable:false,
        scenery:{form,palette:theme.palette,variant:i%4,size}});
    }
  }
  return newProps;
}

