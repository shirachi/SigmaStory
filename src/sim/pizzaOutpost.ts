import type { GameMap, MapProp, NpcDef, PizzaLook, PropKind, ZoneInfo } from './types';

/**
 * The Pizza Outpost: the last survivors of the latest hot dog attack, camped on the south-east rim of
 * the Hot Dog Kingdom, a long way from the pizza world. Pizza-themed huts, broken tents, a camp post,
 * an archers' lookout and bandaged pizza-slice folk. It is a settlement, so hot dog monsters neither
 * spawn, enter nor attack inside it (see `inSettlement`), but it stays part of the kingdom's zone.
 *
 * Post-pass in world coordinates, run after buildHotDogKingdom() and before NPC placement.
 * Prop ids are stable (`pizza-*`), and wild trees, rocks and thickets on the footprint are cleared.
 */

export const PIZZA_OUTPOST_ID = 'pizza-outpost';
export const PIZZA_OUTPOST = { x: 127, z: 377, radius: 13 } as const;

const WILD = new Set<PropKind>(['tree', 'tree_pine', 'tree_snow_pine', 'tree_dead', 'bush', 'flower_bed', 'rock', 'boulder_large', 'rock_spire', 'reeds']);

type Folk = Omit<NpcDef, 'baseY' | 'facing' | 'dialogueZone' | 'x' | 'z' | 'pizza' | 'look'> & { dx: number; dz: number; look: PizzaLook; deck?: boolean; facing?: NpcDef['facing'] };

const FOLK: readonly Folk[] = [
  { id: 'hamlet-host-pizza-outpost', name: 'Captain Margherita', title: 'Pizza Outpost Captain', role: 'guard', dx: 2.6, dz: -2.4,
    look: { kind: 'captain', topping: 'pepperoni', bandaged: true }, shirtColor: '#c8452e', accentColor: '#f2c94c',
    greeting: 'Keep your voice low and your blade close. This camp is everything that is left of us.',
    lines: [
      'We came through the far ovens a hundred strong. The hot dogs hit us the night we landed. Forty of us made it to this rim.',
      'The pizza world is a long way off and the road home runs straight through their kingdom. So we hold here, and we heal, and we wait.',
      'Every one of my people has a scorch mark or a bite out of the crust. Not one of them has given up.',
    ] },
  { id: 'pizza_medic', name: 'Medic Calzonia', title: 'Field Medic', role: 'alchemist', dx: -4.4, dz: 4.2,
    look: { kind: 'medic', topping: 'mushroom' }, shirtColor: '#f4f1e8', accentColor: '#c8452e',
    greeting: 'Sit, sit. If you are bleeding sauce, I have bandages. If you are not, I have more patients.',
    lines: [
      'Burns from mustard, punctures from lances, scorch from dragon breath. I have patched every kind of hurt a hot dog can deal.',
      'A Grand Potion before the meadows and another after. Doctor’s orders.',
    ],
    shopItemIds: ['hp_pot_l', 'mp_pot_l', 'power_elixir'] },
  { id: 'pizza_archer_pepperonia', name: 'Archer Pepperonia', title: 'Lookout Archer', role: 'scout', dx: 6.4, dz: -9.4, deck: true,
    look: { kind: 'archer', topping: 'pepperoni' }, shirtColor: '#4f7a3a', accentColor: '#f2c94c',
    greeting: 'Eyes north. Always north. That is where the barking comes from.',
    lines: [
      'From up here I can see the mustard dust before the dogs. It buys the camp a minute. Sometimes a minute is everything.',
      'I have counted every hot dog that came at this palisade. I stopped saying the number out loud.',
    ] },
  { id: 'pizza_archer_funghi', name: 'Archer Funghi', title: 'Lookout Archer', role: 'scout', dx: 7.6, dz: -8.0, deck: true,
    look: { kind: 'archer', topping: 'mushroom' }, shirtColor: '#3f5f3a', accentColor: '#d8a531',
    greeting: 'Mind the ladder, it is held together with string cheese.',
    lines: [
      'Dragons on the western crags light up the sky some nights. We douse every lantern and pray they keep flying.',
      'My bow was strung for the harvest festival back home. Now it never comes off my back.',
    ] },
  { id: 'pizza_guard_quattro', name: 'Guard Quattro', title: 'Palisade Guard', role: 'guard', dx: -1.5, dz: -11.2,
    look: { kind: 'guard', topping: 'olive', bandaged: true }, shirtColor: '#5c6b7a', accentColor: '#c8452e',
    greeting: 'Halt, who goes— oh. Not a hot dog. Come in, quickly.',
    lines: [
      'The knights come from the Grillfields in the north with lances as long as a bread peel. I took one in the shoulder.',
      'Four toppings, four reasons to stand my post: my mother, my sister, my village and this camp.',
    ] },
  { id: 'pizza_guard_stromboli', name: 'Guard Stromboli', title: 'Palisade Guard', role: 'guard', dx: -11.0, dz: 1.0,
    look: { kind: 'guard', topping: 'pepper' }, shirtColor: '#6b5a46', accentColor: '#f2c94c',
    greeting: 'West gate. Quiet tonight. I do not trust quiet.',
    lines: [
      'Hot Dog Dogs never come straight at you. They zig, they zag, and then they are at the tents.',
      'I used to be a baker. Turns out a shield is just a very heavy pizza peel.',
    ] },
  { id: 'pizza_focaccio', name: 'Old Focaccio', title: 'Survivor', role: 'villager', dx: 3.2, dz: 4.8,
    look: { kind: 'survivor', topping: 'olive', bandaged: true, bitten: true }, shirtColor: '#8e7dbe', accentColor: '#f1e3c8',
    greeting: 'Do not stare at the bite, young one. I gave as good as I got.',
    lines: [
      'They took a bite out of my crust and burned my village’s ovens. I am too old to run and too stubborn to lie down.',
      'When the smoke was thickest, a quiet stranger in a plain cloak carried the little ones out and asked nothing for it. I never saw where he went.',
    ] },
  { id: 'pizza_olive', name: 'Little Olive', title: 'Youngest Survivor', role: 'villager', dx: 5.6, dz: 6.6, scale: 0.78,
    look: { kind: 'survivor', topping: 'olive' }, shirtColor: '#e07a5f', accentColor: '#b8e7a9',
    greeting: 'Are you here to fight the hot dogs? Can I watch? From very far away?',
    lines: [
      'Captain says one day we will go home and the ovens will be warm. I am going to eat the first slice.',
      'Archer Pepperonia lets me hold the arrows. Only the blunt ones.',
    ] },
  { id: 'pizza_anchovy', name: 'Anchovy Pete', title: 'Bandaged Survivor', role: 'villager', dx: -7.2, dz: -3.4,
    look: { kind: 'survivor', topping: 'pepper', bandaged: true }, shirtColor: '#3d5a80', accentColor: '#e0c068',
    greeting: 'Nobody ever wants anchovies. The hot dogs did not want me either. Lucky me.',
    lines: [
      'I was mending the tents when they came. Now the tents need mending more than ever, and so do I.',
      'Seven tents we brought. Seven tents they tore. We sleep under the scraps and call it home.',
    ] },
];

function hash(x: number, z: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function buildPizzaOutpost(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const W = world.width;
  const C = PIZZA_OUTPOST;
  const tileAt = (x: number, z: number) => {
    const tx = Math.floor(x), tz = Math.floor(z);
    return tx >= 0 && tz >= 0 && tx < W && tz < world.depth ? world.tiles[tz * W + tx] : undefined;
  };
  const inCamp = (x: number, z: number, margin = 0) => Math.hypot(x - C.x, z - C.z) < C.radius + margin;

  // 1. Clear the footprint: wild props go, themed region scenery steps outside.
  world.props = world.props.filter(p => !(inCamp(p.x, p.z, 1.5) && (WILD.has(p.kind) || p.id.startsWith('thicket-'))));
  for (const p of world.props) {
    if (!p.id.startsWith('scenery-') || !inCamp(p.x, p.z, 1.5)) continue;
    const a = Math.atan2(p.z - C.z, p.x - C.x);
    for (let r = C.radius + 3; r < C.radius + 12; r++) {
      const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, t = tileAt(x, z);
      if (!t?.walkable || world.props.some(o => o !== p && Math.abs(o.x - x) < 2.2 && Math.abs(o.z - z) < 2.2)) continue;
      Object.assign(p, { x, z, baseY: t.height });
      break;
    }
  }

  // 2. Level the camp with a feathered rim and trample dirt paths through the grass.
  const campY = tileAt(C.x, C.z)?.height ?? 0.12;
  for (let z = Math.floor(C.z - C.radius - 4); z <= C.z + C.radius + 4; z++) for (let x = Math.floor(C.x - C.radius - 4); x <= C.x + C.radius + 4; x++) {
    const t = tileAt(x, z);
    if (!t?.walkable) continue;
    const dx = x + 0.5 - C.x, dz = z + 0.5 - C.z, d = Math.hypot(dx, dz);
    if (d < C.radius) {
      t.height = campY;
      const path = Math.abs(dx) < 1.3 && dz < 0 || Math.abs(dz) < 1.3 && dx < 0 || d < 4.2;
      const wobble = hash(x, z) < 0.18;
      if (path !== wobble) t.surface = 'dirt';
      else if (t.surface === 'bun_turf' || t.surface === 'dirt') t.surface = 'grass';
    } else if (d < C.radius + 4) {
      t.height += (campY - t.height) * (1 - (d - C.radius) / 4);
    }
  }

  const place = (id: string, kind: PropKind, dx: number, dz: number, size: readonly [number, number, number], extra: Partial<MapProp> = {}): void => {
    const x = C.x + dx, z = C.z + dz, t = tileAt(x, z);
    if (!t?.walkable) return;
    world.props.push({ id: `pizza-${id}`, kind, x, z, baseY: t.height, halfWidth: size[0], halfDepth: size[1], height: size[2],
      standable: false, solid: true, ...extra });
  };
  // Three pizza huts: the only buildings of the settlement.
  ([[-8.2, -6.0], [-8.8, 6.2], [-1.6, 9.6]] as const).forEach(([dx, dz], i) =>
    place(`hut-${i}`, 'pizza_hut', dx, dz, [1.3, 1.3, 3.2], { rotationY: Math.atan2(-dx, -dz), settlementId: PIZZA_OUTPOST_ID }));
  // Seven torn tents in a ring around the east and south.
  ([[4.6, -5.6], [9.2, -2.8], [10.0, 2.6], [8.4, 7.4], [3.8, 10.2], [-4.6, -9.4], [0.4, -6.6]] as const).forEach(([dx, dz], i) =>
    place(`tent-${i}`, 'pizza_tent', dx, dz, [1.15, 0.95, 1.7], { rotationY: Math.atan2(-dx, -dz) + (hash(i, 7) - 0.5) * 0.6 }));
  place('camp-post', 'pizza_camp_post', -2.6, -2.6, [0.3, 0.3, 4.2]);
  place('lookout', 'pizza_lookout', 7.0, -8.7, [1.6, 1.6, 3.4], { standable: true });
  place('campfire', 'campfire', 0, 0, [0.65, 0.65, 0.55], { solid: false });
  place('shrine', 'healing_shrine', -4.0, -0.4, [0.48, 0.48, 1.75]);
  place('notice', 'signpost', -2.4, -5.0, [0.3, 0.3, 1.6], {
    solid: false,
    signTitle: 'Pizza Outpost',
    signLines: [
      'Survivors of the far ovens. Friends welcome. Hot dogs are not.',
      'Medic tent by the west huts. Lookout on the north rim: do not distract the archers.',
      'Lost in the attack: one rolling pin, three cousins, all our ovens. Found: each other.',
    ],
  });
  // Supplies (climbable) and a broken palisade with gaps for the gates.
  ([[-5.6, 7.8, 'crate'], [-6.4, 8.6, 'barrel'], [2.0, -8.4, 'crate'], [11.0, -0.2, 'barrel'], [6.6, 3.8, 'crate'], [-9.6, -2.4, 'barrel']] as const)
    .forEach(([dx, dz, kind], i) => place(`supply-${i}`, kind, dx, dz, kind === 'crate' ? [0.42, 0.42, 0.74] : [0.34, 0.34, 0.76], { standable: true }));
  for (let k = 0; k < 18; k++) {
    const a = k * (Math.PI * 2 / 18) + 0.09;
    const dx = Math.cos(a) * (C.radius - 0.4), dz = Math.sin(a) * (C.radius - 0.4);
    // Gates face north (the lookout road), west and south-west; several posts were knocked flat in the attack.
    const gate = Math.abs(Math.atan2(dz, dx) + Math.PI / 2) < 0.3 || Math.abs(Math.abs(Math.atan2(dz, dx)) - Math.PI) < 0.3;
    if (gate || hash(k, 3) < 0.28) continue;
    const alongX = Math.abs(Math.sin(a)) > Math.abs(Math.cos(a));
    place(`palisade-${k}`, alongX ? 'fence_h' : 'fence_v', dx, dz, alongX ? [1.0, 0.18, 0.9] : [0.18, 1.0, 0.9], { standable: true });
  }
  place('banner-n', 'banner_pole', 1.8, -12.0, [0.25, 0.25, 3.1]);
  place('banner-w', 'banner_pole', -12.0, -1.8, [0.25, 0.25, 3.1]);

  world.settlements.push({ id: PIZZA_OUTPOST_ID, x: C.x, z: C.z, radius: C.radius + 3, household: 'human' });

  // 3. The survivors. Archers stand on the lookout deck.
  const lookout = world.props.find(p => p.id === 'pizza-lookout');
  for (const { dx, dz, look, deck, facing, ...def } of FOLK) {
    const x = C.x + dx, z = C.z + dz;
    const baseY = deck && lookout ? lookout.baseY + lookout.height : tileAt(x, z)?.height ?? campY;
    world.npcs.push({ ...def, pizza: look, facing: facing ?? 'front', x, z, baseY, dialogueZone: zoneAt(x, z).id });
  }
}
