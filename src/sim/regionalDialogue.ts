import type { NpcDef, ResidentKind } from './types';

const local:Record<string,readonly [string,string,string]> = {
  'training-meadow':['The practice dummies are free any hour.','Slimes show up where the grass has worn thin.','Rain runs off the flagstones and into the flowerbeds.'],
  'havenbrook-town':['The lanterns are lit from the bottom of the hill up.','The forge stocks gear before the Cinderlands caravans set out.','Our shopfronts stay open through a shower.'],
  'frostpeak-mountains':['We bank snow against the walls to hold the heat.','A snow goblin usually gives itself away by knocking ice off the rocks.','Frost clings to the shady steps long after sunrise.'],
  'glacier-ridge':['Listen for ice cracking before crossing the upper ledges.','Frost wolves circle before they rush. Watch the one on the flank.','The ridge catches the wind from the north.'],
  'east-wilds':['The footpath between the old stones dries first.','Goblins and mushrooms share the glade. If you see spores, give them room.','Rain brings out the mushrooms faster than a market bell.'],
  'whispering-woods':['We hang a light on the porch for anyone who loses the path.','Bats are easy to miss when the skeletons draw your eye.','The trees keep dripping after the sky clears.'],
  'obsidian-cinderlands':['The black rock holds heat after dark.','Give the magma golems room when they plant their feet.','We hang pottery outside to cool at night.'],
  'ignis-caldera':['The old mosaic marks the safe approach to the arena.','When Ignis Rex gathers fire, move early.','Ash settles on the low wall first when the wind eases.'],
  'aethermoor-ruins':['The cloud-stone steps still hold through the broken quarter.','Cloud zombies haunt the old avenues. The slimes hang just above them.','Mist hides the ends of the terraces.'],
  'storm-sanctuary':['Use the paved crossing when the wind picks up.','Stratus Colossus is easiest to read from the side of the courtyard.','The storm lights the whole island for a heartbeat.'],
  'brineglass-reach':['The salt lamps mark the narrow crossings.','Watch for a Reef Lancer winding up; it strikes straight down the bridge.','Brine dries white on everything we leave outside.'],
  'dusk-orrery':['The brass rails mark the routes between the galleries.','Dial Wisps aim before firing. Move as the light gathers.','After sunset you can see the star inlays from the bridge.'],
  'reed-ferry':['We tie off the ferries before the river turns.','A reed heron will jab before it takes off.','Even light rain turns the river cloudy.'],
  'kingfisher-grove':['The bamboo creaks before a gust reaches the courtyard.','Martens dart across the open trail between the thickets.','Rain sounds different under bamboo.'],
  'cloudstep-tea':['Step between the terrace walls to keep out of the tea rows.','Tea hares bolt uphill when they hear boots on the path.','The best leaves are picked after a shower.'],
  'vermilion-kilns':['The clay sheds are cool until the morning firing.','Cinder geckos hide among the warm jars. Look for their tails.','Kilnmaster Su leaves one lane open when the firing starts.'],
  'nine-bells':['We keep the paths clear so the bells can be heard across the slope.','Bell cranes startle easily; give them a wide berth.','The Keeper draws strength from the pillars. Break them before you settle in for a long fight.'],
  'xenon-expanse':['The teal lamps mark stairways out of the crater floors.','Space reindeer charge in the open. Keep a ridge between you and their horns.','We trade battery cells for shelter when the rock starts humming.'],
};

const jobs:Record<ResidentKind,readonly string[]> = {
  human:['I mend the window lattices','I keep the household market list','I race paper boats after my chores'],
  elder:['I still remember the first houses here','I tend the hearth when the rest of the street sleeps'],
  golem:['I sort the foundation stones by sound','I rebuild the walls after the earth moves','I am learning which rocks belong in a garden'],
  skeleton:['I make lamps for the road','I weave new rugs from old sailcloth','I’m learning to play the little bone flute'],
  goblin:['I bake seed rolls for the walk home','I know which mushrooms to put in the stew','I keep my best buttons in a jar'],
  alien:['I align the roof antenna by ear','I run salvage parts between the habitats','I build tiny rovers from spare lighting cells'],
};

const householdParts=['Ash','Reed','Jade','Slate','Alder','Cedar','Wren','Moss','Wind','Amber','Cloud','Glass','Moon','Pine','Flint','Silt'];
const householdEnds=['brook','fen','vale','wick','hollow','mere','crest','bank','run','root','reach','step','court','gate','song','forge'];

export function localDialogue(npc:NpcDef,zoneId:string,house:number,member:number):void {
  const zone=local[zoneId]??local['training-meadow'];
  if(npc.resident){
    const family=householdParts[house%16]+householdEnds[Math.floor(house/16)%16];
    const job=jobs[npc.resident][member%jobs[npc.resident].length];
    npc.name+=' '+family;
    npc.greeting='I’m '+npc.name+'. '+job+' around here.';
    npc.lines=[zone[(house+member)%3],zone[(house+member+1)%3]];
  }else {
    const note=zone[house%3];
    if(!npc.lines.includes(note))npc.lines=[...npc.lines,note];
  }
}

export function weatherDialogue(zoneId:string,isRaining:boolean,minute:number):string | undefined {
  if(isRaining) return local[zoneId]?.[2];
  if(minute<360||minute>=1320)return zoneId==='xenon-expanse'
    ?'After dark, follow the teal lights to the terraces.'
    : zoneId==='whispering-woods'?'Keep the porch lights in sight after dark.':undefined;
}

