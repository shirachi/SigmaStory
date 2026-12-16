import type { MobKind, PlayerClass, QuestDef } from '../sim/types';
import { sideQuestXpForLevel } from '../sim/xpTables';
import { MOB_LOOT_TABLES } from './items';
import { RING_QUEST_REWARDS, SET_QUEST_REWARDS, setPieceId } from './gearExpansion';
import { PIZZA_OUTPOST_STEPS } from './pizzaQuests';

type Reward = { itemId: string; qty: number };
type Base = { giver: string; name: string; level: number; text: string; items?: Reward[]; byClass?: Record<PlayerClass, string> };
export type Step = Base & (
  | { talk: MobKind }
  | { kill: MobKind; count: number; zones: string[] }
  | { deliver: string; count: number; from: MobKind; zones: string[] }
);

const PAY: Partial<Record<MobKind, readonly [xp: number, gold: number]>> = {
  slime: [12, 6.5], goblin: [18, 9.5], mushroom: [22, 12], bat: [32, 17], snow_slime: [28, 15.5],
  snow_goblin: [40, 22], frost_wolf: [50, 27], skeleton: [62, 33], magma_golem: [88, 48], crag_hopper: [74, 38],
  cloud_zombie: [96, 58], reed_heron: [115, 50.5], bamboo_marten: [165, 59.5], tea_hare: [225, 70.5],
  cinder_gecko: [305, 81], bell_crane: [530, 92.5], tide_crab: [800, 93], reef_lancer: [1000, 104],
  brine_seer: [1200, 119], dial_wisp: [680, 127.5], brass_knight: [780, 142.5], eclipse_moth: [880, 157.5],
  plasma_fiend: [10400, 320], space_reindeer: [17600, 375], clown_astronaut: [24600, 445],
  hotdog_dog: [30000, 480], hotdog_knight: [36000, 535], hotdog_dragon: [42000, 610],
};
const BOSS_REF: Partial<Record<MobKind, MobKind>> = {
  cloud_colossus: 'cloud_zombie', kilnmaster: 'cinder_gecko', bell_keeper: 'bell_crane',
  pearl_regent: 'brine_seer', xenon_octopus: 'clown_astronaut', frank_king: 'hotdog_dragon',
};

const nice = (v: number) => { const step = v < 100 ? 5 : v < 1000 ? 10 : v < 10000 ? 50 : v < 100000 ? 500 : 1000; return Math.max(step, Math.round(v / step) * step); };

export function payFor(step: Step): { rewardXp: number; rewardGold: number } {
  let ref: MobKind, kills: number;
  if ('talk' in step) { ref = step.talk; kills = 3; }
  else if ('kill' in step) {
    const boss = BOSS_REF[step.kill];
    ref = boss ?? step.kill;
    kills = boss ? 15 : 8 + Math.max(0, step.count - 8) * 0.5;
  } else {
    ref = step.from;
    const chance = MOB_LOOT_TABLES[step.from]?.find(d => d.itemId === step.deliver)?.chance ?? 0.5;
    kills = Math.max(6, (step.count / chance) * 0.8);
  }
  const [, gold] = PAY[ref] ?? [0, 0];
  return { rewardXp: sideQuestXpForLevel(step.level), rewardGold: nice(gold * kills * 1.5) };
}

function line(prefix: string, label: string, steps: Step[], firstPrereq?: string): QuestDef[] {
  return steps.map((step, i) => {
    const quest: QuestDef = {
      id: `q_town_${prefix}_${i + 1}`,
      giverNpcId: step.giver,
      title: `${label} (${i + 1}/${steps.length}): ${step.name}`,
      minLevel: step.level,
      description: step.text,
      objectiveType: 'talk' in step ? 'talk' : 'kill' in step ? 'kill' : 'deliver',
      requiredCount: 'talk' in step ? 1 : step.count,
      ...payFor(step),
    };
    const prereq = i === 0 ? firstPrereq : `q_town_${prefix}_${i}`;
    if (prereq) quest.prereqQuestId = prereq;
    if ('kill' in step) { quest.targetMob = step.kill; quest.objectiveZoneIds = step.zones; }
    if ('deliver' in step) { quest.deliveryItemId = step.deliver; quest.objectiveZoneIds = step.zones; }
    if (step.items) quest.rewardItems = step.items;
    if (step.byClass) quest.rewardByClass = step.byClass;
    return quest;
  });
}

const gear = (Warrior: string, Mage: string, Archer: string): Record<PlayerClass, string> => ({ Warrior, Mage, Archer });

const HAVENBROOK = line('havenbrook', 'Havenbrook Lantern Night', [
  { giver: 'npc_hb_mayor', name: 'The Lamp at the Top of the Hill', level: 3, talk: 'goblin',
    text: 'Mayor Fennick Ashgrove is fretting in the town square. Havenbrook’s hundredth Lantern Night is days away, and last night the Founders’ Lamp at the top of the hill went dark for the first time in a century. Hear him out.',
    items: [{ itemId: 'apple_snack', qty: 3 }] },
  { giver: 'npc_hb_lamplighter', name: 'Two Hundred Panes', level: 3, deliver: 'slime_gel', count: 6, from: 'slime', zones: ['east-wilds'],
    text: 'Lamplighter Odile must reseal two hundred lantern panes before the festival, and nothing seals glass like slime gel. Bring her 6 Green Slime Gel from the slimes of the East Wilds.' },
  { giver: 'npc_hb_lamplighter', name: 'Wick Thieves', level: 4, kill: 'goblin', count: 10, zones: ['east-wilds'],
    text: 'Baby Goblins in the East Wilds keep raiding Odile’s wick crates. They wear the wicks as moustaches. Defeat 10 Baby Goblins so the lamp carts can roll safely.',
    items: [{ itemId: 'hp_pot_s', qty: 5 }] },
  { giver: 'npc_hb_archivist', name: 'Spore-Light', level: 5, deliver: 'spore_cap', count: 6, from: 'mushroom', zones: ['east-wilds', 'whispering-woods'],
    text: 'Archivist Pemberton believes the cold Founders’ Lamp carries writing in the old sky-script, which only shows under spore-light. Bring him 6 Glowing Spore Caps from Forest Mushrooms.' },
  { giver: 'npc_hb_archivist', name: 'Words on the Cold Lamp', level: 6, talk: 'mushroom',
    text: 'Under the spore-light, faded words appear around the lamp’s rim: a list of founders, and the name of the one who carried the flame. Speak with Archivist Pemberton to hear what they say.' },
  { giver: 'npc_hb_nan', name: 'The First Lamp-Bearer', level: 7, talk: 'bat',
    text: 'The lamp-bearer’s name was Clover. Visit Old Nan Clover, whose grandmother carried the lamp down the sky stairs from Aethermoor a hundred years ago, and listen to the story as it was told to her.',
    items: [{ itemId: 'bao_dumpling', qty: 4 }] },
  { giver: 'npc_captain_vance', name: 'Guarding the Festival Road', level: 8, kill: 'bat', count: 12, zones: ['whispering-woods', 'glacier-ridge'],
    text: 'Captain Vance wants the festival road guarded. Shadow Bats from Whispering Woods and Glacier Ridge keep snuffing the outer lamps. Defeat 12 Shadow Bats.',
    items: [{ itemId: 'iron_guard_pill', qty: 3 }, { itemId: 'hp_pot_m', qty: 4 }] },
  { giver: 'npc_hb_lamplighter', name: 'A Lens of Frozen Light', level: 9, deliver: 'frost_jelly', count: 5, from: 'snow_slime', zones: ['frostpeak-mountains', 'glacier-ridge'],
    text: 'The Founders’ Lamp’s lens cracked when the flame died. Odile says a Frozen Slime Crystal ground thin makes the clearest lens there is. Bring her 5 from the Snow Slimes of Frostpeak or Glacier Ridge.' },
  { giver: 'npc_blacksmith', name: 'A Cage That Never Cracks', level: 12, deliver: 'molten_core', count: 4, from: 'magma_golem', zones: ['obsidian-cinderlands'],
    text: 'Blacksmith Borin will forge a new lamp cage that can hold any flame without cracking, but only with Magma Golem Cores from the Obsidian Cinderlands. Bring him 4.',
    items: [{ itemId: 'weapon_scroll_70', qty: 1 }] },
  { giver: 'npc_hb_archivist', name: 'The Beacon of Aethermoor', level: 13, talk: 'magma_golem',
    text: 'Pemberton has finished the translation. The founders kindled their lamp from the great beacon of Aethermoor, and only an ember from that same beacon can relight it. Speak with him to plan the climb up the sky stairs.' },
  { giver: 'npc_scout', name: 'Wardens Who Never Left', level: 14, kill: 'cloud_zombie', count: 12, zones: ['aethermoor-ruins'],
    text: 'Scout Kael will lead the way to Aethermoor Ruins, where the old town wardens still walk their rounds as Cloud Zombies. Defeat 12 of them to reach the beacon square.',
    items: [{ itemId: 'sky_cloud_cake', qty: 2 }] },
  { giver: 'npc_hb_archivist', name: 'Wrapped in Cloud', level: 15, deliver: 'cloud_shroud', count: 5, from: 'cloud_zombie', zones: ['aethermoor-ruins'],
    text: 'An ember from the beacon must travel wrapped in something that has never touched the ground. Bring Pemberton 5 Tattered Cloud Shrouds from Aethermoor’s Cloud Zombies.' },
  { giver: 'npc_mentor', name: 'The Storm That Drove Them Down', level: 17, kill: 'cloud_colossus', count: 1, zones: ['storm-sanctuary'],
    text: 'Elder Marcus explains that the storm which drove the founders from the sky never truly faded. It gathered into the Stratus Colossus of Storm Sanctuary. Defeat it so the ember can be carried down through calm air.',
    items: [{ itemId: 'golden_elixir', qty: 2 }] },
  { giver: 'npc_hb_mayor', name: 'The Hundredth Lantern Night', level: 18,  talk: 'cloud_zombie',
    text: 'Bring the ember home. Mayor Ashgrove relights the Founders’ Lamp and Havenbrook glows from the bottom of the hill to the top. Old Nan reads the last line of the inscription aloud: “This light was given to us, not made by us. Pass it on.”',
    items: [{ itemId: 'bao_noodle_bowl', qty: 2 }],
    byClass: gear('storm_titan_ring', 'zephyr_spell_ring', 'sky_hawk_ring') },
], 'q_first_steps');

const ZEPHIRA = line('zephira', 'Zephira Homeward', [
  { giver: 'npc_alien_envoy', name: 'Strangers Who Stayed', level: 70, talk: 'plasma_fiend',
    text: 'High Envoy Lyrix tells the colony’s story. Three generations ago a Zephiran ship fell into the Xenon Expanse, and its crew built a home from the wreck. Hear her out.' },
  { giver: 'npc_alien_scholar', name: 'The Homeward Beacon', level: 71, talk: 'plasma_fiend',
    text: 'Astro-Scholar Nemi has found the old ship’s Homeward Beacon in the archive records, a transmitter built to call the homeworld. It has been dark since the crash. Speak with her.' },
  { giver: 'npc_zeph_navigator', name: 'Conduit Nests', level: 72, kill: 'plasma_fiend', count: 12, zones: ['xenon-expanse'],
    text: 'Navigator Oon reports Plasma Monsters nesting in the beacon’s power conduits, drinking the last of its charge. Defeat 12 Plasma Monsters in the Xenon Expanse.',
    items: [{ itemId: 'alien_plasma_tonic', qty: 2 }] },
  { giver: 'npc_alien_smith', name: 'Stolen Charge', level: 73, deliver: 'plasma_cell', count: 8, from: 'plasma_fiend', zones: ['xenon-expanse'],
    text: 'Forgemaster Vex can refill the beacon’s cells with the energy the monsters stole. Bring Vex 8 Crackling Plasma Cells.' },
  { giver: 'npc_alien_chef', name: 'Homesick Stew', level: 74, talk: 'plasma_fiend',
    text: 'Chef Zylo cooks a stew from the recipe of a planet he has never seen. Over the bowls the colonists argue: if the beacon calls a ship, should Zephira leave? Share supper with Zylo.',
    items: [{ itemId: 'nebula_ration', qty: 4 }] },
  { giver: 'npc_zeph_navigator', name: 'Hooves in the Antenna Field', level: 76, kill: 'space_reindeer', count: 10, zones: ['xenon-expanse'],
    text: 'Herds of Space Reindeer trample the antenna field every night, mistaking the dishes for salt licks. Defeat 10 Space Reindeer so Oon can realign the field.' },
  { giver: 'npc_alien_smith', name: 'Tuning Forks of Antler', level: 77, deliver: 'star_antler_shard', count: 6, from: 'space_reindeer', zones: ['xenon-expanse'],
    text: 'Vex needs tuning forks that ring at the beacon’s frequency, and Cosmic Antler Shards hum at exactly the right pitch. Bring Vex 6.' },
  { giver: 'npc_zeph_comms', name: 'Static and Singing', level: 78, talk: 'space_reindeer',
    text: 'Comms Officer Tisk powers up the beacon for the first time in three generations. The sky answers with static and then, very faintly, something like a reply. Speak with Tisk.',
    items: [{ itemId: 'star_nectar_vial', qty: 2 }] },
  { giver: 'npc_zeph_comms', name: 'Honk Interference', level: 80, kill: 'clown_astronaut', count: 10, zones: ['xenon-expanse'],
    text: 'Clown Astronauts have found the beacon frequency and flood it with honking broadcasts. Defeat 10 of them so the reply can come through.' },
  { giver: 'npc_alien_scholar', name: 'Decoding the Jesters', level: 81, deliver: 'jester_visor', count: 6, from: 'clown_astronaut', zones: ['xenon-expanse'],
    text: 'Nemi wants to know what the clowns were broadcasting. Bring her 6 Clown Astro Visors so she can strip out the honking and recover the true signal.' },
  { giver: 'npc_zeph_kip', name: 'Who Will Hum to the Reindeer?', level: 82, talk: 'clown_astronaut',
    text: 'Kip has heard everyone talking about going home. Kip was born here and has one question nobody has answered: if Zephira leaves, who will hum to the reindeer? Talk with Kip.' },
  { giver: 'npc_zeph_navigator', name: 'Beacon Night', level: 83, kill: 'plasma_fiend', count: 16, zones: ['xenon-expanse'],
    text: 'The full reply arrives tonight, and every Plasma Monster for miles can smell the beacon’s charge. Defeat 16 of them while Tisk records the message.',
    items: [{ itemId: 'alien_shield_chip', qty: 3 }] },
  { giver: 'npc_alien_envoy', name: 'Home Is Here', level: 84, talk: 'clown_astronaut',
    text: 'The message is decoded: the homeworld remembers them and would welcome them back. High Envoy Lyrix asks you to stand beside her as the colony sends its answer on the beacon: “Thank you. We are home already. Come and visit.”',
    items: [{ itemId: 'power_elixir', qty: 4 }, { itemId: 'star_nectar_vial', qty: 3 }, { itemId: 'alien_plasma_tonic', qty: 3 }] },
]);

const FRANKFURT = line('frankfurt', 'The Everlasting King', [
  { giver: 'hotdog_herald', name: 'Hear Ye, Hungry Hero', level: 85, talk: 'hotdog_dog',
    text: 'Herald Mustardine proclaims the kingdom’s tale. Thirty winters ago King Frankfurt swore at his coronation to keep his people fed forever, lit the Throne Grill, and has not stepped away from it since. They call him the Everlasting now. Hear the Herald out.',
    items: [{ itemId: 'royal_hot_dog', qty: 3 }] },
  { giver: 'hotdog_scout', name: 'Zig, Zag, Bite', level: 86, kill: 'hotdog_dog', count: 12, zones: ['hot-dog-kingdom'],
    text: 'Ranger Wienna says the Hot Dog Dogs of Relish Meadows have run wild on the King’s grill smoke and now ambush the bread carts. Defeat 12 Hot Dog Dogs, and sidestep when they change direction!' },
  { giver: 'hotdog_chef', name: 'A Million Franks, Not One Bun', level: 86, deliver: 'hotdog_bun_crust', count: 8, from: 'hotdog_dog', zones: ['hot-dog-kingdom'],
    text: 'The King grills franks day and night, but nobody has baked a bun since the ovens went cold. Grand Grill-Chef Brattin needs 8 Golden Bun Crusts from Hot Dog Dogs to feed the city’s bread line.',
    items: [{ itemId: 'mustard_tonic', qty: 2 }] },
  { giver: 'hotdog_crumbs', name: 'The Ovens of Stale Bun Hollow', level: 87, talk: 'hotdog_dog',
    text: 'Old Crumbs remembers when the Throne Grill swallowed every coal in the kingdom and Stale Bun Hollow’s ovens cooled for good. A young princess, he says, used to sneak bread to the Hollow after dark. Listen to his story.' },
  { giver: 'npc_frank_archivist', name: 'The Coronation Oath', level: 87, talk: 'hotdog_knight',
    text: 'Archivist Senfwick opens the vault and reads the oath aloud: “So long as I stand at this grill, none of my people shall hunger.” The words were sealed into the Everlasting Crown itself. Speak with the Archivist.' },
  { giver: 'hotdog_smith', name: 'Branded by the Crown', level: 88, deliver: 'hotdog_lance_tip', count: 8, from: 'hotdog_knight', zones: ['hot-dog-kingdom'],
    text: 'Forgemaster Grillwright promised to show how the Elite Knights fell to the King’s spell. Bring him 8 Frank Lance Tips from the Grillfields and he will point out the crown’s brand burned into every one.' },
  { giver: 'hotdog_gate_knight', name: 'Saved by a Lunch Break', level: 89, kill: 'hotdog_knight', count: 12, zones: ['hot-dog-kingdom'],
    text: 'Sir Relishton admits why he alone kept his wits: he was on his lunch break when the oath-spell swept the barracks. Defeat 12 Hot Dog Elite Knights in the Grillfields. Beaten knights wake up in the barracks, confused and very hungry.',
    items: [{ itemId: 'royal_hot_dog', qty: 4 }] },
  { giver: 'hotdog_princess', name: 'The Heir in Hiding', level: 89, talk: 'hotdog_knight',
    text: 'Princess Bunhilde finally steps out of hiding. She does not want her father defeated; she wants him back. If the oath’s fire could be smothered, the crown’s hold on him might break. Hear her plan.' },
  { giver: 'hotdog_scout', name: 'Madness on the Ketchup Crags', level: 91, kill: 'hotdog_dragon', count: 10, zones: ['hot-dog-kingdom'],
    text: 'The Hot Dog Dragons were once the royal fire-keepers, until the grill smoke drove them mad. Ranger Wienna leads you to the Ketchup Crags. Take the ramp on the east face and defeat 10 Hot Dog Dragons.' },
  { giver: 'hotdog_smith', name: 'The Quenching Lid', level: 92, deliver: 'hotdog_relish_scale', count: 6, from: 'hotdog_dragon', zones: ['hot-dog-kingdom'],
    text: 'Relish Dragon Scale never burns. Grillwright will hammer it into a lid big enough to cover the Throne Grill. Bring him 6 Relish Dragon Scales.',
    items: [{ itemId: 'royal_hot_dog', qty: 3 }, { itemId: 'weapon_scroll_70', qty: 1 }] },
  { giver: 'hotdog_chef', name: 'The Humble Frank', level: 92, talk: 'hotdog_dragon',
    text: 'Brattin is cooking the first hot dog the King ever made: a plain frank on a plain bun, served to a hungry stable boy on the morning of his coronation. Perhaps the taste will help him remember. Talk with the Chef.' },
  { giver: 'npc_frank_taster', name: 'The Road to Throne Hill', level: 93, kill: 'hotdog_knight', count: 15, zones: ['hot-dog-kingdom'],
    text: 'Royal Taster Wurstley climbs Throne Hill every morning, but the King’s last loyal knights have closed the road. Defeat 15 Hot Dog Elite Knights to open the way for the Lid, the Humble Frank and you.',
    items: [{ itemId: 'mustard_tonic', qty: 3 }] },
  { giver: 'hotdog_crumbs', name: 'One Basket for a Whole Village', level: 94, talk: 'hotdog_dragon',
    text: 'Old Crumbs presses a heel of bread into your hand. “His Majesty thinks feeding people means never stepping away. Long ago a stranger fed my whole village from one small basket, then walked on. Bread is for sharing, not guarding.” Take his blessing.',
    items: [{ itemId: 'royal_hot_dog', qty: 5 }] },
  { giver: 'hotdog_princess', name: 'KING FRANKFURT THE EVERLASTING', level: 95, kill: 'frank_king', count: 1, zones: ['hot-dog-kingdom'],
    text: 'Princess Bunhilde’s message is simple: “Tell him the kingdom is fed. Tell him he may rest.” Climb Throne Hill, cover the grill, and defeat KING FRANKFURT THE EVERLASTING so the oath releases him at last.',
    byClass: gear('frank_royal_greatsword', 'frank_royal_staff', 'frank_royal_greatbow') },
]);

const PIZZA_OUTPOST = line('pizza', 'Pizza Outpost Last Slice', PIZZA_OUTPOST_STEPS);

const WILDWOOD = line('wildwood', 'Wildwood Neighbours', [
  { giver: 'hamlet-host-wildwood', name: 'Neighbours, Not Monsters', level: 1, talk: 'slime',
    text: 'The elder goblin of Wildwood greets you with flour on both hands. Wildwood’s goblins chose rolling pins over clubs long ago, so please do not swing at anyone here. Hear the elder out.',
    items: [{ itemId: 'apple_snack', qty: 3 }] },
  { giver: 'npc_wildwood_granny', name: 'A Shine on the Crust', level: 2, deliver: 'slime_gel', count: 5, from: 'slime', zones: ['east-wilds'],
    text: 'Granny Nettlebun swears a dab of slime gel gives seed rolls the finest shine on the mainland. Bring her 5 Green Slime Gel from the East Wilds slimes.' },
  { giver: 'npc_wildwood_tink', name: 'The Rattling Jar', level: 3, kill: 'goblin', count: 8, zones: ['east-wilds'],
    text: 'Tink’s wild cousins stole Wildwood’s Button Jar because it rattles. Defeat 8 Baby Goblins in the East Wilds until one of them drops it.',
    items: [{ itemId: 'hp_pot_s', qty: 4 }] },
  { giver: 'npc_wildwood_granny', name: 'Truce Supper Stew', level: 4, deliver: 'spore_cap', count: 5, from: 'mushroom', zones: ['east-wilds'],
    text: 'Granny has a radical plan: invite the wild cousins to supper. Nobody fights with their mouth full. Bring her 5 Glowing Spore Caps from Forest Mushrooms for the stew.' },
  { giver: 'hamlet-host-wildwood', name: 'Clear the Supper Glade', level: 5, kill: 'mushroom', count: 10, zones: ['east-wilds'],
    text: 'The glade chosen for the Truce Supper is full of grumpy Forest Mushrooms puffing spores. Defeat 10 of them so the tables can go up.',
    items: [{ itemId: 'mushroom_stew', qty: 3 }] },
  { giver: 'npc_wildwood_tink', name: 'Seed Rolls for Everyone', level: 5, talk: 'mushroom',
    text: 'The wild cousins came to supper, ate eleven rolls each, and handed back the Button Jar. Tink wants to drop in a button for you, so Wildwood will always remember its friend. Talk with Tink.',
    byClass: gear('highland_claymore', 'maple_staff', 'hunter_longbow') },
]);

const FROSTFOLD = line('frostfold', 'Frostfold Long Hearth', [
  { giver: 'hamlet-host-frostfold', name: 'The Hearth Burns Low', level: 5, talk: 'snow_slime',
    text: 'Frostfold’s Long Hearth has burned since the first winter anyone remembers, and this year it is guttering. The Hearth Elder asks for help before the deep cold sets in. Hear the elder out.',
    items: [{ itemId: 'hot_cocoa', qty: 2 }] },
  { giver: 'npc_frostfold_bram', name: 'Raiders at the Woodpile', level: 6, kill: 'snow_goblin', count: 8, zones: ['frostpeak-mountains'],
    text: 'Snow Goblins wait for Bram the Woodcutter to stack his logs, then help themselves. Defeat 8 Snow Goblins in the Frostpeak Mountains so the hearth has fuel again.' },
  { giver: 'npc_frostfold_ilse', name: 'Draught-Stoppers', level: 7, deliver: 'snow_fur_pelt', count: 5, from: 'snow_goblin', zones: ['frostpeak-mountains', 'glacier-ridge'],
    text: 'Hearth-Keeper Ilse wants every gap in the hearth hall stuffed against the wind. Bring her 5 Snow Goblin Pelts.' },
  { giver: 'npc_frostfold_ilse', name: 'A Lens of Ice', level: 7, deliver: 'frost_jelly', count: 4, from: 'snow_slime', zones: ['frostpeak-mountains'],
    text: 'An old Frostfold trick: a lens of Frozen Slime Crystal catches the low winter sun and rekindles a hearth faster than flint. Bring Ilse 4 crystals from the Snow Slimes.' },
  { giver: 'npc_frostfold_bram', name: 'Wolves on the Smoke Trail', level: 8, kill: 'frost_wolf', count: 10, zones: ['frostpeak-mountains', 'glacier-ridge'],
    text: 'Now that the hearth smokes again, Frost Wolves follow the smell down to Bram’s path. Defeat 10 Frost Wolves so he can haul wood in peace.',
    items: [{ itemId: 'hp_pot_m', qty: 4 }] },
  { giver: 'hamlet-host-frostfold', name: 'Every Window Lit', level: 9, talk: 'frost_wolf',
    text: 'The Long Hearth roars, and one by one every window in Frostfold glows. The Hearth Elder has set aside a gift of snowland gear for the one who kept the fire alive. Speak with the elder.',
    byClass: gear('frost_vanguard_plate', 'frost_sage_diadem', 'alpine_scout_cap') },
]);

const SNOWLINE = line('snowline', 'Snowline Ridge Lamps', [
  { giver: 'hamlet-host-snowline', name: 'Lights on the Ridge', level: 7, talk: 'bat',
    text: 'A chain of lamps runs from Snowline across Glacier Ridge so travellers do not walk off the edge in a whiteout. Half of them have gone dark. Hear the Lamp-Warden out.' },
  { giver: 'npc_snowline_edda', name: 'Bats to a Lamp', level: 7, kill: 'bat', count: 10, zones: ['glacier-ridge'],
    text: 'Lamp-Runner Edda says Shadow Bats fly straight into the ridge lamps and snuff them. Defeat 10 Shadow Bats on Glacier Ridge.' },
  { giver: 'npc_snowline_finch', name: 'Shades the Wind Can’t Snuff', level: 8, deliver: 'bat_wing', count: 6, from: 'bat', zones: ['glacier-ridge'],
    text: 'Cartographer Finch has a design for lamp shades the wind cannot snuff, stretched from bat-wing membrane. Ugly, but it works. Bring 6 Shadow Bat Wings.',
    items: [{ itemId: 'mp_pot_m', qty: 4 }] },
  { giver: 'hamlet-host-snowline', name: 'Hunters on the Lamp Line', level: 9, kill: 'frost_wolf', count: 10, zones: ['glacier-ridge'],
    text: 'Frost Wolves stalk the lamp-runners between posts. The Lamp-Warden asks you to defeat 10 Frost Wolves on Glacier Ridge so Edda can make her rounds.' },
  { giver: 'npc_snowline_finch', name: 'Crampons of Fang', level: 10, deliver: 'wolf_fang', count: 5, from: 'frost_wolf', zones: ['glacier-ridge'],
    text: 'Finch’s newest map marks a shortcut across sheer ice. It only works with spiked crampons, and Alpha Frost Fangs make the best spikes. Bring 5.' },
  { giver: 'hamlet-host-snowline', name: 'The Oil Thieves', level: 10, kill: 'snow_goblin', count: 12, zones: ['glacier-ridge', 'frostpeak-mountains'],
    text: 'Someone has been draining the lamp oil. The tracks are small, clawed and smell of goblin. Defeat 12 Snow Goblins around Glacier Ridge.',
    items: [{ itemId: 'hot_cocoa', qty: 3 }] },
  { giver: 'npc_snowline_edda', name: 'The Whiteout Run', level: 11, talk: 'frost_wolf',
    text: 'A whiteout rolls in, and for the first time in years every ridge lamp burns from Snowline to the far side of the glacier. Edda wants to run the line with you, then hand over the warden’s thanks. Talk with Edda.',
    byClass: gear('cinder_edge', 'stormcaller_staff', 'windrunner_bow') },
]);

const BASALT = line('basalt', 'Basalt Houses Foundations', [
  { giver: 'hamlet-host-basalt-houses', name: 'Stones That Grumble', level: 11, talk: 'crag_hopper',
    text: 'The golem houses of the Cinderlands hum when the ground is happy. Lately they only grumble. The Foundation-Keeper asks for help. Hear the golem out.' },
  { giver: 'hamlet-host-basalt-houses', name: 'Mortar Munchers', level: 11, kill: 'crag_hopper', count: 10, zones: ['obsidian-cinderlands', 'whispering-woods'],
    text: 'Crag Hoppers chew the mortar out of the basalt walls faster than Mason Grindle can patch it. The Foundation-Keeper asks you to defeat 10 of them.' },
  { giver: 'npc_basalt_grindle', name: 'Roof Tiles That Do Not Burn', level: 12, deliver: 'crag_shell', count: 6, from: 'crag_hopper', zones: ['obsidian-cinderlands'],
    text: 'A Crag Hopper Plate shrugs off falling embers, which makes it the perfect roof tile. Bring Grindle 6 plates.',
    items: [{ itemId: 'hp_pot_m', qty: 5 }] },
  { giver: 'npc_basalt_pumice', name: 'Which Rocks Belong in a Garden?', level: 12, talk: 'crag_hopper',
    text: 'Little Pumice wants your opinion on a rock garden. So far the answer to “which rocks belong?” has been “all of them”. Pumice also wants to know why the big magma golems stopped visiting. Talk with Pumice.' },
  { giver: 'hamlet-host-basalt-houses', name: 'Too Hot to Hug', level: 13, kill: 'magma_golem', count: 10, zones: ['obsidian-cinderlands'],
    text: 'The magma golems were the Basalt Houses’ neighbours once, before they grew too hot to listen. Now they shoulder into the walls. Defeat 10 Magma Golems to give the houses room.' },
  { giver: 'npc_basalt_grindle', name: 'A Warm Heart for the Foundation', level: 14, deliver: 'molten_core', count: 5, from: 'magma_golem', zones: ['obsidian-cinderlands'],
    text: 'A golem house needs a warm heart under its floor, or it falls asleep and settles crooked. Bring Grindle 5 Magma Golem Cores to lay into the new foundations.' },
  { giver: 'npc_basalt_pumice', name: 'A Garden of Cooled Stone', level: 15, talk: 'magma_golem',
    text: 'The houses hum again, and Pumice has planted the cooled cores in a garden. They glow faintly at night. Pumice has a gift for you, picked out very carefully. Talk with Pumice.',
    byClass: gear('zakum_style_helm', 'obsidian_helm', 'cinder_mask') },
]);

const REED_BANK = line('reedbank', 'Reed Bank Lanterns', [
  { giver: 'hamlet-host-reed-bank', name: 'The Floating Lanterns', level: 16, talk: 'reed_heron',
    text: 'Each spring Reed Bank floats paper lanterns for the families the river carried off in the flood year. This year the herons are spearing them before they reach the bend. Hear the Riverwatcher out.' },
  { giver: 'npc_reedbank_osei', name: 'Not a Fish', level: 16, kill: 'reed_heron', count: 10, zones: ['reed-ferry'],
    text: 'Boatwright Osei says a Reed Heron thinks every floating light is a fish. Defeat 10 Reed Herons along the Reed Lantern Ferry so the test rafts can float.' },
  { giver: 'npc_reedbank_lumi', name: 'The Flood Year', level: 17, talk: 'reed_heron',
    text: 'Grandmother Lumi keeps the scroll of flood names. She tells how the river rose one night sixty years ago, and how the reeds held the ones who held on to them. Listen to her story.',
    items: [{ itemId: 'mp_pot_m', qty: 4 }] },
  { giver: 'npc_reedbank_osei', name: 'Rafts to the Bend', level: 18, kill: 'reed_heron', count: 12, zones: ['reed-ferry'],
    text: 'Osei has built forty lantern rafts. Keep the water clear while he tests them: defeat 12 Reed Herons.' },
  { giver: 'npc_reedbank_lumi', name: 'Names on the Water', level: 19, talk: 'reed_heron',
    text: 'Lumi asks you to help fold the last lanterns and to write one name of your own on the paper, for someone you miss. Fold lanterns with Grandmother Lumi.' },
  { giver: 'hamlet-host-reed-bank', name: 'Lanterns Downriver', level: 20, kill: 'reed_heron', count: 14, zones: ['reed-ferry'],
    text: 'On the night of the floating, keep the herons off the river. Defeat 14 Reed Herons while the lanterns drift past the bend, then return to the Riverwatcher.',
    byClass: gear('reed_lacquer_armor', 'reed_river_robe', 'reed_bamboo_coat') },
]);

const BAMBOO = line('bamboo', 'Bamboo Court Recital', [
  { giver: 'hamlet-host-bamboo-court', name: 'A Court of Hollow Reeds', level: 20, talk: 'bamboo_marten',
    text: 'Bamboo Court has made flutes for every festival on the Silk Road, and the moon-viewing recital is close. Lately the curing sheds are full of tooth-marks. Hear the Steward out.' },
  { giver: 'npc_bamboo_sora', name: 'Tooth-Marks in the Curing Shed', level: 21, kill: 'bamboo_marten', count: 10, zones: ['kingfisher-grove'],
    text: 'A good flute takes three years to cure and a Bamboo Marten ten seconds to ruin. Flute-Maker Sora asks you to defeat 10 martens in Kingfisher Grove.',
    items: [{ itemId: 'hp_pot_m', qty: 4 }] },
  { giver: 'npc_bamboo_kiri', name: 'The Flute with the Brass Ring', level: 22, talk: 'bamboo_marten',
    text: 'Little Kiri practised all year, until a marten snatched her flute. It has a little brass ring, and martens hide shiny things in their thicket nests. Talk with Kiri.' },
  { giver: 'npc_bamboo_kiri', name: 'Nests in the Thicket', level: 23, kill: 'bamboo_marten', count: 12, zones: ['kingfisher-grove'],
    text: 'Search the thickets of Kingfisher Grove. Defeat 12 Bamboo Martens until Kiri’s flute turns up in a nest.' },
  { giver: 'npc_bamboo_sora', name: 'Quiet for the Recital', level: 24, kill: 'bamboo_marten', count: 14, zones: ['kingfisher-grove'],
    text: 'The recital is tonight, and the martens love to chatter through the quiet parts. Defeat 14 Bamboo Martens so every note can be heard.' },
  { giver: 'hamlet-host-bamboo-court', name: 'Moon-Viewing Recital', level: 25, talk: 'bamboo_marten',
    text: 'Under the full moon every child in the court plays, Kiri loudest of all, brass ring gleaming. The Steward has a gift for the guest who saved the recital. Speak with the Steward.',
    byClass: gear('sovereign_blade', 'astral_scepter', 'horizon_greatbow') },
]);

const TEA_COURT = line('teacourt', 'Tea Court First Flush', [
  { giver: 'hamlet-host-tea-court', name: 'First Flush', level: 25, talk: 'tea_hare',
    text: 'The first flush is the finest tea of the year, and the Tea Hares have learned exactly when it sprouts. Hear the Leaf-Warden out.' },
  { giver: 'npc_tea_dot', name: 'Nibbled Rows', level: 26, kill: 'tea_hare', count: 10, zones: ['cloudstep-tea'],
    text: 'Picker Dot finds whole rows nibbled down to the stems. Defeat 10 Tea Hares on the Cloudstep Tea Terraces.' },
  { giver: 'npc_tea_dot', name: 'The Great Cocoa Heist', level: 27, deliver: 'hot_cocoa', count: 3, from: 'tea_hare', zones: ['cloudstep-tea'],
    text: 'The hares do not stop at leaves. They steal the pickers’ cocoa flasks right out of the baskets. Recover 3 Frostpeak Hot Cocoas from the Tea Hares and return them to Dot.' },
  { giver: 'npc_tea_yun', name: 'Patience in a Cup', level: 28, talk: 'tea_hare',
    text: 'Tea Master Yun will not discuss the harvest until you have shared a cup. Pour too soon, he says, and you taste only your own impatience. Sit with Yun.',
    items: [{ itemId: 'ginger_ale', qty: 2 }] },
  { giver: 'npc_tea_yun', name: 'Guarding the Second Picking', level: 29, kill: 'tea_hare', count: 14, zones: ['cloudstep-tea'],
    text: 'The second picking is the one Yun saves for travellers. Defeat 14 Tea Hares so the pickers can finish before nightfall.' },
  { giver: 'hamlet-host-tea-court', name: 'Tea for Travellers', level: 30, talk: 'tea_hare',
    text: 'The harvest is in. Tea Court will pour the first cups for everyone walking the Silk Road, starting with you. Speak with the Leaf-Warden.',
    items: [{ itemId: 'power_elixir', qty: 2 }, { itemId: 'weapon_scroll_60', qty: 1 }] },
]);

const CLAY = line('clay', 'Clay Row Firing', [
  { giver: 'hamlet-host-clay-workers', name: 'The Cooling Sheds', level: 30, talk: 'cinder_gecko',
    text: 'The golem potters of Clay Row make a jar for every house on the Silk Road, but the cooling sheds have filled with uninvited guests. Hear the Firing-Keeper out.' },
  { giver: 'npc_clay_ochre', name: 'Terrible Tenants', level: 31, kill: 'cinder_gecko', count: 10, zones: ['vermilion-kilns'],
    text: 'Cinder Geckos curl up inside the warm jars. Lovely tails, terrible tenants. Glazer Ochre asks you to defeat 10 of them in Vermilion Kilns.' },
  { giver: 'npc_clay_terra', name: 'Fizz for Stiff Knees', level: 32, deliver: 'ginger_ale', count: 3, from: 'cinder_gecko', zones: ['vermilion-kilns'],
    text: 'Ginger ale fizzes nicely in a golem’s stiff knees, and the geckos have stolen every bottle. Recover 3 Highland Ginger Ales from Cinder Geckos for Apprentice Terra.' },
  { giver: 'npc_clay_ochre', name: 'Empty Every Jar', level: 33, kill: 'cinder_gecko', count: 14, zones: ['vermilion-kilns'],
    text: 'Firing day is coming, and no jar may go into the kiln with a gecko inside. Defeat 14 Cinder Geckos.',
    items: [{ itemId: 'hp_pot_l', qty: 4 }] },
  { giver: 'hamlet-host-clay-workers', name: 'The Endless Firing', level: 34, kill: 'kilnmaster', count: 1, zones: ['vermilion-kilns'],
    text: 'Kilnmaster Su has kept the great kiln roaring for weeks without rest, firing until the clay cracks. Defeat Kilnmaster Su so the fires can finally cool.' },
  { giver: 'npc_clay_terra', name: 'A Jar for Every Home', level: 35, talk: 'cinder_gecko',
    text: 'The kilns cool to a patient glow and the Row fires its first proper batch in a month. Terra’s jar is only a little lopsided, and she wants you to have the first one out. Talk with Terra.',
    items: [{ itemId: 'weapon_scroll_30', qty: 1 }, { itemId: 'golden_elixir', qty: 3 }] },
]);

const BELL = line('bell', 'Bell Village Chimes', [
  { giver: 'hamlet-host-bell-village', name: 'The Silent Answer', level: 35, talk: 'bell_crane',
    text: 'Bell Village’s little bells answer the great bells of the monastery. For a whole season only silence has answered back. Hear the Chime-Elder out.' },
  { giver: 'npc_bell_tobiah', name: 'A Very Sad Hat', level: 36, kill: 'bell_crane', count: 10, zones: ['nine-bells'],
    text: 'Bell Cranes pull the clappers out of the bells to line their nests. A bell without a clapper is just a very sad hat. Ringer Tobiah asks you to defeat 10 Bell Cranes.' },
  { giver: 'npc_bell_hesper', name: 'The Carpenter’s Mend', level: 37, talk: 'bell_crane',
    text: 'Bellfounder Hesper shows you the tenor bell, its old crack sealed by a seam no foundry could match. Years ago a quiet traveller, a carpenter by trade, mended it and asked only for a cup of water. Listen to her story.',
    items: [{ itemId: 'mp_pot_l', qty: 4 }] },
  { giver: 'npc_bell_tobiah', name: 'Clappers from the Nests', level: 38, kill: 'bell_crane', count: 14, zones: ['nine-bells'],
    text: 'Hesper has cast new clappers, but the old ones are still in the nests and the cranes keep coming back for more. Defeat 14 Bell Cranes on the monastery slopes.' },
  { giver: 'hamlet-host-bell-village', name: 'Keeper of the Silence', level: 39, kill: 'bell_keeper', count: 1, zones: ['nine-bells'],
    text: 'The Keeper of Nine Bells holds the monastery’s great bells silent, drawing strength from its healing pillars. Break the pillars and defeat the Keeper.' },
  { giver: 'npc_bell_hesper', name: 'All Nine Ringing', level: 40, talk: 'bell_crane',
    text: 'All nine great bells ring at once, and every little bell in the village answers. You can feel it in your teeth. Hesper has a parting gift for you. Speak with Hesper.',
    items: [{ itemId: 'weapon_scroll_70', qty: 2 }, { itemId: 'golden_elixir', qty: 2 }] },
]);

const SALT_QUAY = line('saltquay', 'Salt Quay White Harvest', [
  { giver: 'hamlet-host-salt-quay', name: 'White Harvest', level: 40, talk: 'tide_crab',
    text: 'Brine dries white on everything at Salt Quay, so the quay harvests it. This season the pans are wrecked and the barges cannot find the harbour. Hear the Pan-Warden out.' },
  { giver: 'hamlet-host-salt-quay', name: 'Burrows in the Pans', level: 41, kill: 'tide_crab', count: 10, zones: ['brineglass-reach'],
    text: 'Tide Crabs dig straight through the evaporation pans and a week of salt drains away. The Pan-Warden asks you to defeat 10 Tide Crabs in Brineglass Reach.' },
  { giver: 'npc_salt_gull', name: 'Rakes of Blue Molt', level: 42, deliver: 'molt_plate', count: 4, from: 'tide_crab', zones: ['brineglass-reach'],
    text: 'A molted crab plate makes the best salt rake anyone has ever held. Bring Gull 4 Blue Molt Plates.',
    items: [{ itemId: 'brine_salve', qty: 3 }] },
  { giver: 'npc_salt_nerissa', name: 'Pikes in the Barge Lanes', level: 44, kill: 'reef_lancer', count: 10, zones: ['brineglass-reach'],
    text: 'Keeper Nerissa watches Reef Lancers wade out to the barge lanes at dusk. Defeat 10 of them so the salt barges can sail.' },
  { giver: 'npc_salt_nerissa', name: 'A Lens for the Lighthouse', level: 46, deliver: 'seer_lens', count: 3, from: 'brine_seer', zones: ['brineglass-reach'],
    text: 'The lighthouse lens cracked in the last squall, and only a salt-clear Brine Lens can replace it. Bring Nerissa 3.' },
  { giver: 'hamlet-host-salt-quay', name: 'Quiet the Fog-Callers', level: 47, kill: 'brine_seer', count: 10, zones: ['brineglass-reach'],
    text: 'With the lighthouse lit, Nerissa has spotted what thickens the fog: Brine Seers chanting on the rocks. The Pan-Warden asks you to defeat 10 Brine Seers.',
    items: [{ itemId: 'kelp_cordial', qty: 3 }] },
  { giver: 'hamlet-host-salt-quay', name: 'Tribute of Salt', level: 48, kill: 'pearl_regent', count: 1, zones: ['brineglass-reach'],
    text: 'The Pearl Regent has demanded the quay’s entire harvest as tribute, and its court is behind every trouble this season. Defeat the Pearl Regent.' },
  { giver: 'npc_salt_gull', name: 'The First Barge Home', level: 50, talk: 'brine_seer',
    text: 'The first salt barge of the season glides home under a clear lighthouse beam, riding low with white cargo. Gull has saved a share of the profits and something from the quay’s old armoury for you. Talk with Gull.',
    byClass: gear('brine_shell_plate', 'brine_nacre_robe', 'brine_coral_brigandine') },
]);

const STAR_HOUSES = line('starhouses', 'Star Houses Catalogue', [
  { giver: 'hamlet-host-star-houses', name: 'Eleven Thousand and Four', level: 50, talk: 'dial_wisp',
    text: 'The golems of the Star Houses are naming every star in the sky. They have reached eleven thousand and four, and lately the count keeps going wrong. Hear the Cataloguer out.' },
  { giver: 'npc_star_mica', name: 'Stars That Are Not', level: 51, kill: 'dial_wisp', count: 12, zones: ['dusk-orrery'],
    text: 'Dial Wisps glow like stars and drift into the charts. The golems have named three of them by accident. Lamplighter Mica asks you to defeat 12 Dial Wisps in the Dusk Orrery.' },
  { giver: 'npc_star_quartz', name: 'Restringing the Charts', level: 52, deliver: 'dial_filament', count: 5, from: 'dial_wisp', zones: ['dusk-orrery'],
    text: 'The star-charts hang on threads that must hold perfectly still all night. Only Dial Filament will do. Bring Stargazer Quartz 5.',
    items: [{ itemId: 'blackstar_tea', qty: 3 }] },
  { giver: 'hamlet-host-star-houses', name: 'Clockwork Trespassers', level: 55, kill: 'brass_knight', count: 10, zones: ['dusk-orrery'],
    text: 'Brass Knights march through the observing yard on their endless rounds, knocking over telescopes. The Cataloguer asks you to defeat 10 Brass Knights.' },
  { giver: 'npc_star_quartz', name: 'The Star-Clock Skips', level: 56, deliver: 'escapement_tooth', count: 3, from: 'brass_knight', zones: ['dusk-orrery'],
    text: 'The golems’ star-clock skips a beat every hour, and every skipped beat puts a star in the wrong place. Bring Quartz 3 Escapement Teeth to mend it.' },
  { giver: 'npc_star_mica', name: 'They Eat Starlight', level: 58, kill: 'eclipse_moth', count: 10, zones: ['dusk-orrery'],
    text: 'Eclipse Moths eat starlight. Mica insists this is not a metaphor. Defeat 10 Eclipse Moths before they darken another patch of sky.',
    items: [{ itemId: 'sidereal_fruit', qty: 2 }] },
  { giver: 'hamlet-host-star-houses', name: 'A Star Named for You', level: 60, talk: 'eclipse_moth',
    text: 'The sky is clear and the catalogue is counting again. The golems have written star eleven thousand and five in the book, and they named it after you. Speak with the Cataloguer.',
    byClass: gear('orrery_brass_aegis', 'orrery_star_mantle', 'orrery_eclipse_coat') },
]);

const XENON_HARBOR = line('xharbor', 'Xenon Harbor Launch', [
  { giver: 'hamlet-host-xenon-harbor', name: 'Dark Landing Lamps', level: 70, talk: 'plasma_fiend',
    text: 'Xenon Harbor’s skiffs once flew between the craters every night. Now the landing lamps barely flicker and no skiff has launched in four years. Hear the Dock-Elder out.' },
  { giver: 'npc_harbor_quill', name: 'Battery Drinkers', level: 71, kill: 'plasma_fiend', count: 10, zones: ['xenon-expanse'],
    text: 'Plasma Monsters drink straight from the harbor’s beacon batteries. Dockmaster Quill-7 asks you to defeat 10 of them.' },
  { giver: 'npc_harbor_quill', name: 'Recharging the Pads', level: 72, deliver: 'plasma_cell', count: 6, from: 'plasma_fiend', zones: ['xenon-expanse'],
    text: 'Quill-7 can return the stolen charge to the landing pads. Bring 6 Crackling Plasma Cells.',
    items: [{ itemId: 'alien_plasma_tonic', qty: 2 }] },
  { giver: 'npc_harbor_vexa', name: 'Not a Salt Lick', level: 75, kill: 'space_reindeer', count: 8, zones: ['xenon-expanse'],
    text: 'Space Reindeer think the landing pads are salt licks. They are wrong, and they are heavy. Pilot Vexa asks you to defeat 8 Space Reindeer.' },
  { giver: 'npc_harbor_vexa', name: 'A Heading Worth Holding', level: 76, deliver: 'star_antler_shard', count: 4, from: 'space_reindeer', zones: ['xenon-expanse'],
    text: 'Antler shards hold a heading better than any compass. Bring Vexa 4 Cosmic Antler Shards for her skiff’s navigation crystal.' },
  { giver: 'hamlet-host-xenon-harbor', name: 'First Launch in Four Years', level: 77, talk: 'space_reindeer',
    text: 'The landing lamps blaze violet and Vexa’s skiff lifts off, wobbling, then soaring, while the whole harbor cheers. The Dock-Elder has a pair of colony boots for the hero who made it possible. Speak with the Dock-Elder.',
    byClass: gear('zero_g_boots_w', 'zero_g_boots_m', 'zero_g_boots_a') },
]);

const XENON_AURORA = line('xaurora', 'Aurora Habitat Garden', [
  { giver: 'hamlet-host-xenon-aurora', name: 'A Garden Under Borrowed Light', level: 72, talk: 'plasma_fiend',
    text: 'The Aurora Habitat grows its garden under a lamp built to look like the aurora of its ancestors’ sky. The lamp is fading and the garden with it. Hear the Keeper out.' },
  { giver: 'npc_aurora_pelli', name: 'Wilting Lamps', level: 73, kill: 'plasma_fiend', count: 10, zones: ['xenon-expanse'],
    text: 'Plasma Monsters drain the aurora lamps until the glow-moss droops. Gardener Pelli asks you to defeat 10 of them.',
    items: [{ itemId: 'nebula_ration', qty: 3 }] },
  { giver: 'npc_aurora_zib', name: 'Why Do Clowns Honk?', level: 76, talk: 'space_reindeer',
    text: 'Little Zib has questions. Why do clowns honk? Why are they in space? Why have the carrots come up purple? (The clowns swapped the seed labels.) Talk with Zib.' },
  { giver: 'npc_aurora_pelli', name: 'Seed-Label Pranksters', level: 78, kill: 'clown_astronaut', count: 8, zones: ['xenon-expanse'],
    text: 'The Clown Astronauts keep sneaking into the habitat to swap seed labels and honk at the starfruit. Defeat 8 of them.' },
  { giver: 'npc_aurora_zib', name: 'Aurora Glasses', level: 79, deliver: 'jester_visor', count: 4, from: 'clown_astronaut', zones: ['xenon-expanse'],
    text: 'Zib has an idea: Clown Astro Visors tint the garden lamp until it looks almost like a real aurora. Bring Zib 4 visors to make viewing glasses for the whole habitat.' },
  { giver: 'hamlet-host-xenon-aurora', name: 'The Garden Blooms', level: 80, talk: 'clown_astronaut',
    text: 'The aurora lamp shines bright and the garden blooms all at once, purple carrots included. The habitat gathers in its new glasses to watch. The Keeper has a colony ring for you. Speak with the Keeper.',
    byClass: gear('xenon_halo_ring_w', 'xenon_halo_ring_m', 'xenon_halo_ring_a') },
]);

const XENON_CROWN = line('xcrown', 'Crown Quarter Throne', [
  { giver: 'hamlet-host-xenon-crown', name: 'An Empty Throne', level: 74, talk: 'space_reindeer',
    text: 'The Crown Quarter’s castle has stood empty since the Xenon Octopus Overlord fled into the deep crater, and nobody wants to sit on that throne. Hear the Herald out.' },
  { giver: 'npc_crown_orrun', name: 'Grazing on the Castle Steps', level: 76, kill: 'space_reindeer', count: 10, zones: ['xenon-expanse'],
    text: 'Steward Orrun rather likes the reindeer, but the herd has started ramming the castle doors. Defeat 10 Space Reindeer around the Crown Quarter.' },
  { giver: 'npc_crown_ylla', name: 'Rebuilding the Crown Antenna', level: 77, deliver: 'star_antler_shard', count: 5, from: 'space_reindeer', zones: ['xenon-expanse'],
    text: 'The Overlord’s crown antenna once broadcast orders. Archivist Ylla wants to rebuild it to broadcast something better. Bring her 5 Cosmic Antler Shards.',
    items: [{ itemId: 'star_nectar_vial', qty: 2 }] },
  { giver: 'hamlet-host-xenon-crown', name: 'Jesters at Court', level: 80, kill: 'clown_astronaut', count: 10, zones: ['xenon-expanse'],
    text: 'Clown Astronauts have moved into the throne room and hold mock coronations every evening. The Herald asks you to defeat 10 of them.' },
  { giver: 'npc_crown_ylla', name: 'Receivers for Every Home', level: 81, deliver: 'jester_visor', count: 5, from: 'clown_astronaut', zones: ['xenon-expanse'],
    text: 'Each Clown Astro Visor hides a tiny receiver. Ylla wants to fit one in every home so everybody can hear the antenna. Bring her 5 visors.' },
  { giver: 'hamlet-host-xenon-crown', name: 'The Overlord Returns', level: 84, kill: 'xenon_octopus', count: 1, zones: ['xenon-expanse'],
    text: 'The antenna’s first test broadcast woke the Xenon Octopus Overlord, who wants his crown back. Defeat the XENON OCTOPUS OVERLORD in his crater arena.' },
  { giver: 'npc_crown_orrun', name: 'A Crown for Everyone', level: 85, talk: 'clown_astronaut',
    text: 'The antenna broadcasts its first real message to every home: the Crown Quarter will be governed by a council, and every voice gets a turn. Orrun hangs the old crown in the archive, where it belongs, and opens the Overlord’s armoury to the hero who ended his reign. Speak with the Steward.',
    items: [{ itemId: 'alien_shield_chip', qty: 3 }],
    byClass: gear('xenon_tentacle_blade', 'xenon_astral_codex', 'xenon_void_longbow') },
]);

const THISTLEWICK = line('thistlewick', 'Thistlewick Orchard', [
  { giver: 'npc_drifter_thistlewick', name: 'The Last Pot in Thistlewick', level: 1, talk: 'slime',
    text: 'Patchwork Pell mends pots by a dead campfire in Thistlewick, a hamlet the hedge-cutters guild founded around an apple orchard. Then the goblins came for the apples, and the families took the road. Pell stayed. Hear him out.',
    items: [{ itemId: 'apple_snack', qty: 3 }] },
  { giver: 'npc_drifter_thistlewick', name: 'Orchard Raiders', level: 2, kill: 'goblin', count: 8, zones: ['east-wilds'],
    text: 'Baby Goblins still raid what is left of the orchard, and they wear the windfalls as hats. Pell would like to prune the trees in peace. Defeat 8 Baby Goblins in the East Wilds.' },
  { giver: 'npc_drifter_thistlewick', name: 'Glue for the Cracked Crockery', level: 2, deliver: 'slime_gel', count: 5, from: 'slime', zones: ['east-wilds'],
    text: 'Pell has mended every pot in the hamlet twice and the glue has run out. Slime gel holds a crack better than anything in his satchel. Bring him 5 Green Slime Gel from the East Wilds.' },
  { giver: 'npc_drifter_thistlewick', name: 'The Guild Bounty Ledger', level: 3, deliver: 'goblin_ear', count: 6, from: 'goblin', zones: ['east-wilds'],
    text: 'Pell still keeps the guild’s old ledger. The hedge-cutters once paid a bounty for every raider turned back, and Pell wants the books to close honestly. Bring him 6 Baby Goblin Ears as the final tally.',
    items: [{ itemId: 'hp_pot_s', qty: 4 }] },
  { giver: 'npc_drifter_thistlewick', name: 'Rot Among the Roots', level: 4, kill: 'mushroom', count: 8, zones: ['east-wilds'],
    text: 'With nobody tending the rows, Forest Mushrooms have swallowed the orchard floor and puff spores at every pruning-hook. Defeat 8 of them so the trees can breathe.' },
  { giver: 'npc_drifter_thistlewick', name: 'Pruning Season', level: 5, talk: 'goblin',
    text: 'For the first time in years the orchard rows are clear, and Pell has hung the guild’s shears from the signpost where the whole road can see them. He saved a few things from the old guild chest for whoever cleared the way. Speak with Pell.',
    items: [{ itemId: 'mushroom_stew', qty: 3 }],
    byClass: gear('goblin_club', 'goblin_totem_wand', 'goblin_slingshot_bow') },
]);

const RIMEHOLLOW = line('rimehollow', 'Old Rimehollow Hearths', [
  { giver: 'npc_drifter_rimehollow', name: 'Kettles Left Behind', level: 7, talk: 'snow_slime',
    text: 'Grey Maud lives among the sagging roofs of Old Rimehollow. The miners left when the seam ran dry, and they left their kettles, their blankets and their cold houses behind. She would like to make the place a little less empty. Hear her out.',
    items: [{ itemId: 'hot_cocoa', qty: 2 }] },
  { giver: 'npc_drifter_rimehollow', name: 'Cold Crocks for the Thaw', level: 7, deliver: 'frost_jelly', count: 5, from: 'snow_slime', zones: ['glacier-ridge'],
    text: 'Maud’s herb crocks spoil every time the ridge thaws. A Frozen Slime Crystal keeps a crock cold for a month. Bring her 5 from the Snow Slimes of Glacier Ridge.' },
  { giver: 'npc_drifter_rimehollow', name: 'Wolves at the Miners’ Doors', level: 8, kill: 'frost_wolf', count: 8, zones: ['glacier-ridge'],
    text: 'Frost Wolves have started sleeping in the abandoned miners’ cottages, and they do not like it when Maud collects her firewood. Defeat 8 Frost Wolves on Glacier Ridge.',
    items: [{ itemId: 'hp_pot_s', qty: 5 }] },
  { giver: 'npc_drifter_rimehollow', name: 'Blankets for the Cold Houses', level: 9, deliver: 'snow_fur_pelt', count: 5, from: 'snow_goblin', zones: ['glacier-ridge'],
    text: 'The miners’ bunks are bare, and Maud means to fill every one against the winter in case anybody comes home. Snow Goblin Pelts make the warmest blankets. Bring her 5 from Glacier Ridge.' },
  { giver: 'npc_drifter_rimehollow', name: 'Lamps in the Old Adit', level: 10, kill: 'bat', count: 8, zones: ['glacier-ridge'],
    text: 'The old mine adit at the edge of the hollow is where the miners kept their lamps, and now Shadow Bats nest in the dark and snuff anything Maud lights. Defeat 8 Shadow Bats on Glacier Ridge.' },
  { giver: 'npc_drifter_rimehollow', name: 'A Loaf on the Doorstep', level: 11, talk: 'frost_wolf',
    text: 'Every week a warm loaf waits outside Maud’s door, and she has never once seen who leaves it. She has a story about the first winter after the miners left, when a quiet stranger mended the sagging roof beam of her cottage and would take only a cup of snowmelt. The loaves began that week. Sit with her a while.',
    items: [{ itemId: 'bao_dumpling', qty: 4 }],
    byClass: gear('icicle_club', 'glacial_orb_staff', 'frostfang_bow') },
]);

const CINDERREACH = line('cinderreach', 'Cinderreach Cellar', [
  { giver: 'npc_drifter_cinderreach', name: 'Nine Days of Ash', level: 11, talk: 'magma_golem',
    text: 'Ashen Tobin fired pots in Cinderreach for twenty years, until the ash came down for nine days and buried the kilns. The signpost swears the cellar door still opens, and Tobin has not dared to find out. Hear him out.',
    items: [{ itemId: 'hp_pot_m', qty: 3 }] },
  { giver: 'npc_drifter_cinderreach', name: 'Golems on the Kiln Road', level: 11, kill: 'magma_golem', count: 6, zones: ['obsidian-cinderlands'],
    text: 'Magma Golems plod up the old kiln road to warm themselves against the dead hearths, and they will not let Tobin past. Defeat 6 Magma Golems in the Obsidian Cinderlands.' },
  { giver: 'npc_drifter_cinderreach', name: 'A Spark for the Kiln', level: 12, deliver: 'molten_core', count: 4, from: 'magma_golem', zones: ['obsidian-cinderlands'],
    text: 'Tobin’s hearth holds a handful of coals, but a kiln needs a real fire to wake. A Magma Golem Core burns hot enough to relight one. Bring him 4 from the Obsidian Cinderlands.' },
  { giver: 'npc_drifter_cinderreach', name: 'Hoppers on the Cellar Steps', level: 13, kill: 'crag_hopper', count: 6, zones: ['obsidian-cinderlands'],
    text: 'Crag Hoppers keep leaping onto the cellar steps, and every landing shakes more ash out of the ceiling. Defeat 6 Crag Hoppers in the Cinderlands.',
    items: [{ itemId: 'hp_pot_m', qty: 4 }] },
  { giver: 'npc_drifter_cinderreach', name: 'Shell Tiles', level: 13, deliver: 'crag_shell', count: 4, from: 'crag_hopper', zones: ['obsidian-cinderlands'],
    text: 'A Crag Hopper’s shell shrugs off falling ash better than any slate. Tobin wants to patch the cellar roof with them. Bring him 4 Crag Hopper Plates.' },
  { giver: 'npc_drifter_cinderreach', name: 'Clear the Ash Road', level: 14, kill: 'magma_golem', count: 10, zones: ['obsidian-cinderlands'],
    text: 'Before Tobin lifts the cellar door he wants the road out of Cinderreach clear, so that whatever is saved can be carried to a town. Defeat 10 Magma Golems.' },
  { giver: 'npc_drifter_cinderreach', name: 'What the Cellar Held', level: 15, talk: 'magma_golem',
    text: 'The cellar door swings open on a hundred glazed pots, whole and bright, fired the week before the ash fell. Tobin lets you choose first from the last batch Cinderreach ever made. Speak with Tobin.',
    items: [{ itemId: 'ginger_ale', qty: 3 }],
    byClass: gear('cinder_edge', 'obsidian_catalyst', 'cinder_shortbow') },
]);

const WOODS_KEEP = line('woodskeep', 'The Old Keep of the Woods', [
  { giver: 'npc_keep_woods_squire', name: 'The Last Squire', level: 6, talk: 'skeleton',
    text: 'A young squire in a patched tabard stands guard outside the Old Keep in Whispering Woods, and he swears the garrison never stood down. Squire Alder Pike would very much like a hand with his orders. Hear him out.',
    items: [{ itemId: 'apple_snack', qty: 3 }] },
  { giver: 'npc_keep_woods_squire', name: 'The Garrison Walks Its Rounds', level: 7, kill: 'skeleton', count: 8, zones: ['whispering-woods'],
    text: 'The keep’s old garrison still walks its rounds as Armored Skeletons, and they will not take orders from a squire. Defeat 8 of them so the courtyard is quiet.' },
  { giver: 'npc_keep_woods_squire', name: 'Bones for the Cairn', level: 8, deliver: 'ancient_bone', count: 5, from: 'skeleton', zones: ['whispering-woods'],
    text: 'Alder means to build a cairn in the yard so the garrison can finally rest. Every stone of it will be an Enchanted Knight Bone. Bring him 5 from the Armored Skeletons of Whispering Woods.',
    items: [{ itemId: 'hp_pot_s', qty: 5 }] },
  { giver: 'npc_keep_woods_squire', name: 'Bats on the Battlements', level: 8, kill: 'bat', count: 8, zones: ['whispering-woods'],
    text: 'Shadow Bats roost along the broken battlements and dive at the squire’s lantern every dusk. Defeat 8 Shadow Bats in Whispering Woods.' },
  { giver: 'npc_keep_woods_squire', name: 'Stone-Breakers', level: 9, kill: 'crag_hopper', count: 5, zones: ['whispering-woods'],
    text: 'Crag Hoppers have been landing on the keep walls and the last standing tower is cracking. Defeat 5 Crag Hoppers in Whispering Woods before it comes down.',
    items: [{ itemId: 'mushroom_stew', qty: 3 }] },
  { giver: 'npc_keep_woods_squire', name: 'Relieved of Duty', level: 10, talk: 'skeleton',
    text: 'The cairn stands, the courtyard is quiet, and Alder at last unbuckles his sword and lets himself sit on the gatehouse step. The keep’s old armoury is yours to rummage through. Speak with the squire.',
    byClass: gear('knights_greatsword', 'crypt_spell_tome', 'bone_hunter_vest') },
]);

const GROVE_KEEP = line('grovekeep', 'The Old Keep Toll', [
  { giver: 'npc_keep_grove_warden', name: 'A Toll Without a Road', level: 20, talk: 'bamboo_marten',
    text: 'Toll-Warden Haru sits beside the Old Keep in Kingfisher Grove with a ledger, a flag and an empty cash-box. The keep once collected the Silk Road toll, until the bamboo swallowed the road and the martens swallowed the rest. Hear her out.',
    items: [{ itemId: 'hp_pot_m', qty: 3 }] },
  { giver: 'npc_keep_grove_warden', name: 'Nests in the Gatehouse', level: 21, kill: 'bamboo_marten', count: 10, zones: ['kingfisher-grove'],
    text: 'Bamboo Martens have nested in the gatehouse and shred every page Haru puts out. Defeat 10 Bamboo Martens in Kingfisher Grove.' },
  { giver: 'npc_keep_grove_warden', name: 'The Stolen Medicine Chest', level: 22, deliver: 'hp_pot_m', count: 3, from: 'bamboo_marten', zones: ['kingfisher-grove'],
    text: 'The martens carried off the keep’s medicine chest, and some of the bottles still glint in their dens. Bring Haru 3 Crimson Potions taken from the Bamboo Martens.' },
  { giver: 'npc_keep_grove_warden', name: 'Chatter on the Walls', level: 23, kill: 'bamboo_marten', count: 12, zones: ['kingfisher-grove'],
    text: 'The martens scold every traveller from the top of the keep wall, and nobody will cross the grove under that racket. Defeat 12 Bamboo Martens so the road can be read again.',
    items: [{ itemId: 'hp_pot_l', qty: 3 }] },
  { giver: 'npc_keep_grove_warden', name: 'Raise the Toll Flag', level: 25, talk: 'bamboo_marten',
    text: 'With the nests cleared, Haru runs the old toll flag back up the keep’s mast. The road through Kingfisher Grove is open for the first time in years, and she waives your fee, along with the keep’s last stores. Speak with the Toll-Warden.',
    items: [{ itemId: 'hp_pot_l', qty: 5 }, { itemId: 'mp_pot_m', qty: 5 }] },
]);

export const TOWN_QUESTS: QuestDef[] = [
  ...HAVENBROOK, ...ZEPHIRA, ...FRANKFURT,
  ...WILDWOOD, ...FROSTFOLD, ...SNOWLINE, ...BASALT, ...REED_BANK, ...BAMBOO, ...TEA_COURT,
  ...CLAY, ...BELL, ...SALT_QUAY, ...STAR_HOUSES, ...XENON_HARBOR, ...XENON_AURORA, ...XENON_CROWN,
  ...THISTLEWICK, ...RIMEHOLLOW, ...CINDERREACH, ...WOODS_KEEP, ...GROVE_KEEP,
  ...PIZZA_OUTPOST,
];

{
  const byId = new Map(TOWN_QUESTS.map(q => [q.id, q]));
  const quest = (id: string) => { const q = byId.get(id); if (!q) throw new Error('gear reward quest missing: ' + id); return q; };
  for (const [set, bySlot] of Object.entries(SET_QUEST_REWARDS))
    for (const [slot, id] of Object.entries(bySlot) as Array<[keyof typeof bySlot, string]>)
      quest(id).rewardByClass = gear(setPieceId(set, 'Warrior', slot), setPieceId(set, 'Mage', slot), setPieceId(set, 'Archer', slot));
  for (const [id, itemId] of Object.entries(RING_QUEST_REWARDS)) {
    const q = quest(id);
    q.rewardItems = [...(q.rewardItems ?? []), { itemId, qty: 1 }];
  }
}

const ids = (quests: QuestDef[]) => quests.map(q => q.id);

export const TOWN_QUEST_LINES: Record<string, string[]> = {
  'havenbrook-town': ids(HAVENBROOK),
  'zephira-colony': ids(ZEPHIRA),
  'frankfurt-city': ids(FRANKFURT),
  'hollowvale-hamlet': ['q_cult_1', 'q_cult_2', 'q_cult_3', 'q_cult_4', 'q_cult_5', 'q_cult_6', 'q_cult_7', 'q_cult_8'],
  wildwood: ids(WILDWOOD),
  frostfold: ids(FROSTFOLD),
  snowline: ids(SNOWLINE),
  'basalt-houses': ids(BASALT),
  'reed-bank': ids(REED_BANK),
  'bamboo-court': ids(BAMBOO),
  'tea-court': ids(TEA_COURT),
  'clay-workers': ids(CLAY),
  'bell-village': ids(BELL),
  'salt-quay': ids(SALT_QUAY),
  'star-houses': ids(STAR_HOUSES),
  'xenon-harbor': ids(XENON_HARBOR),
  'xenon-aurora': ids(XENON_AURORA),
  'xenon-crown': ids(XENON_CROWN),
  'pizza-outpost': ids(PIZZA_OUTPOST),
};

export const PLACE_QUEST_LINES: Record<string, string[]> = {
  'abandoned-thistlewick': ids(THISTLEWICK),
  'abandoned-rimehollow': ids(RIMEHOLLOW),
  'abandoned-cinderreach': ids(CINDERREACH),
  'keep-whispering-woods': ids(WOODS_KEEP),
  'keep-kingfisher-grove': ids(GROVE_KEEP),
};
