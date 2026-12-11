import { localDialogue } from './regionalDialogue';
import { worldX, worldZ } from './worldLayout';
import { BUILDING_KINDS, getTileAt, getZoneInfoAt, isPositionBlocked } from './map';
import { FOUNDRY_SHOP_ITEMS } from '../data/gearExpansion';
import { placeHouse } from './placeHouses';
import type { FieldJournal } from './fieldJournal';
import type { GameMap, MapProp, MobKind, NpcDef, RoamBounds, SurfaceType, Vec3, ZoneInfo } from './types';

type Furnishing = 'bed' | 'table' | 'rack' | 'hearth' | 'shelf' | 'anvil' | 'pillar' | 'altar' | 'wall' | 'stair';
export interface Fixture {
  type: Furnishing;
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface House {
  id: string;
  name: string;
  townName: string;
  x: number;
  z: number;
  doorY?: number;
  frontage: number;
  width: number;
  depth: number;
  floor: SurfaceType;
  fixtures: Fixture[];
  note: string;
  interiorNpc?: NpcDef;
  residents?: NpcDef[];
  door?: Vec3;
  facade?: Vec3;
  /** Hand-built interiors drawn by src/render/placeInteriors.ts instead of the generic cottage room. */
  style?: 'ice_shrine' | 'cobble_tower';
  /** A room that hosts a one-time fight. Only rooms with an encounter ever step mobs. */
  encounter?: RoomEncounter;
}

/**
 * A resident who turns into a boss when spoken to. Winning saves `boss` in journal.clearedEncounters,
 * after which the resident's freed form stands in the room for good. Leaving mid-fight resets it.
 */
export interface RoomEncounter {
  boss: MobKind;
  triggerNpcId: string;
  freedNpcId: string;
  /** Room coordinates. */
  spawn: { x: number; z: number };
  arena: RoamBounds;
  /** Seconds between the plea and the transformation (the sim is paused while the dialogue is open). */
  wakeDelay: number;
  wakeText: string;
  winText: string;
}

const fixture = (type: Furnishing, x: number, z: number, w: number, d: number): Fixture => ({ type, x, z, w, d });

export const houses: House[] = [
  // --- HAVENBROOK TOWN (4 enterable buildings!) ---
  {
    id: 'willow-inn',
    name: 'Willow Lantern Inn',
    townName: 'Havenbrook Town',
    x: 184.5,
    z: 148.0,
    frontage: 1.75,
    width: 15,
    depth: 12,
    floor: 'wood_deck',
    fixtures: [
      fixture('bed', 3, 3, 1.35, 1.05),
      fixture('bed', 3, 6.5, 1.35, 1.05),
      fixture('table', 10, 6, 1.2, 0.6),
      fixture('hearth', 11, 2.6, 1.25, 0.65),
    ],
    note: 'The innkeeper sets out tea. HP and MP restored.',
  },
  {
    id: 'copper-forge',
    name: 'Copper Swallow Forge',
    townName: 'Havenbrook Town',
    x: 192.5,
    z: 132.5,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'kiln_clay',
    fixtures: [
      fixture('hearth', 3, 2.6, 1.4, 1),
      fixture('rack', 9.5, 2.5, 1.45, 0.55),
      fixture('anvil', 4.5, 5.5, 0.9, 0.55),
      fixture('table', 9.5, 6.2, 0.95, 0.7),
    ],
    note: 'Havenbrook Master Forge — exclusive Citadel armor forged to order.',
    interiorNpc: {
      id: 'npc_havenbrook_forge_master',
      name: 'Master Smith Orin',
      title: 'Havenbrook Exclusive Armory',
      role: 'blacksmith',
      facing: 'front',
      x: 7.5,
      z: 4.5,
      baseY: 0,
      shirtColor: '#7a4424',
      accentColor: '#f5c451',
      greeting: 'Welcome inside Havenbrook Forge! Browse armor exclusive to Havenbrook Town!',
      lines: ['Every town blacksmith carries exclusive regional armor you cannot buy elsewhere.'],
      shopItemIds: [
        'hb_citadel_plate', 'hb_spire_vestment', 'hb_ward_tunic',
        'iron_helm', 'arcane_hood', 'ranger_cowl',
        'warrior_boots', 'mage_slippers', 'leather_boots',
        'weapon_scroll_70',
      ],
    },
  },
  {
    id: 'havenbrook-apothecary',
    name: 'Emerald Leaf Apothecary',
    townName: 'Havenbrook Town',
    x: 248.0,
    z: 147.5,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'wood_deck',
    fixtures: [
      fixture('shelf', 2.8, 3.0, 0.7, 1.6),
      fixture('shelf', 10.2, 3.0, 0.7, 1.6),
      fixture('table', 6.5, 3.6, 1.8, 0.65),
    ],
    note: 'Warm herbs and glowing elixirs line every shelf.',
    interiorNpc: {
      id: 'npc_havenbrook_merchant',
      name: 'Apothecary Mira',
      title: 'Potions & Use Items',
      role: 'alchemist',
      facing: 'front',
      x: 6.5,
      z: 5.0,
      baseY: 0,
      shirtColor: '#2d6a4f',
      accentColor: '#74c69d',
      greeting: 'Step right in! I specialize in mid-tier Crimson/Sapphire potions and 2x EXP Coupons.',
      lines: ['Every town merchant in SigmaStory carries unique specialty goods!'],
      shopItemIds: ['hp_pot_m', 'mp_pot_m', 'ginger_ale', 'exp_coupon_2x'],
    },
  },
  {
    id: 'paper-hall',
    name: 'Hall of Paper Seals',
    townName: 'Havenbrook Town',
    x: 218.5,
    z: 128.5,
    frontage: 1.9,
    width: 17,
    depth: 13,
    floor: 'town_plaza',
    fixtures: [
      fixture('shelf', 3, 3.3, 0.7, 1.8),
      fixture('shelf', 13, 3.3, 0.7, 1.8),
      fixture('shelf', 3, 8, 0.7, 1.5),
      fixture('table', 8.5, 4, 1.9, 0.75),
    ],
    note: 'A rubbing of the monastery bells shows three ripples. Read the gaps before the second peal.',
  },

  // --- REED LANTERN FERRY TOWN (Southern Silk Road — Merchant + Exclusive Blacksmith!) ---
  {
    id: 'reed-apothecary',
    name: 'Lantern Pier Apothecary',
    townName: 'Reed Lantern Ferry',
    x: 62.0,
    z: 311.5,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'wood_deck',
    fixtures: [
      fixture('shelf', 2.8, 3.0, 0.7, 1.6),
      fixture('shelf', 10.2, 3.0, 0.7, 1.6),
      fixture('table', 6.5, 3.6, 1.8, 0.65),
    ],
    note: 'River mist and ginger tonics perfume the pier shop.',
    interiorNpc: {
      id: 'npc_reed_merchant',
      name: 'Herbalist Lin',
      title: 'Ferry Potions & Supplies',
      role: 'alchemist',
      facing: 'front',
      x: 6.5,
      z: 5.0,
      baseY: 0,
      shirtColor: '#2b6cb0',
      accentColor: '#90cdf4',
      greeting: 'Welcome to Reed Lantern Ferry! Take Ruby & Arcane Grand Potions before heading down the Silk Road.',
      lines: ['Monsters hit hard beyond the river — carry plenty of Grand Potions!'],
      shopItemIds: ['hp_pot_l', 'mp_pot_l'],
    },
  },
  {
    id: 'reed-smithy',
    name: 'Reed Ferry Armory',
    townName: 'Reed Lantern Ferry',
    x: 34.0,
    z: 312.5,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'kiln_clay',
    fixtures: [
      fixture('hearth', 3, 2.6, 1.4, 1),
      fixture('anvil', 4.8, 5.6, 0.9, 0.55),
      fixture('rack', 9.8, 3.0, 1.3, 0.55),
    ],
    note: 'Lacquered river armor hammered over charcoal.',
    interiorNpc: {
      id: 'npc_reed_smith',
      name: 'Armorer Shen',
      title: 'Reed Ferry Exclusive Armory',
      role: 'blacksmith',
      facing: 'front',
      x: 7.5,
      z: 4.5,
      baseY: 0,
      shirtColor: '#8c3b2b',
      accentColor: '#f6ad55',
      greeting: 'Looking for Silk Road protection? My lacquered river armors are exclusive to Reed Ferry!',
      lines: ['Each set is tailored to Warrior, Mage, or Archer.'],
      shopItemIds: [
        'reed_lacquer_armor', 'reed_river_robe', 'reed_bamboo_coat',
        'steel_cuirass', 'cobalt_robe', 'studded_jerkin',
        'weapon_scroll_60',
      ],
    },
  },

  // --- BRINEGLASS REACH TOWN OUTPOST (Region 4 Lv.40–50 — Merchant + Exclusive Blacksmith!) ---
  {
    id: 'brine-apothecary',
    name: 'Saltmist Apothecary',
    townName: 'Brineglass Reach',
    x: 126.0,
    z: 36.0,
    doorY: 7.65,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'saltstone',
    fixtures: [
      fixture('shelf', 2.8, 3.0, 0.7, 1.6),
      fixture('shelf', 10.2, 3.0, 0.7, 1.6),
      fixture('table', 6.5, 3.6, 1.8, 0.65),
    ],
    note: 'Sea-salt vials and pearl elixirs shimmer softly.',
    interiorNpc: {
      id: 'npc_brine_merchant',
      name: 'Brewer Nori',
      title: 'Brineglass Potions & Elixirs',
      role: 'alchemist',
      facing: 'front',
      x: 6.5,
      z: 5.0,
      baseY: 0,
      shirtColor: '#246966',
      accentColor: '#54efd8',
      greeting: 'The salt terraces drain even veterans. Stock up on Golden Grand Elixirs inside!',
      lines: ['Tide Crabs and the Pearl Regent deal crushing blows — stay topped up.'],
      shopItemIds: ['golden_elixir', 'living_water_phial'],
    },
  },
  {
    id: 'brine-smithy',
    name: 'Shellcrest Forge',
    townName: 'Brineglass Reach',
    x: 126.0,
    z: 54.0,
    doorY: 7.65,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'saltstone',
    fixtures: [
      fixture('hearth', 3, 2.6, 1.4, 1),
      fixture('anvil', 4.8, 5.6, 0.9, 0.55),
      fixture('rack', 9.8, 3.0, 1.3, 0.55),
    ],
    note: 'Pearlescent shell-plate tempered in sea brine.',
    interiorNpc: {
      id: 'npc_brine_smith',
      name: 'Forgemaster Coral',
      title: 'Brineglass Exclusive Armory',
      role: 'blacksmith',
      facing: 'front',
      x: 7.5,
      z: 4.5,
      baseY: 0,
      shirtColor: '#2c5282',
      accentColor: '#ffb7ab',
      greeting: 'Only here in Brineglass Reach can you buy Shellcrest regional armor!',
      lines: ['Built to survive the Pearl Regent’s tide waves.'],
      shopItemIds: [
        'brine_shell_plate', 'brine_nacre_robe', 'brine_coral_brigandine',
        'snowshoes', 'iron_greaves', 'snow_striders', 'arcane_treads',
      ],
    },
  },

  // --- DUSK ORRERY TOWN OUTPOST (Region 4 Lv.50–60 — Merchant + Exclusive Blacksmith!) ---
  {
    id: 'orrery-apothecary',
    name: 'Starlight Elixir House',
    townName: 'Dusk Orrery',
    x: 378.0,
    z: 34.0,
    doorY: 7.65,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'dusk_slate',
    fixtures: [
      fixture('shelf', 2.8, 3.0, 0.7, 1.6),
      fixture('shelf', 10.2, 3.0, 0.7, 1.6),
      fixture('table', 6.5, 3.6, 1.8, 0.65),
    ],
    note: 'Celestial tonics brewed under the brass pendulum.',
    interiorNpc: {
      id: 'npc_orrery_merchant',
      name: 'Alchemist Vesper',
      title: 'Orrery Potions & Elixirs',
      role: 'alchemist',
      facing: 'front',
      x: 6.5,
      z: 5.0,
      baseY: 0,
      shirtColor: '#443765',
      accentColor: '#ffc86d',
      greeting: 'Restock Power Elixirs and starlight scrolls before challenging the Last Astronomer!',
      lines: ['Hover any item in your bag to compare before-and-after stats.'],
      shopItemIds: ['power_elixir', 'weapon_scroll_30'],
    },
  },
  {
    id: 'orrery-smithy',
    name: 'Clockwork Foundry',
    townName: 'Dusk Orrery',
    x: 384.0,
    z: 54.0,
    doorY: 7.65,
    frontage: 1.55,
    width: 13,
    depth: 11,
    floor: 'dusk_slate',
    fixtures: [
      fixture('hearth', 3, 2.6, 1.4, 1),
      fixture('anvil', 4.8, 5.6, 0.9, 0.55),
      fixture('rack', 9.8, 3.0, 1.3, 0.55),
    ],
    note: 'Precision brass-plated astral armor.',
    interiorNpc: {
      id: 'npc_orrery_smith',
      name: 'Smith Chronos',
      title: 'Dusk Orrery Exclusive Armory',
      role: 'blacksmith',
      facing: 'front',
      x: 7.5,
      z: 4.5,
      baseY: 0,
      shirtColor: '#553c9a',
      accentColor: '#f5c451',
      greeting: 'Clockwork Foundry crafts armor exclusive to Dusk Orrery — built for Lv.50+ legends, and our Lv.66 Foundry line for heroes headed south!',
      lines: ['Once you master Dusk Orrery, seek the Lv.70+ Xenon Expanse alien rift far to the south!'],
      shopItemIds: [
        'orrery_brass_aegis', 'orrery_star_mantle', 'orrery_eclipse_coat',
        ...FOUNDRY_SHOP_ITEMS,
        'ember_archrobe', 'cinder_mask', 'pink_cape',
      ],
    },
  },
];

export const ALL_INTERIOR_NPCS: NpcDef[] = houses
  .map((h) => h.interiorNpc)
  .filter((n): n is NpcDef => Boolean(n));

export function outsideDoor(h: House): Vec3 {
  const z = h.z + h.frontage + 1;
  return h.door ?? {x:worldX(h.x,h.z),y:h.doorY ?? 0.16,z:worldZ(z)};
}

export const insideDoor = (h: House): Vec3 => ({
  x: h.width / 2,
  y: 0,
  z: h.depth - 2,
});

/** `settled`: the room's encounter was won, so it is an ordinary safe interior again. */
export const roomZone = (h: House, settled = false): ZoneInfo => {
  const wild = Boolean(h.encounter) && !settled;
  return {
    id: h.id,
    name: h.name,
    region: h.townName,
    subtitle: wild ? 'Something stirs beneath the ice' : h.interiorNpc ? `${h.interiorNpc.title} · Safe Interior` : 'Safe Interior',
    bgmTheme: wild ? 'snow' : 'town',
    safeZone: !wild,
  };
};

/** Residents standing in the room right now: an encounter swaps its trigger for the freed form once won. */
export function presentResidents(h: House, journal: Pick<FieldJournal, 'clearedEncounters'>, fighting = false): NpcDef[] {
  const all = houseResidents(h);
  const e = h.encounter;
  if (!e) return all;
  const won = journal.clearedEncounters.includes(e.boss);
  return all.filter(n => n.id === e.triggerNpcId ? !won && !fighting : n.id === e.freedNpcId ? won : true);
}

export function buildRoom(h: House, world: GameMap): GameMap {
  const tiles = Array.from({ length: h.width * h.depth }, (_, i) => {
    const tx = i % h.width;
    const tz = Math.floor(i / h.width);
    const walkable = tx > 0 && tz > 0 && tx < h.width - 1 && tz < h.depth - 1;
    return {
      tx,
      tz,
      height: walkable ? 0 : -10,
      walkable,
      surface: walkable ? h.floor : ('sky_void' as SurfaceType),
    };
  });
  const props: MapProp[] = h.fixtures.map((f, i) => ({
    id: h.id + i,
    kind: 'crate',
    x: f.x,
    z: f.z,
    baseY: 0,
    height: 2,
    halfWidth: f.w,
    halfDepth: f.d,
    solid: true,
    standable: false,
  }));
  return {
    ...world,
    id: h.id,
    name: h.name,
    subtitle: h.townName,
    width: h.width,
    depth: h.depth,
    tiles,
    props,
    npcs: houseResidents(h),
    houses: [],
    settlements: [],
    ponds: [],
    fastTravelPoints: [],
    spawn: insideDoor(h),
    townSpawn: world.townSpawn,
  };
}

export function roomAction(
  h: House,
  x: number,
  z: number,
  residents: readonly NpcDef[] = houseResidents(h),
): { label: string; anchor: Vec3; kind: 'exit' | 'npc' | 'fixture'; npc?: NpcDef } | null {
  const exit = insideDoor(h);
  if (Math.hypot(x - exit.x, z - exit.z) < 1.85) {
    return { label: `Return to ${h.townName}`, anchor: { x: exit.x, y: 1.2, z: exit.z }, kind: 'exit' };
  }
  let nearest: NpcDef | undefined;
  let range = 2.4;
  for (const npc of residents) {
    const distance = Math.hypot(x-npc.x,z-npc.z);
    if (distance < range) { range=distance; nearest=npc; }
  }
  if (nearest) return {
    label: nearest.interactionLabel ?? (nearest.shopItemIds ? 'Shop: ' : 'Talk: ') + nearest.name,
    anchor:{x:nearest.x,y:1.85,z:nearest.z},kind:'npc',npc:nearest,
  };
  const f = h.fixtures.find(
    (fx) =>
      fx.type === (h.id === 'willow-inn' ? 'bed' : h.id === 'paper-hall' ? 'table' : 'anvil') &&
      !h.interiorNpc &&
      Math.hypot(Math.max(0, Math.abs(x - fx.x) - fx.w), Math.max(0, Math.abs(z - fx.z) - fx.d)) < 1.2,
  );
  if (!f) return null;
  const label = h.id === 'willow-inn' ? 'Rest at the inn' : 'Read the bell rubbing';
  return { label, anchor: { x: f.x, y: 1.35, z: f.z }, kind: 'fixture' };
}
export function houseResidents(h:House):NpcDef[] {
  return h.interiorNpc ? [h.interiorNpc,...(h.residents??[])] : h.residents??[];
}

const HOUSE_NAMES = {
  human:['Lin','Mei','Ren'], elder:['Grandmother Fen','Grandfather Tao'],
  golem:['Basalt','Slate','Pebble'], skeleton:['Marrow','Ivory','Rattle'],
  goblin:['Brikka','Tuck','Pip'], alien:['Vexa','Orix','Nim'],
} as const;

const HOUSE_TALK = {
  human:['There is soup on the hearth. Sit and warm yourself.','We mend the lanterns along the road.','I planted those flowers by the door!'],
  elder:['Rest a while. The road can wait.','I remember when that trail was only a deer path.'],
  golem:['I fitted these stones myself. A good wall should breathe.','The whole family gathers when the kiln cools.','I collect the tiny stones everyone walks past.'],
  skeleton:['We keep the lamps lit so travelers know they can knock.','The floorboards creak louder than my knees.','I’m learning how to count my ribs.'],
  goblin:['Take a seat. We baked enough for the whole grove.','The good mushrooms grow under the crooked trees.','I keep my best buttons in a jar!'],
  alien:['The castle lights pulse when the wind picks up.','This house is insulated with old starship hull.','I’m building a rover from festival lights.'],
} as const;

export function catalogHouses(map:GameMap):House[] {
  const buildings = map.props.filter(p=>BUILDING_KINDS.has(p.kind));
  const assigned = new Set<string>();
  const originals = houses.map(h=>{
    const x=worldX(h.x,h.z),z=worldZ(h.z);
    const prop=buildings.filter(p=>!assigned.has(p.id)&&Math.hypot(p.x-x,p.z-z)<2.1)
      .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
    if(!prop)return h;
    assigned.add(prop.id);
    if(h.interiorNpc){
      const npc={...h.interiorNpc,dialogueZone:getZoneInfoAt(prop.x,prop.z).id};
      localDialogue(npc,npc.dialogueZone,assigned.size,0);
      return {...h,interiorNpc:npc,...doorFor(prop,map)};
    }
    return {...h,...doorFor(prop,map)};
  });
  const generated:House[]=[];
  // Landmark places (ice shrine, cinder tower) bring their own rooms and stay out of the occupancy quota.
  const places:House[]=[];
  for(const prop of buildings){
    if(assigned.has(prop.id))continue;
    const place=placeHouse(prop);
    if(place){places.push({...place,...doorFor(prop,map)});continue;}
    if(prop.id==='hollowvale-cult-basement-house'){
      // SECRET HOLLOWVALE CULT BASEMENT — Holding the 8 villagers tricked & cursed into Hollow Goblins!
      const captiveNames = [
        'Captive Mara (1/8)', 'Captive Rowan (2/8)', 'Captive Clara (3/8)', 'Captive Gideon (4/8)',
        'Captive Tessa (5/8)', 'Captive Orson (6/8)', 'Captive Sylvie (7/8)', 'Captive Bram (8/8)',
      ];
      const captives: NpcDef[] = captiveNames.map((cname, ci) => ({
        id: ci === 0 ? 'npc_cult_hostage_leader' : `npc_cult_hostage_${ci + 1}`,
        name: cname,
        title: ci === 0 ? 'Cursed Villager · Hostage Spokesperson' : 'Trapped Cursed Villager',
        role: 'friendly_goblin',
        dialogueZone: getZoneInfoAt(prop.x, prop.z).id,
        facing: ci % 2 === 0 ? 'right' : 'left',
        x: 3.2 + (ci % 4) * 3.8,
        z: ci < 4 ? 3.4 : 7.6,
        baseY: 0,
        shirtColor: '#4a2e5c',
        accentColor: '#c77dff',
        greeting: ci === 0
          ? 'Please... help us! Malakor promised us "True Sigma" power, then locked all 8 of us down here and cursed us into goblins!'
          : 'Don’t attack! We’re Hollowvale villagers! Only the True Sigma Trace Essence can undo this counterfeit curse!',
        lines: ci === 0
          ? [
              'Speak with Brother Thomas outside in Hollowvale — he knows where to find the True Sigma Trace Essence!',
              'Bring the True Sigma Trace Essence back here to purify and rescue all 8 of us!',
            ]
          : ['*Rattles iron bars nervously...* Please bring the True Sigma Trace Essence!'],
      }));
      generated.push({
        id: 'cult-basement',
        name: 'Hollowvale Cult Basement (8 Captives)',
        townName: 'Hollowvale Hamlet',
        x: prop.x,
        z: prop.z,
        frontage: prop.halfDepth,
        width: 18,
        depth: 14,
        floor: 'stone_ruin',
        note: 'Cold stone cells holding 8 cursed Hollowvale villagers.',
        fixtures: [
          fixture('rack', 2.2, 2.0, 0.9, 0.55),
          fixture('rack', 15.8, 2.0, 0.9, 0.55),
          fixture('table', 9.0, 5.4, 1.5, 0.7),
        ],
        interiorNpc: captives[0],
        residents: captives.slice(1),
        ...doorFor(prop, map),
      });
      continue;
    }
    const zone=getZoneInfoAt(prop.x,prop.z);
    const castle=prop.kind==='xenon_castle'||prop.kind==='ruined_castle';
    const alien=prop.kind.startsWith('xenon_');
    const stone=prop.kind.startsWith('ruined_')||castle;
    const width=castle?21:13,depth=castle?17:11;
    const id='interior-'+prop.id;
    const kind=map.settlements.find(s=>s.id===prop.settlementId)?.household
      ?? (zone.id==='xenon-expanse'?'alien':zone.id==='whispering-woods'?'skeleton':zone.id==='east-wilds'?'goblin':
        zone.id==='obsidian-cinderlands'?'golem':(['human','elder','human','golem','skeleton','goblin'] as const)[generated.length%6]);
    const form=prop.architecture?.form??'gable';
    const styleName={gable:'Cottage',shed:'Workshop',hut:'Hut',tiered:'Terrace House',hall:'Hall',pod:'Habitat Pod',spire:'Tower'}[form];
    const frost=zone.id==='frostpeak-mountains'||zone.id==='glacier-ridge';
    const name=castle?(alien?'Aurora Crown Castle':'Old Keep'):alien?'Xenon '+styleName:frost?'Frost '+styleName:
      stone?'Stone '+styleName:prop.kind==='town_inn'?'Roadside Inn':styleName;
    const residents=HOUSE_NAMES[kind].map((member,i):NpcDef=>({
      id:id+'-resident-'+i,name:member,title:kind==='elder'?'Elder':kind==='alien'?'Xenon resident':i===2?'Young resident':'Resident',
      role:'resident',resident:kind,child:i===2,x:3+i*3,z:5.6+(i%2)*1.2,baseY:0,facing:i===0?'right':i===2?'left':'front',
      greeting:HOUSE_TALK[kind][i],lines:[],shirtColor:['#456e73','#9b5253','#866b4d'][i],
      accentColor:kind==='alien'?'#98d7d3':'#e1b768',
    }));
    const fixtures=[fixture('bed',3.2,2.8,1.25,.9),fixture('hearth',width-2.6,2.5,.95,.65),
      fixture('table',width/2,3.2,.9,.62),fixture('shelf',width-1.9,6,.45,.85)];
    if(castle)fixtures.push(fixture('table',width/2,8.8,2.4,1.05),fixture('rack',17,4,.9,.6));
    else if(generated.length%3===0)fixtures.push(fixture('bed',2.8,8.0,.98,.71));
    residents.forEach((npc,i)=>{npc.dialogueZone=zone.id;localDialogue(npc,zone.id,generated.length+48,i);});
    generated.push({id,name,townName:zone.name,x:prop.x,z:prop.z,frontage:prop.halfDepth,width,depth,
      floor:alien?'alien_turf':prop.baseY>7?'saltstone':stone?'town_plaza':'wood_deck',
      note:'',fixtures,residents,...doorFor(prop,map)});
  }
  const vendors=originals.filter(h=>h.interiorNpc).length;
  const occupied=Math.round((originals.length+generated.length)*.75)-vendors;
  // Ruins in abandoned villages stay empty; the remaining homes share the occupancy target.
  const deserted=(h:House)=>/^interior-(abandoned-|stale-bun-hollow-)/.test(h.id);
  for(const h of generated)if(deserted(h)){h.residents=[];h.note='Dust, cold ashes and a door that no longer shuts.';}
  const lived=generated.filter(h=>!deserted(h));
  for(const [i,h] of lived.entries()){
    if(h.id==='cult-basement')continue;
    if(Math.floor((i+1)*occupied/lived.length)===Math.floor(i*occupied/lived.length))h.residents=[];
  }
  return [...originals,...generated,...places];
}

function doorFor(prop:MapProp,map:GameMap):Pick<House,'door'|'facade'> {
  const theta=prop.rotationY??0;
  const check = (a:number, distance:number, slide:number) => {
    const nx=Math.sin(a),nz=Math.cos(a);
    const x=prop.x+nx*distance+nz*slide,z=prop.z+nz*distance-nx*slide;
    const tile=getTileAt(map,Math.floor(x),Math.floor(z));
    if (!tile?.walkable || Math.abs(tile.height-prop.baseY)>1.45 || isPositionBlocked(map,x,z,tile.height,.35))return;
    return {door:{x,y:tile.height,z},
      facade:{x:prop.x+nx*(distance-.72)+nz*slide,y:tile.height+1.27,z:prop.z+nz*(distance-.72)-nx*slide}};
  };
  for(const [a,width] of [[theta,prop.halfDepth],[theta+Math.PI/2,prop.halfWidth],
    [theta-Math.PI/2,prop.halfWidth],[theta+Math.PI,prop.halfDepth]]) {
    for(const step of [1.08,1.55,2.05,2.7,3.3]) for(const slide of [0,.85,-.85,1.65,-1.65]) {
      const result=check(a,width+step,slide);
      if(result)return result;
    }
  }
  for(let d=4;d<=14;d++)for(let i=0;i<16;i++){
    const result=check(theta+i*Math.PI/8,d,0);
    if(result)return result;
  }
  const door={x:prop.x+Math.sin(theta)*(prop.halfDepth+1.2),y:prop.baseY,z:prop.z+Math.cos(theta)*(prop.halfDepth+1.2)};
  return {door,facade:{...door,y:door.y+1.27}};
}


