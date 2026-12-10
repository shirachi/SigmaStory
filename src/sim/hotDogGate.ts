import { TOWN_QUEST_LINES } from '../data/townQuests';
import type { GameMap, MapProp, NpcDef, PlayerState, ZoneInfo } from './types';

/**
 * The Hot Dog Kingdom's causeway gate: two giant hot dog guards, Natty the Baddy and Zaymoney Dawg,
 * cross their swords over the mustard causeway where it leaves the Frostpeak / Glacier Ridge shore.
 * Nobody crosses westward until the Zephira Homeward town line (the Xenon Expanse story) is finished.
 *
 * World coordinates (after padWest). The causeway is 7 tiles wide (z 197..203) with sky void on both
 * sides for every x <= 184, so a barrier there cannot be walked around. The barrier is one-way: it is
 * solid only while the gate is shut and the hero stands east of it, so nobody can be stranded inside.
 */

const ZEPHIRA_LINE = TOWN_QUEST_LINES['zephira-colony'];
/** The last Zephira Homeward quest ("Home Is Here"). */
export const HOT_DOG_GATE_QUEST_ID = ZEPHIRA_LINE[ZEPHIRA_LINE.length - 1];

export const HOT_DOG_GATE = {
  /** Barrier centre line; the kingdom lies west (smaller x). */
  x: 182.4,
  z: 200.5,
  halfWidth: 1.0,
  halfDepth: 3.7,
  /** Guards stand just east of the barrier on the causeway's edge rows. */
  guardX: 183.9,
  guardZ: [197.6, 203.4] as const,
} as const;

export const HOT_DOG_GATE_BARRIER_ID = 'hotdog-gate-barrier';
export const HOT_DOG_GATE_ALERT = 'Halt! Finish what you started in the Xenon Expanse.';
/** Waystones behind the gate: refused while it is shut, so travel can never skip it. */
export const HOT_DOG_GATED_WAYSTONES: ReadonlySet<string> = new Set(['hot-dog-kingdom', 'frankfurt-city']);

export function isHotDogGateOpen(player: Readonly<PlayerState>): boolean {
  return player.quests.some(q => q.questId === HOT_DOG_GATE_QUEST_ID && q.status === 'completed');
}

/** One-way collision: solid only for a hero who has not earned passage and is still east of the barrier. */
export function syncHotDogGate(barrier: MapProp | null | undefined, player: Readonly<PlayerState>): void {
  if (barrier) barrier.solid = !isHotDogGateOpen(player) && player.x > barrier.x;
}

export function addHotDogGate(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const W = world.width;
  const tileAt = (x: number, z: number) => world.tiles[Math.floor(z) * W + Math.floor(x)];
  const g = HOT_DOG_GATE;
  const y = tileAt(g.guardX, g.z)?.height ?? 0;
  world.props.push({
    id: HOT_DOG_GATE_BARRIER_ID, kind: 'hotdog_gate_barrier', x: g.x, z: g.z, baseY: y,
    halfWidth: g.halfWidth, halfDepth: g.halfDepth, height: 40, standable: false, solid: true,
  });
  // North guard faces +z (south) toward his partner; the south guard faces -z.
  g.guardZ.forEach((z, i) => world.props.push({
    id: `hotdog-gate-guard-${i}`, kind: 'hotdog_gate_guard', x: g.guardX, z, baseY: tileAt(g.guardX, z)?.height ?? y,
    halfWidth: 0.6, halfDepth: 0.6, height: 4.7, rotationY: i === 0 ? 0 : Math.PI, standable: false, solid: false,
  }));
  world.props.push({
    id: 'hotdog-gate-notice', kind: 'signpost', x: 188.6, z: 205.6, baseY: tileAt(188.6, 205.6)?.height ?? y,
    halfWidth: 0.3, halfDepth: 0.3, height: 1.6, standable: false, solid: false,
    signTitle: 'Mustard Causeway Checkpoint',
    signLines: [
      'By order of the Causeway Wardens: none shall cross into the Hot Dog Kingdom (Lv.85+) unproven.',
      'Proof required: see the Zephira Colony’s beacon through to its final answer, in the Xenon Expanse.',
      'Complaints may be shouted at Natty the Baddy. Zaymoney Dawg does not take complaints.',
    ],
  });
  const guard = (def: Omit<NpcDef, 'baseY' | 'role' | 'facing' | 'figure' | 'plateHeight' | 'dialogueZone'>): void => {
    world.npcs.push({ ...def, role: 'guard', facing: 'front', figure: true, plateHeight: 5.6, dialogueZone: zoneAt(def.x, def.z).id,
      baseY: tileAt(def.x, def.z)?.height ?? y });
  };
  guard({ id: 'hotdog_gate_natty', name: 'Natty the Baddy', title: 'Causeway Warden', x: g.guardX, z: g.guardZ[0],
    shirtColor: '#b8502f', accentColor: '#f2d02c',
    greeting: 'Hold it right there, little bun. Natty the Baddy decides who crosses this causeway.',
    lines: [
      'The Kingdom past this sword is no place for anyone still learning. We wait for heroes who finish what they start.',
      'Zephira’s beacon out in the Xenon Expanse. Did you see that story through to the end? Then Natty steps aside, and not before.',
      'They call me the Baddy because I have never once let a tourist through. It is a compliment. Mostly.',
    ] });
  guard({ id: 'hotdog_gate_zaymoney', name: 'Zaymoney Dawg', title: 'Causeway Warden', x: g.guardX, z: g.guardZ[1],
    shirtColor: '#c4803c', accentColor: '#d8332a',
    greeting: 'Zaymoney Dawg. Sword up, bun warm, eyes on the road.',
    lines: [
      'The King’s grill smoke turned half the knights in there. We stand out here so nobody else wanders in unready.',
      'Finish the colony’s business in the Xenon Expanse. When High Envoy Lyrix sends her answer home, the swords come up.',
      'Natty does the talking. I do the standing. We have a very fair arrangement.',
    ] });
}
