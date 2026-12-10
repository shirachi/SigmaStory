import type { EquipSlot, ItemDef, ItemStats, MobKind, PlayerClass } from '../sim/types';

/** Hot Dog Kingdom (Lv.85–95) loot: monster materials, royal food and three class gear lines. */
type Piece = [id: string, name: string, slot: EquipSlot, level: number, stats: ItemStats, from: MobKind, description: string];

const icons: Record<EquipSlot, string> = { weapon: '⚔', armor: '🛡', helmet: '🪖', boots: '🥾', accessory: '💍' };
const classIcons: Partial<Record<PlayerClass, Partial<Record<EquipSlot, string>>>> = {
  Mage: { weapon: '🔮', armor: '👘', helmet: '🎩' },
  Archer: { weapon: '🏹', armor: '🧥', helmet: '🎩' },
};

const lines: Record<PlayerClass, Piece[]> = {
  Warrior: [
    ['frank_knight_lance', 'Mustard Frank Lance', 'weapon', 92, { atk: 142, maxHp: 320, critChance: 0.2 }, 'hotdog_knight', 'A long royal lance skewered with grilled franks, carried by the Elite Knights.'],
    ['frank_royal_greatsword', 'King Frankfurt’s Grill Greatsword', 'weapon', 95, { atk: 158, maxHp: 380, critChance: 0.24 }, 'frank_king', 'The King’s blade, still sizzling from the throne grill.'],
    ['frank_bunplate_armor', 'Golden Bunplate Armor', 'armor', 90, { def: 82, maxHp: 640, atk: 56 }, 'hotdog_knight', 'Toasted gold plate armor stitched to a royal bun gambeson.'],
    ['frank_plume_helm', 'Ketchup Plume Helm', 'helmet', 88, { def: 44, maxHp: 280, atk: 30 }, 'hotdog_knight', 'A polished mustard-gold helm crowned with a ketchup-red plume.'],
    ['frank_grill_sabatons', 'Grillmark Sabatons', 'boots', 86, { def: 30, maxHp: 160, moveSpeed: 0.7 }, 'hotdog_dog', 'Iron sabatons branded with neat grill marks.'],
    ['frank_relish_signet', 'Relish Knight Signet', 'accessory', 89, { atk: 30, def: 18, maxHp: 120 }, 'hotdog_dragon', 'A green-gold signet worn by the King’s sworn knights.'],
  ],
  Mage: [
    ['frank_mustard_scepter', 'Mustard Bottle Scepter', 'weapon', 92, { atk: 146, maxMp: 420, critChance: 0.2 }, 'hotdog_dragon', 'A royal mustard bottle topped with a glowing condiment gem.'],
    ['frank_royal_staff', 'King Frankfurt’s Crown Staff', 'weapon', 95, { atk: 162, maxMp: 480, critChance: 0.24 }, 'frank_king', 'A staff crowned with a shard of the Everlasting King’s crown.'],
    ['frank_bun_mantle', 'Toasted Bun Mantle', 'armor', 90, { def: 64, maxMp: 560, atk: 66, critChance: 0.16 }, 'hotdog_dragon', 'A plush mantle of toasted bun velvet with sauce-red trim.'],
    ['frank_chef_crown', 'Royal Chef’s Crown', 'helmet', 88, { def: 34, maxMp: 260, atk: 34, critChance: 0.12 }, 'hotdog_knight', 'The tall crown-hat of the palace’s grand grill-master.'],
    ['frank_sesame_slippers', 'Sesame Silk Slippers', 'boots', 86, { def: 22, maxMp: 160, moveSpeed: 0.85 }, 'hotdog_dog', 'Silk slippers dotted with golden sesame seeds.'],
    ['frank_ketchup_amulet', 'Ketchup Ruby Amulet', 'accessory', 89, { atk: 34, maxMp: 180, critChance: 0.08 }, 'hotdog_dragon', 'A ruby the colour of the kingdom’s finest ketchup.'],
  ],
  Archer: [
    ['frank_relish_longbow', 'Relish Dragonbone Longbow', 'weapon', 92, { atk: 140, critChance: 0.28, moveSpeed: 1.0 }, 'hotdog_dragon', 'A longbow of dragon spine wrapped in relish-green cord.'],
    ['frank_royal_greatbow', 'King Frankfurt’s Sceptre Bow', 'weapon', 95, { atk: 156, critChance: 0.32, moveSpeed: 1.05 }, 'frank_king', 'The royal hunting bow, strung with a golden mustard string.'],
    ['frank_bunhide_coat', 'Bunhide Ranger Coat', 'armor', 90, { def: 68, critChance: 0.22, moveSpeed: 1.0, atk: 58 }, 'hotdog_dog', 'A supple coat of toasted bunhide for swift kingdom rangers.'],
    ['frank_wiener_hood', 'Wiener Scout Hood', 'helmet', 88, { def: 36, critChance: 0.16, atk: 30, moveSpeed: 0.45 }, 'hotdog_dog', 'A sausage-red scout hood with floppy hound ears.'],
    ['frank_dash_boots', 'Zigzag Dash Boots', 'boots', 86, { def: 24, moveSpeed: 1.15, critChance: 0.06 }, 'hotdog_dog', 'Boots that copy the Hot Dog Dogs’ sudden zig-zag sprint.'],
    ['frank_onion_ring', 'Onion Ring of Precision', 'accessory', 89, { atk: 32, critChance: 0.12 }, 'hotdog_knight', 'A golden onion-ring band that steadies a ranger’s aim.'],
  ],
};

const rarity = (level: number): ItemDef['rarity'] => (level >= 92 ? 'legendary' : 'epic');

export const HOT_DOG_ITEMS: ItemDef[] = [
  { id: 'hotdog_bun_crust', name: 'Golden Bun Crust', icon: '🥖', category: 'material', rarity: 'uncommon', levelReq: 1, price: 220, sellValue: 160, description: 'Crunchy toasted crust shed by a Hot Dog Dog.', exclusiveFrom: 'hotdog_dog' },
  { id: 'hotdog_lance_tip', name: 'Frank Lance Tip', icon: '🍢', category: 'material', rarity: 'rare', levelReq: 1, price: 280, sellValue: 200, description: 'The skewer tip of an Elite Knight’s hot dog lance.', exclusiveFrom: 'hotdog_knight' },
  { id: 'hotdog_relish_scale', name: 'Relish Dragon Scale', icon: '🟩', category: 'material', rarity: 'rare', levelReq: 1, price: 340, sellValue: 240, description: 'A glossy relish-green scale from a Hot Dog Dragon.', exclusiveFrom: 'hotdog_dragon' },
  { id: 'frank_crown_shard', name: 'Everlasting Crown Shard', icon: '👑', category: 'material', rarity: 'legendary', levelReq: 1, price: 2400, sellValue: 1600, description: 'A jewel chipped from King Frankfurt’s crown.', exclusiveFrom: 'frank_king' },
  { id: 'royal_hot_dog', name: 'Royal Kingdom Hot Dog', icon: '🌭', category: 'consumable', rarity: 'rare', levelReq: 1, price: 160, sellValue: 64, description: 'The palace’s finest: grilled frank, toasted bun, mustard and relish (+900 HP & +600 MP).', stats: { healHp: 900, healMp: 600 } },
  { id: 'mustard_tonic', name: 'Hot Mustard Tonic', icon: '🧪', category: 'consumable', rarity: 'rare', levelReq: 1, price: 210, sellValue: 84, description: 'A fiery tonic that sharpens your strikes (+40 ATK for 60s).', stats: { buffAtk: 40, buffDuration: 60 } },
  ...(Object.entries(lines) as [PlayerClass, Piece[]][]).flatMap(([classReq, pieces]) => pieces.map(([id, name, slot, levelReq, stats, from, description]): ItemDef => ({
    id, name, icon: classIcons[classReq]?.[slot] ?? icons[slot], category: 'equipment', slot, classReq, rarity: rarity(levelReq), levelReq,
    price: 9000 + (levelReq - 86) * 600, sellValue: Math.round((9000 + (levelReq - 86) * 600) * 0.4), description, stats, exclusiveFrom: from,
  }))),
];

const gearFrom = (kind: MobKind, chance: number) => HOT_DOG_ITEMS
  .filter(item => item.category === 'equipment' && item.exclusiveFrom === kind)
  .map(item => ({ itemId: item.id, chance }));

export const HOT_DOG_LOOT = {
  hotdog_dog: [{ itemId: 'hotdog_bun_crust', chance: 0.7 }, { itemId: 'royal_hot_dog', chance: 0.25 }, ...gearFrom('hotdog_dog', 0.04), { itemId: 'sigma_trace', chance: 0.12 }],
  hotdog_knight: [{ itemId: 'hotdog_lance_tip', chance: 0.7 }, { itemId: 'mustard_tonic', chance: 0.2 }, ...gearFrom('hotdog_knight', 0.04), { itemId: 'sigma_trace', chance: 0.13 }],
  hotdog_dragon: [{ itemId: 'hotdog_relish_scale', chance: 0.72 }, { itemId: 'royal_hot_dog', chance: 0.3 }, ...gearFrom('hotdog_dragon', 0.04), { itemId: 'sigma_trace', chance: 0.15 }],
  frank_king: [{ itemId: 'frank_crown_shard', chance: 1 }, { itemId: 'royal_hot_dog', chance: 1 }, { itemId: 'sigma_trace', chance: 1 }, ...gearFrom('frank_king', 0.3)],
} satisfies Partial<Record<MobKind, Array<{ itemId: string; chance: number }>>>;
