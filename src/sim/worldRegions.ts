// Regions built in world coordinates, after the original map has been stretched to its full size.
import { GameMap, MapProp, MapTile, PropKind } from './types';
import { XENON_GATE_X, XENON_WALL_Z } from './worldBands';
import { LEGACY_WORLD_WIDTH as WORLD_WIDTH, legacyWorldX as worldX, WORLD_DEPTH, worldZ } from './worldLayout';

interface WorldEditor {
  world: GameMap;
  worldTile(tx: number, tz: number): MapTile | undefined;
  placeWorldProp(kind: PropKind, x: number, z: number, opts: Omit<MapProp, 'id' | 'kind' | 'x' | 'z' | 'baseY'>, id?: string): void;
  clearPropsInRadius(cx: number, cz: number, r: number): void;
}

/** `newPropId` carries on the numbering of the props already placed, so ids stay the same. */
export function buildWorldRegions(world: GameMap, newPropId: () => number): void {
  const worldTile = (tx: number, tz: number): MapTile | undefined =>
    tx >= 0 && tz >= 0 && tx < WORLD_WIDTH && tz < WORLD_DEPTH ? world.tiles[tz * WORLD_WIDTH + tx] : undefined;
  const placeWorldProp = (kind: PropKind, x: number, z: number, opts: Omit<MapProp, 'id' | 'kind' | 'x' | 'z' | 'baseY'>, id?: string) => {
    const t = worldTile(Math.floor(x), Math.floor(z));
    world.props.push({
      id: id ?? `wprop_${newPropId()}`,
      kind,
      x,
      z,
      baseY: t && t.surface !== 'sky_void' ? t.height : 0,
      ...opts,
    });
  };
  const clearPropsInRadius = (cx: number, cz: number, r: number) => {
    for (let i = world.props.length - 1; i >= 0; i--) {
      const p = world.props[i];
      if (Math.hypot(p.x - cx, p.z - cz) < r) world.props.splice(i, 1);
    }
  };

  const editor: WorldEditor = { world, worldTile, placeWorldProp, clearPropsInRadius };
  placeGateKnights(editor);
  buildXenonCastle(editor);
  buildZephiraColony(editor);
  buildHollowvale(editor);
}

/** 4 GIANT 3× SPACE KNIGHT GATE NPCs (2 Outside, 2 Inside the Xenon Gate!) */
function placeGateKnights({ world, worldTile }: WorldEditor): void {
  const gateWorldX = worldX(XENON_GATE_X, XENON_WALL_Z);
  const gateWorldZ = worldZ(XENON_WALL_Z);
  const gateFloorY = worldTile(Math.floor(gateWorldX), Math.floor(gateWorldZ + 5))?.height ?? 0.16;
  world.npcs.push(
    {
      id: 'npc_space_knight_out_w',
      name: 'Space Knight Vaelor',
      title: 'Outer Gate Warden (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX - 6.8,
      z: gateWorldZ - 5.4,
      baseY: gateFloorY,
      shirtColor: '#4c2c85',
      accentColor: '#3ef7ff',
      greeting: 'Halt, traveler of the highlands! We four Space Knights stand watch over the Xenon Rift Gate.',
      lines: [
        'We replaced the trigger-happy border sentinels by the archway. Earn Pilgrim Ezra’s Passkey in Vermilion Kilns to pass safely into Xenon Expanse!',
        'Once inside, visit the friendly Zephira Alien Colony east at (748, 475), or challenge the Xenon Octopus Castle southwest at (493, 542)!',
      ],
    },
    {
      id: 'npc_space_knight_out_e',
      name: 'Space Knight Korr',
      title: 'Outer Gate Sentinel (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX + 6.8,
      z: gateWorldZ - 5.4,
      baseY: gateFloorY,
      shirtColor: '#3b246b',
      accentColor: '#ff3df2',
      greeting: 'Fear not our towering armor — we guard the gate with honor, not stray lasers.',
      lines: ['Beware the outer wall sentinels further east and west along the containment wall!'],
    },
    {
      id: 'npc_space_knight_in_w',
      name: 'Space Knight Zyra',
      title: 'Inner Gate Paladin (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX - 6.8,
      z: gateWorldZ + 5.6,
      baseY: gateFloorY,
      shirtColor: '#2d3b82',
      accentColor: '#3ef7ff',
      greeting: 'Welcome inside the Xenon Expanse, Rift Champion!',
      lines: ['Head east toward (748, 475) to rest at the Friendly Alien Civilization of Zephira, or south to (493, 542) for the Xenon Octopus Boss Castle!'],
    },
    {
      id: 'npc_space_knight_in_e',
      name: 'Space Knight Threx',
      title: 'Inner Gate Warden (3× Titan)',
      role: 'space_knight',
      facing: 'front',
      scale: 3.0,
      x: gateWorldX + 6.8,
      z: gateWorldZ + 5.6,
      baseY: gateFloorY,
      shirtColor: '#4a216e',
      accentColor: '#ffe066',
      greeting: 'The Xenon Octopus Overlord casts an unavoidable Cosmic Cataclysm every 50 seconds — keep your HP topped up!',
      lines: ['Even among the stars, legends speak of the True Master Sigma whose light breaks every darkness.'],
    },
  );
}

/** XENON CASTLE & XENON OCTOPUS BOSS ARENA at legacy (317, 542), world (493, 542) after padWest */
function buildXenonCastle({ world, worldTile, placeWorldProp, clearPropsInRadius }: WorldEditor): void {
  const ax = 317, az = 542;
  clearPropsInRadius(ax, az, 26);
  clearPropsInRadius(ax, 514, 15);
  const arenaY = 0.14;
  for (let tz = 504; tz <= 560; tz++) {
    for (let tx = 291; tx <= 343; tx++) {
      const t = worldTile(tx, tz);
      if (!t) continue;
      const dArena = Math.hypot(tx - ax, tz - az);
      const inBridge = Math.abs(tx - ax) <= 6 && tz >= 504 && tz <= 526;
      if (dArena <= 23 || inBridge) {
        t.walkable = true;
        t.height = arenaY;
        if (inBridge) {
          t.surface = Math.abs(tx - ax) <= 2 ? 'star_inlay' : 'obsidian';
        } else if (dArena <= 5) {
          t.surface = 'star_inlay';
        } else if (Math.abs(dArena - 13) <= 1.2 || Math.abs(dArena - 21) <= 1.3) {
          t.surface = 'obsidian';
        } else {
          t.surface = (tx + tz) % 7 === 0 ? 'alien_crater' : 'alien_turf';
        }
      }
    }
  }
  placeWorldProp('xenon_castle', ax - 13, 514, { halfWidth: 5.5, halfDepth: 3.7, height: 8.4, rotationY: 0.25, standable: false, solid: true }, 'xenon-octopus-castle-w');
  placeWorldProp('xenon_castle', ax + 13, 514, { halfWidth: 5.5, halfDepth: 3.7, height: 8.4, rotationY: -0.25, standable: false, solid: true }, 'xenon-octopus-castle-e');
  placeWorldProp('alien_gate', ax, 520, { halfWidth: 5.5, halfDepth: 1.35, height: 7.4, standable: false, solid: false }, 'xenon-octopus-arena-gate');
  placeWorldProp('healing_shrine', ax - 7, 509, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true }, 'xenon-castle-shrine');
  placeWorldProp('treasure_chest', ax + 8, 509, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Xenon Castle Armory Vault', chestGold: 4200, chestItemId: 'power_elixir' }, 'xenon-castle-vault');
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI * 2) / 8 + Math.PI / 8;
    placeWorldProp(k % 2 === 0 ? 'alien_beacon' : 'alien_spire', ax + Math.cos(a) * 21.5, az + Math.sin(a) * 20.5, {
      halfWidth: 0.72, halfDepth: 0.72, height: 3.4, standable: false, solid: true,
    });
  }
  world.fastTravelPoints.push({
    id: 'xenon-castle',
    name: 'Xenon Octopus Castle (Lv.82–85 · Boss)',
    region: 'Region 5',
    minLevel: 80,
    x: ax,
    y: arenaY,
    z: 516,
  });
}

/** FRIENDLY ALIEN CIVILIZATION ("ZEPHIRA STAR-COLONY") at legacy (572, 475), world (748, 475) after padWest */
function buildZephiraColony({ world, worldTile, placeWorldProp, clearPropsInRadius }: WorldEditor): void {
  const cx = 572, cz = 475;
  clearPropsInRadius(cx, cz, 25);
  const colY = 0.42;
  world.settlements.push({ id: 'zephira-colony', x: cx, z: cz, radius: 27, household: 'alien' });
  for (let tz = cz - 23; tz <= cz + 23; tz++) {
    for (let tx = cx - 23; tx <= cx + 23; tx++) {
      const t = worldTile(tx, tz);
      if (!t) continue;
      const d = Math.hypot(tx - cx, tz - cz);
      if (d > 22.5) continue;
      t.walkable = true;
      if (d < 19.5) {
        t.height = colY;
        const avenue = Math.abs(tx - cx) <= 2 || Math.abs(tz - cz) <= 2;
        t.surface = d <= 4.2 ? 'star_inlay' : avenue ? 'dusk_slate' : (tx + tz) % 5 === 0 ? 'obsidian' : 'alien_turf';
      } else {
        t.height += (colY - t.height) * ((22.5 - d) / 3);
      }
    }
  }
  const colonyHomes: Array<[number, number, number]> = [
    [cx - 14, cz - 11, 0.55], [cx, cz - 15, 0], [cx + 14, cz - 11, -0.55],
    [cx - 16, cz + 2, Math.PI / 2], [cx + 16, cz + 2, -Math.PI / 2],
    [cx - 12, cz + 13, Math.PI - 0.5], [cx + 12, cz + 13, -Math.PI + 0.5],
  ];
  colonyHomes.forEach(([hx, hz, rot], idx) => {
    placeWorldProp('xenon_home', hx, hz, {
      halfWidth: 1.85, halfDepth: 1.45, height: 3.3, rotationY: rot, standable: false, solid: true, settlementId: 'zephira-colony',
    }, `zephira-home-${idx}`);
  });
  placeWorldProp('fountain', cx, cz, { halfWidth: 1.15, halfDepth: 1.15, height: 1.4, standable: true, solid: true }, 'zephira-fountain');
  placeWorldProp('healing_shrine', cx - 6, cz - 5, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true }, 'zephira-shrine');
  placeWorldProp('food_stand', cx + 7, cz - 5, { halfWidth: 1.35, halfDepth: 0.85, height: 2.1, standable: true, solid: true }, 'zephira-bistro');
  placeWorldProp('star_telescope', cx - 7, cz + 6, { halfWidth: 0.9, halfDepth: 0.9, height: 2.8, standable: false, solid: true }, 'zephira-scope');
  placeWorldProp('treasure_chest', cx + 11, cz - 14, { halfWidth: 0.52, halfDepth: 0.42, height: 0.72, standable: true, solid: true, chestTitle: 'Zephira Diplomatic Gift', chestGold: 2600, chestItemId: 'alien_plasma_tonic' }, 'zephira-chest');
  for (const [bx, bz] of [[cx - 9, cz - 9], [cx + 9, cz - 9], [cx - 9, cz + 9], [cx + 9, cz + 9]]) {
    placeWorldProp('alien_beacon', bx, bz, { halfWidth: 0.65, halfDepth: 0.65, height: 3.2, standable: false, solid: true });
  }
  world.npcs.push(
    {
      id: 'npc_alien_envoy',
      name: 'High Envoy Lyrix',
      title: 'Zephira Colony Leader',
      role: 'alien_citizen',
      facing: 'front',
      x: cx,
      z: cz - 6.5,
      baseY: colY,
      shirtColor: '#4c2c85',
      accentColor: '#3ef7ff',
      greeting: 'Greetings, Starfarer! Welcome to Zephira — our peaceful alien civilization beyond the rift!',
      lines: [
        'Not all beings of the Xenon Expanse are hostile. The Xenon Octopus Overlord corrupted the western castle at (493, 542) and drove the rift beasts wild.',
        'Help our colony calm the expanse and shatter the Octopus Overlord, and you will earn Zephira’s highest honors!',
      ],
    },
    {
      id: 'npc_alien_chef',
      name: 'Chef Zylo',
      title: 'Zephira Star-Bistro',
      role: 'alien_citizen',
      facing: 'left',
      x: cx + 7.2,
      z: cz - 3.2,
      baseY: colY,
      shirtColor: '#00b4d8',
      accentColor: '#ffbe0b',
      greeting: 'Try our famous Zephira Plasma Tonics & Zero-G Rations — brewed nowhere else in the cosmos!',
      lines: ['Click Buy to see our exclusive colony cuisine, or Sell to trade your space loot!'],
      shopItemIds: ['alien_plasma_tonic', 'star_nectar_vial', 'nebula_ration', 'alien_shield_chip'],
    },
    {
      id: 'npc_alien_smith',
      name: 'Forgemaster Vex',
      title: 'Zephira Exo-Armory',
      role: 'alien_citizen',
      facing: 'right',
      x: cx - 8.5,
      z: cz + 1.5,
      baseY: colY,
      shirtColor: '#6d28d9',
      accentColor: '#ff3df2',
      greeting: 'Our anti-gravity boots and star-alloy rings are forged exclusively in Zephira Colony!',
      lines: ['Equip class-matched Zephira gear before stepping into the Xenon Octopus Castle.'],
      shopItemIds: ['zero_g_boots_w', 'zero_g_boots_m', 'zero_g_boots_a', 'xenon_halo_ring_w', 'xenon_halo_ring_m', 'xenon_halo_ring_a'],
    },
    {
      id: 'npc_alien_scholar',
      name: 'Astro-Scholar Nemi',
      title: 'Zephira Star-Archivist',
      role: 'alien_citizen',
      facing: 'front',
      x: cx - 5.2,
      z: cz + 7.2,
      baseY: colY,
      shirtColor: '#1d4ed8',
      accentColor: '#a5f3fc',
      greeting: 'Our telescopes picked up a gentle radiant frequency far beyond the rift — the same Trace of Sigma carried by your people!',
      lines: ['Even across galaxies, the True Master Sigma’s light reaches every soul willing to look up.'],
    },
  );
  world.fastTravelPoints.push({
    id: 'zephira-colony',
    name: 'Zephira Alien Colony (Lv.70+ · Safe Hub)',
    region: 'Region 5',
    minLevel: 70,
    x: cx,
    y: colY,
    z: cz + 7,
  });
}

/** HOLLOWVALE HAMLET — 10-HOUSE CULT VILLAGE + ENTERABLE BASEMENT at (820, 247) */
function buildHollowvale({ world, worldTile, placeWorldProp, clearPropsInRadius }: WorldEditor): void {
  const vx = 820, vz = 247;
  clearPropsInRadius(vx, vz, 27);
  // Hollowvale is built over the old Bone Hollow hamlet, whose houses were just cleared.
  world.settlements = world.settlements.filter(s => s.id !== 'bone-hollow');
  world.npcs = world.npcs.filter(n => n.id !== 'hamlet-host-bone-hollow');
  const vilY = 0.0;
  world.settlements.push({ id: 'hollowvale-hamlet', x: vx, z: vz, radius: 27, household: 'human' });
  for (let tz = vz - 24; tz <= vz + 24; tz++) {
    for (let tx = vx - 24; tx <= vx + 24; tx++) {
      const t = worldTile(tx, tz);
      if (!t) continue;
      const d = Math.hypot(tx - vx, tz - vz);
      if (d > 23.5) continue;
      t.walkable = true;
      if (d < 20.5) {
        t.height = vilY;
        const lane = Math.abs(tx - vx) <= 2 || Math.abs(tz - vz) <= 2;
        t.surface = d <= 4.5 ? 'stone_ruin' : lane ? 'cobble' : (tx + tz) % 4 === 0 ? 'dirt' : 'grass';
      } else {
        t.height += (vilY - t.height) * ((23.5 - d) / 3);
      }
    }
  }
  placeWorldProp('town_hall', vx, vz - 15, {
    halfWidth: 2.75, halfDepth: 1.85, height: 3.9, rotationY: 0, standable: false, solid: true, settlementId: 'hollowvale-hamlet',
  }, 'hollowvale-cult-basement-house');
  const hollowHomes: Array<[number, number, number]> = [
    [vx - 11, vz - 13, 0.25], [vx + 11, vz - 13, -0.25],
    [vx - 17, vz - 5, Math.PI / 2], [vx + 17, vz - 5, -Math.PI / 2],
    [vx - 17, vz + 5, Math.PI / 2], [vx + 17, vz + 5, -Math.PI / 2],
    [vx - 12, vz + 14, Math.PI - 0.3], [vx, vz + 16, Math.PI], [vx + 12, vz + 14, -Math.PI + 0.3],
  ];
  hollowHomes.forEach(([hx, hz, rot], idx) => {
    placeWorldProp('house', hx, hz, {
      halfWidth: 1.65, halfDepth: 1.32, height: 2.8, rotationY: rot, standable: false, solid: true, settlementId: 'hollowvale-hamlet',
    }, `hollowvale-house-${idx + 1}`);
  });
  placeWorldProp('town_well', vx, vz, { halfWidth: 0.8, halfDepth: 0.8, height: 1.8, standable: true, solid: true }, 'hollowvale-well');
  placeWorldProp('healing_shrine', vx - 6, vz + 5, { halfWidth: 0.9, halfDepth: 0.9, height: 2.4, standable: false, solid: true }, 'hollowvale-shrine');
  placeWorldProp('bulletin_board', vx + 5, vz - 7, {
    halfWidth: 0.95, halfDepth: 0.35, height: 1.85, standable: false, solid: true,
    signTitle: 'Hollowvale Welcome Notice',
    signLines: [
      '🕯 <strong>"WELCOME TO HOLLOWVALE!"</strong> — Smile warmly and never ask why eight cottages went dark last week.',
      '👁 <strong>"SERMON OF THE SHORTCUT SIGMA"</strong> — Meet inside the North Meeting House cellar at dusk. All outsiders strictly forbidden below.',
      '⚠ <em>(Scratched hastily in the wood margin: "IT IS A TRAP! HELP US — EIGHT OF US ARE LOCKED IN THE BASEMENT!")</em>',
    ],
  }, 'hollowvale-board');
  for (const [lx, lz] of [[vx - 6, vz - 9], [vx + 6, vz - 9], [vx - 9, vz + 9], [vx + 9, vz + 9]]) {
    placeWorldProp('brazier', lx, lz, { halfWidth: 0.35, halfDepth: 0.35, height: 1.2, standable: false, solid: true });
  }
  world.npcs.push(
    {
      id: 'npc_hollow_elder',
      name: 'Elder Halden',
      title: 'Hollowvale Village Elder',
      role: 'villager',
      facing: 'front',
      x: vx - 4.2,
      z: vz - 4.5,
      baseY: vilY,
      shirtColor: '#4a5568',
      accentColor: '#e2e8f0',
      greeting: '*Glances nervously over his shoulder...* Oh! A traveler! Everything here is... completely normal. Wait — lean closer.',
      lines: [
        'A hooded stranger came claiming to teach the "True Sigma", but it’s a counterfeit cult! Eight of our neighbors vanished after entering the North Meeting House!',
        'Please — follow the trail, enter the Meeting House basement, and help us find the True Sigma Trace Essence before the curse becomes permanent!',
      ],
    },
    {
      id: 'npc_hollow_cultist',
      name: 'Choir Warden Malakor',
      title: 'Hollowvale "Enlightenment" Guide',
      role: 'cultist',
      facing: 'front',
      x: vx + 4.8,
      z: vz - 4.2,
      baseY: vilY,
      shirtColor: '#3b1c5a',
      accentColor: '#c77dff',
      greeting: 'Ah, welcome, friend! Pay no mind to the rumors — we alone hold the secret of the "True Sigma"! Hehehe...',
      lines: [
        'Why earn strength through grace when our cellar rituals can remake you overnight? Just ignore the scratching sounds beneath the floorboards...',
      ],
    },
    {
      id: 'npc_hollow_herbalist',
      name: 'Herbalist Greta',
      title: 'Hollowvale Tea & Wards',
      role: 'villager',
      facing: 'left',
      x: vx + 7.5,
      z: vz + 4.5,
      baseY: vilY,
      shirtColor: '#2d6a4f',
      accentColor: '#ffd43b',
      greeting: 'Take some Hollowvale Sage Tea and Ward Lantern Oil — the woods outside feel cursed lately.',
      lines: ['My cousin Mara went to one of Malakor’s "Sigma" meetings and never came home...'],
      shopItemIds: ['hollow_herb_tea', 'hollow_lantern_oil', 'shepherd_cedar_token', 'carpenter_oak_shard'],
    },
    {
      id: 'npc_hollow_pilgrim',
      name: 'Brother Thomas',
      title: 'Wandering Witness of Light',
      role: 'pilgrim',
      facing: 'right',
      x: vx - 8.5,
      z: vz + 3.0,
      baseY: vilY,
      shirtColor: '#8c5a3c',
      accentColor: '#ffe066',
      greeting: 'Peace to you, traveler. Do not be fooled by Hollowvale’s false sermons.',
      lines: [
        'The true Master Sigma never tricks, enslaves, or hides in dark cellars — He heals and sets captives free.',
        'When you are ready to break the basement curse, speak to me about recovering the True Sigma Trace Essence!',
      ],
    },
  );
  world.fastTravelPoints.push({
    id: 'hollowvale-hamlet',
    name: 'Hollowvale Hamlet (Lv.7–11 · Cult Village)',
    region: 'Region 1',
    minLevel: 6,
    x: vx,
    y: vilY,
    z: vz + 7,
  });
  world.fastTravelPoints.sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));
}
