import type { GameMap, MapProp, MapTile, NpcDef, PropKind, SurfaceType, ZoneInfo } from './types';

/**
 * World dressing pass: forest groves, rocky plateaus with cliff sides, abandoned hamlets and
 * the people who drift between towns. Runs in the legacy 854-wide build space, before padWest().
 *
 * Every site is chosen by a seeded search that keeps clear of roads, water, settlements,
 * waystones, NPCs and existing props, so routes, towns and landmarks are untouched.
 * The Xenon Expanse, the sky islands, the boss arenas and the towns are never dressed.
 */

type Style = { tree: readonly PropKind[]; groves: number; plateaus: number; rim: SurfaceType };
const STYLES: Record<string, Style> = {
  'east-wilds': { tree: ['tree', 'tree', 'bush', 'tree_pine'], groves: 3, plateaus: 2, rim: 'mountain_rock' },
  'whispering-woods': { tree: ['tree_pine', 'tree', 'tree_pine', 'tree_dead'], groves: 3, plateaus: 1, rim: 'mountain_rock' },
  'frostpeak-mountains': { tree: ['tree_snow_pine', 'tree_snow_pine', 'tree_pine'], groves: 3, plateaus: 2, rim: 'snow_hill' },
  'glacier-ridge': { tree: ['tree_snow_pine', 'tree_snow_pine', 'tree_dead'], groves: 2, plateaus: 2, rim: 'snow_hill' },
  'obsidian-cinderlands': { tree: ['tree_dead', 'tree_dead', 'rock'], groves: 2, plateaus: 2, rim: 'obsidian' },
  'kingfisher-grove': { tree: ['tree', 'plum_tree', 'tree', 'bush'], groves: 2, plateaus: 1, rim: 'mountain_rock' },
  'reed-ferry': { tree: ['tree', 'bush', 'tree'], groves: 1, plateaus: 0, rim: 'mountain_rock' },
  'cloudstep-tea': { tree: ['plum_tree', 'tree', 'tea_bush'], groves: 1, plateaus: 1, rim: 'mountain_rock' },
  'vermilion-kilns': { tree: ['tree_dead', 'tree', 'plum_tree'], groves: 1, plateaus: 1, rim: 'mountain_rock' },
  'nine-bells': { tree: ['tree_pine', 'plum_tree', 'tree'], groves: 1, plateaus: 1, rim: 'mountain_rock' },
  'training-meadow': { tree: ['tree', 'bush', 'tree'], groves: 1, plateaus: 0, rim: 'mountain_rock' },
};

const ABANDONED: ReadonlyArray<{ zone: string; id: string; name: string; lines: readonly string[] }> = [
  { zone: 'east-wilds', id: 'thistlewick', name: 'Thistlewick', lines: ['Thistlewick: est. by the hedge-cutters guild.', 'The goblins took the orchard. We took the road.'] },
  { zone: 'glacier-ridge', id: 'rimehollow', name: 'Old Rimehollow', lines: ['Old Rimehollow. Mind the roofs, they sag with snow.', 'The miners left when the seam ran dry.'] },
  { zone: 'obsidian-cinderlands', id: 'cinderreach', name: 'Cinderreach Ruins', lines: ['Cinderreach. The ash came down for nine days.', 'If you are reading this, the cellar door still opens.'] },
];

const EXCLUDED_SURFACES = new Set<SurfaceType>(['cobble', 'cobble_mosaic', 'dirt', 'wood_bridge', 'wood_deck', 'water', 'lava', 'stone_ruin', 'town_plaza',
  'cloud_step', 'stone_ledge', 'brine_vent', 'star_inlay', 'sky_void']);

const NATURAL = new Set<PropKind>(['tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'plum_tree', 'bush', 'flower_bed', 'rock', 'boulder_large', 'rock_spire',
  'regional_scenery', 'reeds', 'bamboo', 'tea_bush', 'ice_crystal', 'obsidian_crystal', 'hay_bale', 'magma_vent']);

const BUILDING_LIKE = new Set<PropKind>(['house', 'town_inn', 'town_smithy', 'town_hall', 'town_apothecary', 'town_library', 'town_tower', 'ruined_house', 'ruined_castle', 'ruined_hut', 'xenon_home', 'xenon_castle']);

function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function dressWorld(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const W = world.width;
  const tileAt = (x: number, z: number): MapTile | undefined =>
    x >= 0 && z >= 0 && x < W && z < world.depth ? world.tiles[Math.floor(z) * W + Math.floor(x)] : undefined;
  const props = world.props;
  let counter = 0;
  const place = (kind: PropKind, x: number, z: number, hw: number, hd: number, h: number, extra: Partial<MapProp> = {}): MapProp | undefined => {
    const tile = tileAt(x, z);
    if (!tile?.walkable) return undefined;
    const prop: MapProp = { id: `dress-${kind}-${counter++}`, kind, x, z, baseY: tile.height, halfWidth: hw, halfDepth: hd, height: h, standable: false, solid: true, ...extra };
    props.push(prop);
    return prop;
  };
  const clearOfProps = (x: number, z: number, gap: number) =>
    !props.some(p => Math.abs(p.x - x) < p.halfWidth + gap && Math.abs(p.z - z) < p.halfDepth + gap);

  /** True when a disc of `radius` is open, level wilderness in `zone` with nothing important nearby. */
  const siteOpen = (cx: number, cz: number, radius: number, zone: string, flatness: number): boolean => {
    const center = tileAt(cx, cz);
    if (!center?.walkable || zoneAt(cx, cz).id !== zone) return false;
    if (world.settlements.some(s => Math.hypot(s.x - cx, s.z - cz) < s.radius + radius + 6)) return false;
    if (world.fastTravelPoints.some(p => Math.hypot(p.x - cx, p.z - cz) < radius + 12)) return false;
    if (world.npcs.some(n => Math.hypot(n.x - cx, n.z - cz) < radius + 8)) return false;
    if (world.ponds.some(p => Math.hypot(p.cx - cx, p.cz - cz) < Math.max(p.rx, p.rz) + radius + 4)) return false;
    if (props.some(p => BUILDING_LIKE.has(p.kind) && Math.hypot(p.x - cx, p.z - cz) < radius + 10)) return false;
    for (let z = Math.floor(cz - radius - 3); z <= cz + radius + 3; z++) for (let x = Math.floor(cx - radius - 3); x <= cx + radius + 3; x++) {
      if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > radius + 3) continue;
      const t = tileAt(x, z);
      if (!t || !t.walkable || EXCLUDED_SURFACES.has(t.surface) || Math.abs(t.height - center.height) > flatness) return false;
      if (zoneAt(x + 0.5, z + 0.5).id !== zone) return false;
    }
    return true;
  };

  /** Seeded candidate sites across a zone, best (emptiest) first. */
  const findSites = (zone: string, radius: number, count: number, flatness: number, seed: number, maxProps: number): Array<{ x: number; z: number }> => {
    const found: Array<{ x: number; z: number; score: number }> = [];
    for (let k = 0; k < 9000 && found.length < count * 3; k++) {
      const x = Math.floor(hash(k, seed, 11) * W) + 0.5, z = Math.floor(hash(seed, k, 23) * world.depth) + 0.5;
      if (found.some(f => Math.hypot(f.x - x, f.z - z) < radius * 2 + 14)) continue;
      if (!siteOpen(x, z, radius, zone, flatness)) continue;
      const nearby = props.filter(p => Math.abs(p.x - x) < radius + 3 && Math.abs(p.z - z) < radius + 3);
      if (nearby.some(p => !NATURAL.has(p.kind)) || nearby.length > maxProps) continue;
      found.push({ x, z, score: nearby.length });
    }
    return found.sort((a, b) => a.score - b.score).slice(0, count);
  };

  /** Removes trees, rocks and scenery (never buildings, chests or signs) from a disc. */
  const clearNatural = (cx: number, cz: number, r: number) => {
    for (let i = props.length - 1; i >= 0; i--) {
      if (NATURAL.has(props[i].kind) && Math.hypot(props[i].x - cx, props[i].z - cz) < r) props.splice(i, 1);
    }
  };
  const used: Array<{ x: number; z: number; r: number }> = [];
  const free = (x: number, z: number, r: number) => !used.some(u => Math.hypot(u.x - x, u.z - z) < u.r + r + 6);

  // 1. Rocky plateaus: a raised table of land with cliff sides on most of its edge and one ramp.
  let plateauSeed = 1;
  for (const [zone, style] of Object.entries(STYLES)) {
    if (!style.plateaus) continue;
    for (const site of findSites(zone, 12, style.plateaus, 0.3, 100 + plateauSeed++, 40)) {
      if (!free(site.x, site.z, 12)) continue;
      used.push({ x: site.x, z: site.z, r: 12 });
      clearNatural(site.x, site.z, 13);
      const radius = 5 + hash(site.x, site.z, 3) * 2;
      const rise = 1.1 + hash(site.z, site.x, 5) * 0.4;
      // The ramp runs outward from the plateau edge at a walkable 0.2 per tile, so the top is flat.
      const ramp = rise / 0.2;
      const gap = hash(site.x, 7, site.z) * Math.PI * 2;
      const base = tileAt(site.x, site.z)!.height;
      const reach = radius * 1.12 + ramp + 1;
      for (let z = Math.floor(site.z - reach); z <= site.z + reach; z++) for (let x = Math.floor(site.x - reach); x <= site.x + reach; x++) {
        const t = tileAt(x, z);
        if (!t?.walkable || EXCLUDED_SURFACES.has(t.surface)) continue;
        const dx = x + 0.5 - site.x, dz = z + 0.5 - site.z;
        const a = Math.atan2(dz, dx);
        const r = Math.hypot(dx, dz);
        let da = a - gap;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        const inRamp = Math.abs(da) < 0.42;
        // Inside the ramp sector the edge is round, so the ramp meets the top without a lip.
        const edge = inRamp ? radius * 0.82 : radius * (0.82 + 0.3 * hash(Math.round(Math.cos(a) * 6), Math.round(Math.sin(a) * 6), Math.floor(site.x)));
        const lift = r <= edge ? rise : inRamp ? rise * Math.max(0, 1 - (r - edge) / ramp) : 0;
        if (lift <= 0) continue;
        t.height = Math.max(t.height, Math.round((base + lift) * 100) / 100);
        if (r > edge - 1.4 && r <= edge && !inRamp) t.surface = style.rim;
      }
      // Climbable rocks on top and a weathered marker stone.
      for (let k = 0; k < 4; k++) {
        const a = hash(k, site.x, 9) * Math.PI * 2, r = 1.5 + hash(site.z, k, 4) * (radius - 3);
        const x = site.x + Math.cos(a) * r, z = site.z + Math.sin(a) * r;
        if (!clearOfProps(x, z, 0.8)) continue;
        const big = k === 0;
        place(big ? 'rock_spire' : 'rock', x, z, big ? 1.05 : 0.44, big ? 1.0 : 0.42, big ? 2.1 : 0.68, { standable: true, rotationY: a });
      }
    }
  }

  // 2. Abandoned hamlets with a squatter by the fire.
  for (const [i, ruin] of ABANDONED.entries()) {
    const [site] = findSites(ruin.zone, 11, 3, 1.1, 500 + i, 80).filter(s => free(s.x, s.z, 12));
    if (!site) continue;
    used.push({ x: site.x, z: site.z, r: 13 });
    const y = tileAt(site.x, site.z)!.height;
    for (let z = Math.floor(site.z - 13); z <= site.z + 13; z++) for (let x = Math.floor(site.x - 13); x <= site.x + 13; x++) {
      const t = tileAt(x, z);
      const d = Math.hypot(x + 0.5 - site.x, z + 0.5 - site.z);
      if (!t || d > 13) continue;
      if (d < 10) t.height = y; else t.height += (y - t.height) * (13 - d) / 3;
      if (d < 3.5 || (d < 10 && hash(x, z, i) > 0.72)) t.surface = d < 3.5 ? 'stone_ruin' : 'dirt';
    }
    clearNatural(site.x, site.z, 14);
    for (let k = 0; k < 5; k++) {
      const a = k * (Math.PI * 2 / 5) + hash(i, k, 3) * 0.4;
      const hut = k === 4;
      place(hut ? 'ruined_hut' : 'ruined_house', site.x + Math.cos(a) * 8, site.z + Math.sin(a) * 8, hut ? 1.4 : 1.65, hut ? 1.2 : 1.3, hut ? 2.0 : 2.3,
        { id: `abandoned-${ruin.id}-${k}`, rotationY: Math.atan2(-Math.cos(a), -Math.sin(a)) });
      place('tree_dead', site.x + Math.cos(a + 0.62) * 11, site.z + Math.sin(a + 0.62) * 11, 0.38, 0.38, 2.6, { rotationY: a });
    }
    place('broken_fountain', site.x, site.z, 0.95, 0.95, 1.25, { standable: true });
    place('signpost', site.x + 3.5, site.z + 3.2, 0.3, 0.3, 1.6, { solid: false, signTitle: ruin.name, signLines: [...ruin.lines] });
    place('campfire', site.x - 3, site.z + 2.5, 0.65, 0.65, 0.55, { solid: false });
    place('crate', site.x - 4.6, site.z + 3.8, 0.42, 0.42, 0.74, { standable: true });
    // Beside the fire and the fountain, well inside the ring of houses so no door interaction shadows the squatter's quests.
    world.npcs.push(drifter(`npc_drifter_${ruin.id}`, site.x - 2.0, site.z + 0.9, y, i));
  }

  // 3. Forest groves: dense, natural clusters with bushes at the fringe.
  let groveSeed = 1;
  for (const [zone, style] of Object.entries(STYLES)) {
    for (const site of findSites(zone, 8, style.groves, 0.8, 900 + groveSeed++, 14)) {
      if (!free(site.x, site.z, 8)) continue;
      used.push({ x: site.x, z: site.z, r: 8 });
      let placed = 0;
      for (let k = 0; k < 140 && placed < 26; k++) {
        const a = hash(k, site.x, 31) * Math.PI * 2, r = Math.sqrt(hash(site.z, k, 37)) * 9;
        const x = Math.floor(site.x + Math.cos(a) * r) + 0.5, z = Math.floor(site.z + Math.sin(a) * r) + 0.5;
        const t = tileAt(x, z);
        if (!t?.walkable || EXCLUDED_SURFACES.has(t.surface) || zoneAt(x, z).id !== zone || !clearOfProps(x, z, 0.75)) continue;
        const fringe = r > 7;
        const kind: PropKind = fringe ? 'bush' : style.tree[Math.floor(hash(x, z, 41) * style.tree.length)];
        const small = kind === 'bush' || kind === 'tea_bush' || kind === 'rock';
        place(kind, x, z, small ? 0.3 : 0.42, small ? 0.28 : 0.42, small ? 0.55 : kind === 'tree_pine' || kind === 'tree_snow_pine' ? 3.3 : 3.0,
          { solid: !small || kind === 'rock', standable: kind === 'rock', rotationY: hash(z, x, 43) * Math.PI * 2 });
        placed++;
      }
    }
  }

  // 4. Drifters on the roads near the towns.
  const towns = [...world.settlements].sort((a, b) => a.id.localeCompare(b.id));
  let drifters = 0;
  for (const [i, town] of towns.entries()) {
    if (i % 3 !== 0 || drifters >= 5) continue;
    for (let k = 0; k < 24; k++) {
      const a = hash(i, k, 61) * Math.PI * 2, r = town.radius + 2 + hash(k, i, 67) * 4;
      const x = town.x + Math.cos(a) * r, z = town.z + Math.sin(a) * r;
      const t = tileAt(x, z);
      if (!t?.walkable || EXCLUDED_SURFACES.has(t.surface) && t.surface !== 'dirt' || !clearOfProps(x, z, 1.2)) continue;
      world.npcs.push(drifter(`npc_drifter_${town.id}`, x, z, t.height, ABANDONED.length + drifters++));
      break;
    }
  }
}

const DRIFTERS: ReadonlyArray<{ name: string; title: string; greeting: string; lines: readonly string[] }> = [
  { name: 'Patchwork Pell', title: 'Wandering Tinker', greeting: 'Mind the fire, friend. It is the only warm thing left in this place.', lines: ['I mend pots for bread. Lately nobody has pots.', 'Folk left this hamlet a dozen winters back. I never had anywhere better to be.'] },
  { name: 'Grey Maud', title: 'Homeless Herbalist', greeting: 'Sit, sit. I have tea, if you do not mind the taste of snowmelt.', lines: ['The old miners left their kettles. I left my pride. We get along.', 'Someone leaves a loaf by my door every week. I have never seen who.'] },
  { name: 'Ashen Tobin', title: 'Displaced Kilnhand', greeting: 'The ash took our homes, not our manners. Welcome to what is left of Cinderreach.', lines: ['I fired pots here for twenty years. Now I just keep the hearth lit.', 'Travellers like you remind me the road still goes somewhere.'] },
  { name: 'Old Wren', title: 'Roadside Drifter', greeting: 'Spare a copper? No? A kind word works just as well.', lines: ['I sleep under the stars. They have never once asked me for rent.', 'The town folk mean well. They just walk faster than I do.'] },
  { name: 'Barley Jo', title: 'Out-of-Work Ferryhand', greeting: 'Lost my boat in a storm. Kept my stories, though.', lines: ['Ask me anything about the river. I am cheaper than a map.', 'One day I will build a new boat. Today I will build a nap.'] },
  { name: 'Lantern Sal', title: 'Homeless Lamplighter', greeting: 'I light the road lamps for whoever still pays. Mostly nobody.', lines: ['A lit lamp on a dark road is worth more than a coin.', 'I once saw a stranger share his last meal with a beggar. I think about it often.'] },
  { name: 'Quiet Ned', title: 'Wandering Veteran', greeting: 'Old soldier. No war left to fight. Just walking now.', lines: ['The monsters out here are honest, at least. They tell you they want to eat you.', 'If you are heading out, take the long road. It is kinder.'] },
  { name: 'Hob the Collector', title: 'Junk Peddler', greeting: 'Buttons, bolts, a boot with no partner. Everything has value to somebody.', lines: ['I trade with goblins. They have terrible taste and excellent prices.', 'Do not tell anyone, but I sleep in the hay behind the inn.'] },
];

function drifter(id: string, x: number, z: number, baseY: number, index: number): NpcDef {
  const d = DRIFTERS[index % DRIFTERS.length];
  return {
    id, name: d.name, title: d.title, role: 'villager', facing: index % 2 ? 'left' : 'right', x, z, baseY,
    shirtColor: ['#6b5a46', '#5a5148', '#4f4a3f', '#665445'][index % 4], accentColor: ['#8a7a63', '#9c8b6f', '#7d6f5b'][index % 3],
    greeting: d.greeting, lines: [...d.lines],
  };
}
