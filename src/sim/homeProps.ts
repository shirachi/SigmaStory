// What stands in Training Meadow and Havenbrook.
import { PropPlacer } from './propPlacer';
import { SKY_Z, TMX, TMZ } from './worldBands';

/** The glade where every hero starts. */
export function furnishMeadow(placer: PropPlacer): void {
  const { addProp } = placer;
  // =========================================================================
  // 1. NATURAL WOODLAND SPAWN GLADE (Training Meadow kept exact 90×70!)
  // =========================================================================
  addProp('signpost', 137.8 + TMX, 174.4 + TMZ, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Controls & Combat',
    signLines: [
      '🧭 <strong>Move &amp; Jump:</strong> Use <strong>WASD</strong> to walk/swim and <strong>Space</strong> to jump. Reach <strong>Level 10</strong> to unlock <strong>Double Jump</strong>!',
      '⚔ <strong>Hold to Auto-Cast:</strong> Hold <strong>J / Left-Click</strong> (Lv.1), <strong>L / Right-Click</strong> (Lv.4), <strong>2</strong> (Lv.7), or <strong>3</strong> Ultimate (Lv.10) to cast continuously!',
      '🎯 <strong>Practice East:</strong> Try your attacks on the training dummies nearby, then head east into <strong>East Wilds (Lv.1–5)</strong> to battle Slimes!',
    ],
  });
  addProp('signpost', 131.6 + TMX, 171.6 + TMZ, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Bag, Stats & Potions',
    signLines: [
      '🎒 <strong>Inventory [I]:</strong> Left side shows your Hero wearing equipped gear; right side shows 1×1 item squares. <strong>Hover any item</strong> for Name, Stats &amp; Before → After stat changes!',
      '⭐ <strong>Stats &amp; Arch Sigma Skills [K]:</strong> Press <strong>[K]</strong> to spend AP &amp; SP quickly with <strong>+1 / +5 / +10</strong> buttons, and switch Job Tiers at the top right!',
      '🧪 <strong>Quick Potions &amp; Map:</strong> Press <strong>[Q] / [R]</strong> for HP/MP potions, and <strong>[M]</strong> to cycle Small Map → Big Map → World Map!',
    ],
  });
  addProp('signpost', 135.4 + TMX, 169.4 + TMZ, {
    halfWidth: 0.28,
    halfDepth: 0.28,
    height: 1.35,
    standable: false,
    solid: true,
    signTitle: 'Towns, Shops & Map',
    signLines: [
      '🏘 <strong>Havenbrook Town [T]:</strong> Follow the north forest trail or press <strong>[T]</strong> anytime to return to Havenbrook Town!',
      '🚪 <strong>Enterable Shops [E]:</strong> Walk up to Apothecary &amp; Blacksmith doors in every town to buy potions and <strong>town-exclusive class armor</strong>.',
      '🗺 <strong>Map Pins &amp; Guide Arrow [B]:</strong> Pin any destination on the World Map to summon a floating compass arrow right above your head!',
    ],
  });

  addProp('house', 122.2 + TMX, 167.4 + TMZ, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: 0.28, standable: false, solid: true });
  addProp('town_well', 129.6 + TMX, 178.4 + TMZ, { halfWidth: 0.8, halfDepth: 0.8, height: 2.2, standable: false, solid: true });

  for (const [tx, tz] of [
    [125.6, 164.8], [128.4, 165.4], [142.2, 165.6], [146.4, 167.8],
    [120.8, 172.2], [119.5, 176.8], [146.2, 179.4], [141.8, 182.8],
    [129.2, 184.4], [147.8, 170.8],
  ]) {
    addProp('tree', tx + TMX, tz + TMZ, { halfWidth: 0.44, halfDepth: 0.44, height: 3.0, rotationY: (tx * 0.7) % 6.28, standable: false, solid: true });
  }
  for (const [px, pz] of [
    [123.0, 163.2], [144.8, 164.0], [118.2, 182.5], [145.6, 184.2], [139.5, 185.2],
  ]) {
    addProp('tree_pine', px + TMX, pz + TMZ, { halfWidth: 0.4, halfDepth: 0.4, height: 3.3, rotationY: (px * 0.5) % 6.28, standable: false, solid: true });
  }
  addProp('boulder_large', 121.6 + TMX, 184.0 + TMZ, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, rotationY: 0.6, standable: true, solid: true });
  addProp('boulder_large', 147.2 + TMX, 166.2 + TMZ, { halfWidth: 1.25, halfDepth: 1.15, height: 1.35, rotationY: 2.1, standable: true, solid: true });
  for (const [rx, rz] of [
    [127.2, 181.2], [122.4, 177.2], [140.4, 168.4], [143.2, 178.2], [130.8, 166.8],
  ]) {
    addProp('rock', rx + TMX, rz + TMZ, { halfWidth: 0.44, halfDepth: 0.42, height: 0.68, rotationY: (rx * 1.1) % 6.28, standable: true, solid: true });
  }
  for (const [lx, lz] of [
    [133.2, 168.6], [137.4, 168.6], [130.2, 175.8], [140.2, 176.2], [132.8, 180.6],
  ]) {
    addProp('lantern', lx + TMX, lz + TMZ, { halfWidth: 0.22, halfDepth: 0.22, height: 1.75, standable: false, solid: true });
  }
  addProp('log_bench', 128.4 + TMX, 176.8 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.42, standable: true, solid: true });
  addProp('log_bench', 140.4 + TMX, 170.8 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: -0.35, standable: true, solid: true });
  addProp('log_bench', 120.5 + TMX, 186.5 + TMZ, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.35, standable: true, solid: true });

  for (const [bx, bz] of [
    [126.4, 178.6], [127.8, 182.8], [122.2, 176.2], [129.8, 168.8],
    [141.6, 169.2], [143.4, 176.6], [139.2, 181.2], [132.2, 182.6],
  ]) {
    addProp('bush', bx + TMX, bz + TMZ, { halfWidth: 0.3, halfDepth: 0.28, height: 0.55, standable: false, solid: false });
  }
  for (const [fx, fz] of [
    [128.8, 173.4], [126.2, 177.2], [125.6, 182.4], [128.4, 180.6],
    [131.0, 169.4], [138.6, 169.8], [141.4, 172.6], [141.8, 177.8],
    [138.4, 179.4], [131.6, 180.4], [124.2, 171.2], [145.2, 171.8],
    [118.0, 188.5], [105.0, 188.5], [114.5, 198.2], [128.0, 194.5],
  ]) {
    addProp('flower_bed', fx + TMX, fz + TMZ, { halfWidth: 0.3, halfDepth: 0.3, height: 0.25, standable: false, solid: false });
  }
}

/** The town: halls, shops, cottages and market. */
export function furnishHavenbrook(placer: PropPlacer): void {
  const { addProp } = placer;
  // =========================================================================
  // 2. EXPANDED HAVENBROOK TOWN — DIVERSE ORIENTATIONS + ZERO PHASING!
  //    (All buildings keep LOCAL halfWidth/halfDepth; getPropWorldHalfExtents
  //     rotates collision bounds accurately to match courtyardArt 1:1!)
  // =========================================================================
  addProp('town_hall', 218.5, 128.5, { halfWidth: 2.85, halfDepth: 1.9, height: 4.5, rotationY: 0, standable: false, solid: true });
  addProp('town_inn', 184.5, 148.0, { halfWidth: 2.45, halfDepth: 1.75, height: 4.8, rotationY: 0, standable: false, solid: true });
  addProp('town_inn', 256.5, 174.0, { halfWidth: 2.45, halfDepth: 1.75, height: 4.8, rotationY: -Math.PI / 2, standable: false, solid: true });
  addProp('town_smithy', 192.5, 132.5, { halfWidth: 2.0, halfDepth: 1.55, height: 3.2, rotationY: 0, standable: false, solid: true });
  addProp('town_smithy', 184.0, 174.0, { halfWidth: 2.0, halfDepth: 1.55, height: 3.2, rotationY: Math.PI / 2, standable: false, solid: true });
  addProp('town_apothecary', 248.0, 147.5, { halfWidth: 2.0, halfDepth: 1.55, height: 3.4, rotationY: 0, standable: false, solid: true });
  addProp('town_library', 266.0, 134.0, { halfWidth: 2.35, halfDepth: 1.75, height: 4.8, rotationY: -Math.PI / 2, standable: false, solid: true });
  addProp('town_library', 170.0, 178.0, { halfWidth: 2.35, halfDepth: 1.75, height: 4.8, rotationY: Math.PI / 2, standable: false, solid: true });

  for (const [tx, tz] of [
    [164.0, 124.0], [164.0, 190.0], [274.0, 190.0], [244.0, 124.0],
  ]) {
    addProp('town_tower', tx, tz, { halfWidth: 1.55, halfDepth: 1.55, height: 6.2, standable: false, solid: true });
  }

  // 22 Cozy Timber Cottages facing diverse cardinal directions around Havenbrook!
  const houseCoords: Array<[number, number, number]> = [
    [176.0, 126.0, 0], [202.0, 124.0, Math.PI / 2], [234.0, 124.0, -Math.PI / 2],
    [172.0, 158.0, Math.PI / 2], [268.0, 148.0, -Math.PI / 2], [270.0, 162.0, -Math.PI / 2],
    [176.0, 186.0, Math.PI], [192.0, 188.0, Math.PI], [204.0, 188.0, Math.PI / 2],
    [232.0, 188.0, -Math.PI / 2], [246.0, 188.0, Math.PI], [260.0, 188.0, Math.PI],
    [186.0, 162.0, Math.PI / 2], [170.0, 140.0, Math.PI / 2], [272.0, 176.0, -Math.PI / 2],
    [218.5, 190.0, Math.PI], [196.0, 140.0, 0], [254.0, 134.0, -Math.PI / 2],
    [166.0, 150.0, Math.PI / 2], [274.0, 138.0, -Math.PI / 2], [208.0, 180.0, Math.PI], [228.0, 180.0, Math.PI],
  ];
  for (const [x, z, rot] of houseCoords) {
    addProp('house', x, z, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: rot, standable: false, solid: true });
  }

  // Market Stalls, Food Stands, Flower Carts, Bulletin Board, Windmill, Hero Statue & Guild Banners!
  for (const [sx, sz, rot] of [
    [204.5, 146.5, 0], [232.5, 146.5, 0],
    [198.5, 156.0, Math.PI / 2], [238.5, 156.0, -Math.PI / 2],
    [204.5, 169.5, Math.PI], [232.5, 169.5, Math.PI],
  ]) {
    addProp('stall', sx, sz, { halfWidth: 1.0, halfDepth: 0.65, height: 1.6, rotationY: rot, standable: true, solid: true });
  }
  // Lively Havenbrook Food Stands (Ramen, Skewers & Bakery!) + Flower Carts!
  addProp('food_stand', 206.5, 141.5, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, rotationY: 0, standable: true, solid: true });
  addProp('food_stand', 231.0, 141.5, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, rotationY: 0, standable: true, solid: true });
  addProp('food_stand', 218.5, 174.0, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, rotationY: Math.PI, standable: true, solid: true });
  addProp('flower_cart', 209.0, 155.0, { halfWidth: 0.9, halfDepth: 0.65, height: 1.35, rotationY: 0.35, standable: true, solid: true });
  addProp('flower_cart', 228.5, 164.0, { halfWidth: 0.9, halfDepth: 0.65, height: 1.35, rotationY: -0.4, standable: true, solid: true });
  addProp('bulletin_board', 212.5, 144.0, {
    halfWidth: 0.95,
    halfDepth: 0.28,
    height: 1.85,
    standable: false,
    solid: true,
    signTitle: 'Havenbrook Town Notice Board',
    signLines: [
      '🍖 <strong>Food Festival:</strong> Visit Chef Bao’s sizzling Food Stand in the North Plaza for warm snacks &amp; stews!',
      '🗝 <strong>Xenon Rift Expedition:</strong> Seek <strong>Pilgrim Ezra</strong> in <strong>Vermilion Kilns</strong> to unlock the southern Xenon Rift Gate!',
      '✨ <strong>Whispered Rumor:</strong> Travelers report seeing the legendary <em>Master Sigma</em> aiding strangers along the Silk Road.',
      '💎 <strong>Explorer Bounty:</strong> 20+ hidden Golden Treasure Chests and Glowing Healing Shrines await across the realm — climb boulders to find secret stashes!',
    ],
  });
  addProp('windmill', 168.0, 132.0, { halfWidth: 1.75, halfDepth: 1.75, height: 6.4, standable: false, solid: true });
  addProp('statue', 218.5, 139.0, { halfWidth: 0.85, halfDepth: 0.85, height: 2.6, standable: true, solid: true });
  addProp('healing_shrine', 201.0, 162.0, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true });
  addProp('campfire', 235.0, 166.0, { halfWidth: 0.65, halfDepth: 0.65, height: 0.55, standable: false, solid: false });
  addProp('hay_bale', 173.0, 134.0, { halfWidth: 0.65, halfDepth: 0.55, height: 0.72, rotationY: 0.25, standable: true, solid: true });
  addProp('hay_bale', 174.4, 135.2, { halfWidth: 0.65, halfDepth: 0.55, height: 0.72, rotationY: -0.35, standable: true, solid: true });
  for (const [bx, bz] of [
    [211, 195], [220, 195], [162, 153], [162, 161], [276, 153], [276, 161],
    [208, 133], [229, 133],
  ]) {
    addProp('banner_pole', bx, bz, { halfWidth: 0.25, halfDepth: 0.25, height: 3.1, standable: false, solid: true });
  }
  // Extra Havenbrook cottages for a bustling medieval city feel!
  for (const [hx, hz, hrot] of [
    [194.0, 178.0, Math.PI], [242.0, 178.0, Math.PI],
    [256.0, 162.0, -Math.PI / 2], [182.0, 138.0, Math.PI / 2],
  ]) {
    addProp('house', hx, hz, { halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: hrot, standable: false, solid: true });
  }
  addProp('fountain', 218.5, 158.0, { halfWidth: 1.15, halfDepth: 1.15, height: 1.4, standable: true, solid: true });
  addProp('town_well', 192.0, 152.0, { halfWidth: 0.8, halfDepth: 0.8, height: 1.8, standable: true, solid: true });
  addProp('town_well', 246.5, 162.0, { halfWidth: 0.8, halfDepth: 0.8, height: 1.8, standable: true, solid: true });

  // Scenic details lining the curved Glacier Ridge <-> Havenbrook Alpine Trade Road!
  for (let tx = 92; tx <= 152; tx += 12) {
    const cz = Math.round(SKY_Z + 47 + Math.sin((tx - 86) * 0.095) * 4.2 + Math.cos((tx - 86) * 0.21) * 1.4);
    addProp(tx % 24 === 0 ? 'brazier' : 'lantern', tx, cz - 3.2, { halfWidth: 0.28, halfDepth: 0.28, height: 1.4, standable: false, solid: true });
    addProp('banner_pole', tx + 5, cz + 3.4, { halfWidth: 0.25, halfDepth: 0.25, height: 3.1, standable: false, solid: true });
    if (tx % 24 === 8) {
      addProp('log_bench', tx, cz + 3.2, { halfWidth: 0.72, halfDepth: 0.28, height: 0.52, rotationY: 0.12, standable: true, solid: true });
    }
  }
}
