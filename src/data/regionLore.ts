import type { MapProp } from '../sim/types';

export interface LoreEntry {
  title: string;
  lines: string[];
}

export const REGIONAL_CRATE_MATERIALS: Readonly<Record<string, string>> = {
  'east-wilds': 'slime_gel',
  'whispering-woods': 'bat_wing',
  'frostpeak-mountains': 'frost_jelly',
  'glacier-ridge': 'snow_fur_pelt',
  'obsidian-cinderlands': 'molten_core',
  'ignis-caldera': 'molten_core',
  'aethermoor-ruins': 'cloud_shroud',
  'storm-sanctuary': 'winged_gel',
  'xenon-expanse': 'plasma_cell',
};

const ZONE_SIGN_LORE: Readonly<Record<string, readonly LoreEntry[]>> = {
  'training-meadow': [{
    title: 'Meadow Waypost',
    lines: [
      'North: Havenbrook Town gates, forge, and apothecary.',
      'East: Slime glades and Whispering Woods. West: Frostpeak snowfields.',
    ],
  }],
  'havenbrook-town': [{
    title: 'Citadel Valley Chronicle',
    lines: [
      'Carved in worn oak: "Havenbrook stands open to every weary traveler."',
      'Scholars still debate whence our faint Traces of Sigma flow, yet peace endures within these walls.',
    ],
  }],
  'east-wilds': [{
    title: 'Ranger Trail Marker',
    lines: [
      'Watch your footing near mossy boulders—slimes gather where morning dew pools.',
      'Beyond the eastern treeline lies Whispering Woods.',
    ],
  }],
  'whispering-woods': [{
    title: 'Moss-Covered Cairn',
    lines: [
      'Lantern-bearers once patrolled this road before Hollowvale fell quiet.',
      'Listen for rustling branches overhead before shadow bats dive.',
    ],
  }],
  'frostpeak-mountains': [{
    title: 'Frostpeak Pass Stake',
    lines: [
      'Keep moving between campfires to shake off the mountain chill.',
      'Climbers speak of an old ice-bound shrine tucked high along the western ridge.',
    ],
  }],
  'glacier-ridge': [{
    title: 'Glacier Watch Marker',
    lines: [
      'Westward causeway leads toward the mustard banners of Royal Frankfurt.',
      'Only seasoned heroes may cross when the giant guards stand aside.',
    ],
  }],
  'obsidian-cinderlands': [{
    title: 'Scorched Mason Plaque',
    lines: [
      'Basalt vents still glow beneath the ash—never linger in molten pools.',
      'Eastward rises the Caldera where Ignis Rex slumbers.',
    ],
  }],
  'ignis-caldera': [{
    title: 'Caldera Rim Warning',
    lines: [
      'The Sovereign of Cinders stirs whenever footsteps echo across the rim.',
      'Stock elixirs before descending into the furnace arena.',
    ],
  }],
  'aethermoor-ruins': [{
    title: 'Weathered Sky Stele',
    lines: [
      'A century ago, bells rang across Aethermoor before the storm sundered its bridges.',
      'Faint script at the base reads: "Even above the clouds, every gift comes from one true Source."',
    ],
  }],
  'storm-sanctuary': [{
    title: 'Tempest Altar Inscription',
    lines: [
      'Old sky-pilgrims wrote of a calm voice that once stilled a gale over these stones.',
      'Ahead waits the Stratus Colossus.',
    ],
  }],
  'reed-ferry': [{
    title: 'Ferryman Tide Post',
    lines: [
      'Reed Lantern Ferry — western gateway of the Southern Silk Road.',
      'Lantern boats drift safe by night; mind the herons along the silt banks.',
    ],
  }],
  'kingfisher-grove': [{
    title: 'Bamboo Road Milestone',
    lines: [
      'Wind through hollow stalks carries footsteps a league away.',
      'Eastward the trail climbs into Cloudstep Tea Terraces.',
    ],
  }],
  'cloudstep-tea': [{
    title: 'Terrace Picking Notice',
    lines: [
      'First-flush leaves steep sweetest after mountain rain.',
      'South of these terraces stands the sealed rift wall; travelers without the key must keep clear.',
    ],
  }],
  'vermilion-kilns': [{
    title: 'Kiln-Road Pilgrim Tablet',
    lines: [
      'Potters recall a quiet stranger who mended a wounded pilgrim beside these red-clay kilns.',
      'He asked no coin, leaving only warm bread, clear water, and unshakable courage.',
    ],
  }],
  'nine-bells': [{
    title: 'Monastery Bell Verse',
    lines: [
      'Nine bronze bells mark the hours from dawn mist to starlight.',
      '"Strength is lent, never boasted; walk humbly along the high slate."',
    ],
  }],
  'brineglass-reach': [{
    title: 'Saltwatch Tide Gauge',
    lines: [
      'Crystallized sea-spray coats these skyward reefs.',
      'Stay inside the market lanterns when the Pearl Regent stirs the tide.',
    ],
  }],
  'dusk-orrery': [{
    title: 'Astrolabe Brass Plate',
    lines: [
      'Star-inlay bridges align once each twilight with the northern meridian.',
      'The Last Astronomer still charts the heavens for the First and the Last.',
    ],
  }],
  'xenon-expanse': [{
    title: 'Zephira Survey Beacon',
    lines: [
      'Telemetry hums in violet pulses across the cratered rift.',
      'Warning: Cosmic Cataclysm surges radiate from the southern Octopus Castle.',
    ],
  }],
  'hot-dog-kingdom': [{
    title: 'Royal Grillfield Edict',
    lines: [
      'By order of the Throne Grill: keep mustard cobbles swept and buns lightly toasted.',
      'Rumors persist of bandaged pizza holdouts camping along the southeastern rim.',
    ],
  }],
  'frankfurt-city': [{
    title: 'Royal Frankfurt Plaza Plaque',
    lines: [
      'Founded under twin banners of relish and gold.',
      'All peaceful travelers may rest their boots beside the capital braziers.',
    ],
  }],
};

export function hashPropSeed(id: string, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function describePropLore(prop: MapProp, zoneId: string, zoneName: string): LoreEntry {
  if (prop.signTitle) return { title: prop.signTitle, lines: prop.signLines ?? [] };
  const h = hashPropSeed(prop.id, 17);
  if (prop.kind === 'star_telescope') {
    return {
      title: `${zoneName} Observatory Brass Scope`,
      lines: [
        'Through the crystal lens, distant constellations drift in crisp pixel parallax.',
        'Marginalia on the brass ring reads: "Every star keeps the measure set by its Maker."',
      ],
    };
  }
  if (prop.kind === 'statue') {
    return {
      title: `Weathered Monument of ${zoneName}`,
      lines: [
        'Chiseled stone worn smooth by wind and rain stands watch over the road.',
        'Travelers leave small cedar tokens at the plinth for safe passage.',
      ],
    };
  }
  if (prop.kind === 'pottery_rack') {
    return {
      title: 'Glazed Kilnware Rack',
      lines: [
        'Rows of vermilion stoneware cool quietly, stamped with the mark of local artisans.',
        'Several water flasks are set aside free for parched pilgrims.',
      ],
    };
  }
  if (prop.kind === 'alien_beacon') {
    return {
      title: 'Rift Resonance Beacon',
      lines: [
        'Crystalline relays hum with translated Zephira telemetry.',
        'Signal status: Containment boundary stable; anomalous Traces detected.',
      ],
    };
  }
  if (prop.kind === 'broken_fountain') {
    return {
      title: 'Ruined Courtyard Fountain',
      lines: [
        'Clear rainwater still gathers in the cracked stone basin.',
        'Faint letters along the rim read: "He leads beside still waters."',
      ],
    };
  }
  const list = ZONE_SIGN_LORE[zoneId];
  if (list && list.length > 0) return list[h % list.length];
  return {
    title: `${zoneName} Waypost`,
    lines: [`A weathered signpost marking the road through ${zoneName}.`],
  };
}
