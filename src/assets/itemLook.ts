// Reads an item's name, id and level into a visual recipe (shape, material theme, quality tier, wear).
// Pure data: no DOM or three imports, so SSR tests, the icon painter and the hero artist can all share it.
import type { ItemDef, ItemRarity, ItemSlot, PlayerClass } from '../sim/types';

export type LookSlot = ItemSlot | 'consumable' | 'material' | 'quest';

export const ARCHETYPES = {
  weapon: ['dagger', 'shortsword', 'sword', 'broadsword', 'greatsword', 'claymore', 'blade', 'cleaver', 'pendulum',
    'axe', 'hammer', 'club', 'pike', 'spear', 'lance', 'anchor',
    'wand', 'rod', 'staff', 'scepter', 'crozier', 'catalyst', 'siphon', 'axis',
    'shortbow', 'bow', 'longbow', 'greatbow', 'recurve', 'crossbow'],
  helmet: ['bandana', 'cap', 'hat', 'wizardhat', 'hood', 'coif', 'helm', 'visor', 'crown', 'circlet', 'halo', 'divingbell', 'sight'],
  armor: ['rags', 'tunic', 'vest', 'robe', 'mantle', 'cloak', 'cape', 'coat', 'jack', 'brigandine', 'suit', 'mail', 'plate', 'shell', 'cuirass'],
  boots: ['wraps', 'sandals', 'slippers', 'softshoes', 'boots', 'striders', 'treads', 'sabatons', 'greaves', 'waders', 'soles', 'spurs', 'snowshoes'],
  accessory: ['ring', 'signet', 'band', 'loop', 'earring', 'pendant', 'amulet', 'charm', 'medal', 'pin', 'feather', 'lens', 'pearl', 'stone', 'seal', 'token'],
  ring: ['ring', 'signet', 'band', 'loop', 'coil', 'solitaire', 'knot', 'crest'],
  consumable: ['potion', 'vial', 'flask', 'phial', 'elixir', 'tonic', 'salve', 'bowl', 'cup', 'mug', 'fruit', 'dumpling', 'skewer', 'cake',
    'ration', 'pill', 'juice', 'oilcan', 'scroll', 'coupon', 'hourglass', 'hotdog', 'condiment'],
  material: ['gel', 'scale', 'plate', 'tip', 'lens', 'filament', 'tooth', 'pearl', 'shard', 'core', 'cell', 'bone', 'wing', 'pelt',
    'mask', 'ink', 'key', 'mushroom', 'ear', 'heart', 'shroud', 'crystal', 'sausage', 'bun', 'ore'],
  quest: ['key', 'seal', 'emblem', 'sigil', 'crest', 'totem', 'shard', 'letter', 'blueprint', 'banner', 'vial', 'essence', 'grillplate'],
} as const satisfies Record<LookSlot, readonly string[]>;

export type Archetype = (typeof ARCHETYPES)[LookSlot][number];

export type Theme = 'hotdog' | 'pizza' | 'holy' | 'plasma' | 'star' | 'brass' | 'tide' | 'magma' | 'obsidian' | 'frost' | 'storm'
  | 'slime' | 'spore' | 'bone' | 'shadow' | 'royal' | 'gold' | 'crystal' | 'maple' | 'bamboo' | 'fur' | 'rust'
  | 'copper' | 'steel' | 'iron' | 'leather' | 'wood' | 'silk' | 'cloth' | 'herbal';

// 0 broken (L1–5) · 1 crude (L6–15) · 2 solid (L16–35) · 3 fine (L36–55) · 4 premium (L56–75) · 5 legendary (L76+)
export type Tier = 0 | 1 | 2 | 3 | 4 | 5;
export const TIER_NAMES = ['broken', 'crude', 'solid', 'fine', 'premium', 'legendary'] as const;
const TIER_LEVELS = [1, 6, 16, 36, 56, 76];

/** Step function of level only, so equipment tiers are monotonic in level by construction. */
export function tierForLevel(level: number): Tier {
  let tier = 0;
  for (let i = 1; i < TIER_LEVELS.length; i++) if (level >= TIER_LEVELS[i]) tier = i;
  return tier as Tier;
}

const RARITY_RANK: Record<ItemRarity, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

export interface ItemLook {
  id: string;
  slot: LookSlot;
  archetype: Archetype;
  theme: Theme;
  /** Visual quality. Equipment: from levelReq. Others: from rarity (they are almost all levelReq 1). */
  tier: Tier;
  /** 0..4 ornament budget from rarity (extra gem / trim); never changes tier. */
  ornament: number;
  /** 0..1 dirt / rust / tear amount (tier plus wear words like rusty, torn, cracked). */
  wear: number;
  seed: number;
  /** Colour named in the item (red, sapphire, green...) or null. */
  tint: string | null;
  classReq: PlayerClass | null;
}

/** FNV-1a: stable per-item seed. */
export function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Suffix keywords per slot: a token matches when it ends with the keyword (Shortsword, Archstaff, Skyplate…).
// Longest keyword wins inside a token; across tokens the LAST matching token wins (the English head noun).
const ARCH_WORDS: Record<LookSlot, Array<[string, Archetype]>> = {
  weapon: [
    ['shortsword', 'shortsword'], ['greatsword', 'greatsword'], ['broadsword', 'broadsword'], ['claymore', 'claymore'],
    ['sword', 'sword'], ['blade', 'blade'], ['edge', 'sword'], ['dagger', 'dagger'], ['knife', 'dagger'], ['cleaver', 'cleaver'],
    ['counterweight', 'pendulum'], ['pendulum', 'pendulum'], ['axe', 'axe'], ['hammer', 'hammer'], ['mace', 'hammer'], ['club', 'club'],
    ['pike', 'pike'], ['spear', 'spear'], ['lance', 'lance'], ['halberd', 'pike'], ['anchor', 'anchor'],
    ['wand', 'wand'], ['rod', 'rod'], ['staff', 'staff'], ['spire', 'staff'], ['scepter', 'scepter'], ['crozier', 'crozier'],
    ['catalyst', 'catalyst'], ['siphon', 'siphon'], ['axis', 'axis'],
    ['shortbow', 'shortbow'], ['longbow', 'longbow'], ['warbow', 'longbow'], ['greatbow', 'greatbow'], ['recurve', 'recurve'],
    ['crossbow', 'crossbow'], ['bow', 'bow'],
  ],
  helmet: [
    ['bandana', 'bandana'], ['headband', 'bandana'], ['cap', 'cap'], ['hat', 'hat'], ['hood', 'hood'], ['cowl', 'hood'],
    ['coif', 'coif'], ['helm', 'helm'], ['helmet', 'helm'], ['visor', 'visor'], ['mask', 'visor'], ['crown', 'crown'],
    ['diadem', 'circlet'], ['circlet', 'circlet'], ['tiara', 'circlet'], ['halo', 'halo'], ['bell', 'divingbell'], ['sight', 'sight'],
  ],
  armor: [
    ['rags', 'rags'], ['tunic', 'tunic'], ['vest', 'vest'], ['jerkin', 'vest'], ['vestment', 'robe'], ['robe', 'robe'],
    ['mantle', 'mantle'], ['cloak', 'cloak'], ['cape', 'cape'], ['coat', 'coat'], ['jack', 'jack'], ['brigandine', 'brigandine'],
    ['suit', 'suit'], ['mail', 'mail'], ['plate', 'plate'], ['armor', 'plate'], ['aegis', 'plate'], ['shell', 'shell'], ['cuirass', 'cuirass'],
  ],
  boots: [
    ['wraps', 'wraps'], ['sandals', 'sandals'], ['slippers', 'slippers'], ['softshoes', 'softshoes'], ['snowshoes', 'snowshoes'],
    ['boots', 'boots'], ['striders', 'striders'], ['treads', 'treads'], ['sabatons', 'sabatons'], ['greaves', 'greaves'],
    ['waders', 'waders'], ['soles', 'soles'], ['spurs', 'spurs'],
  ],
  accessory: [
    ['earring', 'earring'], ['ring', 'ring'], ['signet', 'signet'], ['band', 'band'], ['loop', 'loop'], ['pendant', 'pendant'],
    ['amulet', 'amulet'], ['neck', 'pendant'], ['charm', 'charm'], ['medal', 'medal'], ['pin', 'pin'], ['feather', 'feather'],
    ['lens', 'lens'], ['pearl', 'pearl'], ['keelstone', 'stone'], ['stone', 'stone'], ['seal', 'seal'], ['token', 'token'],
  ],
  ring: [
    ['ring', 'ring'], ['signet', 'signet'], ['band', 'band'], ['loop', 'loop'], ['coil', 'coil'], ['spiral', 'coil'],
    ['solitaire', 'solitaire'], ['knot', 'knot'], ['braid', 'knot'], ['crest', 'crest'],
  ],
  consumable: [
    ['potion', 'potion'], ['vial', 'vial'], ['flask', 'flask'], ['phial', 'phial'], ['elixir', 'elixir'], ['tonic', 'tonic'],
    ['cordial', 'flask'], ['slipstream', 'vial'], ['salve', 'salve'], ['broth', 'bowl'], ['stew', 'bowl'], ['noodles', 'bowl'],
    ['tea', 'cup'], ['cocoa', 'mug'], ['ale', 'mug'], ['apple', 'fruit'], ['fruit', 'fruit'], ['dumpling', 'dumpling'],
    ['skewer', 'skewer'], ['cake', 'cake'], ['ration', 'ration'], ['pill', 'pill'], ['juice', 'juice'], ['oil', 'oilcan'],
    ['scroll', 'scroll'], ['coupon', 'coupon'], ['minute', 'hourglass'], ['hourglass', 'hourglass'],
    ['hotdog', 'hotdog'], ['dog', 'hotdog'], ['frank', 'hotdog'], ['wiener', 'hotdog'], ['sausage', 'hotdog'],
    ['mustard', 'condiment'], ['ketchup', 'condiment'], ['relish', 'condiment'],
  ],
  material: [
    ['gel', 'gel'], ['scale', 'scale'], ['plate', 'plate'], ['tip', 'tip'], ['lens', 'lens'], ['filament', 'filament'],
    ['tooth', 'tooth'], ['fang', 'tooth'], ['pearl', 'pearl'], ['shard', 'shard'], ['core', 'core'], ['cell', 'cell'],
    ['bone', 'bone'], ['wing', 'wing'], ['pelt', 'pelt'], ['mask', 'mask'], ['visor', 'mask'], ['ink', 'ink'], ['key', 'key'],
    ['cap', 'mushroom'], ['ear', 'ear'], ['heart', 'heart'], ['shroud', 'shroud'], ['crystal', 'crystal'], ['trace', 'crystal'],
    ['ore', 'ore'], ['sausage', 'sausage'], ['frank', 'sausage'], ['wiener', 'sausage'], ['bun', 'bun'],
  ],
  quest: [
    ['passkey', 'key'], ['key', 'key'], ['seal', 'seal'], ['emblem', 'emblem'], ['sigil', 'sigil'], ['crest', 'crest'],
    ['totem', 'totem'], ['shard', 'shard'], ['pamphlet', 'letter'], ['letter', 'letter'], ['blueprint', 'blueprint'],
    ['banner', 'banner'], ['vial', 'vial'], ['essence', 'essence'], ['grill', 'grillplate'],
  ],
};

// Theme keywords match at word starts ("mustard" never hits "star"); a leading '=' means the whole word only.
// Strong words are tried first in priority order; weak words (generic adjectives) only when nothing strong matched.
const THEME_WORDS: Array<[Theme, string[]]> = [
  ['holy', ['mustard seed', 'true light', 'alpha & omega', 'alpha and omega', 'living water', 'shepherd', 'liberator', 'sigma']],
  ['hotdog', ['hot dog', 'hotdog', 'sausage', 'frank', 'wiener', '=bun', '=buns', 'mustard', 'ketchup', 'relish', 'grill']],
  ['pizza', ['pizza', 'pepperoni', 'mozzarella', '=crust']],
  ['plasma', ['plasma', 'xenon', 'alien', 'zephira', 'zero', 'pulsar', 'exo', 'astro', 'void', 'singularity', 'cephalopod', 'abyssal', 'rift', 'starstrider', 'thruster', 'nebula', 'colony']],
  ['star', ['star', 'celestial', 'eclipse', 'twilight', 'astral', 'crescent', 'cosmic', 'planetary', 'parallax', 'occultation', 'nightjar', 'zenith', 'sidereal', 'comet', 'horizon', 'transit', 'blackstar']],
  ['brass', ['brass', 'dial', 'clock', 'meridian', 'escapement', 'noonday', 'counterweight', 'pendulum', 'orrery', 'ratchet', 'sundial', 'lensmaker', 'dead-centre', 'split', 'terminator', 'surveyor', 'spindle', 'borrowed']],
  ['tide', ['pearl', 'kelp', 'brine', 'tide', 'coral', 'nacre', 'deepwater', 'surf', 'foam', 'reef', 'diving', 'gull', 'skimmer', 'keel', 'ballast', 'breaker', 'jetty', 'siphon', 'sound', 'reel', '=molt', 'saltleaf', 'diver', 'mother-of-pearl', 'shellphone']],
  ['obsidian', ['obsidian']],
  ['magma', ['magma', 'caldera', 'kiln', 'vermilion', 'ember', 'cinder', 'inferno', 'ignis', 'molten', 'volcanic', 'phoenix', 'sunfire', 'flame', 'fire', 'lava', 'zakum']],
  ['frost', ['frost', 'glacier', 'glacial', 'icicle', '=ice', '=icy', 'snow', 'frozen', 'alpine', 'arctic']],
  ['storm', ['cloud', 'sky', 'storm', 'thunder', 'tempest', 'nimbus', 'gale', 'wind', 'zephyr', 'stratus', 'aether', 'galewing', 'stormheart']],
  ['slime', ['slime', '=gel', 'dewdrop', 'bouncy']],
  ['spore', ['spore', 'mycelium', 'mushroom', 'sporebloom', 'sporecap']],
  ['bone', ['bone', 'skeleton', 'skeletal', 'lich', 'crypt', 'skull']],
  ['shadow', ['shadow', 'night', 'dusk', '=bat', 'cultist']],
  ['royal', ['royal', 'regal', '=king', 'sovereign', 'regent', 'overlord', 'crown']],
  ['gold', ['gold', 'golden', '=sun', 'medal']],
  ['crystal', ['crystal', 'sapphire', 'azure', 'cobalt', 'arcane', 'mana', '=lens', 'ruby', '=gem', 'prism', 'mystic', 'power', 'chaos', 'gambit']],
  ['maple', ['maple', 'apple', 'orange', 'autumn']],
  ['bamboo', ['bamboo', 'reed', '=bao', '=tea', 'sage', 'herb', 'sauna']],
  ['fur', ['=fur', 'pelt', 'wolf', 'fang']],
  ['rust', ['rust', 'scrap', 'ancient', 'cracked']],
  ['copper', ['copper', 'bronze']],
  ['steel', ['steel', 'silver']],
  ['iron', ['iron']],
  ['leather', ['leather', 'studded', 'hide', 'jerkin']],
  ['wood', ['wood', '=oak', '=ash', 'cedar']],
  ['silk', ['silk', 'satin']],
  ['cloth', ['torn', 'frayed', 'worn', 'burlap', 'linen', '=rag', '=rags', 'cloth', 'tattered', 'pamphlet']],
];
const WEAK_THEME_WORDS: Array<[Theme, string[]]> = [
  ['steel', ['highland', 'knight', 'vanguard', 'guard', 'claymore']],
  ['iron', ['squire', 'soldier', 'spiked']],
  ['obsidian', ['basalt']],
  ['storm', ['winged', 'haste', 'swift']],
  ['royal', ['aegis', 'titan', 'citadel']],
  ['shadow', ['hollow', 'false', 'whispering']],
  ['fur', ['goblin', 'hunter']],
  ['leather', ['scout', 'trail', 'ranger', 'stalker']],
  ['wood', ['meadow', 'training', 'carpenter', 'totem']],
  ['silk', ['apprentice', 'havenbrook', 'spire']],
  ['cloth', ['bandana', 'wraps', 'banner']],
];
// Hard metals look wrong on cloth, food and bows; those archetypes skip a metal theme and keep looking.
const METAL_THEMES = new Set<Theme>(['steel', 'iron', 'copper']);
const SOFT_ARCHETYPES = new Set<string>(['robe', 'cape', 'cloak', 'mantle', 'rags', 'tunic', 'hood', 'bandana', 'wraps',
  'slippers', 'softshoes', 'shortbow', 'bow', 'longbow', 'greatbow', 'recurve', 'bowl', 'cup', 'fruit', 'dumpling', 'cake']);
const STOP_WORDS = ['starter', 'start'];

// Colour words set the liquid of a potion or the dye of cloth.
const TINT_WORDS: Array<[string, string[]]> = [
  ['#e0413c', ['red', 'crimson', 'ruby', 'scarlet', 'blood']],
  ['#3f7fe0', ['blue', 'sapphire', 'azure', 'cobalt']],
  ['#4cbf5a', ['green', 'emerald', 'jade']],
  ['#f2cf3a', ['yellow', 'mustard']],
  ['#f0902c', ['orange']],
  ['#9a5ae0', ['purple', 'violet', 'amethyst']],
  ['#f2f0ea', ['white']],
  ['#e88ab8', ['pink', 'rose']],
];

const WEAR_WORDS = ['rust', 'torn', 'frayed', 'worn', 'tattered', 'cracked', 'broken', 'scrap', 'burlap', 'rags', 'ancient'];

function normalise(text: string): string {
  return text.toLowerCase().replace(/[’']/g, '').replace(/_/g, ' ');
}

function tokens(text: string): string[] {
  return normalise(text).split(/[^a-z0-9]+/).filter(Boolean);
}

function findArchetype(slot: LookSlot, text: string): Archetype | undefined {
  const words = ARCH_WORDS[slot];
  const toks = tokens(text);
  for (let i = toks.length - 1; i >= 0; i--) {
    let best: [string, Archetype] | undefined;
    for (const entry of words) {
      if (toks[i].endsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
    }
    if (best) {
      // "Ash Recurve Bow", "Skeletal Composite Bow": the modifier names the bow's build.
      if (best[1] === 'bow' && toks.slice(0, i).some(t => t === 'recurve' || t === 'composite')) return 'recurve';
      return best[1];
    }
  }
  return undefined;
}

function wordAt(haystack: string, keyword: string): boolean {
  const exact = keyword.startsWith('=');
  const needle = exact ? keyword.slice(1) : keyword;
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) return false;
    const end = at + needle.length;
    const startOk = at === 0 || !/[a-z]/.test(haystack[at - 1]);
    const endOk = !exact || end >= haystack.length || !/[a-z]/.test(haystack[end]);
    if (startOk && endOk && !STOP_WORDS.some(s => haystack.startsWith(s, at) && s.length > needle.length)) return true;
    from = at + 1;
  }
}

function themeFrom(table: Array<[Theme, string[]]>, hay: string, archetype: Archetype): Theme | undefined {
  const soft = SOFT_ARCHETYPES.has(archetype);
  for (const [theme, words] of table) {
    if (soft && METAL_THEMES.has(theme)) continue;
    if (words.some(w => wordAt(hay, w))) return theme;
  }
  return undefined;
}

function findTheme(text: string, archetype: Archetype): Theme | undefined {
  const hay = normalise(text);
  return themeFrom(THEME_WORDS, hay, archetype) ?? themeFrom(WEAK_THEME_WORDS, hay, archetype);
}

function findTint(text: string): string | null {
  const hay = normalise(text);
  for (const [hex, words] of TINT_WORDS) if (words.some(w => wordAt(hay, '=' + w))) return hex;
  return null;
}

const DEFAULT_ARCH: Record<LookSlot, Archetype> = {
  weapon: 'sword', helmet: 'cap', armor: 'tunic', boots: 'boots', accessory: 'ring', ring: 'ring',
  consumable: 'potion', material: 'shard', quest: 'emblem',
};
const CLASS_WEAPON = { Warrior: 'sword', Mage: 'staff', Archer: 'bow' } as const;
const DEFAULT_THEME: Record<LookSlot, Theme> = {
  weapon: 'iron', helmet: 'leather', armor: 'cloth', boots: 'leather', accessory: 'copper', ring: 'copper',
  consumable: 'herbal', material: 'bone', quest: 'gold',
};

const lookCache = new Map<string, ItemLook>();

type LookInput = Pick<ItemDef, 'id' | 'name' | 'category' | 'rarity' | 'levelReq' | 'description'>
  & Partial<Pick<ItemDef, 'slot' | 'classReq'>>;

export function itemLook(item: LookInput): ItemLook {
  const cached = lookCache.get(item.id);
  if (cached) return cached;
  const slot: LookSlot = item.category === 'equipment' ? (item.slot ?? 'accessory') : item.category;
  let archetype: Archetype = findArchetype(slot, item.name) ?? findArchetype(slot, item.id)
    ?? findArchetype(slot, item.description)
    ?? (slot === 'weapon' && item.classReq ? CLASS_WEAPON[item.classReq] : DEFAULT_ARCH[slot]);
  // Mages wear pointed hats.
  if (archetype === 'hat' && item.classReq === 'Mage') archetype = 'wizardhat';
  const theme = findTheme(item.name, archetype) ?? findTheme(item.id, archetype)
    ?? findTheme(item.description, archetype) ?? DEFAULT_THEME[slot];
  const rank = RARITY_RANK[item.rarity];
  const tier = item.category === 'equipment'
    ? tierForLevel(item.levelReq)
    : Math.max(tierForLevel(item.levelReq), Math.min(5, rank + 1)) as Tier;
  const text = normalise(item.name + ' ' + item.id);
  const wearWord = WEAR_WORDS.some(w => wordAt(text, w));
  const wear = Math.min(1, [0.85, 0.45, 0.15, 0.04, 0, 0][tier] + (wearWord ? 0.35 : 0));
  const look: ItemLook = {
    id: item.id, slot, archetype, theme, tier, ornament: rank, wear, seed: hashId(item.id),
    tint: findTint(item.name), classReq: item.classReq ?? null,
  };
  lookCache.set(item.id, look);
  return look;
}

export function isValidArchetype(look: ItemLook): boolean {
  return (ARCHETYPES[look.slot] as readonly string[]).includes(look.archetype);
}

// ---------------------------------------------------------------------------------------------
// Palettes. A ramp is [shadow, base, light, highlight]. Theme bases come from colours already in
// the game (class cloth, mob and tile colours, rarity CSS) and the HUD gold #c28c49 / #ffe2a2.

export type Ramp = readonly [string, string, string, string];
export interface GearPalette {
  /** Soft goods: cloth, leather, bun, wood grain. */
  cloth: Ramp;
  /** Hard goods: blades, plates, rings. */
  metal: Ramp;
  /** Trim, bindings and handles. */
  trim: Ramp;
  /** Gems, liquids, glows. */
  accent: Ramp;
  /** Grips and shafts. */
  grip: Ramp;
  gold: Ramp;
  ink: string;
}

type ThemeBase = readonly [cloth: string, metal: string, accent: string, trim: string];
const THEME_BASE: Record<Theme, ThemeBase> = {
  hotdog: ['#d9a25a', '#b9503a', '#f2c63a', '#c8382e'],
  pizza: ['#d99a4e', '#f2c84a', '#c8382e', '#8a4a24'],
  holy: ['#efe6cf', '#e8d9a0', '#fff6c8', '#c28c49'],
  plasma: ['#3e4a6e', '#8fa3b8', '#5ff0d2', '#b06af0'],
  star: ['#33356e', '#6d74b0', '#ffe08a', '#c28c49'],
  brass: ['#7a5a3a', '#c9a24a', '#8fe0f0', '#6a4a2a'],
  tide: ['#2f7f86', '#7fc4c0', '#f1e6f4', '#e08a7a'],
  magma: ['#7a2e24', '#4a3238', '#ff8a3c', '#ffcf5a'],
  obsidian: ['#3a3048', '#2c2836', '#ff7a3c', '#7a6aa0'],
  frost: ['#9cc7e0', '#b8e4f2', '#e8fbff', '#5a8ac0'],
  storm: ['#c9d6ea', '#9fb4d8', '#fff2a0', '#5a78b8'],
  slime: ['#6cc05a', '#8fd47a', '#d8ffb0', '#3f8a4a'],
  spore: ['#c8584a', '#d8c4a4', '#f5e6c8', '#7a4a6a'],
  bone: ['#d8cfb0', '#e0d6b8', '#8fe0c0', '#6a5a48'],
  shadow: ['#4a3d6a', '#5a5a78', '#b07af0', '#2a2440'],
  royal: ['#903d4a', '#c9ccd8', '#ffe2a2', '#c28c49'],
  gold: ['#c28c49', '#e0b050', '#fff2b0', '#8a5a2a'],
  crystal: ['#4a6ab8', '#9cc0e0', '#72dfde', '#c0d8f0'],
  maple: ['#d8662f', '#b07a4a', '#f2b04a', '#7a3a24'],
  bamboo: ['#8fb860', '#c8b070', '#e8e0a0', '#5a7a3a'],
  fur: ['#b8a088', '#8a8a90', '#efe4d0', '#6a5040'],
  rust: ['#7a5a48', '#8a5a3c', '#c07a4a', '#4a3a30'],
  copper: ['#8a6040', '#b8703f', '#e8a070', '#5a3a2a'],
  steel: ['#5a6a80', '#a9bccb', '#e8f4ff', '#4a5468'],
  iron: ['#6a6058', '#7d8590', '#b8c0c8', '#4a4a50'],
  leather: ['#8d6347', '#7d8590', '#c49b67', '#55454a'],
  wood: ['#9b6b3e', '#8a8a90', '#c89a5a', '#5a3e28'],
  silk: ['#6a58a8', '#b0a8c8', '#c8b8f0', '#c28c49'],
  cloth: ['#a08365', '#8a8078', '#c6af86', '#68584f'],
  herbal: ['#6fb070', '#a0a8a0', '#d8f0c0', '#3f6a3a'],
};
const CLASS_CLOTH: Record<PlayerClass, string> = { Warrior: '#903d4a', Mage: '#56458c', Archer: '#396957' };
const GRUBBY = '#7a6a58', RUST = '#8a4f30';
export const GOLD = '#c28c49', GLINT = '#ffe2a2', INK = '#140f1a';

function parse(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function mixHex(a: string, b: string, t: number): string {
  const x = parse(a), y = parse(b);
  return hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
/** Rotate hue by `deg` and scale saturation, keeping lightness. */
export function shiftHex(color: string, deg: number, sat = 1): string {
  const [r, g, b] = parse(color).map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > .5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  h = (h + deg / 360 + 1) % 1;
  s = Math.min(1, s * sat);
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const ch = (t: number) => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  return hex(ch(h + 1 / 3) * 255, ch(h) * 255, ch(h - 1 / 3) * 255);
}

/** Shadow leans cool and purple, light leans warm, as in the hero and mob sprites. */
export function ramp(base: string): Ramp {
  return [mixHex(base, '#1c1430', .42), base, mixHex(base, '#fff4d8', .32), mixHex(base, '#ffffff', .68)];
}

const paletteCache = new Map<string, GearPalette>();

export function gearPalette(look: ItemLook): GearPalette {
  const cached = paletteCache.get(look.id);
  if (cached) return cached;
  const [baseCloth, baseMetal, baseAccent, baseTrim] = THEME_BASE[look.theme];
  const jitter = (look.seed % 23) - 11;
  let cloth = shiftHex(baseCloth, jitter);
  let metal = baseMetal, trim = baseTrim, accent = shiftHex(baseAccent, jitter * .6);
  // Plain fabrics take the class colour so the three starter sets read apart.
  if (look.classReq && ['cloth', 'leather', 'silk', 'wood', 'fur'].includes(look.theme) && look.slot !== 'weapon') {
    cloth = mixHex(cloth, CLASS_CLOTH[look.classReq], look.theme === 'cloth' ? .4 : .25);
  }
  if (look.tint) { cloth = mixHex(cloth, look.tint, .72); accent = look.tint; }
  // Quality: broken gear fades toward grey-brown and rust; premium gear trades trim for gold.
  const fade = [.5, .24, .05, 0, 0, 0][look.tier];
  cloth = shiftHex(mixHex(cloth, GRUBBY, fade), 0, 1 - fade * .5);
  metal = mixHex(metal, look.tier === 0 ? RUST : GRUBBY, [.45, .2, 0, 0, 0, 0][look.tier]);
  if (look.tier >= 3) metal = mixHex(metal, '#ffffff', .08);
  if (look.tier >= 4) trim = GOLD;
  else trim = mixHex(trim, GRUBBY, fade);
  if (look.tier <= 1) accent = mixHex(accent, GRUBBY, look.tier === 0 ? .45 : .2);
  const grip = look.tier >= 4 ? '#3a2a40' : look.tier >= 2 ? '#5a3e30' : '#7a5a40';
  const palette: GearPalette = {
    cloth: ramp(cloth), metal: ramp(metal), trim: ramp(trim), accent: ramp(accent), grip: ramp(grip),
    gold: look.tier >= 4 ? [mixHex(GOLD, '#1c1430', .4), GOLD, GLINT, '#fff8e0'] : ramp(mixHex(GOLD, GRUBBY, .35)),
    ink: INK,
  };
  paletteCache.set(look.id, palette);
  return palette;
}
