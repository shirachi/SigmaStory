import type { CoreSlot, PlayerClass, QuestDef } from '../sim/types';
import { sideQuestXpForLevel } from '../sim/xpTables';

const mara = 'npc_tidekeeper';
const ivo = 'npc_clockwarden';

function setReward(district: 'brine' | 'dusk', slot: CoreSlot): Record<PlayerClass, string> {
  const ids = district === 'brine' ? ['breakwater', 'sounding', 'foamrunner'] : ['meridian', 'parallax', 'nightjar'];
  return { Warrior: ids[0] + '_' + slot, Mage: ids[1] + '_' + slot, Archer: ids[2] + '_' + slot };
}

export const FRONTIER_QUESTS: QuestDef[] = [
  {
    id: 'q_mara_outfit', giverNpcId: mara, title: 'Sign the Tide Register', minLevel: 40,
    description: 'Report to Mara at Brineglass Reach. Choose your class’s boarding weapon from the reserve rack before setting out.',
    objectiveType: 'talk', requiredCount: 1, rewardXp: 650, rewardGold: 300,
    rewardByClass: { Warrior: 'jetty_pike', Mage: 'siphon_staff', Archer: 'kelp_bow' },
    rewardItems: [{ itemId: 'brine_salve', qty: 2 }, { itemId: 'kelp_cordial', qty: 2 }],
  },
  {
    id: 'q_patch_skiffs', giverNpcId: mara, title: 'A Hull for Each Skiff', minLevel: 40,
    description: 'Deliver three Blue Molt Plates from Tide Crabs. The boatwright trades a pair of set boots for watertight hulls.',
    objectiveType: 'deliver', deliveryItemId: 'molt_plate', requiredCount: 3, rewardXp: 2350, rewardGold: 520,
    rewardByClass: setReward('brine', 'boots'),
  },
  {
    id: 'q_clear_moorings', giverNpcId: mara, title: 'Claws at the Moorings', minLevel: 40,
    description: 'Defeat five Tide Crabs before their next molt. Mara has salvaged a shell-lined coat in your size.',
    objectiveType: 'kill', targetMob: 'tide_crab', requiredCount: 5, rewardXp: 2700, rewardGold: 650,
    rewardByClass: setReward('brine', 'armor'),
  },
  {
    id: 'q_spur_irons', giverNpcId: mara, title: 'Teeth for the Climbing Irons', minLevel: 43,
    description: 'Bring Mara three Coral Spur Tips from Reef Lancers to refit the climbers’ irons.',
    objectiveType: 'deliver', deliveryItemId: 'spur_tip', requiredCount: 3, rewardXp: 2850, rewardGold: 680,
    rewardByClass: setReward('brine', 'helmet'),
  },
  {
    id: 'q_reef_screen', giverNpcId: mara, title: 'Break the Pike Screen', minLevel: 44,
    description: 'Defeat four Reef Lancers to clear the way for the next supply crew.',
    objectiveType: 'kill', targetMob: 'reef_lancer', requiredCount: 4, rewardXp: 3050, rewardGold: 780,
    rewardItems: [{ itemId: 'slipstream_vial', qty: 4 }, { itemId: 'diver_broth', qty: 3 }],
  },
  {
    id: 'q_signal_lights', giverNpcId: mara, title: 'A Light Through Spray', minLevel: 46,
    description: 'Deliver two Brine Lenses from Brine Seers. The coast lamps can guide a boat through spray once both are fitted.',
    objectiveType: 'deliver', deliveryItemId: 'seer_lens', requiredCount: 2, rewardXp: 3100, rewardGold: 880,
    rewardItems: [{ itemId: 'brine_salve', qty: 5 }, { itemId: 'kelp_cordial', qty: 5 }],
  },
  {
    id: 'q_quiet_choir', giverNpcId: mara, title: 'Quiet the Sounding Choir', minLevel: 47,
    description: 'Silence four Brine Seers and bring the tide readings back to Mara. A fourth set piece unlocks your class’s field technique.',
    objectiveType: 'kill', targetMob: 'brine_seer', requiredCount: 4, rewardXp: 3450, rewardGold: 950,
    rewardByClass: setReward('brine', 'accessory'),
  },
  {
    id: 'q_pearl_regent', giverNpcId: mara, title: 'A Crown Beneath the Water', minLevel: 48,
    description: 'Defeat the level 50 Pearl Regent in Brineglass Reach. Mara will mount a piece of its crown on a weapon for your class.',
    objectiveType: 'kill', targetMob: 'pearl_regent', requiredCount: 1, rewardXp: 5800, rewardGold: 1650,
    rewardByClass: setReward('brine', 'weapon'),
  },
  {
    id: 'q_open_channels', giverNpcId: mara, title: 'The Channels Reopen', minLevel: 48, prereqQuestId: 'q_pearl_regent',
    description: 'Hand in the Seal Pearl dropped by the Regent to mark the channel safe for passage.',
    objectiveType: 'deliver', deliveryItemId: 'regent_seal', requiredCount: 1, rewardXp: 2950, rewardGold: 1200,
    rewardItems: [{ itemId: 'diver_broth', qty: 6 }, { itemId: 'exp_coupon_2x', qty: 2 }],
  },
  {
    id: 'q_ivo_outfit', giverNpcId: ivo, title: 'Keeper of the Night Shift', minLevel: 50,
    description: 'Meet Ivo at the Dusk Orrery and collect an observatory weapon and supplies for the night watch.',
    objectiveType: 'talk', requiredCount: 1, rewardXp: 800, rewardGold: 400,
    rewardByClass: { Warrior: 'counterweight', Mage: 'lens_staff', Archer: 'sundial_bow' },
    rewardItems: [{ itemId: 'blackstar_tea', qty: 3 }],
  },
  {
    id: 'q_signal_drums', giverNpcId: ivo, title: 'Wind the Signal Drums', minLevel: 50,
    description: 'Recover four Dial Filaments from Dial Wisps and deliver them to Ivo. He will exchange them for observatory boots.',
    objectiveType: 'deliver', deliveryItemId: 'dial_filament', requiredCount: 4, rewardXp: 3150, rewardGold: 800,
    rewardByClass: setReward('dusk', 'boots'),
  },
  {
    id: 'q_false_seconds', giverNpcId: ivo, title: 'False Seconds', minLevel: 50,
    description: 'Disperse five Dial Wisps before they can wind the observatory clock forward again.',
    objectiveType: 'kill', targetMob: 'dial_wisp', requiredCount: 5, rewardXp: 3450, rewardGold: 900,
    rewardByClass: setReward('dusk', 'armor'),
  },
  {
    id: 'q_meridian_drive', giverNpcId: ivo, title: 'The Meridian Drive', minLevel: 53,
    description: 'Deliver three Escapement Teeth from Brass Knights to repair the gears that move the main telescope.',
    objectiveType: 'deliver', deliveryItemId: 'escapement_tooth', requiredCount: 3, rewardXp: 3600, rewardGold: 950,
    rewardByClass: setReward('dusk', 'helmet'),
  },
  {
    id: 'q_last_rotation', giverNpcId: ivo, title: 'End Their Last Rotation', minLevel: 54,
    description: 'Defeat four Brass Knights still patrolling a long-abandoned observatory shift.',
    objectiveType: 'kill', targetMob: 'brass_knight', requiredCount: 4, rewardXp: 3850, rewardGold: 1100,
    rewardItems: [{ itemId: 'ratchet_oil', qty: 5 }, { itemId: 'sidereal_fruit', qty: 3 }],
  },
  {
    id: 'q_darkroom', giverNpcId: ivo, title: 'Seal the Darkroom', minLevel: 56,
    description: 'Bring Ivo three Shadow Scales from Eclipse Moths to seal the shutters around the photographic plates.',
    objectiveType: 'deliver', deliveryItemId: 'shadow_scale', requiredCount: 3, rewardXp: 4050, rewardGold: 1180,
    rewardItems: [{ itemId: 'borrowed_minute', qty: 3 }, { itemId: 'blackstar_tea', qty: 4 }],
  },
  {
    id: 'q_nocturnal', giverNpcId: ivo, title: 'Things That Eat the Night', minLevel: 57,
    description: 'Drive off four Eclipse Moths. Ivo will release a class accessory from his cabinet of nocturnal instruments.',
    objectiveType: 'kill', targetMob: 'eclipse_moth', requiredCount: 4, rewardXp: 4300, rewardGold: 1260,
    rewardByClass: setReward('dusk', 'accessory'),
  },
  {
    id: 'q_final_observation', giverNpcId: ivo, title: 'The Final Observation', minLevel: 58,
    description: 'Defeat the level 60 Last Astronomer at the Dusk Orrery. Recover a legendary instrument for your class.',
    objectiveType: 'kill', targetMob: 'last_astronomer', requiredCount: 1, rewardXp: 7500, rewardGold: 2200,
    rewardByClass: setReward('dusk', 'weapon'),
  },
  {
    id: 'q_restore_zenith', giverNpcId: ivo, title: 'Reset the Zenith', minLevel: 58, prereqQuestId: 'q_final_observation',
    description: 'Return the Zenith Key dropped by the Last Astronomer. Ivo can finally open the dome to the stars.',
    objectiveType: 'deliver', deliveryItemId: 'zenith_key', requiredCount: 1, rewardXp: 3900, rewardGold: 1600,
    rewardItems: [{ itemId: 'borrowed_minute', qty: 6 }, { itemId: 'sidereal_fruit', qty: 6 }],
  },
];
for (const q of FRONTIER_QUESTS) q.rewardXp = sideQuestXpForLevel(q.minLevel);
