import type { MobKind, QuestDef } from '../sim/types';
import { sideQuestXpForLevel } from '../sim/xpTables';

type Reward = { itemId: string; qty: number };

interface ExtQuestSpec {
  id: string;
  giver: string;
  title: string;
  level: number;
  prereq?: string;
  text: string;
  gold: number;
  items?: Reward[];
  kind:
    | { type: 'talk' }
    | { type: 'kill'; mob: MobKind; count: number; zones: string[] }
    | { type: 'deliver'; itemId: string; count: number; zones: string[] };
}

function buildQuest(spec: ExtQuestSpec): QuestDef {
  const base: QuestDef = {
    id: spec.id,
    giverNpcId: spec.giver,
    title: spec.title,
    minLevel: spec.level,
    description: spec.text,
    objectiveType: spec.kind.type,
    requiredCount: spec.kind.type === 'talk' ? 1 : spec.kind.count,
    rewardXp: sideQuestXpForLevel(spec.level),
    rewardGold: spec.gold,
  };
  if (spec.prereq) base.prereqQuestId = spec.prereq;
  if (spec.items) base.rewardItems = spec.items;
  if (spec.kind.type === 'kill') {
    base.targetMob = spec.kind.mob;
    base.objectiveZoneIds = spec.kind.zones;
  } else if (spec.kind.type === 'deliver') {
    base.deliveryItemId = spec.kind.itemId;
    base.objectiveZoneIds = spec.kind.zones;
  }
  return base;
}

const DUSK = ['dusk-orrery'];
const XENON = ['xenon-expanse'];
const FRANK = ['hot-dog-kingdom'];

const SPECS_51_60: readonly ExtQuestSpec[] = [
  {
    id: 'q_ext_51_1', giver: 'npc_orrery_bell_wizard', level: 51, gold: 1350,
    title: 'The Silent Chime (1/3): Cracked Pendulum',
    text: 'Bellkeeper Ondrel says stray Dial Wisps have nested inside the Dusk Bell and thrown its swing off true. Clear 6 Dial Wisps around Dusk Orrery.',
    kind: { type: 'kill', mob: 'dial_wisp', count: 6, zones: DUSK },
    items: [{ itemId: 'blackstar_tea', qty: 2 }],
  },
  {
    id: 'q_ext_51_2', giver: 'npc_orrery_bell_wizard', level: 52, prereq: 'q_ext_51_1', gold: 1550,
    title: 'The Silent Chime (2/3): Brass Counterweight',
    text: 'To rebalance the striker arm, Ondrel needs heavy gearwork forged from the old watch. Bring him 3 Escapement Teeth from Brass Knights.',
    kind: { type: 'deliver', itemId: 'escapement_tooth', count: 3, zones: DUSK },
  },
  {
    id: 'q_ext_51_3', giver: 'npc_orrery_bell_wizard', level: 53, prereq: 'q_ext_51_2', gold: 1750,
    title: 'The Silent Chime (3/3): Ringing the Evening Watch',
    text: 'The counterweight fits to the hair. Stand beside Bellkeeper Ondrel as the Dusk Bell sounds its first clean note in twenty years.',
    kind: { type: 'talk' },
    items: [{ itemId: 'sidereal_fruit', qty: 2 }, { itemId: 'ratchet_oil', qty: 2 }],
  },
  {
    id: 'q_ext_51_4', giver: 'npc_drifter_star-houses', level: 56, gold: 1500,
    title: 'Ned’s Lost Compass (1/3): A Needle That Points Nowhere',
    text: 'Quiet Ned sits by the Star Houses parapet turning a brass compass in his palms. Hear why its needle has spun in circles ever since he climbed the sky stairs.',
    kind: { type: 'talk' },
  },
  {
    id: 'q_ext_51_5', giver: 'npc_drifter_star-houses', level: 57, prereq: 'q_ext_51_4', gold: 1850,
    title: 'Ned’s Lost Compass (2/3): Moth-Dust Polish',
    text: 'Ned says the observatory glare blinds ordinary glass, but powdered Eclipse Moth scales tint a crystal calm. Bring him 3 Shadow Scales.',
    kind: { type: 'deliver', itemId: 'shadow_scale', count: 3, zones: DUSK },
  },
  {
    id: 'q_ext_51_6', giver: 'npc_drifter_star-houses', level: 58, prereq: 'q_ext_51_5', gold: 2100,
    title: 'Ned’s Lost Compass (3/3): True North of the Orrery',
    text: 'With the glass tinted, Ned only needs a quiet sky to take one honest bearing. Drive off 6 Eclipse Moths hovering along the observatory bridges.',
    kind: { type: 'kill', mob: 'eclipse_moth', count: 6, zones: DUSK },
    items: [{ itemId: 'borrowed_minute', qty: 2 }],
  },
  {
    id: 'q_ext_51_7', giver: 'npc_star_mica', level: 51, gold: 1300,
    title: 'Lanterns Along the Bridge',
    text: 'Lamplighter Mica says the wind across the star-inlay bridges eats a wick every night. Deliver 3 Dial Filaments from Dial Wisps to restring the bridge lamps.',
    kind: { type: 'deliver', itemId: 'dial_filament', count: 3, zones: DUSK },
    items: [{ itemId: 'blackstar_tea', qty: 2 }],
  },
  {
    id: 'q_ext_51_8', giver: 'npc_orrery_dog', level: 52, gold: 1250,
    title: 'Astro’s Stolen Chew-Gear',
    text: 'Astro barks frantically toward the bronze arches: glowing Dial Wisps swooped down and ran off with his favourite brass training ring. Scatter 5 Dial Wisps.',
    kind: { type: 'kill', mob: 'dial_wisp', count: 5, zones: DUSK },
  },
  {
    id: 'q_ext_51_9', giver: 'hamlet-host-star-houses', level: 54, gold: 1600,
    title: 'Sweeping the Sundial Steps',
    text: 'Neighbour Miri Cedarvale cannot sweep the sundial courtyard while Brass Knights march straight through the flowerboxes. Defeat 6 Brass Knights.',
    kind: { type: 'kill', mob: 'brass_knight', count: 6, zones: DUSK },
  },
  {
    id: 'q_ext_51_10', giver: 'npc_star_quartz', level: 55, gold: 1700,
    title: 'Oiling the Equatorial Ring',
    text: 'Stargazer Quartz says the bronze sky-globe has seized up half a degree short of autumn. Bring 2 bottles of Ratchet Oil from Brass Knights.',
    kind: { type: 'deliver', itemId: 'ratchet_oil', count: 2, zones: DUSK },
  },
  {
    id: 'q_ext_51_11', giver: 'npc_clockwarden', level: 57, gold: 1800,
    title: 'Midnight Tea Ration',
    text: 'Clockwarden Ivo’s night watch runs long when the clouds clear. Deliver 2 Blackstar Teas recovered from wandering Dial Wisps.',
    kind: { type: 'deliver', itemId: 'blackstar_tea', count: 2, zones: DUSK },
  },
  {
    id: 'q_ext_51_12', giver: 'npc_star_mica', level: 59, gold: 2050,
    title: 'Wings in the Lamp-Glass',
    text: 'Eclipse Moths keep crowding the dome lanterns and drinking every spark of starlight. Clear 7 Eclipse Moths from Dusk Orrery.',
    kind: { type: 'kill', mob: 'eclipse_moth', count: 7, zones: DUSK },
    items: [{ itemId: 'sidereal_fruit', qty: 2 }],
  },
  {
    id: 'q_ext_51_13', giver: 'npc_orrery_bell_wizard', level: 60, gold: 2800,
    title: 'Echo of the Last Astronomer',
    text: 'Ondrel hears a heavy hum vibrating through the bell frame whenever the zenith dome turns. Defeat the Last Astronomer to steady the tower.',
    kind: { type: 'kill', mob: 'last_astronomer', count: 1, zones: DUSK },
    items: [{ itemId: 'borrowed_minute', qty: 3 }],
  },
];

const SPECS_61_70: readonly ExtQuestSpec[] = [
  {
    id: 'q_ext_61_1', giver: 'npc_space_knight_out_w', level: 62, gold: 2400,
    title: 'Garrison of the Wall (1/3): Tempering the Watch',
    text: 'Space Knight Vaelor says the outer Rift Gate winches grind whenever the wind shifts south. Bring 3 Escapement Teeth from Dusk Orrery Brass Knights to refit the gears.',
    kind: { type: 'deliver', itemId: 'escapement_tooth', count: 3, zones: DUSK },
  },
  {
    id: 'q_ext_61_2', giver: 'npc_space_knight_in_w', level: 63, prereq: 'q_ext_61_1', gold: 2700,
    title: 'Garrison of the Wall (2/3): Static on the Ramparts',
    text: 'Space Knight Zyra reports Plasma Monsters clinging to the inner wall relays and tripping every alarm. Defeat 6 Plasma Monsters in the Xenon Expanse.',
    kind: { type: 'kill', mob: 'plasma_fiend', count: 6, zones: XENON },
    items: [{ itemId: 'nebula_ration', qty: 2 }],
  },
  {
    id: 'q_ext_61_3', giver: 'npc_space_knight_in_e', level: 64, prereq: 'q_ext_61_2', gold: 3000,
    title: 'Garrison of the Wall (3/3): Changing of the Guard',
    text: 'With the relays quiet, Space Knight Threx invites you to sign the Rift Wall patrol ledger and claim the garrison’s commendation.',
    kind: { type: 'talk' },
    items: [{ itemId: 'alien_shield_chip', qty: 2 }, { itemId: 'alien_plasma_tonic', qty: 2 }],
  },
  {
    id: 'q_ext_61_4', giver: 'npc_harbor_vexa', level: 66, gold: 2800,
    title: 'Skiff Calibration (1/3): Cold Thrusters',
    text: 'Pilot Vexa is kneeling beside a dusty survey skiff at Xenon Harbor. Hear her plan to wake its engines for a low patrol along the wall.',
    kind: { type: 'talk' },
  },
  {
    id: 'q_ext_61_5', giver: 'npc_harbor_vexa', level: 67, prereq: 'q_ext_61_4', gold: 3200,
    title: 'Skiff Calibration (2/3): Siphoning Spare Cells',
    text: 'The skiff’s capacitors are bone dry. Bring Vexa 4 Crackling Plasma Cells from Plasma Monsters in the Xenon Expanse.',
    kind: { type: 'deliver', itemId: 'plasma_cell', count: 4, zones: XENON },
  },
  {
    id: 'q_ext_61_6', giver: 'npc_harbor_vexa', level: 68, prereq: 'q_ext_61_5', gold: 3600,
    title: 'Skiff Calibration (3/3): Clearing the Flight Corridor',
    text: 'Vexa’s thrusters hum cleanly, but Plasma Monsters drift right across the launch lane. Clear 8 Plasma Monsters from the Xenon Expanse.',
    kind: { type: 'kill', mob: 'plasma_fiend', count: 8, zones: XENON },
    items: [{ itemId: 'star_nectar_vial', qty: 2 }],
  },
  {
    id: 'q_ext_61_7', giver: 'npc_star_quartz', level: 61, gold: 2200,
    title: 'Ephemeris of the Rift',
    text: 'Quartz wants to ink the southern sky-rift onto the master chart before the season turns. Bring 3 Shadow Scales from Eclipse Moths for pitch-black ink.',
    kind: { type: 'deliver', itemId: 'shadow_scale', count: 3, zones: DUSK },
  },
  {
    id: 'q_ext_61_8', giver: 'npc_clockwarden', level: 62, gold: 2350,
    title: 'Recalibrating the Great Gears',
    text: 'Even after the zenith reset, rogue Brass Knights rattle the lower galleries. Clear 8 Brass Knights in Dusk Orrery.',
    kind: { type: 'kill', mob: 'brass_knight', count: 8, zones: DUSK },
  },
  {
    id: 'q_ext_61_9', giver: 'npc_drifter_star-houses', level: 64, gold: 2600,
    title: 'A Message Across the Sky',
    text: 'Quiet Ned wants to signal down to the wall watch, but Eclipse Moths blot out his lantern beam. Defeat 8 Eclipse Moths in Dusk Orrery.',
    kind: { type: 'kill', mob: 'eclipse_moth', count: 8, zones: DUSK },
  },
  {
    id: 'q_ext_61_10', giver: 'npc_space_knight_in_e', level: 65, gold: 2900,
    title: 'Rift Perimeter Sweep',
    text: 'Space Knight Threx asks for a clean sweep outside the inner gate before the next supply caravan crosses. Defeat 7 Plasma Monsters.',
    kind: { type: 'kill', mob: 'plasma_fiend', count: 7, zones: XENON },
  },
  {
    id: 'q_ext_61_11', giver: 'npc_drifter_xenon-aurora', level: 67, gold: 3100,
    title: 'Hob’s Salvage Ledger',
    text: 'Hob the Collector trades salvaged energy cells for clean water filters at the habitat edge. Bring Hob 3 Crackling Plasma Cells.',
    kind: { type: 'deliver', itemId: 'plasma_cell', count: 3, zones: XENON },
  },
  {
    id: 'q_ext_61_12', giver: 'npc_harbor_quill', level: 69, gold: 3500,
    title: 'Pier Beacon Maintenance',
    text: 'Dockmaster Quill-7 says Plasma Monsters keep chewing the mooring cables at Xenon Harbor. Defeat 10 Plasma Monsters.',
    kind: { type: 'kill', mob: 'plasma_fiend', count: 10, zones: XENON },
    items: [{ itemId: 'alien_plasma_tonic', qty: 2 }],
  },
  {
    id: 'q_ext_61_13', giver: 'npc_alien_chef', level: 70, gold: 3200,
    title: 'First Taste of Zephira',
    text: 'Chef Zylo insists no newcomer crosses the containment wall on an empty stomach. Speak with Zylo at Zephira Star-Bistro for a warm welcome bowl.',
    kind: { type: 'talk' },
    items: [{ itemId: 'nebula_ration', qty: 3 }],
  },
];

const SPECS_91_100: readonly ExtQuestSpec[] = [
  {
    id: 'q_ext_91_1', giver: 'npc_frank_archivist', level: 91, gold: 6200,
    title: 'The Royal Recipe Vault (1/3): Missing Spice Folio',
    text: 'Archivist Senfwick discovered that Hot Dog Elite Knights marched off with the palace’s oldest seasoning folio. Defeat 8 Hot Dog Elite Knights to recover the pages.',
    kind: { type: 'kill', mob: 'hotdog_knight', count: 8, zones: FRANK },
  },
  {
    id: 'q_ext_91_2', giver: 'npc_frank_taster', level: 92, prereq: 'q_ext_91_1', gold: 6800,
    title: 'The Royal Recipe Vault (2/3): Relish Reduction',
    text: 'Royal Taster Wurstley wants to brew the pre-coronation relish glaze from the recovered folio. Bring him 4 Relish Dragon Scales from Hot Dog Dragons.',
    kind: { type: 'deliver', itemId: 'hotdog_relish_scale', count: 4, zones: FRANK },
  },
  {
    id: 'q_ext_91_3', giver: 'hotdog_chef', level: 93, prereq: 'q_ext_91_2', gold: 7600,
    title: 'The Royal Recipe Vault (3/3): Supper for the Whole City',
    text: 'Grand Grill-Chef Brattin has set kettles steaming in every square of Royal Frankfurt. Speak with Brattin as the restored recipe feeds the city.',
    kind: { type: 'talk' },
    items: [{ itemId: 'royal_hot_dog', qty: 5 }, { itemId: 'mustard_tonic', qty: 3 }],
  },
  {
    id: 'q_ext_91_4', giver: 'hamlet-host-pizza-outpost', level: 96, gold: 7200,
    title: 'Truce of Crust and Bun (1/3): Olive’s Peace Parcel',
    text: 'Captain Margherita says Little Olive baked a rosemary flatbread to send to Princess Bunhilde in Royal Frankfurt. Speak with Captain Margherita to carry the truce offer.',
    kind: { type: 'talk' },
  },
  {
    id: 'q_ext_91_5', giver: 'pizza_guard_quattro', level: 97, prereq: 'q_ext_91_4', gold: 8200,
    title: 'Truce of Crust and Bun (2/3): Escorting the Bread Wagon',
    text: 'Guard Quattro refuses to let the peace wagon roll while Hot Dog Dragons swoop over the causeway road. Defeat 10 Hot Dog Dragons.',
    kind: { type: 'kill', mob: 'hotdog_dragon', count: 10, zones: FRANK },
    items: [{ itemId: 'power_elixir', qty: 2 }],
  },
  {
    id: 'q_ext_91_6', giver: 'hotdog_princess', level: 98, prereq: 'q_ext_91_5', gold: 9000,
    title: 'Truce of Crust and Bun (3/3): One Table for Two Peoples',
    text: 'The wagon reached Royal Frankfurt without a scorch mark. Speak with Princess Bunhilde as the kingdom and the Pizza Outpost break bread at one table.',
    kind: { type: 'talk' },
    items: [{ itemId: 'royal_hot_dog', qty: 6 }, { itemId: 'power_elixir', qty: 3 }],
  },
  {
    id: 'q_ext_91_7', giver: 'hotdog_biscuit', level: 91, gold: 5800,
    title: 'Biscuit’s Lost Collar-Bun',
    text: 'Biscuit whimpers and paws toward Relish Meadows—wild Hot Dog Dogs chased him away from his favourite nap stump. Clear 8 Hot Dog Dogs.',
    kind: { type: 'kill', mob: 'hotdog_dog', count: 8, zones: FRANK },
  },
  {
    id: 'q_ext_91_8', giver: 'hotdog_smith', level: 92, gold: 6400,
    title: 'Reforging the Skewers',
    text: 'Forgemaster Grillwright is melting captured lances into bread-peels for Stale Bun Hollow’s cold ovens. Deliver 4 Frank Lance Tips from Hot Dog Elite Knights.',
    kind: { type: 'deliver', itemId: 'hotdog_lance_tip', count: 4, zones: FRANK },
  },
  {
    id: 'q_ext_91_9', giver: 'hotdog_scout', level: 94, gold: 7400,
    title: 'Clearing the Ketchup Crags',
    text: 'Ranger Wienna says Hot Dog Dragons have made the crag paths impassable for supply mules. Defeat 10 Hot Dog Dragons.',
    kind: { type: 'kill', mob: 'hotdog_dragon', count: 10, zones: FRANK },
    items: [{ itemId: 'mustard_tonic', qty: 2 }],
  },
  {
    id: 'q_ext_91_10', giver: 'pizza_medic', level: 95, gold: 7000,
    title: 'Warm Poultices for the Outpost',
    text: 'Medic Calzonia grinds toasted bun crusts into warm soothing poultices for the outpost’s wounded. Deliver 4 Golden Bun Crusts from Hot Dog Dogs.',
    kind: { type: 'deliver', itemId: 'hotdog_bun_crust', count: 4, zones: FRANK },
  },
  {
    id: 'q_ext_91_11', giver: 'hotdog_gate_knight', level: 96, gold: 7800,
    title: 'Holding the Mustard Causeway',
    text: 'Sir Relishton reports stubborn Elite Knights still marching drills near the western causeway. Defeat 10 Hot Dog Elite Knights.',
    kind: { type: 'kill', mob: 'hotdog_knight', count: 10, zones: FRANK },
  },
  {
    id: 'q_ext_91_12', giver: 'pizza_archer_pepperonia', level: 98, gold: 8400,
    title: 'Scales for the Watchtower Roof',
    text: 'Archer Pepperonia wants heatproof shingles before the next cinder-wind blows south. Deliver 5 Relish Dragon Scales from Hot Dog Dragons.',
    kind: { type: 'deliver', itemId: 'hotdog_relish_scale', count: 5, zones: FRANK },
  },
  {
    id: 'q_ext_91_13', giver: 'hotdog_herald', level: 99, gold: 12000,
    title: 'Champion of the Throne Grill',
    text: 'Herald Mustardine announces a grand trial of honour atop Throne Hill so the kingdom remembers who broke the oath’s curse. Defeat King Frankfurt the Everlasting.',
    kind: { type: 'kill', mob: 'frank_king', count: 1, zones: FRANK },
    items: [{ itemId: 'power_elixir', qty: 5 }, { itemId: 'weapon_scroll_30', qty: 1 }],
  },
];

export const BRACKET_SIDE_QUESTS: QuestDef[] = [
  ...SPECS_51_60.map(buildQuest),
  ...SPECS_61_70.map(buildQuest),
  ...SPECS_91_100.map(buildQuest),
];
