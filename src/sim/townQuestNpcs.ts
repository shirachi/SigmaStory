import { outsideDoor } from './interiors';
import type { GameMap, NpcDef, PropKind, ResidentKind, ZoneInfo } from './types';

/**
 * Named townsfolk who give the town quest lines in `src/data/townQuests.ts`.
 * Every NPC is placed relative to its settlement's centre (or Havenbrook's waystone),
 * on the nearest free, level, walkable tile to a preferred offset, after padWest() and catalogHouses().
 * NPCs keep clear of doors, shrines, chests and signs so those interactions never shadow them.
 */

type ZoneLookup = (x: number, z: number) => ZoneInfo;
type BlockedCheck = (map: GameMap, x: number, z: number, y: number, radius: number) => boolean;

interface Folk {
  id: string;
  name: string;
  title: string;
  role: NpcDef['role'];
  /** Preferred direction (radians) and distance from the town centre. */
  angle: number;
  dist: number;
  shirtColor: string;
  accentColor: string;
  greeting: string;
  lines: string[];
  /** Hamlet folk wear their household's look unless this is false. */
  household?: false;
  resident?: ResidentKind;
  child?: boolean;
  scale?: number;
}

interface Town {
  /** Settlement id, or 'havenbrook-town' (anchored at its waystone). */
  id: string;
  /** Optional new title and story line for the hamlet's existing host. */
  hostTitle?: string;
  hostLine?: string;
  folk: Folk[];
}

export const TOWN_FOLK: readonly Town[] = [
  // ---------------------------------------------------------------- Havenbrook
  {
    id: 'havenbrook-town',
    folk: [
      { id: 'npc_hb_mayor', name: 'Mayor Fennick Ashgrove', title: 'Mayor of Havenbrook', role: 'villager', angle: 2.6, dist: 7, shirtColor: '#3d5a80', accentColor: '#e0c068',
        greeting: 'Ah, a fresh face for Lantern Night! Havenbrook could use one this year.',
        lines: ['A hundred years ago our founders came down the sky stairs with nothing but a lamp and each other.', 'Every Lantern Night we light the town from the bottom of the hill to the top. This year the top lamp will not stay lit.'] },
      { id: 'npc_hb_lamplighter', name: 'Lamplighter Odile', title: 'Keeper of the Hill Lamps', role: 'villager', angle: 0.9, dist: 9, shirtColor: '#7a4e2d', accentColor: '#ffd166',
        greeting: 'Mind the ladder! I have two hundred lamps to trim before the festival.',
        lines: ['Slime gel seals a lantern pane better than any putty. Do not ask how I found out.', 'I start at the bottom of the hill every evening. By the time I reach the top, the first lamps need trimming again.'] },
      { id: 'npc_hb_archivist', name: 'Archivist Pemberton', title: 'Havenbrook Town Records', role: 'wizard', angle: -1.9, dist: 8, shirtColor: '#4a3f6b', accentColor: '#c9b8ff',
        greeting: 'Careful with that door. The founders’ ledgers are older than the bricks holding them up.',
        lines: ['The founders wrote in a sky-script that only shows under spore-light. Very dramatic people, our founders.', 'I have read every page in this archive twice. Lantern Night is the only story that keeps changing.'] },
      { id: 'npc_hb_nan', name: 'Old Nan Clover', title: 'Havenbrook’s Eldest', role: 'villager', angle: -0.4, dist: 10, shirtColor: '#8e7dbe', accentColor: '#f1e3c8',
        greeting: 'Sit a moment, dearie. My knees and I have watched ninety-one Lantern Nights.',
        lines: ['My grandmother carried the first lamp down the stairs. She said it never once flickered in the storm.', 'Young people rush up the hill. I prefer to watch the lights climb toward me.'] },
    ],
  },
  // ---------------------------------------------------------------- Zephira
  {
    id: 'zephira-colony',
    folk: [
      { id: 'npc_zeph_navigator', name: 'Navigator Oon', title: 'Zephira Beacon Crew', role: 'alien_citizen', angle: 2.4, dist: 10, shirtColor: '#2f5d62', accentColor: '#9df0d2',
        greeting: 'Your orbit brought you here at last. Good. The beacon field needs strong arms.',
        lines: ['I plot routes to a star none of us has ever seen. It is a strange job, charting a way home to a stranger.', 'The beacon has been dark for three generations. I would like to be the one who wakes it.'] },
      { id: 'npc_zeph_comms', name: 'Comms Officer Tisk', title: 'Zephira Signal Hut', role: 'alien_citizen', angle: -0.6, dist: 12, shirtColor: '#5b3f8c', accentColor: '#ffd23f',
        greeting: 'Shh! I am listening to the sky. It mostly says “bzzzt”, but I am an optimist.',
        lines: ['Signals take a long time to cross the dark. Patience is half my job. The other half is turning dials.', 'Some nights the static almost sounds like singing. Officially, I log that as noise.'] },
      { id: 'npc_zeph_kip', name: 'Kip', title: 'Youngest of Zephira', role: 'alien_citizen', angle: 0.9, dist: 9, scale: 0.8, shirtColor: '#e07a5f', accentColor: '#b8e7a9',
        greeting: 'Are you a real adventurer? Do adventurers have antennae? Why not?',
        lines: ['I was born here. Everyone says “back home” about a place I have only seen in pictures.', 'The space reindeer let me pet them if I hum. Grown-ups do not believe me.'] },
    ],
  },
  // ---------------------------------------------------------------- Royal Frankfurt
  {
    id: 'frankfurt-city',
    folk: [
      { id: 'npc_frank_archivist', name: 'Archivist Senfwick', title: 'Keeper of the Royal Recipes', role: 'wizard', angle: -2.2, dist: 8, shirtColor: '#7d5a2c', accentColor: '#ffd23f',
        greeting: 'Welcome to the Royal Library, where every book smells faintly of mustard.',
        lines: ['Half these shelves are law. The other half are recipes. In Frankfurt the difference is small.', 'The coronation oath is in the vault. I read it every year and it gets heavier every time.'] },
      { id: 'npc_frank_taster', name: 'Royal Taster Wurstley', title: 'Taster to the Throne', role: 'villager', angle: 1.2, dist: 11, shirtColor: '#c8352e', accentColor: '#f4f1e8',
        greeting: 'Thirty winters I have tasted the King’s food. Thirty winters, and not once has he eaten it.',
        lines: ['Every morning I climb Throne Hill, taste the first frank off the grill, and report that it is excellent. It always is.', 'His Majesty used to ask how my family was. Now he only asks if the people are fed.'] },
    ],
  },
  // ---------------------------------------------------------------- Hamlets
  {
    id: 'wildwood',
    hostTitle: 'Wildwood Elder Goblin',
    hostLine: 'We traded clubs for rolling pins three generations ago. Our wild cousins in the glade never got the message.',
    folk: [
      { id: 'npc_wildwood_granny', name: 'Granny Nettlebun', title: 'Wildwood Seed-Roll Baker', role: 'friendly_goblin', angle: 2.3, dist: 5.5, shirtColor: '#9c6644', accentColor: '#ede0d4',
        greeting: 'Wipe your boots, sweetling! Fresh seed rolls on the sill, and none of them are for throwing.',
        lines: ['A dab of slime gel makes the crust shine. Everyone pulls a face until they taste it.', 'My wild nephews would be lovely boys if they ever sat still long enough to eat.'] },
      { id: 'npc_wildwood_tink', name: 'Tink Mossbutton', title: 'Collector of Buttons', role: 'friendly_goblin', angle: -0.8, dist: 6, scale: 0.8, child: true, shirtColor: '#588157', accentColor: '#f2cc8f',
        greeting: 'Do you have any buttons? Shiny ones? Brass ones? I will trade you a very good pebble.',
        lines: ['The Button Jar is the most important thing in Wildwood. Everyone puts one in when a baby is born.', 'My wild cousins took the jar because it rattles. Goblins love things that rattle. I do too, but I ASK.'] },
    ],
  },
  {
    id: 'frostfold',
    hostTitle: 'Frostfold Hearth Elder',
    hostLine: 'The Long Hearth has burned since the first winter anyone remembers. If it goes out, Frostfold goes with it.',
    folk: [
      { id: 'npc_frostfold_ilse', name: 'Hearth-Keeper Ilse', title: 'Keeper of the Long Hearth', role: 'villager', angle: 2.1, dist: 5.5, shirtColor: '#7f5539', accentColor: '#e6ccb2',
        greeting: 'Come in out of the wind. The hearth has a little warmth left for everyone.',
        lines: ['Seventy winters I have banked this fire. I know its moods better than my own.', 'An old trick: a lens of frozen slime crystal catches the low sun and lights a hearth faster than flint.'] },
      { id: 'npc_frostfold_bram', name: 'Bram the Woodcutter', title: 'Frostfold Woodpile', role: 'villager', angle: -1.0, dist: 6, shirtColor: '#6b2737', accentColor: '#c9ada7',
        greeting: 'Axe is sharp, arms are tired, woodpile is empty. Pick two, the mountain says.',
        lines: ['Snow goblins will not cut their own wood. They wait for me to stack mine, then they help themselves.', 'Frost wolves follow the smoke down to my path. Clever beasts. Rude, but clever.'] },
    ],
  },
  {
    id: 'snowline',
    hostTitle: 'Snowline Lamp-Warden',
    hostLine: 'A chain of ridge lamps runs from Snowline across the glacier. When one goes dark, travellers walk off the edge.',
    folk: [
      { id: 'npc_snowline_edda', name: 'Lamp-Runner Edda', title: 'Glacier Lamp-Runner', role: 'scout', angle: 2.5, dist: 6, shirtColor: '#3a6ea5', accentColor: '#ebebeb',
        greeting: 'Keep up if you can. The lamps do not refill themselves and the whiteout does not wait.',
        lines: ['I can run the whole lamp line in an afternoon, if nothing bites me on the way.', 'Shadow bats fly straight at the flames. I think they hate the light. Or love it. Either way, out it goes.'] },
      { id: 'npc_snowline_finch', name: 'Cartographer Finch', title: 'Mapper of Crevasses', role: 'wizard', angle: -0.7, dist: 6.5, shirtColor: '#5e548e', accentColor: '#e0b1cb',
        greeting: 'Do not step there. Or there. Actually, stand perfectly still while I finish this map.',
        lines: ['The glacier moves a hand’s width every week. My maps are wrong the moment the ink dries.', 'Bat-wing membrane makes a lamp shade the wind cannot snuff. Ugly, but it works.'] },
    ],
  },
  {
    id: 'basalt-houses',
    hostTitle: 'Basalt Houses Foundation-Keeper',
    hostLine: 'Our houses hum when the ground is happy. Lately they only grumble.',
    folk: [
      { id: 'npc_basalt_grindle', name: 'Mason Grindle', title: 'Basalt Wall-Builder', role: 'friendly_golem', angle: 2.2, dist: 5.5, shirtColor: '#5c5f66', accentColor: '#f4a261',
        greeting: 'GOOD. STRONG. VISITOR. You may lean on my walls. Gently.',
        lines: ['A golem’s house is a golem’s cousin. Treat it kindly and it holds up the roof.', 'Crag hoppers chew our mortar like toffee. I do not know what toffee is, but I am told it is chewy.'] },
      { id: 'npc_basalt_pumice', name: 'Pumice', title: 'Little Gardener', role: 'friendly_golem', angle: -0.9, dist: 6, scale: 0.8, child: true, shirtColor: '#8d99ae', accentColor: '#b5e48c',
        greeting: 'Hello! I am Pumice. I am very light for a rock. Do you want to see my garden?',
        lines: ['I am learning which rocks belong in a garden. So far: all of them.', 'The big magma golems used to be our neighbours. Now they are too hot to hug.'] },
    ],
  },
  {
    id: 'reed-bank',
    hostTitle: 'Reed Bank Riverwatcher',
    hostLine: 'Every spring we float paper lanterns for the families the river carried off in the flood year.',
    folk: [
      { id: 'npc_reedbank_osei', name: 'Boatwright Osei', title: 'Reed Bank Skiffs', role: 'villager', angle: 2.4, dist: 5.5, shirtColor: '#386641', accentColor: '#f2e8cf',
        greeting: 'Careful on the boards. They are older than me, and I am older than the boards I replaced.',
        lines: ['A reed heron thinks every floating light is a fish. Very hungry, very wrong.', 'I build the lantern rafts. Small enough to float, strong enough to reach the bend.'] },
      { id: 'npc_reedbank_lumi', name: 'Grandmother Lumi', title: 'Keeper of the Flood Names', role: 'villager', angle: -0.6, dist: 6, shirtColor: '#6d597a', accentColor: '#eaac8b',
        greeting: 'Every name on my scroll had a lantern once. Some years I have to fold extra.',
        lines: ['The flood came at night, sixty years ago. The reeds held the ones who held on to them.', 'Rain makes the river cloudy. I like to think it is the river remembering.'] },
    ],
  },
  {
    id: 'bamboo-court',
    hostTitle: 'Bamboo Court Steward',
    hostLine: 'Bamboo Court has made flutes for every festival on the Silk Road. Lately the curing sheds are full of tooth-marks.',
    folk: [
      { id: 'npc_bamboo_sora', name: 'Flute-Maker Sora', title: 'Bamboo Court Flutes', role: 'bard', angle: 2.0, dist: 5.5, shirtColor: '#2d6a4f', accentColor: '#d8f3dc',
        greeting: 'Listen. Hear that creak? That is the grove tuning itself before the wind arrives.',
        lines: ['A good flute takes three years to cure and one marten ten seconds to ruin.', 'Every child in the court plays at the moon-viewing recital. Every single one. Even the tone-deaf ones.'] },
      { id: 'npc_bamboo_kiri', name: 'Little Kiri', title: 'Apprentice Flautist', role: 'villager', angle: -1.1, dist: 6, scale: 0.8, child: true, shirtColor: '#e76f51', accentColor: '#f4a261',
        greeting: 'I practised all year! Then a marten took my flute and now I just practise being sad.',
        lines: ['Martens hide shiny things in nests up in the thickets. My flute has a little brass ring.', 'I know three songs. Two of them are the same song, faster.'] },
    ],
  },
  {
    id: 'tea-court',
    hostTitle: 'Tea Court Leaf-Warden',
    hostLine: 'The first flush is the finest tea of the year, and the hares have learned exactly when it sprouts.',
    folk: [
      { id: 'npc_tea_yun', name: 'Tea Master Yun', title: 'Steeper of the First Flush', role: 'villager', angle: 2.3, dist: 5.5, shirtColor: '#606c38', accentColor: '#fefae0',
        greeting: 'Sit. The water is not ready yet. Neither, I think, are you.',
        lines: ['Tea cannot be hurried. Pour too soon and you taste only your own impatience.', 'Travellers walk the terraces in a rush. The ones who stop for a cup always leave a little lighter.'] },
      { id: 'npc_tea_dot', name: 'Picker Dot', title: 'Terrace Leaf-Picker', role: 'villager', angle: -0.8, dist: 6, shirtColor: '#bc6c25', accentColor: '#dda15e',
        greeting: 'Oh! Sorry, thought you were a hare. You are much taller than a hare.',
        lines: ['The hares do not just eat the leaves. They steal our cocoa flasks right out of the picking baskets.', 'Best leaves come after a shower. Best gossip comes after the second cup.'] },
    ],
  },
  {
    id: 'clay-workers',
    hostTitle: 'Clay Row Firing-Keeper',
    hostLine: 'We are potters, every one of us. Clay remembers the hands that shaped it, and so do we.',
    folk: [
      { id: 'npc_clay_ochre', name: 'Glazer Ochre', title: 'Clay Row Glazes', role: 'friendly_golem', angle: 2.2, dist: 5.5, shirtColor: '#9c4a1a', accentColor: '#ffb703',
        greeting: 'Welcome to the Row. Touch nothing glossy. It is either wet glaze or a cinder gecko.',
        lines: ['Cinder geckos curl up inside the warm jars. Lovely tails. Terrible tenants.', 'A good glaze is patience and fire in equal parts. Kilnmaster Su forgot the patience part.'] },
      { id: 'npc_clay_terra', name: 'Apprentice Terra', title: 'Clay Row Apprentice', role: 'friendly_golem', angle: -0.9, dist: 6, shirtColor: '#b56576', accentColor: '#eaac8b',
        greeting: 'I made my first jar today! It is only a little bit lopsided. It has character.',
        lines: ['Ginger ale fizzes so nicely in a golem’s knees. The geckos have stolen every bottle.', 'The Row makes one jar for every house on the Silk Road. Mine will be the lopsided one.'] },
    ],
  },
  {
    id: 'bell-village',
    hostTitle: 'Bell Village Chime-Elder',
    hostLine: 'Our little bells answer the monastery’s great ones. For a season now, only silence answers back.',
    folk: [
      { id: 'npc_bell_hesper', name: 'Bellfounder Hesper', title: 'Bell Village Foundry', role: 'blacksmith', angle: 2.4, dist: 5.5, shirtColor: '#6c584c', accentColor: '#d4a373',
        greeting: 'Mind the moulds. A bell remembers every fingerprint left in the sand.',
        lines: ['We cast small bells for the village and mend the great ones on the slope.', 'Our cracked tenor bell was mended once by a passing traveller, a carpenter by trade. He would not take a coin, only a cup of water.'] },
      { id: 'npc_bell_tobiah', name: 'Ringer Tobiah', title: 'Bell Village Ringer', role: 'villager', angle: -0.7, dist: 6, shirtColor: '#355070', accentColor: '#eaac8b',
        greeting: 'Hello! Sorry, I shout. Thirty years of bell-ringing does that to a man.',
        lines: ['Bell cranes pull out the clappers to line their nests. A bell without a clapper is just a very sad hat.', 'When all nine bells ring together you can feel it in your teeth. It is wonderful.'] },
    ],
  },
  {
    id: 'salt-quay',
    hostTitle: 'Salt Quay Pan-Warden',
    hostLine: 'Brine dries white on everything we leave outside. We decided long ago to sell it instead of complaining.',
    folk: [
      { id: 'npc_salt_gull', name: 'Salt-Panner Gull', title: 'Salt Quay Pans', role: 'villager', angle: 2.2, dist: 5.5, shirtColor: '#577590', accentColor: '#f8f9fa',
        greeting: 'Salt in your boots, salt in your hair, salt in your supper. Welcome to the Quay!',
        lines: ['Tide crabs dig burrows straight through the evaporation pans. A whole week of salt, gone in a scuttle.', 'A molted crab plate makes the best rake you have ever held. The crab no longer needs it.'] },
      { id: 'npc_salt_nerissa', name: 'Keeper Nerissa', title: 'Salt Quay Lighthouse', role: 'scout', angle: -0.8, dist: 6, shirtColor: '#1d3557', accentColor: '#f1faee',
        greeting: 'The lamp is out, the fog is in, and the salt barges are guessing their way home.',
        lines: ['The lighthouse lens cracked in the last squall. Only a Brine Lens is clear enough to replace it.', 'Reef lancers wade out to the barge lanes at dusk. I can see their pikes glint from the tower.'] },
    ],
  },
  {
    id: 'star-houses',
    hostTitle: 'Star Houses Cataloguer',
    hostLine: 'We are naming every star in the sky. We are up to eleven thousand and four. It is going well.',
    folk: [
      { id: 'npc_star_quartz', name: 'Stargazer Quartz', title: 'Star Houses Charts', role: 'friendly_golem', angle: 2.3, dist: 5.5, shirtColor: '#3c096c', accentColor: '#e0aaff',
        greeting: 'Hm. You are not a star. Disappointing, but you may stay.',
        lines: ['A golem lives a very long time. Plenty of time to count. Not quite enough to finish.', 'The star-charts are strung on dial filament. Nothing else holds still through the night.'] },
      { id: 'npc_star_mica', name: 'Lamplighter Mica', title: 'Star Houses Lamps', role: 'friendly_golem', angle: -0.9, dist: 6, shirtColor: '#4361ee', accentColor: '#ffd60a',
        greeting: 'Our crystal lamps are dim on purpose. Too bright and you cannot see the sky.',
        lines: ['Dial wisps glow like stars and drift into the charts. We named three of them by accident.', 'Eclipse moths eat starlight. That is not a metaphor. Please deal with them.'] },
    ],
  },
  {
    id: 'xenon-harbor',
    hostTitle: 'Xenon Harbor Dock-Elder',
    hostLine: 'Our skiffs once flew between the craters every night. Now the landing lamps barely flicker.',
    folk: [
      { id: 'npc_harbor_quill', name: 'Dockmaster Quill-7', title: 'Xenon Harbor Docks', role: 'alien_citizen', angle: 2.2, dist: 6, shirtColor: '#2a9d8f', accentColor: '#e9c46a',
        greeting: 'Dock fees are waived for heroes. Dock fees are also waived for everyone. We have no skiffs.',
        lines: ['Plasma monsters drink straight from the beacon batteries. Our landing pads go dark one by one.', 'I am the seventh Quill to run these docks. The first six left very detailed notes.'] },
      { id: 'npc_harbor_vexa', name: 'Pilot Vexa', title: 'Xenon Harbor Skiff Pilot', role: 'alien_citizen', angle: -0.8, dist: 6.5, shirtColor: '#e76f51', accentColor: '#264653',
        greeting: 'I have the fastest skiff in the Expanse. It just has not left the ground in four years.',
        lines: ['Space reindeer think the landing pads are salt licks. They are wrong, and they are heavy.', 'Antler shards hold a heading better than any compass. Ask me how I know. Actually, do not.'] },
    ],
  },
  {
    id: 'xenon-aurora',
    hostTitle: 'Aurora Habitat Keeper',
    hostLine: 'Our garden grows under a lamp we built to look like the aurora of our ancestors’ sky.',
    folk: [
      { id: 'npc_aurora_pelli', name: 'Gardener Pelli', title: 'Aurora Habitat Gardens', role: 'alien_citizen', angle: 2.3, dist: 6, shirtColor: '#52b788', accentColor: '#d8f3dc',
        greeting: 'Step softly. The glow-moss is shy, and the starfruit vines are worse.',
        lines: ['Plants do not care which world they are on, only that someone tends them.', 'The plasma monsters drain the aurora lamps until the whole garden wilts.'] },
      { id: 'npc_aurora_zib', name: 'Little Zib', title: 'Aurora Habitat Sprout', role: 'alien_citizen', angle: -0.9, dist: 6.5, scale: 0.8, child: true, shirtColor: '#f72585', accentColor: '#4cc9f0',
        greeting: 'Why do clowns honk? Why are they in space? Why does nobody ever answer me?',
        lines: ['I want to see the real aurora someday. The garden lamp is pretty, but it hums.', 'The clown astronauts swapped all the seed labels. Now the carrots are coming up purple. I like purple.'] },
    ],
  },
  {
    id: 'xenon-crown',
    hostTitle: 'Crown Quarter Herald',
    hostLine: 'The castle has stood empty since the Overlord fled into the deep crater. Nobody wants to sit on that throne.',
    folk: [
      { id: 'npc_crown_orrun', name: 'Steward Orrun', title: 'Crown Quarter Steward', role: 'space_knight', household: false, angle: 2.1, dist: 7, shirtColor: '#3a0ca3', accentColor: '#ffd60a',
        greeting: 'I keep the castle swept for a ruler who will never come. Somebody must.',
        lines: ['I served the Overlord once. I serve the castle now. It is a much kinder master.', 'Space reindeer graze right up to the castle steps. The Overlord would never allow it. I rather like it.'] },
      { id: 'npc_crown_ylla', name: 'Archivist Ylla', title: 'Crown Quarter Archive', role: 'alien_citizen', angle: -0.7, dist: 7, shirtColor: '#7209b7', accentColor: '#4cc9f0',
        greeting: 'Ah, a visitor! You may touch the archive. Gently. With clean tentacles. Hands. Whatever you have.',
        lines: ['The Overlord wrote his own history. I am writing everybody else’s.', 'The old crown antenna broadcast orders. I want to rebuild it to broadcast something better.'] },
    ],
  },
];

interface KeepGiver {
  /** Zone that holds the keep. When a zone has several keeps, the westernmost one gets the giver. */
  zone: string;
  npc: Omit<NpcDef, 'x' | 'z' | 'baseY' | 'facing' | 'dialogueZone'>;
}

/** Old Keep interiors only hold generic residents, so each keep's giver waits just outside its entrance. */
export const KEEP_FOLK: readonly KeepGiver[] = [
  { zone: 'whispering-woods', npc: { id: 'npc_keep_woods_squire', name: 'Squire Alder Pike', title: 'Last Squire of the Old Keep', role: 'guard', shirtColor: '#5b4a3a', accentColor: '#b8b2a0',
    greeting: 'Halt! Er. Welcome. Nobody has relieved me yet, so I suppose I am still on duty.',
    lines: ['The garrison marched out to the woods one night and never came back. I stayed to mind the gate.', 'The skeletons are only walking their old rounds. They mean nothing by it. They are still very good at it.'] } },
  { zone: 'kingfisher-grove', npc: { id: 'npc_keep_grove_warden', name: 'Toll-Warden Haru', title: 'Warden of the Old Keep Toll', role: 'villager', shirtColor: '#3f6b4f', accentColor: '#e4bb68',
    greeting: 'One copper to pass, two for a cart, and nothing at all if you are brave enough to ask the martens.',
    lines: ['The keep collected the road toll for two hundred years. Now it collects marten droppings.', 'Bamboo grows a hand a day here. The road vanishes if you look away from it for a season.'] } },
];

/** Stands each keep giver on open, reachable ground a few steps from the keep's door, clear of the door itself. */
function addKeepQuestNpcs(world: GameMap, zoneAt: ZoneLookup, blocked: BlockedCheck): void {
  const W = world.width;
  const tileAt = (x: number, z: number) => {
    const tx = Math.floor(x), tz = Math.floor(z);
    return tx >= 0 && tz >= 0 && tx < W && tz < world.depth ? world.tiles[tz * W + tx] : undefined;
  };
  const wet = new Set(['water', 'lava', 'river_jade', 'sky_void']);
  const interactive: Partial<Record<PropKind, number>> = { healing_shrine: 3.3, treasure_chest: 2.9, signpost: 2.9, bulletin_board: 2.9 };
  const doors = world.houses.map(outsideDoor);
  for (const { zone, npc } of KEEP_FOLK) {
    if (world.npcs.some(n => n.id === npc.id)) continue;
    const keep = world.props.filter(p => p.kind === 'ruined_castle' && zoneAt(p.x, p.z).id === zone).sort((a, b) => a.x - b.x)[0];
    const house = keep && world.houses.find(h => h.id === 'interior-' + keep.id);
    if (!keep || !house) continue;
    const door = outsideDoor(house);
    const near = world.props.filter(p => Math.abs(p.x - door.x) < 14 && Math.abs(p.z - door.z) < 14);

    // Tiles walkable from the door.
    const reach = new Set<number>();
    const queue = [Math.floor(door.x) + Math.floor(door.z) * W];
    reach.add(queue[0]);
    for (let i = 0; i < queue.length; i++) {
      const tx = queue[i] % W, tz = Math.floor(queue[i] / W), from = world.tiles[queue[i]];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = tx + dx, nz = tz + dz, key = nx + nz * W, next = tileAt(nx, nz);
        if (!next || reach.has(key) || Math.hypot(nx + 0.5 - door.x, nz + 0.5 - door.z) > 12) continue;
        if (!next.walkable || Math.abs(next.height - from.height) > 0.34 || blocked(world, nx + 0.5, nz + 0.5, next.height, 0.32)) continue;
        reach.add(key);
        queue.push(key);
      }
    }
    const fits = (x: number, z: number): boolean => {
      const tile = tileAt(x, z);
      if (!tile || !tile.walkable || wet.has(tile.surface) || !reach.has(Math.floor(x) + Math.floor(z) * W) || zoneAt(x, z).id !== zone) return false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = tileAt(x + dx, z + dz);
        if (!t || !t.walkable || wet.has(t.surface) || Math.abs(t.height - tile.height) > 0.2) return false;
      }
      if (blocked(world, x, z, tile.height, 0.5)) return false;
      if (world.npcs.some(n => Math.hypot(n.x - x, n.z - z) < 3)) return false;
      if (world.fastTravelPoints.some(p => Math.hypot(p.x - x, p.z - z) < 2.5)) return false;
      if (doors.some(d => Math.hypot(d.x - x, d.z - z) < 3.3)) return false;
      if (near.some(p => Math.hypot(p.x - x, p.z - z) < (interactive[p.kind] ?? 0))) return false;
      return !near.some(p => Math.hypot(p.x - x, p.z - z) < Math.max(p.halfWidth, p.halfDepth) + 0.8);
    };
    // Prefer a spot beside the door, about 4.5 tiles out from the keep's wall.
    const away = Math.atan2(door.z - keep.z, door.x - keep.x);
    const px = door.x + Math.cos(away + 0.9) * 4.5, pz = door.z + Math.sin(away + 0.9) * 4.5;
    let best: [number, number] | undefined, bestD = Infinity;
    for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) {
      const x = Math.floor(px) + 0.5 + i * 0.5, z = Math.floor(pz) + 0.5 + j * 0.5;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestD && fits(x, z)) { best = [x, z]; bestD = d; }
    }
    if (!best) continue;
    world.npcs.push({ ...npc, lines: [...npc.lines], facing: 'front', x: best[0], z: best[1], baseY: tileAt(best[0], best[1])?.height ?? 0, dialogueZone: zone });
  }
}

export function addTownQuestNpcs(world: GameMap, zoneAt: ZoneLookup, blocked: BlockedCheck): void {
  addKeepQuestNpcs(world, zoneAt, blocked);
  const W = world.width;
  const tileAt = (x: number, z: number) => {
    const tx = Math.floor(x), tz = Math.floor(z);
    return tx >= 0 && tz >= 0 && tx < W && tz < world.depth ? world.tiles[tz * W + tx] : undefined;
  };
  const wet = new Set(['water', 'lava', 'river_jade', 'sky_void']);
  const doors = world.houses.map(outsideDoor);
  const interactive: Partial<Record<PropKind, number>> = { healing_shrine: 3.3, treasure_chest: 2.9, signpost: 2.9, bulletin_board: 2.9 };
  for (const town of TOWN_FOLK) {
    const settlement = world.settlements.find(s => s.id === town.id);
    const waystone = world.fastTravelPoints.find(p => p.id === town.id);
    const center = settlement ?? waystone;
    if (!center) continue;
    const maxR = settlement ? settlement.radius - 3 : 16;
    const zoneId = zoneAt(center.x, center.z).id;
    const host = world.npcs.find(n => n.id === 'hamlet-host-' + town.id);
    if (host && town.hostTitle) host.title = town.hostTitle;
    if (host && town.hostLine && !host.lines.includes(town.hostLine)) host.lines = [town.hostLine, ...host.lines];
    const nearbyProps = world.props.filter(p => Math.abs(p.x - center.x) < maxR + 6 && Math.abs(p.z - center.z) < maxR + 6);

    // Tiles a hero can walk to from the host (or waystone) without leaving the town's box.
    const reach = new Set<number>();
    const start = host ?? waystone ?? center;
    const box = maxR + 4;
    const queue = [Math.floor(start.x) + Math.floor(start.z) * W];
    reach.add(queue[0]);
    for (let i = 0; i < queue.length; i++) {
      const tx = queue[i] % W, tz = Math.floor(queue[i] / W), from = world.tiles[queue[i]];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = tx + dx, nz = tz + dz, key = nx + nz * W, next = tileAt(nx, nz);
        if (!next || reach.has(key) || Math.abs(nx + 0.5 - center.x) > box || Math.abs(nz + 0.5 - center.z) > box) continue;
        if (!next.walkable || Math.abs(next.height - from.height) > 0.34 || blocked(world, nx + 0.5, nz + 0.5, next.height, 0.32)) continue;
        reach.add(key);
        queue.push(key);
      }
    }

    const fits = (x: number, z: number): boolean => {
      const tile = tileAt(x, z);
      if (!tile || !tile.walkable || wet.has(tile.surface) || !reach.has(Math.floor(x) + Math.floor(z) * W)) return false;
      if (Math.hypot(x - center.x, z - center.z) > maxR || zoneAt(x, z).id !== zoneId) return false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = tileAt(x + dx, z + dz);
        if (!t || !t.walkable || wet.has(t.surface) || Math.abs(t.height - tile.height) > 0.2) return false;
      }
      if (blocked(world, x, z, tile.height, 0.5)) return false;
      if (world.npcs.some(n => Math.hypot(n.x - x, n.z - z) < 3)) return false;
      if (world.fastTravelPoints.some(p => Math.hypot(p.x - x, p.z - z) < 2.5)) return false;
      if (doors.some(d => Math.hypot(d.x - x, d.z - z) < 3.3)) return false;
      if (nearbyProps.some(p => Math.hypot(p.x - x, p.z - z) < (interactive[p.kind] ?? 0))) return false;
      return !nearbyProps.some(p => Math.hypot(p.x - x, p.z - z) < Math.max(p.halfWidth, p.halfDepth) + 0.8);
    };

    for (const folk of town.folk) {
      if (world.npcs.some(n => n.id === folk.id)) continue;
      const { angle, dist, household, resident, ...def } = folk;
      const px = center.x + Math.cos(angle) * dist, pz = center.z + Math.sin(angle) * dist;
      // Candidates on a half-tile grid, nearest to the preferred spot first.
      const candidates: Array<[number, number, number]> = [];
      const gx = Math.floor(px) + 0.5, gz = Math.floor(pz) + 0.5;
      for (let i = -2 * maxR; i <= 2 * maxR; i++) for (let j = -2 * maxR; j <= 2 * maxR; j++) {
        const x = gx + i * 0.5, z = gz + j * 0.5;
        candidates.push([x, z, Math.hypot(x - px, z - pz)]);
      }
      candidates.sort((a, b) => a[2] - b[2]);
      const spot = candidates.find(([x, z]) => fits(x, z));
      const [x, z] = spot ?? [center.x + 2.5, center.z - 2.5];
      world.npcs.push({
        ...def,
        resident: resident ?? (settlement && host && household !== false ? settlement.household : undefined),
        facing: 'front',
        x, z,
        baseY: tileAt(x, z)?.height ?? 0,
        dialogueZone: zoneAt(x, z).id,
      });
    }
  }
}
