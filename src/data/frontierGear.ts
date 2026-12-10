import type { EquippedGear, EquipSlot, GearSetId, ItemDef, ItemStats, MobKind, PlayerClass } from '../sim/types';

interface GearSet {
  id: GearSetId;
  name: string;
  classReq: PlayerClass;
  twoPiece: ItemStats;
  fourPiece: string;
  pieces: Record<EquipSlot, [name: string, stats: ItemStats]>;
}

export const FRONTIER_SETS: GearSet[] = [
  {
    id: 'breakwater', name: 'Breakwater', classReq: 'Warrior', twoPiece: { maxHp: 80, def: 5 },
    fourPiece: 'Planted Feet · Take 18% less damage while grounded.',
    pieces: {
      boots: ['Ballast Sabatons', { def: 8, maxHp: 36, moveSpeed: 0.55 }],
      armor: ['Breaker Shell', { def: 17, maxHp: 85 }],
      helmet: ['Diving Bell', { def: 9, maxHp: 48, atk: 4 }],
      accessory: ['Keelstone', { atk: 15, def: 6, maxHp: 28 }],
      weapon: ['Regent’s Anchor', { atk: 63, def: 8, maxHp: 54 }],
    },
  },
  {
    id: 'sounding', name: 'Sounding Line', classReq: 'Mage', twoPiece: { maxMp: 80, atk: 7 },
    fourPiece: 'Backwash · Frost Blink restores 6% of maximum MP after casting.',
    pieces: {
      boots: ['Sounder’s Waders', { moveSpeed: 0.75, def: 5, maxMp: 44 }],
      armor: ['Deepwater Mantle', { def: 11, maxHp: 45, maxMp: 80 }],
      helmet: ['Shellphone Coif', { atk: 8, def: 6, maxMp: 45 }],
      accessory: ['Tuning Pearl', { atk: 15, maxMp: 60, critChance: 0.07 }],
      weapon: ['Nacre Crozier', { atk: 66, maxMp: 80, critChance: 0.08 }],
    },
  },
  {
    id: 'foamrunner', name: 'Foamrunner', classReq: 'Archer', twoPiece: { moveSpeed: 0.6, atk: 6 },
    fourPiece: 'Skipping Stone · A double jump takes one second off Blazing Volley’s cooldown.',
    pieces: {
      boots: ['Skimmer Soles', { moveSpeed: 1.15, def: 5, maxHp: 22 }],
      armor: ['Surfskin Jack', { def: 12, maxHp: 58, critChance: 0.06 }],
      helmet: ['Gullwing Hood', { def: 7, atk: 6, critChance: 0.06 }],
      accessory: ['Reelwright’s Loop', { atk: 14, maxMp: 28, moveSpeed: 0.4 }],
      weapon: ['Mother-of-Pearl Recurve', { atk: 61, critChance: 0.16, moveSpeed: 0.55 }],
    },
  },
  {
    id: 'meridian', name: 'Meridian Guard', classReq: 'Warrior', twoPiece: { atk: 17, maxHp: 45 },
    fourPiece: 'Reveille · War Cry takes two seconds off Flaming Slash and Vanguard Charge.',
    pieces: {
      boots: ['Escapement Greaves', { def: 9, atk: 6, moveSpeed: 0.65 }],
      armor: ['Split-Dial Cuirass', { def: 22, maxHp: 95, atk: 5 }],
      helmet: ['Noonday Visor', { def: 12, atk: 10, maxHp: 38 }],
      accessory: ['Dead-Centre Pin', { atk: 23, critChance: 0.07, def: 4 }],
      weapon: ['Terminator Blade', { atk: 83, critChance: 0.12, maxHp: 60 }],
    },
  },
  {
    id: 'parallax', name: 'Parallax', classReq: 'Mage', twoPiece: { maxMp: 105, critChance: 0.05 },
    fourPiece: 'Full Aperture · Deal 14% more skill damage when casting at or above 75% MP.',
    pieces: {
      boots: ['Surveyor’s Softshoes', { moveSpeed: 0.9, def: 6, maxMp: 58 }],
      armor: ['Planetary Atlas Robe', { def: 14, atk: 9, maxMp: 90 }],
      helmet: ['Double-Lens Halo', { def: 7, atk: 14, maxMp: 62 }],
      accessory: ['Transit Lens', { atk: 19, maxMp: 70, critChance: 0.08 }],
      weapon: ['Celestial Axis', { atk: 86, maxMp: 110, critChance: 0.1 }],
    },
  },
  {
    id: 'nightjar', name: 'Nightjar', classReq: 'Archer', twoPiece: { moveSpeed: 0.4, critChance: 0.09 },
    fourPiece: 'High Perch · Launch attacks from the air for 20% more damage.',
    pieces: {
      boots: ['Spindle Spurs', { moveSpeed: 1.3, def: 6, atk: 6 }],
      armor: ['Twilight Flightcoat', { def: 16, maxHp: 66, critChance: 0.07 }],
      helmet: ['Crescent Sight', { def: 9, atk: 12, maxMp: 30 }],
      accessory: ['Eclipse Feather', { atk: 21, critChance: 0.11, moveSpeed: 0.35 }],
      weapon: ['Occultation Bow', { atk: 80, critChance: 0.18, moveSpeed: 0.6 }],
    },
  },
];

type FrontierMob = 'tide_crab' | 'reef_lancer' | 'brine_seer' | 'pearl_regent'
  | 'dial_wisp' | 'brass_knight' | 'eclipse_moth' | 'last_astronomer';

const slotIcons: Record<EquipSlot, string> = { weapon: '⚔', armor: '🛡', helmet: '♜', boots: '🥾', accessory: '◈' };
const pieceLevels: Record<EquipSlot, number> = { boots: 0, armor: 1, helmet: 4, accessory: 7, weapon: 10 };
const districts = {
  brine: { level: 40, sets: ['breakwater', 'sounding', 'foamrunner'], armor: 'tide_crab', helmet: 'reef_lancer', accessory: 'brine_seer', weapon: 'pearl_regent' },
  dusk: { level: 50, sets: ['meridian', 'parallax', 'nightjar'], armor: 'dial_wisp', helmet: 'brass_knight', accessory: 'eclipse_moth', weapon: 'last_astronomer' },
} as const;

const setByPiece = new Map<string, GearSet>();
const pieces: ItemDef[] = FRONTIER_SETS.flatMap(set => {
  const district = set.id === 'breakwater' || set.id === 'sounding' || set.id === 'foamrunner' ? districts.brine : districts.dusk;
  return (Object.keys(set.pieces) as EquipSlot[]).map(slot => {
    const [name, stats] = set.pieces[slot];
    const id = set.id + '_' + slot;
    const levelReq = district.level + pieceLevels[slot];
    const price = levelReq * (slot === 'weapon' ? 85 : 45);
    setByPiece.set(id, set);
    return {
      id, name, stats, icon: slotIcons[slot], category: 'equipment', slot, classReq: set.classReq,
      rarity: slot === 'weapon' ? 'legendary' : 'epic', levelReq, price, sellValue: Math.floor(price * 0.36),
      description: set.name + ' equipment.', exclusiveFrom: slot === 'boots' ? undefined : district[slot],
    };
  });
});

export function itemGearSet(itemId: string): GearSet | undefined { return setByPiece.get(itemId); }

export function equippedSets(equipped: EquippedGear): Map<GearSet, number> {
  const counts = new Map<GearSet, number>();
  for (const itemId of Object.values(equipped)) {
    const set = itemId && setByPiece.get(itemId);
    if (set) counts.set(set, (counts.get(set) ?? 0) + 1);
  }
  return counts;
}

function fieldWeapon(id: string, name: string, classReq: PlayerClass, levelReq: number, stats: ItemStats, description: string): ItemDef {
  return { id, name, classReq, levelReq, stats, description, category: 'equipment', slot: 'weapon',
    icon: { Warrior: '⚔', Mage: '✦', Archer: '🏹' }[classReq], rarity: 'rare', price: levelReq * 48, sellValue: levelReq * 16 };
}

const fieldWeapons = [
  fieldWeapon('jetty_pike', 'Jetty Pike', 'Warrior', 40, { atk: 46, def: 7 }, 'A hooked boarding blade with a brass handguard.'),
  fieldWeapon('siphon_staff', 'Tide Siphon', 'Mage', 40, { atk: 48, maxMp: 70 }, 'A glass reservoir keeps a single tide in motion.'),
  fieldWeapon('kelp_bow', 'Laminated Kelp Bow', 'Archer', 40, { atk: 45, critChance: 0.12 }, 'Salt-cured laminations keep the draw light.'),
  fieldWeapon('counterweight', 'Counterweight', 'Warrior', 50, { atk: 64, maxHp: 85 }, 'A heavy brass pendulum balances the blade.'),
  fieldWeapon('lens_staff', 'Lensmaker’s Rod', 'Mage', 50, { atk: 62, critChance: 0.15 }, 'Paired lenses focus a narrow beam of starlight.'),
  fieldWeapon('sundial_bow', 'Sundial Bow', 'Archer', 50, { atk: 63, maxMp: 65 }, 'Minute marks are carved along the sight.'),
];

function supply(id: string, name: string, icon: string, levelReq: number, price: number, stats: ItemStats, description: string): ItemDef {
  return { id, name, icon, levelReq, price, stats, description, category: 'consumable',
    rarity: levelReq < 50 ? 'rare' : 'epic', sellValue: Math.floor(price / 3) };
}

const supplies = [
  supply('brine_salve', 'Saltleaf Salve', '🌿', 40, 135, { healHpFraction: 0.45 }, 'Restore 45% of maximum HP.'),
  supply('kelp_cordial', 'Kelp Cordial', '🧪', 40, 120, { healMpFraction: 0.55 }, 'Restore 55% of maximum MP.'),
  supply('diver_broth', 'Diver’s Broth', '🍲', 40, 205, { healHpFraction: 0.5, healMpFraction: 0.25 }, 'Restore 50% of maximum HP and 25% of maximum MP.'),
  supply('slipstream_vial', 'Bottled Slipstream', '🫧', 44, 200, { cooldownRelief: { slot: 2, seconds: 4 } }, 'Take four seconds off your mobility skill’s remaining cooldown.'),
  supply('blackstar_tea', 'Blackstar Tea', '☕', 50, 250, { healHpFraction: 0.25, healMpFraction: 0.75 }, 'Restore 25% of maximum HP and 75% of maximum MP.'),
  supply('ratchet_oil', 'Ratchet Oil', '⚙', 50, 240, { cooldownRelief: { slot: 1, seconds: 3 } }, 'Take three seconds off your second attack’s remaining cooldown.'),
  supply('sidereal_fruit', 'Sidereal Fruit', '✴', 54, 380, { healHpFraction: 0.7, healMpFraction: 0.5 }, 'Restore 70% of maximum HP and 50% of maximum MP.'),
  supply('borrowed_minute', 'Borrowed Minute', '⌛', 57, 480, { cooldownRelief: { slot: 3, seconds: 5 } }, 'Take five seconds off your ultimate’s remaining cooldown.'),
];

const harvests: Array<[FrontierMob, string, string, string, number, string]> = [
  ['tide_crab', 'molt_plate', 'Blue Molt Plate', '🦀', 110, 'Used by Mara to line the skiff hulls.'],
  ['reef_lancer', 'spur_tip', 'Coral Spur Tip', '🪸', 135, 'Mara fits these to climbing irons.'],
  ['brine_seer', 'seer_lens', 'Brine Lens', '🔹', 165, 'The dock lamps need these salt-clear lenses.'],
  ['pearl_regent', 'regent_seal', 'Seal Pearl', '🦪', 700, 'Take the Regent’s seal to Mara after the crown hunt.'],
  ['dial_wisp', 'dial_filament', 'Dial Filament', '🧵', 165, 'Ivo winds these around the silent signal drums.'],
  ['brass_knight', 'escapement_tooth', 'Escapement Tooth', '⚙', 195, 'The meridian drive has lost several teeth.'],
  ['eclipse_moth', 'shadow_scale', 'Shadow Scale', '🦋', 235, 'The observatory shutters need an opaque coating.'],
  ['last_astronomer', 'zenith_key', 'Zenith Key', '🗝', 1000, 'Bring this key to Ivo after the final observation.'],
];

const materials: ItemDef[] = harvests.map(([exclusiveFrom, id, name, icon, sellValue, description]) => ({
  id, name, icon, sellValue, description, exclusiveFrom, category: 'material', levelReq: 1, price: sellValue * 2,
  rarity: exclusiveFrom === 'pearl_regent' || exclusiveFrom === 'last_astronomer' ? 'legendary' : 'rare',
}));

export const FRONTIER_ITEMS: ItemDef[] = [...pieces, ...fieldWeapons, ...supplies, ...materials];
export const BRINE_SHOP = ['jetty_pike', 'siphon_staff', 'kelp_bow', ...districts.brine.sets.map(s => s + '_boots'),
  'brine_salve', 'kelp_cordial', 'diver_broth', 'slipstream_vial', 'return_scroll'];
export const ORRERY_SHOP = ['counterweight', 'lens_staff', 'sundial_bow', ...districts.dusk.sets.map(s => s + '_boots'),
  'blackstar_tea', 'ratchet_oil', 'sidereal_fruit', 'borrowed_minute', 'return_scroll'];

const supplyDrops: Record<FrontierMob, string> = {
  tide_crab: 'brine_salve', reef_lancer: 'slipstream_vial', brine_seer: 'kelp_cordial', pearl_regent: 'diver_broth',
  dial_wisp: 'blackstar_tea', brass_knight: 'ratchet_oil', eclipse_moth: 'sidereal_fruit', last_astronomer: 'borrowed_minute',
};

function frontierDrops(mob: FrontierMob) {
  const boss = mob === 'pearl_regent' || mob === 'last_astronomer';
  const rewards = FRONTIER_ITEMS.filter(item => item.exclusiveFrom === mob).map(item => ({
    itemId: item.id, chance: item.category === 'material' ? (boss ? 1 : 0.7) : (boss ? 0.22 : 0.09),
  }));
  return [...rewards, { itemId: supplyDrops[mob], chance: boss ? 1 : 0.22 }];
}

export const FRONTIER_LOOT = {
  tide_crab: frontierDrops('tide_crab'), reef_lancer: frontierDrops('reef_lancer'),
  brine_seer: frontierDrops('brine_seer'), pearl_regent: frontierDrops('pearl_regent'),
  dial_wisp: frontierDrops('dial_wisp'), brass_knight: frontierDrops('brass_knight'),
  eclipse_moth: frontierDrops('eclipse_moth'), last_astronomer: frontierDrops('last_astronomer'),
} satisfies Partial<Record<MobKind, Array<{ itemId: string; chance: number }>>>;
