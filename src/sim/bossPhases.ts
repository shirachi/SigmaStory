// Data-driven boss phase system.
//
// Every boss runs four phases: an opening, a mechanic shift at 70% HP, an ENRAGE at 50% and a
// final desperation enrage at 30%. Crossing a threshold (only via damageMob, so tests and
// healing pillars that set HP directly never trigger a roar) starts a ~1s invulnerable roar,
// emits a `boss_phase` SimEvent (HUD banner + camera shake) and applies the phase's speed,
// cooldown and damage multipliers. Each phase then cycles through its signature mechanics,
// built only from the existing hazard telegraphs, mob projectiles and summoned adds.
//
// REGISTERING A NEW BOSS (e.g. the Hot Dog Kingdom elite `frank_king`, a crowned hot dog king
// with a mustard scepter) takes two rows and no new code:
//   1. BOSS_REGION_MOBS:  frank_king: ['<regular hot dog kingdom mob kinds>'],
//      -> its maxHp becomes 7 × the toughest of those monsters automatically.
//   2. BOSS_ENCOUNTERS:   frank_king: fourPhases([
//        { name: 'Royal Relish', banner: 'The King raises his scepter.', mechanics: [] },
//        { name: 'Mustard Scepter', banner: 'Mustard rains down!',
//          mechanics: [{ type: 'strikes', shots: 4, interval: 0.45, radius: 1.7, delay: 0.95, lead: 0.2, color: 0xffd23f }] },
//        { name: 'Condiment Fury', banner: 'ENRAGED!',
//          mechanics: [{ type: 'eruption_rings', waves: 3, perRing: 8, spacing: 2.5, radius: 1.3, color: 0xff9f1c }] },
//        { name: 'Last Bun Standing', banner: 'DESPERATION!',
//          onEnter: [{ type: 'summon', kind: '<a hot dog kingdom mob kind>', count: 2 }],
//          mechanics: [{ type: 'bellfall', bells: 5, color: 0xffd23f }] },
//      ]),
// Bosses without a BOSS_ENCOUNTERS entry still get DEFAULT_ENCOUNTER, and bosses without a
// BOSS_REGION_MOBS row keep their authored maxHp, so a merge never crashes the game.
//
// This module must not import mobs.ts or player.ts (mobs.ts imports it at load time). The
// add factory is injected by mobs.ts through setBossAddFactory().

import { isPositionBlocked, sampleSupportHeight } from './map';
import type { GameMap, HazardTelegraph, MobKind, MobState, PlayerState, ProjectileState, RoamBounds, SimEvent } from './types';

type ProjectileStyle = ProjectileState['style'];

/** Boss max HP = BOSS_HP_MULTIPLIER × the toughest regular monster of its region. */
export const BOSS_HP_MULTIPLIER = 7;

/** Boss kind → the regular (non-boss, non-pillar) monsters that spawn in its region. */
export const BOSS_REGION_MOBS: Partial<Record<MobKind, readonly MobKind[]>> = {
  ignis_rex: ['magma_golem', 'crag_hopper'],
  cloud_colossus: ['cloud_zombie', 'cloud_slime'],
  pearl_regent: ['tide_crab', 'reef_lancer', 'brine_seer'],
  last_astronomer: ['dial_wisp', 'brass_knight', 'eclipse_moth'],
  kilnmaster: ['cinder_gecko'],
  bell_keeper: ['bell_crane'],
  xenon_octopus: ['plasma_fiend', 'space_reindeer', 'clown_astronaut'],
  frank_king: ['hotdog_dog', 'hotdog_knight', 'hotdog_dragon'],
  rimebound_yaroslav: ['snow_slime', 'snow_goblin', 'frost_wolf'],
};

export type BossMechanic =
  /** Concentric rings of eruptions expanding out from the boss. */
  | { type: 'eruption_rings'; waves: number; perRing: number; spacing: number; radius: number; color: number }
  /** Telegraphed strikes that track the player's position (lightning, meteors). */
  | { type: 'strikes'; shots: number; interval: number; radius: number; delay: number; lead: number; color: number }
  /** Boss roots itself, pulls the player in and spirals projectiles outward. */
  | { type: 'eye'; duration: number; pull: number; arms: number; style: ProjectileStyle; color: number }
  /** Summons adds (only tops up to `count` living adds of that kind). */
  | { type: 'summon'; kind: MobKind; count: number; name?: string; statsFrom?: MobKind }
  /** Summons adds and takes `reduction` less damage until they all die. */
  | { type: 'shell'; kind: MobKind; count: number; reduction: number; name?: string }
  /** Rows of wave hazards sweeping across the arena with one safe lane. */
  | { type: 'tidal_waves'; rows: number; color: number }
  /** Whirlpools that drag the player toward their centres before bursting. */
  | { type: 'whirlpools'; count: number; radius: number; pull: number; color: number }
  /** Laser lines between star points, all crossing the player's position. */
  | { type: 'constellation'; lines: number; color: number }
  /** Chills the player and sweeps rotating clock hands around the boss. */
  | { type: 'time_stop'; hands: number; chill: number; color: number }
  /** A charged, huge AoE around the boss the player must leave. */
  | { type: 'supernova'; charge: number; radius: number; color: number }
  /** A core strike plus fire annuli around the player and the boss. */
  | { type: 'fire_rings'; rings: number; color: number }
  /** The arena edge burns, closing a little further inward on every cast. */
  | { type: 'edge_burn'; color: number; message?: string }
  /** Expanding shockwave rings timed like bell tolls. */
  | { type: 'tolls'; count: number; interval: number; alternate: boolean; color: number }
  /** Large telegraphs where bells crash down around the player. */
  | { type: 'bellfall'; bells: number; color: number }
  /** Ink clouds: anyone caught is poisoned and slowed. */
  | { type: 'ink'; clouds: number; color: number }
  /** Tentacle slam lines fanning out from the boss toward the player. */
  | { type: 'tentacles'; lines: number; color: number }
  /** A beam that lifts the player and drags them under the boss. */
  | { type: 'abduction'; delay: number; color: number };

export interface BossPhaseDef {
  /** HP fraction at or below which this phase begins (opening = 1). */
  at: number;
  name: string;
  banner: string;
  enraged: boolean;
  /** Movement speed multiplier. */
  speed: number;
  /** Cooldown duration multiplier (< 1 = attacks come faster). */
  cooldown: number;
  /** Damage multiplier applied to the boss's base min/max damage. */
  damage: number;
  /** Seconds between signature mechanic casts (scaled by `cooldown`). */
  interval: number;
  /** Cast once when the roar ends. */
  onEnter: readonly BossMechanic[];
  /** Cycled in order, one per interval. */
  mechanics: readonly BossMechanic[];
}

export interface BossEncounter {
  phases: readonly BossPhaseDef[];
}

interface PhaseAuthoring {
  name: string;
  banner: string;
  interval?: number;
  onEnter?: readonly BossMechanic[];
  mechanics: readonly BossMechanic[];
}

/** Standard thresholds and stat curve shared by every boss. */
const PHASE_CURVE = [
  { at: 1, enraged: false, speed: 1, cooldown: 1, damage: 1, interval: 9 },
  { at: 0.7, enraged: false, speed: 1.06, cooldown: 0.9, damage: 1.08, interval: 7.5 },
  { at: 0.5, enraged: true, speed: 1.2, cooldown: 0.75, damage: 1.18, interval: 6.5 },
  { at: 0.3, enraged: true, speed: 1.32, cooldown: 0.62, damage: 1.3, interval: 5.5 },
] as const;

export function fourPhases(phases: readonly [PhaseAuthoring, PhaseAuthoring, PhaseAuthoring, PhaseAuthoring]): BossEncounter {
  return {
    phases: phases.map((p, i) => ({
      ...PHASE_CURVE[i],
      name: p.name,
      banner: p.banner,
      interval: p.interval ?? PHASE_CURVE[i].interval,
      onEnter: p.onEnter ?? [],
      mechanics: p.mechanics,
    })),
  };
}

const FIRE = 0xff4500;
const MAGMA = 0xff7b00;
const STORM = 0xa594ff;
const BOLT = 0xfff3b0;
const SEA = 0x54efd8;
const PEARL = 0xffb7ab;
const BRASS = 0xffc86d;
const ECLIPSE = 0xc59aff;
const KILN = 0xf19d67;
const JADE = 0x8ac2ac;
const BELL = 0xdec078;
const PLASMA = 0xff3df2;
const CYAN = 0x3ef7ff;
const INK = 0x3a1d5c;
const MUSTARD = 0xffd23f;
const KETCHUP = 0xe63946;
const GRILL = 0xff6b1a;
const RIME = 0x9be7ff;
const FROST = 0xd8f6ff;

export const BOSS_ENCOUNTERS: Partial<Record<MobKind, BossEncounter>> = {
  ignis_rex: fourPhases([
    { name: 'Inferno Overlord', banner: 'The caldera stirs.', mechanics: [] },
    { name: 'Scorched Earth', banner: 'The ground erupts beneath you!',
      mechanics: [{ type: 'strikes', shots: 3, interval: 0.55, radius: 1.8, delay: 1.0, lead: 0.3, color: FIRE }] },
    { name: 'Molten Fury', banner: 'ENRAGED! Lava erupts in rings!',
      mechanics: [{ type: 'eruption_rings', waves: 3, perRing: 8, spacing: 2.6, radius: 1.35, color: MAGMA }] },
    { name: 'Meteor Rain', banner: 'DESPERATION! Meteors hunt you down!',
      onEnter: [{ type: 'summon', kind: 'magma_golem', count: 2 }],
      mechanics: [
        { type: 'strikes', shots: 6, interval: 0.38, radius: 2.0, delay: 1.1, lead: 0.4, color: FIRE },
        { type: 'eruption_rings', waves: 3, perRing: 8, spacing: 2.6, radius: 1.35, color: MAGMA },
      ] },
  ]),
  cloud_colossus: fourPhases([
    { name: 'Storm Front', banner: 'Thunderheads gather.', mechanics: [] },
    { name: 'Lightning Call', banner: 'Lightning strikes where you stand!',
      mechanics: [{ type: 'strikes', shots: 5, interval: 0.42, radius: 1.5, delay: 0.85, lead: 0, color: BOLT }] },
    { name: 'Eye of the Tempest', banner: 'ENRAGED! The storm pulls you in!',
      mechanics: [
        { type: 'eye', duration: 3.6, pull: 2.3, arms: 3, style: 'storm_orb', color: STORM },
        { type: 'strikes', shots: 5, interval: 0.36, radius: 1.5, delay: 0.85, lead: 0, color: BOLT },
      ] },
    { name: 'Cloudburst Schism', banner: 'DESPERATION! The Colossus splits apart!',
      onEnter: [{ type: 'summon', kind: 'cloud_slime', count: 3 }],
      mechanics: [
        { type: 'eye', duration: 3.6, pull: 2.6, arms: 4, style: 'storm_orb', color: STORM },
        { type: 'strikes', shots: 6, interval: 0.32, radius: 1.5, delay: 0.8, lead: 0.2, color: BOLT },
        { type: 'summon', kind: 'cloud_slime', count: 3 },
      ] },
  ]),
  pearl_regent: fourPhases([
    { name: 'Tide Sovereign', banner: 'The Regent rises from the brine.', mechanics: [] },
    { name: 'Tidal Surge', banner: 'Waves sweep the reef. Find the open lane!',
      mechanics: [{ type: 'tidal_waves', rows: 4, color: SEA }] },
    { name: 'Pearl Shell', banner: 'ENRAGED! The Regent seals itself in pearl. Defeat the lancers!',
      onEnter: [{ type: 'shell', kind: 'reef_lancer', count: 2, reduction: 0.85 }],
      mechanics: [{ type: 'tidal_waves', rows: 4, color: SEA }] },
    { name: 'Riptide', banner: 'DESPERATION! Whirlpools drag you under!',
      mechanics: [
        { type: 'whirlpools', count: 3, radius: 2.2, pull: 2.4, color: SEA },
        { type: 'tidal_waves', rows: 5, color: PEARL },
      ] },
  ]),
  last_astronomer: fourPhases([
    { name: 'Star Cartographer', banner: 'The Orrery begins to turn.', mechanics: [] },
    { name: 'Constellation', banner: 'Star lines converge on you!',
      mechanics: [{ type: 'constellation', lines: 3, color: BRASS }] },
    { name: 'Time Stop', banner: 'ENRAGED! Time freezes as the clock hands sweep!',
      mechanics: [
        { type: 'time_stop', hands: 2, chill: 3.0, color: ECLIPSE },
        { type: 'constellation', lines: 3, color: BRASS },
      ] },
    { name: 'Supernova', banner: 'DESPERATION! A star collapses. Get clear!',
      mechanics: [
        { type: 'supernova', charge: 3.0, radius: 8.0, color: ECLIPSE },
        { type: 'constellation', lines: 3, color: BRASS },
        { type: 'time_stop', hands: 3, chill: 2.5, color: ECLIPSE },
      ] },
  ]),
  kilnmaster: fourPhases([
    { name: 'Kiln Warden', banner: 'The kilns roar to life.', mechanics: [] },
    { name: 'Rings of Fire', banner: 'Fire rings close around you!',
      mechanics: [{ type: 'fire_rings', rings: 1, color: KILN }] },
    { name: 'Glaze and Fire', banner: 'ENRAGED! Glazed golems climb from the kilns!',
      onEnter: [{ type: 'summon', kind: 'magma_golem', count: 2, name: 'Glazed Golem', statsFrom: 'cinder_gecko' }],
      mechanics: [
        { type: 'fire_rings', rings: 2, color: KILN },
        { type: 'summon', kind: 'magma_golem', count: 2, name: 'Glazed Golem', statsFrom: 'cinder_gecko' },
      ] },
    { name: 'Kiln Collapse', banner: 'DESPERATION! The arena edge burns inward!',
      mechanics: [
        { type: 'edge_burn', color: 0xde694c },
        { type: 'fire_rings', rings: 2, color: KILN },
      ] },
  ]),
  bell_keeper: fourPhases([
    { name: 'Bell Warden', banner: 'A single bell rings out.', mechanics: [] },
    { name: 'Tolling Hour', banner: 'Shockwaves ride every toll!',
      mechanics: [{ type: 'tolls', count: 3, interval: 0.8, alternate: false, color: JADE }] },
    { name: 'Nine Tolls', banner: 'ENRAGED! Nine bells ring in rapid succession!',
      mechanics: [{ type: 'tolls', count: 9, interval: 0.38, alternate: true, color: BELL }] },
    { name: 'Bellfall', banner: 'DESPERATION! The bells come crashing down!',
      mechanics: [
        { type: 'bellfall', bells: 5, color: BELL },
        { type: 'tolls', count: 9, interval: 0.34, alternate: true, color: JADE },
      ] },
  ]),
  xenon_octopus: fourPhases([
    { name: 'Void Monarch', banner: 'The Overlord takes flight.', mechanics: [] },
    { name: 'Ink Tide', banner: 'Ink clouds blot out the arena!',
      mechanics: [{ type: 'ink', clouds: 3, color: INK }] },
    { name: 'Tentacle Storm', banner: 'ENRAGED! Tentacles slam across the arena!',
      mechanics: [
        { type: 'tentacles', lines: 4, color: PLASMA },
        { type: 'ink', clouds: 3, color: INK },
      ] },
    { name: 'Abduction', banner: 'DESPERATION! The abduction beam locks on!',
      mechanics: [
        { type: 'abduction', delay: 1.4, color: CYAN },
        { type: 'tentacles', lines: 5, color: PLASMA },
        { type: 'ink', clouds: 4, color: INK },
      ] },
  ]),
  // King Frankfurt: sauce strikes, a knight honour guard, then the throne grill itself burns.
  frank_king: fourPhases([
    { name: 'The Everlasting King', banner: 'King Frankfurt rises from the throne grill.', mechanics: [] },
    { name: 'Mustard Decree', banner: 'Mustard rains from the royal scepter!',
      mechanics: [{ type: 'strikes', shots: 5, interval: 0.4, radius: 1.8, delay: 0.95, lead: 0.25, color: MUSTARD }] },
    { name: 'Royal Guard', banner: 'ENRAGED! The King calls his Elite Knights!',
      onEnter: [{ type: 'shell', kind: 'hotdog_knight', count: 2, reduction: 0.8, name: 'Royal Guard Knight' }],
      mechanics: [
        { type: 'eruption_rings', waves: 3, perRing: 9, spacing: 2.4, radius: 1.3, color: KETCHUP },
        { type: 'strikes', shots: 4, interval: 0.4, radius: 1.7, delay: 0.9, lead: 0.25, color: MUSTARD },
      ] },
    { name: 'The Grill Never Cools', banner: 'DESPERATION! The throne grill blazes!',
      onEnter: [{ type: 'summon', kind: 'hotdog_dog', count: 3, name: 'Royal Hound' }],
      mechanics: [
        { type: 'edge_burn', color: GRILL, message: 'The throne grill flares from the edges! Move toward the King!' },
        { type: 'fire_rings', rings: 3, color: KETCHUP },
        { type: 'strikes', shots: 6, interval: 0.35, radius: 1.8, delay: 0.85, lead: 0.3, color: MUSTARD },
      ] },
  ]),
};

// Inside the Frostpeak ice shrine: a room-sized fight, so fewer, smaller telegraphs than an open-field boss.
BOSS_ENCOUNTERS.rimebound_yaroslav = fourPhases([
  { name: 'The Frost Takes Hold', banner: 'Frost spreads across Yaroslav like cracking glass.', mechanics: [] },
  { name: 'Hailfall', banner: 'Icicles shake loose from the shrine ceiling!',
    mechanics: [{ type: 'strikes', shots: 3, interval: 0.6, radius: 1.4, delay: 1.15, lead: 0.15, color: RIME }] },
  { name: 'Winter Unbound', banner: 'ENRAGED! Rings of frost burst across the hall!',
    mechanics: [
      { type: 'eruption_rings', waves: 2, perRing: 7, spacing: 2.3, radius: 1.15, color: FROST },
      { type: 'strikes', shots: 3, interval: 0.55, radius: 1.4, delay: 1.1, lead: 0.2, color: RIME },
    ] },
  { name: 'A Voice Under the Ice', banner: 'DESPERATION! "Run... I cannot hold it back!"',
    onEnter: [{ type: 'summon', kind: 'snow_slime', count: 2, name: 'Shrine Frostling' }],
    mechanics: [
      { type: 'strikes', shots: 4, interval: 0.48, radius: 1.45, delay: 1.0, lead: 0.25, color: RIME },
      { type: 'eruption_rings', waves: 2, perRing: 8, spacing: 2.3, radius: 1.15, color: FROST },
    ] },
]);

/** Phases used by any boss that has not registered its own encounter. */
export const DEFAULT_ENCOUNTER: BossEncounter = fourPhases([
  { name: 'Opening', banner: 'The battle begins.', mechanics: [] },
  { name: 'Shifting Tactics', banner: 'The boss changes its approach!',
    mechanics: [{ type: 'strikes', shots: 4, interval: 0.45, radius: 1.7, delay: 0.95, lead: 0.2, color: FIRE }] },
  { name: 'Enraged', banner: 'ENRAGED!',
    mechanics: [{ type: 'eruption_rings', waves: 3, perRing: 8, spacing: 2.5, radius: 1.3, color: MAGMA }] },
  { name: 'Desperation', banner: 'DESPERATION!',
    mechanics: [
      { type: 'strikes', shots: 6, interval: 0.36, radius: 1.8, delay: 0.9, lead: 0.3, color: FIRE },
      { type: 'eruption_rings', waves: 3, perRing: 8, spacing: 2.5, radius: 1.3, color: MAGMA },
    ] },
]);

export function bossEncounter(kind: MobKind): BossEncounter {
  return BOSS_ENCOUNTERS[kind] ?? DEFAULT_ENCOUNTER;
}

function phaseDef(mob: Readonly<MobState>): BossPhaseDef {
  const phases = bossEncounter(mob.kind).phases;
  return phases[Math.min(phases.length - 1, mob.phaseIndex ?? 0)];
}

// ---------------------------------------------------------------------------------------------
// Runtime state (kept off MobState so other branches only see the three optional fields).

const ROAR_SECONDS = 1.0;
const MAX_ADDS = 6;
const HAZARD_CAP = 72;
const PLAYER_STEP = 0.34;

type PullMode = 0 | 1 | 2; // none, toward boss, toward nearest centre
type DelayedEffect = 0 | 1 | 2; // none, ink, abduction

interface BossRuntime {
  baseMinDmg: number;
  baseMaxDmg: number;
  mechTimer: number;
  turn: number;
  pendingEnter: boolean;
  active: BossMechanic | null;
  steps: number;
  stepIndex: number;
  stepTimer: number;
  stepInterval: number;
  channel: number;
  spin: number;
  aimAngle: number;
  gapLane: number;
  pullMode: PullMode;
  pullTimer: number;
  pullSpeed: number;
  pullRadius: number;
  effect: DelayedEffect;
  effectTimer: number;
  effectRadius: number;
  centers: Float64Array; // x,z pairs for whirlpools / ink clouds / beams
  centerCount: number;
  edgeStep: number;
  shield: number;
  shieldKind: MobKind | null;
  adds: MobState[];
}

const runtimes = new WeakMap<MobState, BossRuntime>();

function runtime(mob: MobState): BossRuntime {
  let rt = runtimes.get(mob);
  if (!rt) {
    rt = {
      baseMinDmg: mob.minDmg,
      baseMaxDmg: mob.maxDmg,
      mechTimer: 0,
      turn: 0,
      pendingEnter: false,
      active: null,
      steps: 0,
      stepIndex: 0,
      stepTimer: 0,
      stepInterval: 0,
      channel: 0,
      spin: 0,
      aimAngle: 0,
      gapLane: 0,
      pullMode: 0,
      pullTimer: 0,
      pullSpeed: 0,
      pullRadius: 0,
      effect: 0,
      effectTimer: 0,
      effectRadius: 0,
      centers: new Float64Array(8),
      centerCount: 0,
      edgeStep: 0,
      shield: 0,
      shieldKind: null,
      adds: [],
    };
    runtimes.set(mob, rt);
  }
  return rt;
}

export type BossAddFactory = (
  id: string, kind: MobKind, x: number, z: number, map: GameMap, bounds: RoamBounds,
  statsFrom?: MobKind, name?: string,
) => MobState;

let addFactory: BossAddFactory | null = null;

/** mobs.ts injects createMob here so this module never imports mobs.ts. */
export function setBossAddFactory(factory: BossAddFactory): void {
  addFactory = factory;
}

// ---------------------------------------------------------------------------------------------
// Public queries used by mobs.ts, the HUD and the renderer.

export function bossPhaseName(mob: Readonly<MobState>): string {
  return phaseDef(mob).name;
}

/** HP fractions where phases begin (excluding the opening), e.g. [0.7, 0.5, 0.3]. */
export function bossPhaseMarks(kind: MobKind): readonly number[] {
  return bossEncounter(kind).phases.slice(1).map((p) => p.at);
}

export function isBossShielded(mob: Readonly<MobState>): boolean {
  return (runtimes.get(mob as MobState)?.shield ?? 0) > 0;
}

export function bossSpeedMul(mob: Readonly<MobState>): number {
  return mob.phaseIndex ? phaseDef(mob).speed : 1;
}

/** Rate at which cooldowns tick down (1 / cooldown multiplier). */
export function bossCooldownRate(mob: Readonly<MobState>): number {
  return mob.phaseIndex ? 1 / phaseDef(mob).cooldown : 1;
}

/** Damage actually taken by a boss: none during the roar, reduced while shelled. */
export function bossIncomingDamage(mob: MobState, damage: number): number {
  if ((mob.phaseTimer ?? 0) > 0) return 0;
  const shield = runtimes.get(mob)?.shield ?? 0;
  return shield > 0 ? Math.max(1, Math.round(damage * (1 - shield))) : damage;
}

/**
 * Called by damageMob after HP drops (boss still alive). Advances to the deepest phase whose
 * threshold has been crossed; phases never regress when healing pillars restore HP.
 */
export function advanceBossPhase(mob: MobState, events: SimEvent[]): void {
  const phases = bossEncounter(mob.kind).phases;
  const current = mob.phaseIndex ?? 0;
  let target = current;
  for (let i = current + 1; i < phases.length; i++) {
    if (mob.hp <= phases[i].at * mob.maxHp) target = i;
  }
  if (target === current) return;
  const rt = runtime(mob);
  const def = phases[target];
  mob.phaseIndex = target;
  mob.phaseTimer = ROAR_SECONDS;
  mob.enraged = def.enraged;
  mob.minDmg = Math.max(1, Math.round(rt.baseMinDmg * def.damage));
  mob.maxDmg = Math.max(mob.minDmg, Math.round(rt.baseMaxDmg * def.damage));
  mob.state = 'special';
  mob.stateTimer = ROAR_SECONDS;
  mob.vx = mob.vz = 0;
  rt.turn = 0;
  rt.mechTimer = 1.2;
  rt.pendingEnter = def.onEnter.length > 0;
  rt.active = null;
  rt.steps = 0;
  rt.channel = 0;
  rt.pullTimer = 0;
  rt.effect = 0;
  events.push({
    type: 'boss_phase',
    mobId: mob.id,
    kind: mob.kind,
    bossName: mob.name,
    phaseIndex: target,
    phaseName: def.name,
    banner: def.banner,
    enraged: def.enraged,
    final: target === phases.length - 1,
    x: mob.x,
    y: mob.y,
    z: mob.z,
  });
  events.push({ type: 'sfx', sound: 'boss_roar' });
}

function despawnAdds(rt: BossRuntime): void {
  for (const add of rt.adds) {
    add.alive = false;
    add.respawnTimer = Infinity;
    add.hp = 0;
  }
}

/** Boss died: its adds vanish and the shell drops. Phases reset on respawn. */
export function onBossDefeated(mob: MobState): void {
  const rt = runtimes.get(mob);
  if (!rt) return;
  despawnAdds(rt);
  rt.shield = 0;
  rt.pullTimer = 0;
  rt.effect = 0;
}

/** Back to the opening phase (boss respawn or player death). Removes summoned adds. */
export function resetBossPhases(mob: MobState): void {
  const rt = runtimes.get(mob);
  if (rt) {
    despawnAdds(rt);
    mob.minDmg = rt.baseMinDmg;
    mob.maxDmg = rt.baseMaxDmg;
    rt.mechTimer = 0;
    rt.turn = 0;
    rt.pendingEnter = false;
    rt.active = null;
    rt.steps = 0;
    rt.channel = 0;
    rt.pullTimer = 0;
    rt.effect = 0;
    rt.edgeStep = 0;
    rt.shield = 0;
    rt.shieldKind = null;
  }
  mob.phaseIndex = 0;
  mob.phaseTimer = 0;
  mob.enraged = false;
}

// ---------------------------------------------------------------------------------------------
// Per-tick step. A single module-level context avoids allocating closures every frame.

let cMob: MobState;
let cPlayer: PlayerState;
let cMap: GameMap;
let cMobs: MobState[];
let cHazards: HazardTelegraph[];
let cProjectiles: ProjectileState[];
let cEvents: SimEvent[];
let cRt: BossRuntime;
let hazardCounter = 0;
let shotCounter = 0;

/**
 * Steps the boss's phase logic. Returns true while the boss is busy (roaring or channelling),
 * in which case stepMobs skips its normal AI decisions and keeps the boss in place.
 */
export function stepBossPhase(
  mob: MobState,
  player: PlayerState,
  map: GameMap,
  mobs: MobState[],
  hazards: HazardTelegraph[],
  projectiles: ProjectileState[],
  dt: number,
  engaged: boolean,
  events: SimEvent[],
): boolean {
  const rt = runtime(mob);
  if ((mob.phaseTimer ?? 0) > 0) {
    mob.phaseTimer = Math.max(0, (mob.phaseTimer ?? 0) - dt);
    if (mob.phaseTimer === 0) {
      mob.state = 'idle';
      mob.stateTimer = 0.2;
    }
    return true;
  }
  cMob = mob;
  cPlayer = player;
  cMap = map;
  cMobs = mobs;
  cHazards = hazards;
  cProjectiles = projectiles;
  cEvents = events;
  cRt = rt;

  if (rt.shield > 0 && countAliveAdds(rt.shieldKind) === 0) {
    rt.shield = 0;
    events.push({ type: 'toast', text: `${mob.name}'s shell shatters! Strike now!`, tone: 'epic' });
    events.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 1, z: mob.z, radius: 3.2, color: PEARL });
  }

  if (player.dead) {
    rt.pullTimer = 0;
    rt.channel = 0;
    rt.steps = 0;
    rt.active = null;
    rt.effect = 0;
    return false;
  }

  // `engaged` only gates starting new casts; in-flight steps, pulls and delayed effects finish.
  const def = phaseDef(mob);
  if (rt.pendingEnter && engaged) {
    rt.pendingEnter = false;
    for (const mech of def.onEnter) castMechanic(mech);
  }

  tickPull(dt);
  tickEffect(dt);
  if (rt.active && rt.steps > 0) {
    rt.stepTimer -= dt;
    while (rt.steps > 0 && rt.stepTimer <= 0) {
      stepMechanic(rt.active, rt.stepIndex++);
      rt.steps--;
      rt.stepTimer += rt.stepInterval;
    }
    if (rt.steps === 0) rt.active = null;
  }
  if (rt.channel > 0) rt.channel = Math.max(0, rt.channel - dt);

  if (engaged && def.mechanics.length > 0 && !rt.active && rt.channel === 0) {
    rt.mechTimer -= dt / def.cooldown;
    if (rt.mechTimer <= 0) {
      castMechanic(def.mechanics[rt.turn % def.mechanics.length]);
      rt.turn++;
      rt.mechTimer = def.interval;
      // Leave breathing room between the phase mechanic and the boss's regular special.
      mob.specialCooldown = Math.max(mob.specialCooldown, 1.6);
    }
  }
  return rt.channel > 0;
}

// ---------------------------------------------------------------------------------------------
// Mechanics.

function dmg(scale: number): number {
  return Math.max(1, Math.round(cMob.maxDmg * scale));
}

function mark(x: number, z: number, radius: number, timer: number, scale: number, color: number,
  innerRadius = 0, clearance = 2.6): void {
  const b = cMob.roamBounds;
  if (cHazards.length >= HAZARD_CAP) return;
  if (x < b.minX - 2 || x > b.maxX + 2 || z < b.minZ - 2 || z > b.maxZ + 2) return;
  cHazards.push({
    id: 'boss_phase_' + hazardCounter++,
    x, y: cMob.groundY + 0.05, z, radius, innerRadius, color, clearance,
    timer, maxTimer: timer, damage: dmg(scale), detonated: false,
  });
}

function shoot(angle: number, style: ProjectileStyle, speed: number, scale: number, radius: number, life: number): void {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  cProjectiles.push({
    id: 'boss_shot_' + shotCounter++,
    fromPlayer: false,
    style,
    x: cMob.x + dx * (cMob.radius + 0.25),
    y: Math.min(cMob.y + Math.min(1.2, cMob.height * 0.65), cMob.groundY + 1.25),
    z: cMob.z + dz * (cMob.radius + 0.25),
    vx: dx * speed,
    vz: dz * speed,
    damage: dmg(scale),
    radius,
    splashRadius: 0,
    life: 0,
    maxLife: life,
    hitIds: new Set(),
  });
}

function toast(text: string): void {
  cEvents.push({ type: 'toast', text, tone: 'warn' });
}

function begin(mech: BossMechanic, steps: number, interval: number): void {
  cRt.active = mech;
  cRt.steps = steps;
  cRt.stepIndex = 0;
  cRt.stepTimer = 0;
  cRt.stepInterval = interval;
}

function angleToPlayer(): number {
  return Math.atan2(cPlayer.z - cMob.z, cPlayer.x - cMob.x);
}

function castMechanic(mech: BossMechanic): void {
  const mob = cMob, player = cPlayer, rt = cRt;
  rt.aimAngle = angleToPlayer();
  switch (mech.type) {
    case 'eruption_rings':
      toast(`${mob.name}: eruptions spread outward in rings!`);
      begin(mech, mech.waves, 0.45);
      break;
    case 'strikes':
      begin(mech, mech.shots, mech.interval);
      break;
    case 'eye':
      toast('Eye of the Tempest! Fight the pull and dodge the spiralling orbs!');
      rt.channel = mech.duration;
      rt.pullMode = 1;
      rt.pullTimer = mech.duration;
      rt.pullSpeed = mech.pull;
      mark(mob.x, mob.z, mob.radius + 1.6, mech.duration, 1.4, mech.color);
      begin(mech, Math.floor(mech.duration / 0.26), 0.26);
      break;
    case 'summon':
      summon(mech.kind, mech.count, mech.statsFrom, mech.name);
      break;
    case 'shell': {
      const alive = summon(mech.kind, mech.count, undefined, mech.name);
      if (alive > 0) {
        rt.shield = mech.reduction;
        rt.shieldKind = mech.kind;
        toast(`${mob.name} hides in a shell! Defeat its guards to break it.`);
      }
      break;
    }
    case 'tidal_waves':
      toast('Tidal waves sweep the arena. Stand in the open lane!');
      rt.gapLane = Math.floor(Math.random() * 5) - 2;
      begin(mech, mech.rows, 0.45);
      break;
    case 'whirlpools': {
      toast('Riptide! Whirlpools drag you in. Swim against the current!');
      rt.centerCount = 0;
      for (let i = 0; i < mech.count; i++) {
        const a = rt.aimAngle + i * (Math.PI * 2 / mech.count) + Math.random() * 0.6;
        const d = i === 0 ? 0.8 : 3.2 + Math.random() * 1.6;
        const x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d;
        addCenter(x, z);
        mark(x, z, mech.radius, 2.2 + i * 0.25, 1.15, mech.color);
      }
      rt.pullMode = 2;
      rt.pullTimer = 2.0;
      rt.pullSpeed = mech.pull;
      rt.pullRadius = mech.radius * 2.6;
      break;
    }
    case 'constellation':
      toast('Constellation lasers converge on you!');
      begin(mech, mech.lines, 0.22);
      break;
    case 'time_stop':
      toast('TIME STOP! You are slowed as the clock hands sweep!');
      player.chillTimer = Math.max(player.chillTimer, mech.chill);
      rt.channel = 0.2 + 6 * 0.4;
      begin(mech, 6, 0.4);
      break;
    case 'supernova':
      toast('SUPERNOVA charging! Get far away from the Astronomer!');
      rt.channel = mech.charge;
      mark(mob.x, mob.z, mech.radius, mech.charge, 2.4, mech.color, 0, 5);
      mark(mob.x, mob.z, mech.radius * 0.45, mech.charge * 0.92, 0.6, BOLT);
      cEvents.push({ type: 'aoe_burst', x: mob.x, y: mob.y + 1.2, z: mob.z, radius: 2.4, color: mech.color });
      break;
    case 'fire_rings': {
      mark(player.x, player.z, 2.1, 0.9, 1.0, mech.color);
      for (let i = 0; i < mech.rings; i++) {
        const outer = 4.6 + i * 2.6;
        mark(player.x, player.z, outer, 1.45 + i * 0.45, 0.9, mech.color, outer - 1.7, 0.9);
      }
      mark(mob.x, mob.z, 6.2, 1.2, 0.9, 0xde694c, 4.4, 0.9);
      break;
    }
    case 'edge_burn': {
      const b = mob.roamBounds;
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
      const outer = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 3;
      const inner = Math.max(4.5, outer - 4.5 - rt.edgeStep * 2.2);
      rt.edgeStep++;
      toast(mech.message ?? 'The kiln walls burn inward! Move toward the centre!');
      mark(cx, cz, outer, 1.7, 1.0, mech.color, inner, 1.2);
      break;
    }
    case 'tolls':
      begin(mech, mech.count, mech.interval);
      if (mech.count > 3) toast(`${mob.name} rings ${mech.count} bells in succession!`);
      break;
    case 'bellfall':
      toast('Bells are falling! Watch the shadows!');
      begin(mech, mech.bells, 0.2);
      break;
    case 'ink': {
      toast('Ink clouds! Stay out of the darkness.');
      rt.centerCount = 0;
      for (let i = 0; i < mech.clouds; i++) {
        const a = rt.aimAngle + i * 2.1 + Math.random() * 0.5;
        const d = i === 0 ? 0 : 3.4 + Math.random() * 1.8;
        const x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d;
        addCenter(x, z);
        mark(x, z, 2.6, 1.3, 0.55, mech.color);
      }
      rt.effect = 1;
      rt.effectTimer = 1.3;
      rt.effectRadius = 2.6;
      break;
    }
    case 'tentacles':
      toast('Tentacle slams! Step between the lines!');
      begin(mech, 5, 0.08);
      break;
    case 'abduction':
      toast('ABDUCTION BEAM locked on! Move out of the light!');
      rt.centerCount = 0;
      addCenter(player.x, player.z);
      mark(player.x, player.z, 1.9, mech.delay, 1.2, mech.color, 0, 8);
      cEvents.push({ type: 'chain_arc', x1: mob.x, y1: mob.y + 1.4, z1: mob.z, x2: player.x, y2: player.y + 0.2, z2: player.z, color: mech.color });
      rt.effect = 2;
      rt.effectTimer = mech.delay;
      rt.effectRadius = 1.9;
      break;
  }
  cEvents.push({ type: 'sfx', sound: 'boss_roar' });
}

function stepMechanic(mech: BossMechanic, step: number): void {
  const mob = cMob, player = cPlayer, rt = cRt;
  switch (mech.type) {
    case 'eruption_rings': {
      const r = 2.4 + step * mech.spacing;
      for (let j = 0; j < mech.perRing; j++) {
        const a = (j * Math.PI * 2) / mech.perRing + step * 0.4 + rt.turn * 0.3;
        mark(mob.x + Math.cos(a) * r, mob.z + Math.sin(a) * r, mech.radius, 1.0, 1.1, mech.color);
      }
      break;
    }
    case 'strikes':
      mark(player.x + player.vx * mech.lead, player.z + player.vz * mech.lead, mech.radius, mech.delay, 1.0, mech.color, 0, 3.2);
      if (step === 0) cEvents.push({ type: 'sfx', sound: 'lightning' });
      break;
    case 'eye':
      rt.spin += 0.55;
      for (let arm = 0; arm < mech.arms; arm++) {
        shoot(rt.spin + (arm * Math.PI * 2) / mech.arms, mech.style, 6.0, 0.75, 0.4, 2.2);
      }
      break;
    case 'tidal_waves': {
      // Rows advance along the sweep axis (alternating x / z each cast) across the player's area.
      const alongX = (rt.turn & 1) === 0;
      const dir = (rt.turn & 2) === 0 ? 1 : -1;
      const ax = alongX ? dir : 0, az = alongX ? 0 : dir;
      const px = -az, pz = ax;
      const offset = (step - (mech.rows - 1) / 2) * 2.8;
      for (let lane = -3; lane <= 3; lane++) {
        if (lane === rt.gapLane) continue;
        const x = player.x + ax * offset + px * lane * 2.6;
        const z = player.z + az * offset + pz * lane * 2.6;
        mark(x, z, 1.45, 1.0, 1.0, mech.color, 0, 1.1);
      }
      break;
    }
    case 'constellation': {
      const a = rt.aimAngle + rt.turn * 0.7 + (step * Math.PI) / mech.lines;
      const cx = Math.cos(a), cz = Math.sin(a);
      for (let i = -3; i <= 3; i++) {
        mark(player.x + cx * i * 2.2, player.z + cz * i * 2.2, 0.95, 1.15 + step * 0.12, 0.95, mech.color);
      }
      cEvents.push({
        type: 'chain_arc',
        x1: player.x - cx * 7.2, y1: player.y + 0.4, z1: player.z - cz * 7.2,
        x2: player.x + cx * 7.2, y2: player.y + 0.4, z2: player.z + cz * 7.2,
        color: mech.color,
      });
      break;
    }
    case 'time_stop': {
      for (let h = 0; h < mech.hands; h++) {
        const a = rt.aimAngle + (h * Math.PI * 2) / mech.hands + step * 0.45;
        for (let r = 1; r <= 3; r++) {
          mark(mob.x + Math.cos(a) * r * 2.3, mob.z + Math.sin(a) * r * 2.3, 1.35, 0.8, 0.9, mech.color);
        }
      }
      break;
    }
    case 'tolls': {
      const onPlayer = mech.alternate && (step & 1) === 1;
      const x = onPlayer ? player.x : mob.x, z = onPlayer ? player.z : mob.z;
      const r = 3.0 + (step % 3) * 1.6;
      mark(x, z, r, 0.85, 0.85, mech.color, r - 1.5, 0.9);
      mark(x, z, r + 3.2, 1.35, 0.85, mech.color, r + 1.7, 0.9);
      cEvents.push({ type: 'sfx', sound: 'magic' });
      break;
    }
    case 'bellfall': {
      const a = rt.aimAngle + step * 2.4;
      const d = step === 0 ? 0 : 2.6 + (step % 3) * 1.5;
      mark(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d, 2.3, 1.3 + step * 0.15, 1.35, mech.color, 0, 4);
      break;
    }
    case 'tentacles': {
      const d = 2 + step * 1.6;
      for (let l = 0; l < mech.lines; l++) {
        const a = rt.aimAngle + (l - (mech.lines - 1) / 2) * 0.42;
        mark(mob.x + Math.cos(a) * d, mob.z + Math.sin(a) * d, 1.0, 0.85, 1.05, mech.color);
      }
      break;
    }
    default:
      break;
  }
}

function addCenter(x: number, z: number): void {
  const rt = cRt;
  if (rt.centerCount >= 4) return;
  rt.centers[rt.centerCount * 2] = x;
  rt.centers[rt.centerCount * 2 + 1] = z;
  rt.centerCount++;
}

function nearestCenter(maxDist: number): number {
  const rt = cRt;
  let best = -1, bestD = maxDist;
  for (let i = 0; i < rt.centerCount; i++) {
    const d = Math.hypot(rt.centers[i * 2] - cPlayer.x, rt.centers[i * 2 + 1] - cPlayer.z);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Drags the player by displacing position (stepPlayer owns velocity), respecting collision. */
function tickPull(dt: number): void {
  const rt = cRt, player = cPlayer;
  if (rt.pullTimer <= 0 || rt.pullMode === 0) return;
  rt.pullTimer -= dt;
  let tx: number, tz: number;
  if (rt.pullMode === 1) {
    tx = cMob.x;
    tz = cMob.z;
  } else {
    const i = nearestCenter(rt.pullRadius);
    if (i < 0) return;
    tx = rt.centers[i * 2];
    tz = rt.centers[i * 2 + 1];
  }
  const dx = tx - player.x, dz = tz - player.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.6) return;
  const stepLen = Math.min(d - 0.5, rt.pullSpeed * dt);
  const nx = player.x + (dx / d) * stepLen;
  const nz = player.z + (dz / d) * stepLen;
  if (!isPositionBlocked(cMap, nx, player.z, player.y, player.radius, PLAYER_STEP)) player.x = nx;
  if (!isPositionBlocked(cMap, player.x, nz, player.y, player.radius, PLAYER_STEP)) player.z = nz;
}

function tickEffect(dt: number): void {
  const rt = cRt, player = cPlayer;
  if (rt.effect === 0) return;
  rt.effectTimer -= dt;
  if (rt.effectTimer > 0) return;
  const kind = rt.effect;
  rt.effect = 0;
  const hit = nearestCenter(rt.effectRadius + player.radius) >= 0;
  if (!hit) return;
  if (kind === 1) {
    player.poisonTimer = Math.max(player.poisonTimer, 4);
    player.chillTimer = Math.max(player.chillTimer, 2.5);
    toast('Inked! You are poisoned and slowed.');
  } else {
    player.shockTimer = Math.max(player.shockTimer, 4);
    player.vy = Math.max(player.vy, 6.5);
    player.grounded = false;
    rt.pullMode = 1;
    rt.pullTimer = 0.9;
    rt.pullSpeed = 9;
    cEvents.push({ type: 'chain_arc', x1: cMob.x, y1: cMob.y + 1.4, z1: cMob.z, x2: player.x, y2: player.y + 0.8, z2: player.z, color: CYAN });
    toast('ABDUCTED! You are dragged beneath the Overlord!');
  }
}

function countAliveAdds(kind: MobKind | null): number {
  let n = 0;
  for (const add of cRt.adds) if (add.alive && (kind === null || add.kind === kind)) n++;
  return n;
}

/** Tops living adds of `kind` up to `count`. Returns how many are alive afterwards. */
function summon(kind: MobKind, count: number, statsFrom?: MobKind, name?: string): number {
  const mob = cMob, rt = cRt;
  let alive = countAliveAdds(kind);
  let slot = 0;
  for (let attempt = 0; alive < count && attempt < count * 3; attempt++) {
    const a = rt.aimAngle + Math.PI + (attempt - (count - 1) / 2) * 1.1;
    let placed = false;
    for (const distance of [3.4, 2.6, 1.8]) {
      const x = mob.x + Math.cos(a) * distance, z = mob.z + Math.sin(a) * distance;
      const y = sampleSupportHeight(cMap, x, z, 0.5, mob.groundY + 0.6);
      if (Math.abs(y - mob.groundY) > 0.65 || isPositionBlocked(cMap, x, z, y, 0.55, PLAYER_STEP)) continue;
      let add: MobState | undefined;
      for (; slot < rt.adds.length; slot++) {
        const candidate = rt.adds[slot];
        if (!candidate.alive && candidate.kind === kind) { add = candidate; break; }
      }
      if (add) {
        reviveAdd(add, x, y, z);
      } else if (rt.adds.length < MAX_ADDS && addFactory) {
        add = addFactory(`${mob.id}-add-${kind}-${rt.adds.length}`, kind, x, z, cMap, mob.roamBounds, statsFrom, name);
        add.summonerId = mob.id;
        add.respawnTimer = Infinity;
        rt.adds.push(add);
        cMobs.push(add);
      } else {
        return alive;
      }
      cEvents.push({ type: 'aoe_burst', x, y: y + 0.3, z, radius: 1.4, color: 0xffd166 });
      alive++;
      placed = true;
      break;
    }
    if (!placed) continue;
  }
  if (alive > 0) toast(`${mob.name} summons reinforcements!`);
  return alive;
}

function reviveAdd(add: MobState, x: number, y: number, z: number): void {
  Object.assign(add, {
    alive: true, hp: add.maxHp, x, y, z, groundY: y, vx: 0, vy: 0, vz: 0, grounded: true,
    state: 'idle', stateTimer: 0.5, respawnTimer: Infinity, hitFlashTimer: 0, freezeTimer: 0,
    attackCooldown: 1.0, rangedCooldown: 1.6, specialCooldown: 2.5, dashCooldown: 1.8, jumpCooldown: 1.6,
  });
}
