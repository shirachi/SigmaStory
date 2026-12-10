import type { CoreSlot, ItemDef, ItemRarity, ItemStats, MobKind, PlayerClass } from '../sim/types';

/**
 * Gear expansion: seven class sets that fill the level gaps (19–39 on the Silk Road, 61–69 between Dusk Orrery and
 * the Xenon Expanse, 78–81 inside the Expanse), thirty universal rings for the five ring holders, and the pizza
 * outpost rewards. Every item's source is listed here: mob drops, shop stock, quest rewards and boss drops.
 */

type SetSlot = Exclude<CoreSlot, 'accessory'>;
type Source = 'drop' | 'quest' | 'boss' | 'shop';
type ClassPieces = Record<SetSlot, [name: string, stats: ItemStats]>;

interface ExpansionSet {
  id: string;
  name: string;
  /** Required level of the boots; armor +1, helmet +2, weapon +3. */
  level: number;
  area: string;
  source: Source;
  rarity: ItemRarity;
  weaponRarity: ItemRarity;
  pieces: Record<PlayerClass, ClassPieces>;
}

const CLASS_TAG: Record<PlayerClass, string> = { Warrior: 'w', Mage: 'm', Archer: 'a' };
const PIECE_OFFSET: Record<SetSlot, number> = { boots: 0, armor: 1, helmet: 2, weapon: 3 };
const PIECE_ICON: Record<PlayerClass, Record<SetSlot, string>> = {
  Warrior: { weapon: '⚔', helmet: '🪖', armor: '🛡', boots: '🥾' },
  Mage: { weapon: '🔮', helmet: '🎩', armor: '👘', boots: '🥿' },
  Archer: { weapon: '🏹', helmet: '🧢', armor: '🧥', boots: '👢' },
};

/** Stats follow the existing curve per class and slot (see the gap map in the report). */
export const EXPANSION_SETS: ExpansionSet[] = [
  {
    id: 'kingfisher', name: 'Kingfisher', level: 21, area: 'Kingfisher Grove', source: 'drop', rarity: 'epic', weaponRarity: 'epic',
    pieces: {
      Warrior: {
        boots: ['Kingfisher Reed Greaves', { def: 9, maxHp: 40, moveSpeed: 0.6 }],
        armor: ['Kingfisher Bamboo Cuirass', { def: 20, maxHp: 110, atk: 11 }],
        helmet: ['Kingfisher Reedguard Helm', { def: 11, maxHp: 60, atk: 7 }],
        weapon: ['Kingfisher Bamboo Pike', { atk: 41, critChance: 0.12, maxHp: 40 }],
      },
      Mage: {
        boots: ['Kingfisher Reed Slippers', { def: 6, maxMp: 45, moveSpeed: 0.7 }],
        armor: ['Kingfisher Reedsilk Robe', { def: 15, maxMp: 115, atk: 16 }],
        helmet: ['Kingfisher Sage Circlet', { def: 7, maxMp: 60, atk: 10, critChance: 0.06 }],
        weapon: ['Kingfisher Bamboo Rod', { atk: 42, maxMp: 70, critChance: 0.12 }],
      },
      Archer: {
        boots: ['Kingfisher Bamboo Striders', { def: 6, moveSpeed: 0.95, critChance: 0.04 }],
        armor: ['Kingfisher Bamboo Jack', { def: 16, critChance: 0.1, moveSpeed: 0.55, atk: 13 }],
        helmet: ['Kingfisher Reed Cap', { def: 8, critChance: 0.07, atk: 9 }],
        weapon: ['Kingfisher Bamboo Longbow', { atk: 40, critChance: 0.18, moveSpeed: 0.5 }],
      },
    },
  },
  {
    id: 'cloudstep', name: 'Cloudstep Picker', level: 26, area: 'Cloudstep Terraces', source: 'quest', rarity: 'epic', weaponRarity: 'epic',
    pieces: {
      Warrior: {
        boots: ['Cloudstep Terrace Sabatons', { def: 10, maxHp: 50, moveSpeed: 0.62 }],
        armor: ['Cloudstep Terrace Plate', { def: 23, maxHp: 130, atk: 13 }],
        helmet: ['Cloudstep Picker’s Visor', { def: 13, maxHp: 75, atk: 8 }],
        weapon: ['Cloudstep Terrace Claymore', { atk: 44, critChance: 0.12, maxHp: 50 }],
      },
      Mage: {
        boots: ['Cloudstep Softshoes', { def: 7, maxMp: 55, moveSpeed: 0.72 }],
        armor: ['Cloudstep Leafpicker Mantle', { def: 17, maxMp: 135, atk: 19 }],
        helmet: ['Cloudstep Teamaster Hat', { def: 8, maxMp: 75, atk: 12, critChance: 0.06 }],
        weapon: ['Cloudstep Steeping Scepter', { atk: 45, maxMp: 80, critChance: 0.12 }],
      },
      Archer: {
        boots: ['Cloudstep Hare Boots', { def: 7, moveSpeed: 1.0, critChance: 0.05 }],
        armor: ['Cloudstep Picker Vest', { def: 19, critChance: 0.11, moveSpeed: 0.58, atk: 16 }],
        helmet: ['Cloudstep Harvest Hood', { def: 9, critChance: 0.08, atk: 11 }],
        weapon: ['Cloudstep Terrace Recurve', { atk: 43, critChance: 0.19, moveSpeed: 0.5 }],
      },
    },
  },
  {
    id: 'kilnfired', name: 'Kilnfired', level: 31, area: 'Vermilion Kilns', source: 'drop', rarity: 'epic', weaponRarity: 'epic',
    pieces: {
      Warrior: {
        boots: ['Kilnfired Greaves', { def: 11, maxHp: 60, moveSpeed: 0.65 }],
        armor: ['Kilnfired Brigandine', { def: 26, maxHp: 160, atk: 16 }],
        helmet: ['Kilnfired Helm', { def: 15, maxHp: 90, atk: 10 }],
        weapon: ['Kilnfired Warhammer', { atk: 47, critChance: 0.13, maxHp: 60 }],
      },
      Mage: {
        boots: ['Vermilion Clay Slippers', { def: 8, maxMp: 65, moveSpeed: 0.75 }],
        armor: ['Vermilion Kiln Robe', { def: 20, maxMp: 160, atk: 22, critChance: 0.04 }],
        helmet: ['Vermilion Glaze Circlet', { def: 10, maxMp: 90, atk: 14, critChance: 0.07 }],
        weapon: ['Vermilion Kiln Catalyst', { atk: 48, maxMp: 90, critChance: 0.13 }],
      },
      Archer: {
        boots: ['Kilnfired Treads', { def: 8, moveSpeed: 1.05, critChance: 0.05 }],
        armor: ['Kilnfired Coat', { def: 22, critChance: 0.12, moveSpeed: 0.6, atk: 19 }],
        helmet: ['Kilnfired Mask', { def: 11, critChance: 0.09, atk: 13, moveSpeed: 0.2 }],
        weapon: ['Kilnfired Shortbow', { atk: 46, critChance: 0.2, moveSpeed: 0.55 }],
      },
    },
  },
  {
    id: 'ninefold', name: 'Ninefold Chime', level: 36, area: 'Nine Bells Monastery', source: 'quest', rarity: 'epic', weaponRarity: 'epic',
    pieces: {
      Warrior: {
        boots: ['Ninefold Bronze Sabatons', { def: 13, maxHp: 75, moveSpeed: 0.68 }],
        armor: ['Ninefold Bronze Mail', { def: 30, maxHp: 195, atk: 20 }],
        helmet: ['Ninefold Bronze Helm', { def: 17, maxHp: 105, atk: 11 }],
        weapon: ['Ninefold Bronze Halberd', { atk: 50, critChance: 0.14, maxHp: 70 }],
      },
      Mage: {
        boots: ['Chimekeeper’s Golden Sandals', { def: 9, maxMp: 80, moveSpeed: 0.8 }],
        armor: ['Chimekeeper’s Golden Vestment', { def: 23, maxMp: 195, atk: 25, critChance: 0.06 }],
        helmet: ['Chimekeeper’s Golden Halo', { def: 11, maxMp: 105, atk: 16, critChance: 0.07 }],
        weapon: ['Chimekeeper’s Golden Crozier', { atk: 51, maxMp: 100, critChance: 0.14 }],
      },
      Archer: {
        boots: ['Craneflight Golden Soles', { def: 9, moveSpeed: 1.1, critChance: 0.06 }],
        armor: ['Craneflight Golden Cloak', { def: 25, critChance: 0.13, moveSpeed: 0.62, atk: 23 }],
        helmet: ['Craneflight Golden Cowl', { def: 13, critChance: 0.1, atk: 15, moveSpeed: 0.25 }],
        weapon: ['Craneflight Golden Greatbow', { atk: 49, critChance: 0.2, moveSpeed: 0.55 }],
      },
    },
  },
  {
    id: 'zenith', name: 'Zenith Vigil', level: 61, area: 'Dusk Orrery (Last Astronomer)', source: 'boss', rarity: 'legendary', weaponRarity: 'legendary',
    pieces: {
      Warrior: {
        boots: ['Zenith Vigil Sabatons', { def: 22, maxHp: 140, moveSpeed: 0.8 }],
        armor: ['Zenith Vigil Cuirass', { def: 54, maxHp: 430, atk: 40 }],
        helmet: ['Zenith Vigil Helm', { def: 30, maxHp: 180, atk: 20 }],
        weapon: ['Zenith Vigil Greatsword', { atk: 88, critChance: 0.15, maxHp: 120 }],
      },
      Mage: {
        boots: ['Zenith Vigil Softshoes', { def: 16, maxMp: 140, moveSpeed: 0.95 }],
        armor: ['Zenith Vigil Mantle', { def: 44, maxMp: 390, atk: 48, critChance: 0.12 }],
        helmet: ['Zenith Vigil Circlet', { def: 22, maxMp: 170, atk: 24, critChance: 0.09 }],
        weapon: ['Zenith Vigil Staff', { atk: 90, maxMp: 170, critChance: 0.15 }],
      },
      Archer: {
        boots: ['Zenith Vigil Spurs', { def: 18, moveSpeed: 1.2, critChance: 0.08 }],
        armor: ['Zenith Vigil Coat', { def: 46, critChance: 0.17, moveSpeed: 0.8, atk: 44 }],
        helmet: ['Zenith Vigil Hood', { def: 24, critChance: 0.12, atk: 22, moveSpeed: 0.35 }],
        weapon: ['Zenith Vigil Longbow', { atk: 86, critChance: 0.2, moveSpeed: 0.65 }],
      },
    },
  },
  {
    id: 'foundry', name: 'Clockwork Foundry', level: 66, area: 'Dusk Orrery (Clockwork Foundry)', source: 'shop', rarity: 'epic', weaponRarity: 'epic',
    pieces: {
      Warrior: {
        boots: ['Clockwork Foundry Greaves', { def: 26, maxHp: 165, moveSpeed: 0.85 }],
        armor: ['Clockwork Foundry Plate', { def: 60, maxHp: 470, atk: 44 }],
        helmet: ['Clockwork Foundry Visor', { def: 34, maxHp: 205, atk: 22 }],
        weapon: ['Clockwork Foundry Axe', { atk: 92, critChance: 0.16, maxHp: 150 }],
      },
      Mage: {
        boots: ['Clockwork Foundry Slippers', { def: 19, maxMp: 165, moveSpeed: 1.0 }],
        armor: ['Clockwork Foundry Cloak', { def: 48, maxMp: 420, atk: 52, critChance: 0.13 }],
        helmet: ['Clockwork Foundry Hat', { def: 25, maxMp: 190, atk: 26, critChance: 0.1 }],
        weapon: ['Clockwork Foundry Wand', { atk: 94, maxMp: 200, critChance: 0.16 }],
      },
      Archer: {
        boots: ['Clockwork Foundry Boots', { def: 21, moveSpeed: 1.22, critChance: 0.1 }],
        armor: ['Clockwork Foundry Suit', { def: 52, critChance: 0.18, moveSpeed: 0.85, atk: 47 }],
        helmet: ['Clockwork Foundry Sight', { def: 27, critChance: 0.13, atk: 24, moveSpeed: 0.38 }],
        weapon: ['Clockwork Foundry Crossbow', { atk: 90, critChance: 0.21, moveSpeed: 0.7 }],
      },
    },
  },
  {
    id: 'nebula', name: 'Nebula Drifter', level: 78, area: 'Xenon Expanse', source: 'drop', rarity: 'epic', weaponRarity: 'legendary',
    pieces: {
      Warrior: {
        boots: ['Nebula Drifter Greaves', { def: 32, maxHp: 200, moveSpeed: 0.95 }],
        armor: ['Nebula Drifter Shell', { def: 72, maxHp: 560, atk: 50 }],
        helmet: ['Nebula Drifter Helm', { def: 40, maxHp: 250, atk: 27 }],
        weapon: ['Nebula Drifter Lance', { atk: 118, critChance: 0.2, maxHp: 240 }],
      },
      Mage: {
        boots: ['Nebula Drifter Waders', { def: 24, maxMp: 200, moveSpeed: 1.05 }],
        armor: ['Nebula Drifter Robe', { def: 58, maxMp: 500, atk: 60, critChance: 0.15 }],
        helmet: ['Nebula Drifter Halo', { def: 31, maxMp: 235, atk: 31, critChance: 0.11 }],
        weapon: ['Nebula Drifter Siphon', { atk: 121, maxMp: 300, critChance: 0.2 }],
      },
      Archer: {
        boots: ['Nebula Drifter Striders', { def: 26, moveSpeed: 1.25, critChance: 0.12 }],
        armor: ['Nebula Drifter Jack', { def: 62, critChance: 0.2, moveSpeed: 0.95, atk: 54 }],
        helmet: ['Nebula Drifter Visor', { def: 33, critChance: 0.15, atk: 28, moveSpeed: 0.42 }],
        weapon: ['Nebula Drifter Recurve', { atk: 116, critChance: 0.25, moveSpeed: 0.85 }],
      },
    },
  },
];

export const setPieceId = (set: string, cls: PlayerClass, slot: SetSlot): string => `${set}_${CLASS_TAG[cls]}_${slot}`;

const SET_ITEMS: ItemDef[] = EXPANSION_SETS.flatMap(set => (Object.keys(set.pieces) as PlayerClass[]).flatMap(classReq =>
  (Object.keys(PIECE_OFFSET) as SetSlot[]).map((slot): ItemDef => {
    const [name, stats] = set.pieces[classReq][slot];
    const levelReq = set.level + PIECE_OFFSET[slot];
    const price = levelReq * (slot === 'weapon' ? 85 : 45);
    return {
      id: setPieceId(set.id, classReq, slot), name, stats, classReq, slot, levelReq, price, category: 'equipment',
      icon: PIECE_ICON[classReq][slot], rarity: slot === 'weapon' ? set.weaponRarity : set.rarity,
      sellValue: Math.floor(price * 0.36), description: `${set.name} equipment from ${set.area}.`,
    };
  })));

// =========================================================================== RINGS
// Ring budget (five holders): each ring is a fifth to a third of a same-level accessory, spent on one or two stats.
// Per level L: ATK 2+0.1L · DEF 1+0.12L · HP 6+1.6L · MP 6+1.8L · Crit 1.5%+0.03%·L · Speed 0.08+0.0025L.
// Two-stat rings take 70% of each; quest rings ×1.15 and boss/legendary rings ×1.4, so a rare ring never loses its
// main stat to a nearby common one. Five regular rings add about 2–7% skill damage (measured with getScaledSkillDamage).

type RingStat = 'atk' | 'def' | 'hp' | 'mp' | 'crit' | 'speed';

export function ringStats(level: number, kinds: readonly RingStat[], mult = 1): ItemStats {
  const share = (kinds.length > 1 ? 0.7 : 1) * mult;
  const stats: ItemStats = {};
  for (const kind of kinds) {
    if (kind === 'atk') stats.atk = Math.max(1, Math.round((2 + level * 0.1) * share));
    if (kind === 'def') stats.def = Math.max(1, Math.round((1 + level * 0.12) * share));
    if (kind === 'hp') stats.maxHp = Math.round((6 + level * 1.6) * share);
    if (kind === 'mp') stats.maxMp = Math.round((6 + level * 1.8) * share);
    if (kind === 'crit') stats.critChance = Math.max(0.01, Math.round((0.015 + level * 0.0003) * share * 100) / 100);
    if (kind === 'speed') stats.moveSpeed = Math.round((0.08 + level * 0.0025) * share * 100) / 100;
  }
  return stats;
}

interface RingSpec {
  id: string;
  name: string;
  level: number;
  kinds: RingStat[];
  source: Source;
  /** Mob (drop or boss) or quest id that hands the ring out. */
  from: string;
  rarity: ItemRarity;
  chance?: number;
  description: string;
}

const ring = (id: string, name: string, level: number, kinds: RingStat[], source: Source, from: string, rarity: ItemRarity, description: string, chance?: number): RingSpec =>
  ({ id, name, level, kinds, source, from, rarity, description, chance });

export const RING_SPECS: RingSpec[] = [
  // Mob drops (3%, rare ones 1.5%).
  ring('ring_wolfsfang', 'Wolfsfang Ring', 10, ['atk'], 'drop', 'frost_wolf', 'uncommon', 'A frost wolf’s fang set in a plain iron band.'),
  ring('ring_crypt_bone', 'Crypt Bone Signet', 10, ['def'], 'drop', 'skeleton', 'uncommon', 'Carved from the knuckle of an old keep guard.'),
  ring('ring_magma_heart', 'Magma Heart Coil', 13, ['hp'], 'drop', 'magma_golem', 'uncommon', 'Still warm from the golem’s core.'),
  ring('ring_gale_feather', 'Gale Feather Knot', 15, ['speed'], 'drop', 'cloud_slime', 'rare', 'A cloud slime’s wing feather knotted into wire.'),
  ring('ring_heron_reed', 'Heron Reed Band', 18, ['crit'], 'drop', 'reed_heron', 'rare', 'Ferry folk weave these from lantern reeds.'),
  ring('ring_bamboo_jade', 'Bamboo Jade Solitaire', 22, ['atk', 'crit'], 'drop', 'bamboo_marten', 'rare', 'A jade bead the martens hoarded in the thicket.'),
  ring('ring_herb_loop', 'Hare’s Herb Loop', 27, ['hp', 'mp'], 'drop', 'tea_hare', 'rare', 'Twisted tea-herb stems that never quite dry out.'),
  ring('ring_cinder_gecko', 'Cinder Gecko Ring', 32, ['atk'], 'drop', 'cinder_gecko', 'rare', 'Glazed red clay, fired in the gecko-haunted kilns.'),
  ring('ring_crane_silk', 'Crane Silk Knot', 37, ['hp', 'speed'], 'drop', 'bell_crane', 'rare', 'Silk cord from a monastery prayer rope.'),
  ring('ring_tide_molt', 'Tide Molt Crest', 42, ['def'], 'drop', 'tide_crab', 'rare', 'A blue molt plate cut into a little shield.'),
  ring('ring_coral_spur', 'Coral Spur Ring', 45, ['crit'], 'drop', 'reef_lancer', 'rare', 'Sharpened coral that bites into your aim.'),
  ring('ring_brine_lens', 'Brine Lens Knot', 47, ['mp'], 'drop', 'brine_seer', 'rare', 'A salt-clear lens bound in wet rope.'),
  ring('ring_escapement', 'Escapement Coil', 55, ['def', 'hp'], 'drop', 'brass_knight', 'epic', 'A spring from a Brass Knight’s chest.'),
  ring('ring_eclipse_wing', 'Eclipse Wing Band', 58, ['atk', 'crit'], 'drop', 'eclipse_moth', 'epic', 'Moth-wing scales that drink the starlight.'),
  ring('ring_plasma_cell', 'Plasma Cell Ring', 72, ['atk'], 'drop', 'plasma_fiend', 'epic', 'A humming cell that never quite runs flat.'),
  ring('ring_comet_antler', 'Comet Antler Knot', 76, ['speed', 'crit'], 'drop', 'space_reindeer', 'legendary', 'Antler shards that point toward home.', 0.015),
  ring('ring_jester_nebula', 'Jester’s Nebula Signet', 80, ['hp', 'mp'], 'drop', 'clown_astronaut', 'epic', 'The seal of a very serious clown.'),
  ring('ring_toasted_bun', 'Toasted Bun Loop', 86, ['hp'], 'drop', 'hotdog_dog', 'epic', 'Crunchy, golden and somehow load-bearing.'),
  ring('ring_royal_frank', 'Royal Frank Crest', 90, ['def', 'atk'], 'drop', 'hotdog_knight', 'epic', 'Worn by the Elite Knights on their lance hand.'),
  ring('ring_relish_dragon', 'Relish Dragon Solitaire', 94, ['atk', 'crit'], 'drop', 'hotdog_dragon', 'legendary', 'One perfect relish-green dragon scale.', 0.015),
  // Sold by the Dusk Orrery Clockwork Foundry (fills the Lv.60s, where no zone exists yet).
  ring('ring_foundry_brass', 'Foundry Brass Loop', 65, ['speed', 'def'], 'shop', 'orrery-smithy', 'epic', 'Two foundry dial rings that tick against each other.'),
  // Quest rewards only (never dropped or sold).
  ring('ring_toll_warden', 'Toll-Warden’s Steel Signet', 25, ['def', 'hp'], 'quest', 'q_town_grovekeep_5', 'epic', 'Haru’s old toll signet, given for reopening the Kingfisher road.'),
  ring('ring_clay_row', 'Clay Row Copper Band', 34, ['atk', 'def'], 'quest', 'q_town_clay_6', 'epic', 'Every household on Clay Row chipped in for the copper.'),
  ring('ring_salt_quay', 'Salt Quay Pearl Loop', 48, ['hp', 'mp'], 'quest', 'q_town_saltquay_7', 'epic', 'The Salt Quay’s thanks for the Regent’s tribute.'),
  ring('ring_star_catalogue', 'Catalogued Star Coil', 58, ['mp', 'crit'], 'quest', 'q_town_starhouses_6', 'epic', 'Wound from chart wire; a star now carries your name.'),
  ring('ring_homeward', 'Homeward Zephira Crest', 84, ['atk', 'hp'], 'quest', 'q_town_zephira_13', 'legendary', 'Zephira’s crest, for helping the colony call this place home.'),
  // Boss drops only.
  ring('ring_kilnmaster', 'Kilnmaster’s Molten Signet', 35, ['atk', 'crit'], 'boss', 'kilnmaster', 'legendary', 'Kilnmaster Su’s own seal, cracked in the endless firing.', 0.2),
  ring('ring_ninth_bell', 'Ninth Bell Golden Ring', 40, ['def', 'hp'], 'boss', 'bell_keeper', 'legendary', 'Cast from the clapper of the silent ninth bell.', 0.2),
  ring('ring_regent_pearl', 'Regent’s Pearl Solitaire', 50, ['mp', 'crit'], 'boss', 'pearl_regent', 'legendary', 'The Pearl Regent’s crown pearl on a coral claw.', 0.18),
  ring('ring_overlord', 'Overlord’s Abyssal Coil', 85, ['atk', 'crit'], 'boss', 'xenon_octopus', 'legendary', 'A tentacle-tip of the Overlord, coiled and humming.', 0.15),
];

const RING_ITEMS: ItemDef[] = RING_SPECS.map(spec => {
  const mult = spec.source === 'boss' || spec.rarity === 'legendary' ? 1.4 : spec.source === 'quest' ? 1.15 : 1;
  const price = Math.round(80 + spec.level * spec.level * 1.4);
  return {
    id: spec.id, name: spec.name, icon: '💍', category: 'equipment', slot: 'ring', rarity: spec.rarity, levelReq: spec.level,
    price, sellValue: Math.floor(price * 0.36), description: spec.description, stats: ringStats(spec.level, spec.kinds, mult),
  };
});

// =========================================================================== PIZZA OUTPOST REWARDS
// Quest-only (wired to the pizza outpost questline). Stronger in every stat than the Lv.89 hot dog accessories.
export const PIZZA_REWARD_IDS = ['pizza_crust_ring', 'pizza_pepperoni_ring', 'pizza_slice_charm'] as const;

const PIZZA_ITEMS: ItemDef[] = [
  { id: 'pizza_crust_ring', name: 'Pizza Crust Ring', icon: '🍕', category: 'equipment', slot: 'ring', rarity: 'legendary', levelReq: 80,
    price: 12000, sellValue: 4300, description: 'A golden, stone-baked crust ring. Smells faintly of oregano.', stats: { atk: 36, def: 24, maxHp: 260 } },
  { id: 'pizza_pepperoni_ring', name: 'Pepperoni Pizza Band', icon: '🍕', category: 'equipment', slot: 'ring', rarity: 'legendary', levelReq: 80,
    price: 12000, sellValue: 4300, description: 'Three crisp pepperoni slices fused onto a cheese-gold band.', stats: { atk: 38, maxMp: 200, critChance: 0.13 } },
  { id: 'pizza_slice_charm', name: 'Pizza Slice Charm', icon: '🍕', category: 'equipment', slot: 'accessory', rarity: 'legendary', levelReq: 80,
    price: 14000, sellValue: 5000, description: 'A perfect slice, still warm, on a crust-cord. The outpost’s highest honour.',
    stats: { atk: 42, def: 24, maxHp: 280, maxMp: 200, critChance: 0.14 } },
];

export const EXPANSION_ITEMS: ItemDef[] = [...SET_ITEMS, ...RING_ITEMS, ...PIZZA_ITEMS];

// =========================================================================== SOURCES
const pieces = (set: string, classes: readonly PlayerClass[] = ['Warrior', 'Mage', 'Archer'], slots: readonly SetSlot[] = ['weapon', 'helmet', 'armor', 'boots']) =>
  classes.flatMap(cls => slots.map(slot => setPieceId(set, cls, slot)));
const drops = (ids: string[], chance: number) => ids.map(itemId => ({ itemId, chance }));

const ringDrops: Partial<Record<MobKind, Array<{ itemId: string; chance: number }>>> = {};
for (const spec of RING_SPECS) {
  if (spec.source !== 'drop' && spec.source !== 'boss') continue;
  (ringDrops[spec.from as MobKind] ??= []).push({ itemId: spec.id, chance: spec.chance ?? 0.03 });
}

/** Extra drops merged into MOB_LOOT_TABLES. Set pieces drop at 2–6% each; boss sets only from the boss. */
export const EXPANSION_LOOT: Partial<Record<MobKind, Array<{ itemId: string; chance: number }>>> = { ...ringDrops };
const addLoot = (kind: MobKind, list: Array<{ itemId: string; chance: number }>) => { EXPANSION_LOOT[kind] = [...(EXPANSION_LOOT[kind] ?? []), ...list]; };
addLoot('bamboo_marten', drops(pieces('kingfisher'), 0.02));
addLoot('cinder_gecko', drops(pieces('kilnfired'), 0.02));
addLoot('last_astronomer', drops(pieces('zenith'), 0.06));
addLoot('clown_astronaut', drops(pieces('nebula', undefined, ['weapon', 'armor']), 0.025));
addLoot('space_reindeer', drops(pieces('nebula', undefined, ['helmet', 'boots']), 0.025));

/** Stock added to the Dusk Orrery Clockwork Foundry (the only seller of the Lv.66–69 set). */
export const FOUNDRY_SHOP_ITEMS: string[] = [...pieces('foundry'), ...RING_SPECS.filter(r => r.source === 'shop').map(r => r.id)];

/** Class sets handed out one piece per quest: [set id, quest id per slot]. */
export const SET_QUEST_REWARDS: Record<string, Record<SetSlot, string>> = {
  cloudstep: { boots: 'q_town_teacourt_2', armor: 'q_town_teacourt_3', helmet: 'q_town_teacourt_4', weapon: 'q_town_teacourt_5' },
  ninefold: { boots: 'q_town_bell_2', armor: 'q_town_bell_3', helmet: 'q_town_bell_4', weapon: 'q_town_bell_5' },
};

/** Quest-reward-only gear: never in a loot table or shop. Pizza rewards are wired by the pizza outpost questline. */
export const QUEST_ONLY_GEAR: string[] = [
  ...pieces('cloudstep'), ...pieces('ninefold'),
  ...RING_SPECS.filter(r => r.source === 'quest').map(r => r.id),
  ...PIZZA_REWARD_IDS,
];

/** Boss-only gear: only in boss loot tables, never sold or given by quests. */
export const BOSS_ONLY_GEAR: string[] = [...pieces('zenith'), ...RING_SPECS.filter(r => r.source === 'boss').map(r => r.id)];

/** The quest that grants each quest-only ring (universal, so it goes in rewardItems). */
export const RING_QUEST_REWARDS: Record<string, string> = Object.fromEntries(
  RING_SPECS.filter(r => r.source === 'quest').map(r => [r.from, r.id]),
);
