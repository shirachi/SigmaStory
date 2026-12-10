import type { MobKind, QuestDef } from '../sim/types';
import { payFor } from './townQuests';

/**
 * The Path of Sigma: the main quest line. It starts the moment a new hero spawns and follows
 * ZONE_PROGRESSION (src/sim/zoneProgression.ts) through every area of the world, five to seven quests
 * for each seven-level bracket (1–7, 8–14, …, 92–98, plus a five-quest epilogue at 99–100).
 * Each quest auto-accepts when the previous one is turned in (src/sim/mainLine.ts), so `giver` is the NPC
 * the hero reports to. Rewards pay twice the XP of a town quest with the same objective (`payFor`).
 * The label "Path of Sigma" is added by the UI and toasts; titles hold only the quest name.
 * Along the way the hero meets groups who believe their own god gives them power: Hollowvale's Choir,
 * the Ember Covenant (Ignis Rex's flame), the Stormbound (the Stratus Colossus), the Pearl Synod (the Pearl
 * Regent) and the court of the Everlasting Crown. Their power is demanded, costly or hollow; the traveller's
 * help is freely given. The contrast is shown through events, never preached.
 */

type Reward = { itemId: string; qty: number };
type Base = { giver: string; name: string; level: number; text: string; items?: Reward[] };
/** `ref` is the monster whose pay a talk or visit step is measured against (that area's typical foe). */
export type MainStep = Base & (
  | { talk: MobKind }
  | { visit: string; ref: MobKind }
  | { kill: MobKind; count: number; zones: string[] }
  | { deliver: string; count: number; from: MobKind; zones: string[] }
);

/** Visit areas that are landmarks inside a larger waystone zone (for the quest log's location line). */
const VISIT_ZONE: Record<string, string> = { 'frank-throne': 'hot-dog-kingdom' };

const TRAVELLER = 'npc_path_traveller';
const TRAVELLER_STORM = 'npc_path_traveller_storm';
const TRAVELLER_THRONE = 'npc_path_traveller_throne';

export const MAIN_QUEST_STEPS: readonly MainStep[] = [
  // ------------------------------------------------------------ Lv.1–7 · Waking
  { giver: TRAVELLER, name: 'Waking in the Tall Grass', level: 1, talk: 'slime',
    text: 'You open your eyes in the tall grass of the Training Meadow with no memory of who you are or how you got here. A traveller in a plain cloak sits on a stone nearby, as if he has been waiting for you to wake. Speak with him.',
    items: [{ itemId: 'apple_snack', qty: 3 }] },
  { giver: 'npc_spawn_wizard', name: 'Ask the Old Wizard', level: 1, talk: 'slime',
    text: '“Who you were can wait,” the traveller said kindly. “Who you become is the better question.” He pointed you toward Wizard Aldric, who teaches every newcomer in the meadow. Ask Aldric what he makes of a hero who woke up out of nowhere.',
    items: [{ itemId: 'hp_pot_s', qty: 3 }] },
  { giver: 'npc_hb_archivist', name: 'The Town on the Hill', level: 2, visit: 'havenbrook-town', ref: 'slime',
    text: 'Aldric has trained a thousand beginners and never seen your face. “Havenbrook keeps a record of everyone who ever arrived,” he says. Walk north to Havenbrook Town and ask Archivist Pemberton whether your name is in any of his ledgers.' },
  { giver: 'npc_mentor', name: 'Strength Before Answers', level: 3, kill: 'slime', count: 10, zones: ['east-wilds'],
    text: 'Pemberton searched every ledger twice and found no trace of you. Elder Marcus says answers come easier to those strong enough to go looking for them. Defeat 10 Slimes in the East Wilds and report back to him.',
    items: [{ itemId: 'hp_pot_s', qty: 5 }] },
  { giver: 'npc_alchemist', name: 'A Tonic for Forgetting', level: 4, deliver: 'spore_cap', count: 6, from: 'mushroom', zones: ['east-wilds', 'whispering-woods'],
    text: 'Alchemist Lyra swears she can brew a tonic for lost memories if you bring her 6 Glowing Spore Caps from the mushrooms of the East Wilds or Whispering Woods. She has also noticed the faint glow in your hands when you fight. “Everyone with a gift like that got it from somewhere,” she says.' },
  { giver: 'npc_friendly_goblin', name: 'Where the Snow Starts', level: 5, visit: 'frostpeak-mountains', ref: 'snow_slime',
    text: 'Lyra’s tonic tasted of old socks and did nothing at all. Still, a hero should see the world. Climb west into the heart of the Frostpeak Mountains, then find Chef Snaggle, the friendly snow goblin who feeds every traveller who passes his pot.',
    items: [{ itemId: 'mp_pot_s', qty: 4 }] },
  { giver: 'npc_friendly_mushroom', name: 'Wings in the Woods', level: 7, kill: 'bat', count: 10, zones: ['whispering-woods'],
    text: 'Snaggle sends you east with a full belly and a favour to ask. Elder Cap of the Whispering Woods is tired of Shadow Bats nesting in his hat. Defeat 10 Shadow Bats in the Whispering Woods and let Elder Cap know.' },

  // ------------------------------------------------------------ Lv.8–14 · No road leads there
  { giver: 'npc_friendly_wolf', name: 'The Wolf Who Watches the Ridge', level: 8, visit: 'glacier-ridge', ref: 'frost_wolf',
    text: 'Elder Cap says a talking wolf named Frostpaw watches every road over Glacier Ridge and forgets nothing. Climb to the heart of the ridge, then find Frostpaw and ask whether he saw you arrive.' },
  { giver: 'npc_snowline_finch', name: 'A Map With No Road', level: 9, deliver: 'wolf_fang', count: 5, from: 'frost_wolf', zones: ['glacier-ridge', 'frostpeak-mountains'],
    text: 'Frostpaw never saw you, but the morning you woke he smelled cedar smoke and fresh bread drifting toward the meadow. Cartographer Finch of Snowline has mapped every path on the ridge and will check them all for you. Finch only asks for 5 Alpha Frost Fangs to pin the charts to the ice.',
    items: [{ itemId: 'hp_pot_m', qty: 4 }] },
  { giver: 'npc_hollow_pilgrim', name: 'No Road Leads There', level: 10, visit: 'hollowvale-hamlet', ref: 'bat',
    text: 'Finch’s maps are perfect, and not one road leads to the spot where you woke. Finch suggests a man who has walked further than anyone: Brother Thomas, a wandering witness staying in Hollowvale Hamlet. Travel to Hollowvale and speak with him.' },
  { giver: 'npc_hollow_cultist', name: 'The Choir’s Bargain', level: 10, talk: 'bat',
    text: 'Brother Thomas had barely begun to speak when Choir Warden Malakor swept in with an offer. Sing the Choir’s sermons, give what the Choir asks, and its hidden god will make you strong by morning. Thomas only says, “Listen, then decide.” Hear Malakor out.' },
  { giver: 'npc_basalt_grindle', name: 'Stones That Bite', level: 11, kill: 'crag_hopper', count: 10, zones: ['obsidian-cinderlands'],
    text: 'You turned Malakor down. Thomas tells you quietly that the Choir’s last converts paid for their power with their own faces, and now wear goblin masks they cannot take off. He asks you to spend your strength where help is needed instead: Mason Grindle of Basalt Houses is losing whole walls to Crag Hoppers. Defeat 10 of them in the Obsidian Cinderlands.' },
  { giver: 'npc_friendly_golem', name: 'Warmth for the Basalt Hearths', level: 12, deliver: 'molten_core', count: 5, from: 'magma_golem', zones: ['obsidian-cinderlands'],
    text: 'Cinderblock, the friendly magma golem of the Cinderlands, wants to warm the hearths of Basalt Houses before the cold season. The Ember Covenant at the caldera demands every Magma Golem Core as tribute to its flame, so Cinderblock asks you to bring him 5 cores first.',
    items: [{ itemId: 'weapon_scroll_70', qty: 1 }] },
  { giver: 'npc_ember_sable', name: 'The Rim of the Caldera', level: 14, visit: 'ignis-caldera', ref: 'magma_golem',
    text: 'Cinderblock says the Ember Covenant keeps vigil on the caldera rim, certain that Ignis Rex’s flame makes its faithful unburnable. Walk to the heart of the Caldera of Ignis, where Ignis Rex prowls, then speak with Flamewarden Sable.' },

  // ------------------------------------------------------------ Lv.15–21 · Calm in the storm
  { giver: 'npc_ember_sable', name: 'The Flame That Would Not Answer', level: 15, talk: 'magma_golem',
    text: 'Sable raises the Covenant’s offering of cores and calls on the flame to crown you. Ignis Rex only roars, and the sparks that land on her sleeves burn like anyone else’s. Help her beat out the embers, then hear what she has to say.' },
  { giver: 'npc_cloud_skeleton', name: 'The Wardens of Aethermoor', level: 16, kill: 'cloud_zombie', count: 12, zones: ['aethermoor-ruins'],
    text: 'Sable admits the flame has never once spared a Covenant member; they simply stopped counting the burns. From the caldera rim you can see a ruined town floating in the clouds. Climb the sky stairs to Aethermoor Ruins and defeat 12 Cloud Zombies so Sir Marrow, its skeleton chronicler, can search his records for you.',
    items: [{ itemId: 'sky_cloud_cake', qty: 2 }] },
  { giver: 'npc_ferry_jin', name: 'Down to the River', level: 17, kill: 'reed_heron', count: 12, zones: ['reed-ferry'],
    text: 'Sir Marrow’s chronicle has no trace of you, only a note in the margin: lost travellers should follow the river. Go down to Reed Lantern Ferry, where Ferryman Jin will talk once the Reed Herons stop raiding his nets. Defeat 12 Reed Herons at the ferry.' },
  { giver: 'npc_storm_vey', name: 'The Eye of the Storm', level: 19, visit: 'storm-sanctuary', ref: 'cloud_zombie',
    text: 'Jin’s strangest passenger paid his fare with a kind word and asked to be let off below Storm Sanctuary, where the storm never ends. Climb to the heart of the sanctuary. The Stormbound, who worship the Stratus Colossus as the giver of their lightning, have sent Stormcaller Vey to meet you.' },
  { giver: TRAVELLER_STORM, name: 'Calm in the Storm', level: 20, kill: 'cloud_colossus', count: 1, zones: ['storm-sanctuary'],
    text: 'Vey’s Stormbound call down the Colossus’s lightning to prove its favour, and it strikes them as readily as anyone. Through the chaos, the plain-cloaked traveller from the meadow stands calm, his cloak barely stirring. “Now use your strength for others,” he says. Defeat the Stratus Colossus.',
    items: [{ itemId: 'golden_elixir', qty: 2 }] },
  { giver: 'npc_storm_vey', name: 'When the Thunder Stopped', level: 21, talk: 'cloud_zombie',
    text: 'With the Colossus gone, Vey’s hands are only hands again, and he does not know what the Stormbound are for. He watched the traveller quiet the last of the wind with a single word and ask nothing in return. Sit with Vey while he works out what to do next.' },
  { giver: TRAVELLER_STORM, name: 'A Token for the Road', level: 21, talk: 'cloud_zombie',
    text: 'Vey has decided the Stormbound will mend the sky folk’s roofs instead of calling lightning down on them. Before you go, the traveller has something to give you. Speak with him once more.',
    items: [{ itemId: 'shepherd_cedar_token', qty: 1 }] },

  // ------------------------------------------------------------ Lv.22–28 · The Silk Road
  { giver: 'hamlet-host-bamboo-court', name: 'East Along the Silk Road', level: 22, visit: 'kingfisher-grove', ref: 'bamboo_marten',
    text: 'The traveller pointed east along the Silk Road and was gone before you reached the bottom of the stairs. Follow the road to the heart of Kingfisher Bamboo Grove and greet Neighbour Tao Siltfen, steward of Bamboo Court.' },
  { giver: 'npc_bamboo_kiri', name: 'Teeth in the Bamboo', level: 23, kill: 'bamboo_marten', count: 12, zones: ['kingfisher-grove'],
    text: 'Tao’s neighbours cannot cure their bamboo while martens chew every stalk. Little Kiri promises a flute song in your honour if you defeat 12 Bamboo Martens in Kingfisher Grove.' },
  { giver: 'npc_drifter_bamboo-court', name: 'Old Wren’s Supper', level: 24, talk: 'bamboo_marten',
    text: 'Kiri says an old drifter named Wren sits by the road outside Bamboo Court and tells anyone who listens about a stranger who once shared her supper. Find Old Wren and hear her story.',
    items: [{ itemId: 'bao_dumpling', qty: 4 }] },
  { giver: 'npc_tea_yun', name: 'Terraces in the Clouds', level: 25, visit: 'cloudstep-tea', ref: 'tea_hare',
    text: 'Wren’s stranger shared a single bowl of rice, and somehow there was enough for both of them and the dog. Then he walked on toward the tea terraces. Follow the road to Cloudstep Tea Terraces and meet Tea Master Yun.' },
  { giver: 'npc_tea_dot', name: 'Nibblers in the Rows', level: 26, kill: 'tea_hare', count: 14, zones: ['cloudstep-tea'],
    text: 'Tea Master Yun will not talk business before tea, and there will be no tea while Tea Hares strip the rows bare. Defeat 14 Tea Hares and report to Picker Dot.',
    items: [{ itemId: 'hp_pot_l', qty: 3 }] },
  { giver: 'npc_tea_yun', name: 'The Question in the Cup', level: 28, talk: 'tea_hare',
    text: 'Yun pours you a cup and asks the question every traveller on this road asks sooner or later: where does our strength come from? Some say training, some say the old ruins, and some speak of a Master no one can quite describe. Sit with Tea Master Yun and talk it over.' },

  // ------------------------------------------------------------ Lv.29–35 · The kiln testimony
  { giver: 'npc_tea_yun', name: 'A Cup for a Pilgrim', level: 29, deliver: 'hot_cocoa', count: 3, from: 'tea_hare', zones: ['cloudstep-tea'],
    text: 'Yun knows a pilgrim at the Vermilion Kilns who never refuses a warm drink and knows more about that Master than anyone. Bring Yun 3 Frostpeak Hot Cocoa from the Tea Hares. Yun insists it is for the pilgrim.' },
  { giver: 'npc_pilgrim_ezra', name: 'The Red Clay Road', level: 30, visit: 'vermilion-kilns', ref: 'cinder_gecko',
    text: 'Carry Yun’s gift east to the Vermilion Kilns, where the clay glows red day and night. Walk to the heart of the kilns, then find Pilgrim Ezra, the one who keeps the testimony.' },
  { giver: 'npc_pilgrim_ezra', name: 'Geckos on the Pilgrim Road', level: 31, kill: 'cinder_gecko', count: 12, zones: ['vermilion-kilns'],
    text: 'Ezra thanks you for the cocoa and asks a kindness in return. Cinder Geckos keep ambushing pilgrims on the kiln road. Defeat 12 Cinder Geckos so the road is safe to walk.' },
  { giver: 'hamlet-host-clay-workers', name: 'The Firing-Keeper’s Scars', level: 32, talk: 'cinder_gecko',
    text: 'Ezra says the wounded traveller from the old story still lives nearby. She is Neighbour Miri Jadevale, the firing-keeper of Clay Row. Ask her what happened the day the great kiln burst.' },
  { giver: 'npc_pilgrim_ezra', name: 'The Kilnmaster’s Fire', level: 33, kill: 'kilnmaster', count: 1, zones: ['vermilion-kilns'],
    text: 'Miri tells how a stranger bound her burns with strips of his own cloak, carried her out of the fire, and asked for nothing. The kiln that burned her is still ruled by Kilnmaster Su, who stokes it hotter every year. Defeat Kilnmaster Su and report to Ezra.',
    items: [{ itemId: 'weapon_scroll_60', qty: 1 }] },
  { giver: 'npc_pilgrim_ezra', name: 'Ezra’s Testimony', level: 35, talk: 'cinder_gecko',
    text: 'Ezra has waited a long time to tell this to someone who would listen. Some pilgrims call the stranger the Master Sigma, though Ezra admits nobody agrees on what the name means. Sit with Ezra and hear the rest of his testimony.',
    items: [{ itemId: 'hp_pot_l', qty: 4 }] },

  // ------------------------------------------------------------ Lv.36–42 · Bells and the salt sky
  { giver: 'npc_monk_lian', name: 'The Nine Bells', level: 36, visit: 'nine-bells', ref: 'bell_crane',
    text: 'Ezra sends you to Nine Bells Monastery, where Brother Lian has written down every pilgrim’s story for forty years. Walk to the monastery and speak with Brother Lian.' },
  { giver: 'npc_bell_tobiah', name: 'Cranes in the Bell Tower', level: 37, kill: 'bell_crane', count: 12, zones: ['nine-bells'],
    text: 'Lian’s chronicles are kept in the bell tower, and so are the Bell Cranes. Ringer Tobiah of Bell Village will help you reach them once the cranes are gone. Defeat 12 Bell Cranes around Nine Bells.' },
  { giver: 'npc_bell_hesper', name: 'The Bell That Is Never Rung', level: 38, talk: 'bell_crane',
    text: 'Tobiah says the ninth bell has never once been rung, and only the bellfounder knows why. Ask Bellfounder Hesper about the words cast into its lip.' },
  { giver: 'npc_monk_lian', name: 'The Keeper of Nine Bells', level: 40, kill: 'bell_keeper', count: 1, zones: ['nine-bells'],
    text: 'The words read: “Rung for the One who comes back.” The Keeper of Nine Bells lets no one near the bell. Defeat the Keeper and bring word to Brother Lian.',
    items: [{ itemId: 'power_elixir', qty: 1 }] },
  { giver: 'npc_salt_nerissa', name: 'The Lighthouse Above the Sea', level: 41, visit: 'brineglass-reach', ref: 'tide_crab',
    text: 'Lian’s oldest record describes a light burning on a high sea where even the sky tastes of salt. Climb to the heart of Brineglass Reach, then find Keeper Nerissa, who tends the lighthouse at Salt Quay.' },
  { giver: 'npc_tidekeeper', name: 'Claws at the Breakwater', level: 42, kill: 'tide_crab', count: 10, zones: ['brineglass-reach'],
    text: 'Nerissa’s lamp guides the pearl divers home, but Tide Crabs keep cutting their lines. Tidekeeper Mara needs 10 Tide Crabs cleared from the breakwater.' },

  // ------------------------------------------------------------ Lv.43–49 · A light kept for strangers
  { giver: 'hamlet-host-salt-quay', name: 'Plates for the Pans', level: 43, deliver: 'molt_plate', count: 4, from: 'tide_crab', zones: ['brineglass-reach'],
    text: 'Neighbour Miri Aldervale lines the salt pans with crab molt so the brine never leaks away. Bring her 4 Blue Molt Plates from the Tide Crabs.' },
  { giver: 'npc_tidekeeper', name: 'Spears in the Reef', level: 44, kill: 'reef_lancer', count: 10, zones: ['brineglass-reach'],
    text: 'Reef Lancers have pushed the divers back into the shallows. Defeat 10 Reef Lancers and report to Tidekeeper Mara.' },
  { giver: 'npc_synod_coralie', name: 'The Pearl Synod', level: 45, talk: 'reef_lancer',
    text: 'Tide-Priest Coralie of the Pearl Synod stops you on the quay. The Synod pays the Pearl Regent a tithe of every diver’s pearls, and in return, she says, the deep will never drown its faithful. She wants to know whether you will tithe too.',
    items: [{ itemId: 'mp_pot_l', qty: 4 }] },
  { giver: 'npc_salt_nerissa', name: 'A Light Kept for Strangers', level: 46, talk: 'reef_lancer',
    text: 'Keeper Nerissa has never asked a single pearl of anyone, and her lamp has brought home more divers than the Synod’s tithes ever did. “Someone kept a light burning for me once, when I was lost,” she says. Climb to the top of the lighthouse and hear the rest.' },
  { giver: 'npc_tidekeeper', name: 'The Sounding Choir', level: 47, kill: 'brine_seer', count: 10, zones: ['brineglass-reach'],
    text: 'Brine Seers sing beneath the waves, and their song draws divers too deep. Defeat 10 Brine Seers and tell Tidekeeper Mara the water is quiet again.' },
  { giver: 'npc_salt_nerissa', name: 'A Clearer Lens', level: 49, deliver: 'seer_lens', count: 3, from: 'brine_seer', zones: ['brineglass-reach'],
    text: 'Nerissa’s lens is scratched from a hundred years of salt wind. Bring her 3 Brine Lenses from the Brine Seers so her light reaches further than ever.',
    items: [{ itemId: 'weapon_scroll_70', qty: 1 }] },

  // ------------------------------------------------------------ Lv.50–56 · The great orrery
  { giver: 'npc_tidekeeper', name: 'The Crown Beneath the Water', level: 50, kill: 'pearl_regent', count: 1, zones: ['brineglass-reach'],
    text: 'The Synod gathers on the breakwater for its highest rite and calls the Pearl Regent up to bless the faithful. It rises, and it does not spare the priests. Defeat the Pearl Regent before it drags the Synod under, then report to Tidekeeper Mara.',
    items: [{ itemId: 'power_elixir', qty: 1 }] },
  { giver: 'npc_synod_coralie', name: 'What the Tide Took', level: 50, talk: 'brine_seer',
    text: 'Coralie sits on the wet stones counting the years of pearls the Synod paid. Not one of them ever bought a rescue, and you pulled her out of the water for nothing. Hear what she means to do now.' },
  { giver: 'npc_star_quartz', name: 'The Great Orrery', level: 51, visit: 'dusk-orrery', ref: 'dial_wisp',
    text: 'Nerissa says her lighthouse was built to match a star charted at the Dusk Orrery, far to the east of the sky. Cross the star bridges to the heart of the Dusk Orrery, then find Stargazer Quartz at Star Houses.' },
  { giver: 'npc_clockwarden', name: 'Wisps in the Gears', level: 52, kill: 'dial_wisp', count: 12, zones: ['dusk-orrery'],
    text: 'Dial Wisps have crept into the orrery’s gears and set every clock wrong. Clockwarden Ivo asks you to defeat 12 Dial Wisps.' },
  { giver: 'npc_star_mica', name: 'Thread for the Lamps', level: 53, deliver: 'dial_filament', count: 4, from: 'dial_wisp', zones: ['dusk-orrery'],
    text: 'Lamplighter Mica can light the Star Houses again with wisp thread. Bring Mica 4 Dial Filaments from the Dial Wisps.' },
  { giver: 'npc_clockwarden', name: 'Rust and Brass', level: 54, kill: 'brass_knight', count: 10, zones: ['dusk-orrery'],
    text: 'Brass Knights still march the orrery’s halls on orders nobody remembers giving. Defeat 10 Brass Knights and report to Clockwarden Ivo.',
    items: [{ itemId: 'hp_pot_l', qty: 5 }] },
  { giver: 'npc_drifter_star-houses', name: 'The Veteran’s Peace', level: 56, talk: 'brass_knight',
    text: 'Quiet Ned, an old soldier who sleeps under the eaves of Star Houses, has been watching you fight. He fought in a war no one remembers and says he found his peace on a road very like yours. Sit with Quiet Ned and listen.' },

  // ------------------------------------------------------------ Lv.57–63 · The First Light
  { giver: 'npc_clockwarden', name: 'Moths Against the Stars', level: 57, kill: 'eclipse_moth', count: 10, zones: ['dusk-orrery'],
    text: 'Eclipse Moths smother the starlight the orrery’s lenses need. Defeat 10 Eclipse Moths for Clockwarden Ivo.' },
  { giver: 'npc_star_quartz', name: 'Shadow on the Shutters', level: 58, deliver: 'shadow_scale', count: 4, from: 'eclipse_moth', zones: ['dusk-orrery'],
    text: 'Stargazer Quartz needs 4 Shadow Scales to coat the observatory shutters before the next clear night. Gather them from the Eclipse Moths.' },
  { giver: 'npc_star_quartz', name: 'The Star That Does Not Move', level: 59, talk: 'eclipse_moth',
    text: 'Through the clean lens, Quartz shows you a single light that never wanders while every other star turns around it. The old astronomers called it the First Light and wrote that every other light was borrowed from it. Ask Quartz what else the charts say.' },
  { giver: 'hamlet-host-star-houses', name: 'The Last Watch', level: 60, kill: 'eclipse_moth', count: 16, zones: ['dusk-orrery'],
    text: 'Quartz wants one undisturbed night to chart the First Light properly. Neighbour Miri Cedarvale asks you to stand watch and defeat 16 Eclipse Moths before they reach Star Houses.',
    items: [{ itemId: 'power_elixir', qty: 1 }] },
  { giver: 'npc_hb_archivist', name: 'Letters Home', level: 62, talk: 'eclipse_moth',
    text: 'You have gathered stories from a ridge, a ferry, a kiln, a bell tower, a lighthouse and an observatory. Go home to Havenbrook and lay them all before Archivist Pemberton. He has kept a ledger open for you.' },
  { giver: 'npc_mentor', name: 'What the Elder Knows', level: 63, talk: 'eclipse_moth',
    text: 'Pemberton laid every story side by side: a plain cloak, kind eyes, a kindness that never asked anything back. Elder Marcus has heard enough to speak plainly. Ask him what lies beyond the great wall in the south.' },

  // ------------------------------------------------------------ Lv.64–70 · Through the Rift Gate
  { giver: 'npc_pilgrim_ezra', name: 'A Key for the Rift', level: 64, talk: 'plasma_fiend',
    text: 'Marcus says the road goes on past the Alien Containment Wall, and that Pilgrim Ezra can forge a key for its gate. Return to Ezra at the Vermilion Kilns. He has been expecting you.',
    items: [{ itemId: 'q_xenon_gate_key', qty: 1 }] },
  { giver: 'npc_space_knight_out_w', name: 'The Wall at the World’s Edge', level: 65, talk: 'plasma_fiend',
    text: 'Ezra’s passkey hums in your hand. Take it to Space Knight Vaelor, who keeps watch outside the Xenon Rift Gate south of the tea terraces, and show him you are ready to pass.' },
  { giver: 'npc_harbor_quill', name: 'Under Strange Stars', level: 66, visit: 'xenon-expanse', ref: 'plasma_fiend',
    text: 'Vaelor stands aside, and for the first time you see the Xenon Expanse with your own eyes. Walk into the heart of the crater, then find Dockmaster Quill-7 at Xenon Harbor.' },
  { giver: 'npc_harbor_vexa', name: 'Sparks on the Docks', level: 67, kill: 'plasma_fiend', count: 8, zones: ['xenon-expanse'],
    text: 'Plasma Monsters keep draining the harbor’s skiffs dry. Pilot Vexa asks you to defeat 8 of them so the boats can fly again.' },
  { giver: 'npc_harbor_quill', name: 'Charge for the Skiffs', level: 69, deliver: 'plasma_cell', count: 5, from: 'plasma_fiend', zones: ['xenon-expanse'],
    text: 'Dockmaster Quill-7 can refit the skiffs with 5 Crackling Plasma Cells from the Plasma Monsters. Bring the cells to the docks.' },
  { giver: 'npc_alien_envoy', name: 'Strangers Who Made a Home', level: 70, visit: 'zephira-colony', ref: 'plasma_fiend',
    text: 'Quill-7 flies you across the crater to Zephira Colony, where strangers from another world have made a home. Walk to the heart of the colony and find High Envoy Lyrix.',
    items: [{ itemId: 'power_elixir', qty: 1 }] },

  // ------------------------------------------------------------ Lv.71–77 · The Visitor in the old song
  { giver: 'npc_alien_scholar', name: 'The Visitor in the Old Song', level: 71, talk: 'plasma_fiend',
    text: 'High Envoy Lyrix sends you to Astro-Scholar Nemi, who keeps Zephira’s oldest songs. The very first is about a Visitor who came to a world that did not know Him, and stayed anyway. Ask Nemi to sing it for you.' },
  { giver: 'npc_zeph_navigator', name: 'Beacon Static', level: 72, kill: 'plasma_fiend', count: 12, zones: ['xenon-expanse'],
    text: 'Plasma Monsters are nesting in Zephira’s beacon conduits. Navigator Oon asks you to defeat 12 of them before the beacon goes dark.' },
  { giver: 'npc_aurora_pelli', name: 'Grazers in the Garden', level: 74, kill: 'space_reindeer', count: 10, zones: ['xenon-expanse'],
    text: 'Space Reindeer have wandered into Aurora Habitat and are eating Gardener Pelli’s glow-moss. Defeat 10 Space Reindeer for Pelli.' },
  { giver: 'npc_alien_smith', name: 'Antler Alloy', level: 75, deliver: 'star_antler_shard', count: 5, from: 'space_reindeer', zones: ['xenon-expanse'],
    text: 'Forgemaster Vex can temper armour plates from Cosmic Antler Shards. Bring Vex 5 shards from the Space Reindeer.',
    items: [{ itemId: 'weapon_scroll_30', qty: 1 }] },
  { giver: 'npc_crown_ylla', name: 'Footprints on the Water', level: 76, talk: 'space_reindeer',
    text: 'Archivist Ylla of the Crown Quarter writes down everybody’s history, not only the rulers’. Her oldest entry, copied from a colonist’s diary, tells of a man in a plain cloak who walked across the harbor water at dawn. Ask Ylla to read you the rest.' },
  { giver: 'npc_crown_orrun', name: 'The Herd at the Castle Steps', level: 77, kill: 'space_reindeer', count: 14, zones: ['xenon-expanse'],
    text: 'Steward Orrun keeps the Crown Quarter swept, but Space Reindeer have started grazing in the great hall itself. Defeat 14 Space Reindeer for Steward Orrun.' },

  // ------------------------------------------------------------ Lv.78–84 · Mercy refused
  { giver: 'npc_zeph_comms', name: 'Jesters on the Frequency', level: 78, kill: 'clown_astronaut', count: 10, zones: ['xenon-expanse'],
    text: 'Clown Astronauts are jamming Zephira’s signal hut with honks and confetti. Comms Officer Tisk asks you to defeat 10 of them.' },
  { giver: 'npc_alien_scholar', name: 'What the Visors Saw', level: 79, deliver: 'jester_visor', count: 5, from: 'clown_astronaut', zones: ['xenon-expanse'],
    text: 'Astro-Scholar Nemi believes the jesters’ visors recorded the Overlord’s last day in the open. Bring her 5 Clown Astro Visors.' },
  { giver: 'npc_crown_orrun', name: 'Mercy Refused', level: 80, talk: 'clown_astronaut',
    text: 'The visors show a plain-cloaked stranger offering the Overlord mercy and asking nothing in return, the day before the Overlord fled into the deep crater. Steward Orrun served him then. Ask Orrun what the Overlord said.' },
  { giver: 'npc_zeph_navigator', name: 'Clear the Crater Road', level: 81, kill: 'clown_astronaut', count: 14, zones: ['xenon-expanse'],
    text: 'Clown Astronauts guard the road down to the castle crater. Defeat 14 of them and report to Navigator Oon.',
    items: [{ itemId: 'power_elixir', qty: 1 }] },
  { giver: 'npc_alien_envoy', name: 'Before the Crater', level: 83, talk: 'clown_astronaut',
    text: 'Orrun says the Overlord laughed at the stranger and hid in the crater rather than be forgiven. High Envoy Lyrix wants to speak with you before you follow him down.' },
  { giver: 'hamlet-host-xenon-crown', name: 'The Castle in the Crater', level: 84, visit: 'xenon-castle', ref: 'clown_astronaut',
    text: 'Descend into the deep crater until you stand before Octopus Castle and see what the Overlord has become. Then return to Envoy Orix Windvale of the Crown Quarter and tell him what you saw.' },

  // ------------------------------------------------------------ Lv.85–91 · The kingdom that would not end
  { giver: 'npc_alien_envoy', name: 'The Overlord’s Last Stand', level: 85, kill: 'xenon_octopus', count: 1, zones: ['xenon-castle'],
    text: 'The Xenon Octopus Overlord still refuses every kindness offered to him. Defeat him in his castle arena and bring the news to High Envoy Lyrix.',
    items: [{ itemId: 'power_elixir', qty: 2 }] },
  { giver: 'hotdog_scout', name: 'The Mustard Causeway', level: 86, visit: 'hot-dog-kingdom', ref: 'hotdog_dog',
    text: 'Lyrix has heard of a kingdom in the far west, past Glacier Ridge, whose king has refused to die for a hundred years. Cross the mustard causeway to the heart of the Hot Dog Kingdom, then find Ranger Wienna, warden of the Relish Meadows.' },
  { giver: 'hotdog_scout', name: 'Hounds of the Meadow', level: 87, kill: 'hotdog_dog', count: 12, zones: ['hot-dog-kingdom'],
    text: 'Ranger Wienna cannot patrol the meadows while Hot Dog Dogs run across them in packs. Defeat 12 Hot Dog Dogs.' },
  { giver: 'npc_frank_archivist', name: 'Royal Frankfurt', level: 88, visit: 'frankfurt-city', ref: 'hotdog_dog',
    text: 'Wienna sends you on to Royal Frankfurt, the capital. Walk to the heart of the city and speak with Archivist Senfwick, keeper of the royal recipes and the royal records.' },
  { giver: 'hotdog_smith', name: 'Lance Tips for the Guard', level: 89, deliver: 'hotdog_lance_tip', count: 6, from: 'hotdog_knight', zones: ['hot-dog-kingdom'],
    text: 'Senfwick says the city guard is down to bare skewers. Forgemaster Grillwright needs 6 Frank Lance Tips from the Hot Dog Elite Knights to arm them.' },
  { giver: 'hotdog_princess', name: 'The Heir Who Waited', level: 90, talk: 'hotdog_knight',
    text: 'Princess Bunhilde has lived in hiding while her grandfather refused to let go of the crown. She wants to meet the adventurer who has been asking the whole kingdom about a plain-cloaked stranger. Speak with her.' },
  { giver: 'hotdog_gate_knight', name: 'The King’s Knights', level: 91, kill: 'hotdog_knight', count: 14, zones: ['hot-dog-kingdom'],
    text: 'Bunhilde says the king’s Elite Knights hold every road to Throne Hill. Sir Relishton, the causeway gatekeeper, asks you to defeat 14 of them.',
    items: [{ itemId: 'weapon_scroll_30', qty: 1 }] },

  // ------------------------------------------------------------ Lv.92–98 · The Everlasting King
  { giver: 'hotdog_scout', name: 'Dragons on the Crags', level: 92, kill: 'hotdog_dragon', count: 10, zones: ['hot-dog-kingdom'],
    text: 'Hot Dog Dragons nest on the Ketchup Crags and swoop on anyone bound for the throne. Defeat 10 Hot Dog Dragons for Ranger Wienna.' },
  { giver: 'hotdog_chef', name: 'A Feast Before the Hill', level: 93, deliver: 'hotdog_relish_scale', count: 5, from: 'hotdog_dragon', zones: ['hot-dog-kingdom'],
    text: 'Grand Grill-Chef Brattin wants to cook the whole city one good meal before the long reign ends. Bring him 5 Relish Dragon Scales to line his grills.' },
  { giver: 'hotdog_crumbs', name: 'Bread for a Village', level: 94, talk: 'hotdog_dragon',
    text: 'Old Crumbs, the homeless bun-peddler, swears a man in a plain cloak once fed all of Stale Bun Hollow from a single basket. He says he saw the same man walking up Throne Hill this morning. Ask Crumbs what he saw.' },
  { giver: 'hotdog_herald', name: 'The Creed of the Crown', level: 94, talk: 'hotdog_dragon',
    text: 'Herald Mustardine leads the court in its devotions to the Everlasting Crown, which the court believes keeps the king alive and lends every loyal knight his strength. He warns you, not unkindly, that no one can stand against a crown that cannot end. Hear the Herald’s creed before you climb the hill.' },
  { giver: TRAVELLER_THRONE, name: 'Throne Hill', level: 95, visit: 'frank-throne', ref: 'hotdog_dragon',
    text: 'Climb Throne Hill to the Throne Grill, where King Frankfurt the Everlasting waits. The plain-cloaked traveller is already standing there, as calm as he was in the meadow.' },
  { giver: TRAVELLER_THRONE, name: 'The Everlasting King', level: 95, kill: 'frank_king', count: 1, zones: ['hot-dog-kingdom'],
    text: '“He has held on so long that he has forgotten how to rest,” the traveller says, watching the old king. “Help him lay it down.” Defeat King Frankfurt the Everlasting.',
    items: [{ itemId: 'power_elixir', qty: 2 }] },
  { giver: 'hotdog_princess', name: 'A Crown Set Down', level: 97, talk: 'hotdog_dragon',
    text: 'With the long reign over, Princess Bunhilde must decide what kind of queen to be. She asks for your counsel, and for the name of the stranger who stood beside you on the hill. Speak with her in Royal Frankfurt.' },

  // ------------------------------------------------------------ Lv.99–100 · The Source (epilogue)
  { giver: 'hotdog_herald', name: 'A New Proclamation', level: 99, talk: 'hotdog_dragon',
    text: 'The crown that could not end has ended, and Herald Mustardine has nothing left to proclaim. At the last, he saw the traveller kneel beside the old king and gently close his eyes. Help the Herald find words for something truer.' },
  { giver: TRAVELLER_THRONE, name: 'The Long Way Round', level: 99, talk: 'hotdog_dragon',
    text: 'Neither Bunhilde nor the Herald could name the stranger. Return to the Throne Grill, where the traveller is still waiting, and ask him the question you have carried all the way from the meadow.' },
  { giver: 'npc_hb_archivist', name: 'Given, Not Made', level: 99, talk: 'hotdog_dragon',
    text: 'The traveller only smiled and said, “Go home first.” In Havenbrook, Archivist Pemberton reads you the last line on the Founders’ Lamp: “This light was given to us, not made by us. Pass it on.” Ask him what he thinks it means.' },
  { giver: 'npc_spawn_wizard', name: 'Where It Began', level: 99, talk: 'hotdog_dragon',
    text: 'Wizard Aldric is still teaching beginners in the Training Meadow, just as he was the day you woke. Tell him everything that happened on the road.' },
  { giver: TRAVELLER, name: 'The Stone in the Meadow', level: 100, visit: 'training-meadow', ref: 'hotdog_dragon',
    text: 'Aldric points past the training dummies. On the same stone where you first saw him, the traveller sits in the morning light, as if he never left. Walk back to the place where your journey began.' },
  { giver: TRAVELLER, name: 'The Source', level: 100, talk: 'hotdog_dragon',
    text: '“You asked me where you came from,” he says. “Every Trace of Sigma you have ever carried was My gift, and you were never once alone on the road.” He tells you His name, Jesus, as simply as a friend would. Speak with Him.',
    items: [{ itemId: 'alpha_omega_seal', qty: 1 }] },
];

/** Reward a main-line step: twice a town quest's XP for the same objective, and the same gold. */
export function mainStepPay(step: MainStep): { rewardXp: number; rewardGold: number } {
  const { giver, name, level, text } = step;
  const base = { giver, name, level, text };
  const pay = 'visit' in step ? payFor({ ...base, talk: step.ref })
    : 'talk' in step ? payFor({ ...base, talk: step.talk })
    : 'kill' in step ? payFor({ ...base, kill: step.kill, count: step.count, zones: step.zones })
    : payFor({ ...base, deliver: step.deliver, count: step.count, from: step.from, zones: step.zones });
  return { rewardXp: pay.rewardXp * 2, rewardGold: pay.rewardGold };
}

export const MAIN_QUESTS: QuestDef[] = MAIN_QUEST_STEPS.map((step, i) => {
  const quest: QuestDef = {
    id: mainQuestId(i),
    giverNpcId: step.giver,
    title: step.name,
    minLevel: step.level,
    description: step.text,
    mainLine: true,
    objectiveType: 'visit' in step ? 'visit' : 'talk' in step ? 'talk' : 'kill' in step ? 'kill' : 'deliver',
    requiredCount: 'kill' in step || 'deliver' in step ? step.count : 1,
    ...mainStepPay(step),
  };
  if (i > 0) quest.prereqQuestId = mainQuestId(i - 1);
  if ('visit' in step) {
    quest.visitAreaId = step.visit;
    quest.objectiveZoneIds = [VISIT_ZONE[step.visit] ?? step.visit];
  }
  if ('kill' in step) { quest.targetMob = step.kill; quest.objectiveZoneIds = step.zones; }
  if ('deliver' in step) { quest.deliveryItemId = step.deliver; quest.objectiveZoneIds = step.zones; }
  if (step.items) quest.rewardItems = step.items;
  return quest;
});

function mainQuestId(index: number): string {
  return `q_main_${String(index + 1).padStart(2, '0')}`;
}

/** Seven-level brackets: 1–7, 8–14, …, 92–98, and the 99–100 epilogue. */
export function mainBracketStart(level: number): number {
  return Math.floor((Math.max(1, level) - 1) / 7) * 7 + 1;
}
