import type { PlayerClass, QuestDef } from '../sim/types';
import { payFor, type Step } from './townQuests';

/**
 * Quest lines of the landmark places: the Frostpeak Ice Shrine (src/sim/iceShrine.ts) and Saltwatch
 * Outpost (src/sim/saltwatch.ts). Kept apart from the town lines, which their tests enumerate.
 * Kill quests whose target is a saved one-time encounter count as done once it was won
 * (getQuestCount in src/sim/player.ts), so a hero who beat Yaroslav first is never stuck.
 */

const gear = (Warrior: string, Mage: string, Archer: string): Record<PlayerClass, string> => ({ Warrior, Mage, Archer });

function line(prefix: string, label: string, steps: (Step & { pay?: { rewardXp: number; rewardGold: number } })[]): QuestDef[] {
  return steps.map((step, i) => {
    const quest: QuestDef = {
      id: `q_place_${prefix}_${i + 1}`,
      giverNpcId: step.giver,
      title: `${label} (${i + 1}/${steps.length}): ${step.name}`,
      minLevel: step.level,
      description: step.text,
      objectiveType: 'talk' in step ? 'talk' : 'kill' in step ? 'kill' : 'deliver',
      requiredCount: 'talk' in step ? 1 : step.count,
      ...(step.pay ?? payFor(step)),
    };
    if (i > 0) quest.prereqQuestId = `q_place_${prefix}_${i}`;
    if ('kill' in step) { quest.targetMob = step.kill; quest.objectiveZoneIds = step.zones; }
    if ('deliver' in step) { quest.deliveryItemId = step.deliver; quest.objectiveZoneIds = step.zones; }
    if (step.items) quest.rewardItems = step.items;
    if (step.byClass) quest.rewardByClass = step.byClass;
    return quest;
  });
}

const FROST = ['frostpeak-mountains'];
const OLENA = 'npc_shrine_keeper_olena';
const YAROSLAV = 'npc_yaroslav';

export const ICE_SHRINE_QUESTS = line('ice_shrine', 'The Man in the Ice', [
  { giver: OLENA, name: 'Tea on the Step', level: 6, talk: 'snow_goblin',
    text: 'Keeper Olena pours you tea that is already cooling. "A pilgrim named Yaroslav came up the mountain last winter. Some nights the shrine groans like a frozen lake. Promise me you will help him, whatever he says."' },
  { giver: OLENA, name: 'Thieves at the Offerings', level: 7, kill: 'snow_goblin', count: 8, zones: FROST,
    text: 'Snow goblins raid the offering bowls and throw stones at the shrine doors. Every time, the cold inside gets worse. Drive off 8 of them.' },
  { giver: OLENA, name: 'Furs for the Long Night', level: 8, deliver: 'snow_fur_pelt', count: 5, from: 'snow_goblin', zones: FROST,
    text: 'Whatever happens in there, the man inside will be cold when it is over. Bring 5 Snow Goblin Pelts and I will sew him a proper coat.' },
  { giver: OLENA, name: 'Stay When He Says Run', level: 9, kill: 'rimebound_yaroslav', count: 1, zones: FROST,
    pay: { rewardXp: 750, rewardGold: 600 },
    items: [{ itemId: 'hp_pot_m', qty: 5 }],
    text: 'Go inside and speak to Yaroslav. He will beg you to run. Do not. Break the ice that holds him, and do not let it break you.' },
  { giver: YAROSLAV, name: 'Something Warm', level: 10, talk: 'frost_wolf',
    text: 'Yaroslav sits wrapped in Olena\'s coat and keeps rubbing his hands as if checking they are still his. "When the ice broke, I felt something pass from you to me. Kind, and very old. Tell me where you found it, friend."' },
  { giver: YAROSLAV, name: 'Down the Mountain Together', level: 10, kill: 'frost_wolf', count: 8, zones: FROST,
    byClass: gear('icicle_club', 'glacial_orb_staff', 'frostfang_bow'),
    text: '"I hid up here so I could not hurt anyone. Now I would like to walk down and see my sister in Havenbrook. The wolves on the path know me as a monster. Clear 8 of them, and I will walk beside you."' },
]);

const BRINE = ['brineglass-reach'];
const CAPTAIN = 'npc_saltwatch_captain';
const WREN = 'npc_saltwatch_scout_wren';
const TAMSIN = 'npc_saltwatch_quartermaster';
const BRAM = 'npc_saltwatch_scout_bram';

export const SALTWATCH_QUESTS = line('saltwatch', 'Saltwatch', [
  { giver: CAPTAIN, name: 'Report for Duty', level: 40, talk: 'tide_crab',
    text: 'Captain Varga looks you over from boots to blade. "The town calls us the old watch. The reef calls us dinner. Sign the roll and you are one of us, for as long as you can keep up."' },
  { giver: CAPTAIN, name: 'Shell Clearance', level: 41, kill: 'tide_crab', count: 10, zones: BRINE,
    text: 'Tide crabs are digging under the palisade again. Clear 10 of them from the terraces before the next tide.' },
  { giver: TAMSIN, name: 'Plating the Palisade', level: 43, deliver: 'molt_plate', count: 6, from: 'tide_crab', zones: BRINE,
    text: 'Quartermaster Tamsin taps the cracked palisade. "Blue molt plate turns a spear better than oak. Bring me 6 and I will patch the worst of it."' },
  { giver: WREN, name: 'Red on the Chart', level: 45, kill: 'reef_lancer', count: 8, zones: BRINE,
    byClass: gear('breakwater_helmet', 'sounding_helmet', 'foamrunner_helmet'),
    text: 'Scout Wren unrolls a chart covered in red marks. "Lancer nests. Every one is a patrol we lost or nearly lost. Thin them out: 8 lancers."' },
  { giver: BRAM, name: 'Lenses for the Signal Lamp', level: 47, deliver: 'seer_lens', count: 5, from: 'brine_seer', zones: BRINE,
    text: 'The signal lamp at the top of the tower has gone cloudy. Scout Bram needs 5 Brine Lenses from the seers, so the town can see the watch\'s flashes again.' },
  { giver: CAPTAIN, name: 'The Regent Stirs', level: 50, kill: 'pearl_regent', count: 1, zones: BRINE,
    byClass: gear('breakwater_weapon', 'sounding_weapon', 'foamrunner_weapon'),
    text: 'Lamp three has flashed four times. Nobody wants four. The Pearl Regent is moving on the channels, and Saltwatch is all that stands between it and Brineglass. End it.' },
]);

export const PLACE_QUESTS: QuestDef[] = [...ICE_SHRINE_QUESTS, ...SALTWATCH_QUESTS];
