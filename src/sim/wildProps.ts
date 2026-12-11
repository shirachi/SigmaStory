// What stands everywhere else: landmarks, ruins, courtyards, scattered nature and the Xenon border wall.
import { furnishFrontiers } from './frontierMap';
import { PropPlacer } from './propPlacer';
import { furnishRoad } from './silkRoad';
import { ALIEN_Z, MAP_DEPTH, MAP_WIDTH, OZ, SKY_Z, TMX, TMZ, XENON_GATE_X, XENON_WALL_Z } from './worldBands';

/** Landmarks and chests across the regions. */
export function furnishOutskirts(placer: PropPlacer): void {
  const { addProp } = placer;
  // =========================================================================
  // INTERACTIVE RPG LANDMARKS ACROSS EVERY REGION (7/10+ LIVING WORLD!)
  // Healing Shrines, Hidden Treasure Chests, Bounce Shrooms, Campfires,
  // Ice Crystals, Magma Vents, Windmill, Fishing Pier, Statues & Alien Beacons!
  // =========================================================================
  // Training Meadow extra interactive fun
  addProp('windmill', 186.0, 224.0, { halfWidth: 1.75, halfDepth: 1.75, height: 6.4, standable: false, solid: true });
  addProp('hay_bale', 191.5, 225.5, { halfWidth: 0.65, halfDepth: 0.55, height: 0.72, standable: true, solid: true });
  addProp('healing_shrine', 207.5, 241.5, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('fishing_pier', 197.5, 260.5, { halfWidth: 1.6, halfDepth: 1.1, height: 0.35, standable: true, solid: false });
  addProp('bounce_shroom', 202.0, 232.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('bounce_shroom', 242.0, 234.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('campfire', 226.0, 252.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('treasure_chest', 184.0, 221.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Meadow Bluff Chest', chestGold: 120, chestItemId: 'hp_pot_m' });

  // East Wilds landmarks
  addProp('healing_shrine', 318.0, 244.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 290.0, 244.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('bounce_shroom', 306.0, 256.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('bounce_shroom', 352.0, 238.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('fishing_pier', 294.0, 262.0, { halfWidth: 1.6, halfDepth: 1.1, height: 0.35, standable: true, solid: false });
  addProp('treasure_chest', 338.0, 222.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'East Wilds Sanctum Chest', chestGold: 220, chestItemId: 'exp_coupon_2x' });
  addProp('treasure_chest', 362.0, 272.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Glade Explorer Chest', chestGold: 260, chestItemId: 'warrior_tonic' });

  // Whispering Woods landmarks
  addProp('healing_shrine', 420.0, 246.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 412.0, 242.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('bounce_shroom', 432.0, 252.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('statue', 450.0, 256.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  addProp('treasure_chest', 460.0, 222.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Haunted Woods Coffer', chestGold: 380, chestItemId: 'weapon_scroll_70' });
  addProp('treasure_chest', 454.0, 270.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Moonlit Shrine Chest', chestGold: 420, chestItemId: 'sigma_trace' });

  // Frostpeak Mountains & Glacier Ridge landmarks (Glowing Ice Crystals, Mountain Campfires, Chests!)
  addProp('healing_shrine', 112.0, 246.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('healing_shrine', 84.0, 158.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 103.0, 246.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('campfire', 112.0, 156.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('bounce_shroom', 132.0, 232.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  for (const [ix, iz] of [
    [56, 232], [68, 256], [96, 228], [134, 266], [34, 242],
    [44, 136], [54, 174], [94, 142], [124, 182], [64, 152],
  ]) {
    addProp('ice_crystal', ix, iz, { halfWidth: 0.55, halfDepth: 0.55, height: 2.2, standable: true, solid: true });
  }
  addProp('treasure_chest', 32.0, 236.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Frostpeak Summit Chest', chestGold: 520, chestItemId: 'hot_cocoa' });
  addProp('treasure_chest', 46.0, 146.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Glacier Ridge Vault', chestGold: 600, chestItemId: 'sigma_trace' });

  // Obsidian Cinderlands & Caldera landmarks (Smoldering Magma Vents, Statues, Chests!)
  addProp('healing_shrine', 310.0, 158.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 318.0, 158.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('statue', 426.0, 158.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  for (const [mx, mz] of [[326, 134], [358, 146], [348, 178], [386, 154], [434, 140], [468, 176]]) {
    addProp('magma_vent', mx, mz, { halfWidth: 0.75, halfDepth: 0.75, height: 0.85, standable: true, solid: true });
  }
  addProp('treasure_chest', 352.0, 126.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Obsidian Ember Chest', chestGold: 760, chestItemId: 'golden_elixir' });
  addProp('treasure_chest', 474.0, 134.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Caldera Warchest', chestGold: 980, chestItemId: 'power_elixir' });

  // Aethermoor Ruins & Storm Sanctuary landmarks (Crystal Lamps, Sky Statues, Bounce Pad, Chests!)
  addProp('healing_shrine', 246.0, 62.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('bounce_shroom', 206.0, 48.0, { halfWidth: 0.75, halfDepth: 0.75, height: 0.65, standable: false, solid: false });
  addProp('statue', 219.0, 34.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  for (const [cx0, cz0] of [[210, 40], [228, 40], [210, 50], [228, 50], [278, 42], [278, 48]]) {
    addProp('crystal_lamp', cx0, cz0, { halfWidth: 0.24, halfDepth: 0.24, height: 2.0, standable: false, solid: true });
  }
  addProp('treasure_chest', 184.0, 34.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Aethermoor Relic Chest', chestGold: 1050, chestItemId: 'sigma_trace' });

  // Xenon Expanse landmarks (Glowing Alien Beacons, Rift Healing Core & High-Tier Chests!)
  addProp('healing_shrine', XENON_GATE_X + 6.0, ALIEN_Z + 18.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  for (const [ax, az] of [[136, ALIEN_Z + 32], [254, ALIEN_Z + 46], [374, ALIEN_Z + 34], [186, ALIEN_Z + 66], [326, ALIEN_Z + 66]]) {
    addProp('alien_beacon', ax, az, { halfWidth: 0.75, halfDepth: 0.75, height: 3.4, standable: false, solid: true });
  }
  addProp('treasure_chest', 124.0, ALIEN_Z + 28.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Xenon Plasma Pod', chestGold: 2400, chestItemId: 'power_elixir' });
  addProp('treasure_chest', 386.0, ALIEN_Z + 30.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Cosmic Stash', chestGold: 2800, chestItemId: 'sigma_trace' });
  addProp('treasure_chest', 254.0, ALIEN_Z + 72.0, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Rift Singularity Vault', chestGold: 3500, chestItemId: 'living_water_phial' });

  addProp('town_arch', 215.0, 198.0, { halfWidth: 0.45, halfDepth: 0.45, height: 2.9, rotationY: 0, standable: false, solid: false });
  addProp('town_arch', 158.0, 157.0, { halfWidth: 0.45, halfDepth: 0.45, height: 2.9, rotationY: Math.PI / 2, standable: false, solid: false });
  addProp('town_arch', 281.0, 157.0, { halfWidth: 0.45, halfDepth: 0.45, height: 2.9, rotationY: Math.PI / 2, standable: false, solid: false });

  for (const [fx, fz] of [
    [213.0, 154.0], [224.0, 154.0], [213.0, 162.0], [224.0, 162.0],
    [211.0, 140.0], [226.0, 140.0], [196.0, 174.0], [241.0, 174.0],
    [172.0, 134.0], [262.0, 134.0],
  ]) {
    addProp('flower_bed', fx, fz, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
  }
  for (const [bx, bz, rot] of [
    [214.0, 151.5, 0], [223.0, 151.5, 0], [214.0, 164.5, 0], [223.0, 164.5, 0],
  ]) {
    addProp('log_bench', bx, bz, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: rot, standable: true, solid: true });
  }
}

/** Aethermoor Ruins and Storm Sanctuary. */
export function furnishSkyTown(placer: PropPlacer): void {
  const { newPropId, props, addProp } = placer;
  // =========================================================================
  // 3. CLEAN, SPACIOUS FLOATING SKY TOWN (AETHERMOOR RUINS & STORM SANCTUARY)
  // =========================================================================
  const ruinedHouses: Array<[number, number, number]> = [
    [182, 28, 0.08], [214, 22, 0.05], [248, 26, -0.14],
    [178, 48, Math.PI / 2], [192, 66, Math.PI], [234, 66, Math.PI],
    [260, 44, -Math.PI / 2], [258, 60, -0.1],
  ];
  for (const [x, z, rot] of ruinedHouses) {
    addProp('ruined_house', x, z, { halfWidth: 1.65, halfDepth: 1.3, height: 2.3, rotationY: rot, standable: false, solid: true });
  }
  addProp('broken_fountain', 219, 45, { halfWidth: 0.95, halfDepth: 0.95, height: 1.25, standable: true, solid: true });

  for (const [x, z, rot] of [
    [200, 34, 0.2], [238, 34, -0.18], [200, 56, 0.3], [238, 56, -0.25],
    [276, 39, 0.15], [276, 51, -0.15],
    [296, 26, 0.22], [336, 26, -0.2], [296, 64, -0.18], [336, 64, 0.24],
  ] as Array<[number, number, number]>) {
    addProp('broken_pillar', x, z, { halfWidth: 0.36, halfDepth: 0.36, height: 1.35, rotationY: rot, standable: true, solid: true });
  }
  for (const [x, z] of [[170, 36], [196, 18], [250, 18], [176, 68], [262, 68], [298, 22], [334, 66]]) {
    addProp('tree_dead', x, z, { halfWidth: 0.38, halfDepth: 0.38, height: 2.6, standable: false, solid: true });
  }
  for (const [x, z] of [[173.5, 42.25], [236, 18], [202, 72], [340, 36]]) {
    addProp('boulder_large', x, z, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, standable: true, solid: true });
  }
  for (const [x, z] of [[168, 26], [294, 22], [338, 62]]) {
    addProp('rock_spire', x, z, { halfWidth: 1.05, halfDepth: 1.0, height: 2.1, standable: true, solid: true });
  }
  // Floating cloud banks framing the Twisting Staircase & Sky Archipelago
  for (const [x, z, yOff] of [
    [248, 108, 1.5], [262, 106, 2.4], [264, 98, 3.8], [276, 96, 4.8], [264, 86, 6.2], [248, 84, 6.8],
    [156, 36, 7.1], [156, 56, 7.0], [200, 10, 7.2], [244, 10, 7.2],
    [304, 12, 7.4], [350, 32, 7.4], [350, 58, 7.3], [312, 78, 7.4],
  ]) {
    props.push({
      id: `cloud_puff_${newPropId()}`,
      kind: 'cloud_puff',
      x,
      z,
      baseY: yOff,
      halfWidth: 1.2,
      halfDepth: 1.2,
      height: 0.8,
      standable: false,
      solid: false,
    });
  }
}

/** Decorated courtyards in every region. */
export function furnishCourtyards(placer: PropPlacer): void {
  const { addProp, furnishCourtyard } = placer;
  // =========================================================================
  // 4. COHESIVE DECORATED COURTYARDS ACROSS EVERY REGION (SE Meadow Ruins style!)
  // =========================================================================
  // Training Meadow SE Ancient Ruins (preserved 1:1!)
  for (const [x, z] of [[152 + TMX, 186 + TMZ], [170 + TMX, 186 + TMZ], [152 + TMX, 200 + TMZ], [170 + TMX, 200 + TMZ]]) {
    addProp('pillar', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 1.8, standable: true, solid: true });
  }
  addProp('broken_fountain', 161.0 + TMX, 190.0 + TMZ, { halfWidth: 0.95, halfDepth: 0.95, height: 1.25, standable: true, solid: true });
  for (const [rx, rz, rot] of [[155.5, 190.5, 0.28], [166.5, 197.5, -0.32], [154.0, 198.0, 0.14]]) {
    addProp('broken_pillar', rx + TMX, rz + TMZ, { halfWidth: 0.36, halfDepth: 0.36, height: 1.35, rotationY: rot, standable: true, solid: true });
  }
  addProp('lantern', 156.5 + TMX, 187.5 + TMZ, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  addProp('lantern', 165.5 + TMX, 187.5 + TMZ, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  addProp('log_bench', 156.5 + TMX, 196.5 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.4, standable: true, solid: true });
  addProp('tree', 150.5 + TMX, 193.0 + TMZ, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, standable: false, solid: true });
  addProp('tree', 171.5 + TMX, 194.0 + TMZ, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, standable: false, solid: true });
  for (const [fx, fz] of [[158.0, 189.2], [164.0, 189.2], [157.5, 194.5], [164.8, 194.8], [161.2, 199.5]]) {
    addProp('flower_bed', fx + TMX, fz + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
  }

  // Cohesive decorated sanctuaries across East Wilds, Whispering Woods, Frostpeak, Glacier Ridge & Cinderlands!
  furnishCourtyard(338, 226, 16, 12, 'meadow');
  furnishCourtyard(348, 266, 15, 11, 'meadow');
  furnishCourtyard(430, 224, 15, 10, 'haunted');
  furnishCourtyard(450, 264, 18, 12, 'haunted');
  furnishCourtyard(100, 262, 12, 9, 'frost');
  furnishCourtyard(112, SKY_Z + 66, 13, 10, 'frost');
  furnishCourtyard(342, SKY_Z + 48, 12, 10, 'volcanic');

  // Havenbrook Perimeter Trees, Crates, Barrels, Lanterns, Braziers, Pillars, Dummies & Signposts
  for (const [x, z] of [
    [160, 136], [160, 174], [278, 130], [278, 174],
    [194, 118], [242, 118], [194, 196], [246, 196],
  ]) {
    addProp('tree', x, z, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, standable: false, solid: true });
  }

  for (const [x, z, h, rotY] of [
    [146.5 + TMX, 169.5 + TMZ, 0.72, 0.28], [147.6 + TMX, 169.5 + TMZ, 1.15, -0.34],
    [123.5 + TMX, 183.5 + TMZ, 0.72, 0.64], [138.8 + TMX, 179.5 + TMZ, 0.72, 0.2],
    [312, 236, 0.72, -0.3], [313.2, 236, 1.1, 0.48], [126, 256, 0.72, 0.4],
    [206, 178, 0.72, 0.32], [231, 178, 0.72, -0.45],
    [208, 48, 0.72, 0.55], [232, 42, 0.72, -0.48],
  ] as Array<[number, number, number, number]>) {
    addProp('crate', x, z, { halfWidth: 0.42, halfDepth: 0.42, height: h, rotationY: rotY, standable: true, solid: true });
  }
  for (const [x, z] of [
    [127.8 + TMX, 167.4 + TMZ], [142.2 + TMX, 180.6 + TMZ], [308, 224],
    [200, 148], [236, 148], [182, 152], [254, 174],
  ]) {
    addProp('barrel', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 0.76, standable: true, solid: true });
  }

  for (const [x, z] of [
    [127 + TMX, 167 + TMZ], [143 + TMX, 167 + TMZ], [127 + TMX, 181 + TMZ], [143 + TMX, 181 + TMZ],
    [212, 228], [218, 228], [212, 212], [218, 212],
    [260, 242], [260, 250], [169, 242], [169, 250],
    [296, 242], [336, 242], [384, 242], [420, 242],
    [194, 144], [242, 144], [194, 172], [242, 172],
    [212, 194], [218, 194], [174, 154], [264, 154],
    [253.5, SKY_Z + 5], [258.5, SKY_Z + 5], [255, 102], [270, 99], [254, 89], [252, 76], [257, 76],
  ]) {
    addProp('lantern', x, z, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  }

  for (const [x, z] of [
    [304, SKY_Z + 42], [304, SKY_Z + 52], [336, SKY_Z + 38], [364, SKY_Z + 54],
    [426, SKY_Z + 26], [426, SKY_Z + 70], [478, SKY_Z + 26], [478, SKY_Z + 70],
    [440, SKY_Z + 44], [464, SKY_Z + 44],
  ]) {
    addProp('brazier', x, z, { halfWidth: 0.35, halfDepth: 0.35, height: 1.2, standable: false, solid: true });
  }

  for (const [x, z] of [
    [438, SKY_Z + 32], [466, SKY_Z + 32], [438, SKY_Z + 64], [466, SKY_Z + 64],
  ]) {
    addProp('pillar', x, z, { halfWidth: 0.34, halfDepth: 0.34, height: 1.8, standable: true, solid: true });
  }

  // Training Dummies
  addProp('dummy', 141.5 + TMX, 173.8 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });
  addProp('dummy', 141.5 + TMX, 176.2 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });
  addProp('dummy', 160.5 + TMX, 194.2 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });
  addProp('dummy', 162.4 + TMX, 153.4 + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 1.45, standable: false, solid: true });

  // Road Signposts
  addProp('signpost', 263, 242, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', 166, 242, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', 286, SKY_Z + 42, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', 252, SKY_Z + 10, { halfWidth: 0.24, halfDepth: 0.24, height: 1.2, standable: false, solid: true });
  addProp('signpost', XENON_GATE_X - 4.5, ALIEN_Z - 11, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Xenon Rift Gate Notice',
    signLines: [
      '🚧 <strong>SEALED ALIEN BORDER:</strong> Beyond this gate lies the <strong>Xenon Expanse (Lv.70–85+)</strong>.',
      '🗝 <strong>How to Unlock:</strong> Travel east to <strong>Vermilion Kilns</strong> and speak with <strong>Pilgrim Ezra</strong> to complete his 3-part trial and forge the <strong>Xenon Rift Passkey</strong>!',
      '⚡ <strong>Warning:</strong> Alien Laser Guards patrol the wall and blast trespassers for 25% Max HP!',
    ],
  });
}

/** Trees, rocks and ruins scattered by region. */
export function scatterWilderness(placer: PropPlacer): void {
  const { scatterRegion } = placer;
  // =========================================================================
  // 5. BALANCED BIOME SCATTER ACROSS THE 2× EXPANDED WORLD (High-FPS Density!)
  // =========================================================================
  scatterRegion(174, 212, 256, 276, [
    { kind: 'boulder_large', count: 10, clearR: 1.6 },
    { kind: 'rock_spire', count: 4, clearR: 1.5 },
    { kind: 'tree', count: 26, clearR: 1.2 },
    { kind: 'tree_pine', count: 14, clearR: 1.1 },
    { kind: 'rock', count: 12, clearR: 0.8 },
    { kind: 'bush', count: 22, clearR: 0.6 },
    { kind: 'flower_bed', count: 28, clearR: 0.5 },
  ]);

  scatterRegion(264, 210, 380, 280, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'boulder_large', count: 16, clearR: 1.6 },
    { kind: 'rock_spire', count: 8, clearR: 1.5 },
    { kind: 'tree', count: 42, clearR: 1.3 },
    { kind: 'tree_pine', count: 22, clearR: 1.2 },
    { kind: 'rock', count: 18, clearR: 0.8 },
    { kind: 'bush', count: 26, clearR: 0.6 },
    { kind: 'flower_bed', count: 24, clearR: 0.5 },
    { kind: 'broken_pillar', count: 8, clearR: 0.9 },
  ]);

  scatterRegion(386, 210, 492, 280, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'boulder_large', count: 16, clearR: 1.6 },
    { kind: 'rock_spire', count: 10, clearR: 1.5 },
    { kind: 'tree_pine', count: 38, clearR: 1.2 },
    { kind: 'tree', count: 22, clearR: 1.3 },
    { kind: 'tree_dead', count: 18, clearR: 1.1 },
    { kind: 'broken_pillar', count: 12, clearR: 0.9 },
    { kind: 'rock', count: 16, clearR: 0.8 },
    { kind: 'lantern', count: 8, clearR: 0.8 },
  ]);

  scatterRegion(18, 210, 164, 280, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 16, clearR: 1.5 },
    { kind: 'boulder_large', count: 20, clearR: 1.6 },
    { kind: 'tree_snow_pine', count: 46, clearR: 1.2 },
    { kind: 'rock', count: 18, clearR: 0.8 },
    { kind: 'broken_pillar', count: 8, clearR: 0.9 },
    { kind: 'brazier', count: 7, clearR: 0.9 },
  ]);

  scatterRegion(18, SKY_Z + 12, 146, OZ - 6, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 14, clearR: 1.5 },
    { kind: 'boulder_large', count: 18, clearR: 1.6 },
    { kind: 'tree_snow_pine', count: 40, clearR: 1.2 },
    { kind: 'rock', count: 16, clearR: 0.8 },
    { kind: 'pillar', count: 8, clearR: 0.9 },
    { kind: 'brazier', count: 6, clearR: 0.9 },
  ]);

  scatterRegion(294, SKY_Z + 12, 400, OZ - 6, [
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 14, clearR: 1.5 },
    { kind: 'boulder_large', count: 18, clearR: 1.6 },
    { kind: 'obsidian_crystal', count: 24, clearR: 1.0 },
    { kind: 'tree_dead', count: 16, clearR: 1.0 },
    { kind: 'rock', count: 14, clearR: 0.8 },
    { kind: 'brazier', count: 8, clearR: 0.9 },
    { kind: 'broken_pillar', count: 8, clearR: 0.9 },
  ]);

  scatterRegion(410, SKY_Z + 14, 492, OZ - 10, [
    { kind: 'rock_spire', count: 8, clearR: 1.5 },
    { kind: 'boulder_large', count: 10, clearR: 1.6 },
    { kind: 'obsidian_crystal', count: 14, clearR: 1.0 },
  ]);

  // Aethermoor Ruins (Clean & decluttered!)
  scatterRegion(168, 20, 268, 72, [
    { kind: 'ruined_castle', count: 1, clearR: 3.4 },
    { kind: 'ruined_hut', count: 1, clearR: 2.0 },
    { kind: 'boulder_large', count: 4, clearR: 1.5 },
    { kind: 'broken_pillar', count: 6, clearR: 0.9 },
    { kind: 'rock', count: 6, clearR: 0.8 },
    { kind: 'bush', count: 8, clearR: 0.6 },
    { kind: 'tree_dead', count: 4, clearR: 1.0 },
  ]);
}

/** The containment wall, its gate and guards, the Xenon props, the frontiers and the Silk Road. */
export function furnishXenonBorder(placer: PropPlacer): void {
  const { addProp, scatterRegion } = placer;
  // =========================================================================
  // XENON EXPANSE CONTAINMENT BORDER WALL, GRAND RIFT GATE & ALIEN LASER GUARDS!
  // =========================================================================
  for (let wx = 18; wx <= MAP_WIDTH - 18; wx += 8) {
    // Leave clean 10-tile central bay at x = 249..259 for the Grand Detailed Xenon Rift Gate!
    if (Math.abs(wx - XENON_GATE_X) < 8) continue;
    addProp('alien_wall', wx, XENON_WALL_Z, {
      halfWidth: 4.0,
      halfDepth: 1.0,
      height: 4.8,
      standable: false,
      solid: true,
    });
  }
  // Grand Detailed Xenon Rift Gate (twin colossal pylons + archway + glowing unlockable laser seal!)
  // Solid pylon-connector wall shoulders sealing tightly to the main border wall on both sides
  addProp('alien_wall', XENON_GATE_X - 6.8, XENON_WALL_Z, { halfWidth: 2.6, halfDepth: 1.15, height: 4.8, standable: false, solid: true });
  addProp('alien_wall', XENON_GATE_X + 6.8, XENON_WALL_Z, { halfWidth: 2.6, halfDepth: 1.15, height: 4.8, standable: false, solid: true });
  addProp('alien_gate', XENON_GATE_X, XENON_WALL_Z, {
    halfWidth: 5.5,
    halfDepth: 1.35,
    height: 7.4,
    standable: false,
    solid: false,
  });
  addProp('alien_gate_seal', XENON_GATE_X, XENON_WALL_Z, {
    halfWidth: 4.4,
    halfDepth: 0.7,
    height: 5.2,
    standable: false,
    solid: true, // Dynamically toggled to false once q_xenon_gate_3 is completed!
  });
  // Perched Alien Laser Guards along the wall + twin elite gate sentinels!
  for (let gx = 24; gx <= MAP_WIDTH - 24; gx += 16) {
    if (Math.abs(gx - XENON_GATE_X) < 10) continue;
    addProp('alien_guard', gx, XENON_WALL_Z, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });
  }
  addProp('alien_guard', XENON_GATE_X - 6.5, XENON_WALL_Z, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });
  addProp('alien_guard', XENON_GATE_X + 6.5, XENON_WALL_Z, { halfWidth: 0.5, halfDepth: 0.5, height: 1.6, standable: false, solid: false });

  // Region 5: Xenon Expanse Alien Props
  scatterRegion(62, ALIEN_Z + 10, 450, MAP_DEPTH - 10, [
    { kind: 'alien_pod', count: 12, clearR: 2.2 },
    { kind: 'alien_spire', count: 44, clearR: 1.4 },
    { kind: 'ruined_castle', count: 2, clearR: 3.4 },
    { kind: 'ruined_hut', count: 4, clearR: 2.0 },
    { kind: 'rock_spire', count: 16, clearR: 1.6 },
    { kind: 'boulder_large', count: 18, clearR: 1.6 },
    { kind: 'obsidian_crystal', count: 24, clearR: 1.1 },
  ]);

  furnishFrontiers(addProp);
  furnishRoad(addProp);
}
