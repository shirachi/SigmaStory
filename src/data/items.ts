import { ItemDef, MobKind, PlayerClass, SkillDef } from '../sim/types';
import { screenCoverRadius } from '../sim/viewMetrics';
import { FRONTIER_ITEMS, FRONTIER_LOOT } from './frontierGear';
import { HOT_DOG_ITEMS, HOT_DOG_LOOT } from './hotDogGear';
import { EXPANSION_ITEMS, EXPANSION_LOOT } from './gearExpansion';

// ============================================================================
// ARCH SIGMA SKILLS (1st Tier Lv.1/4/7/10 + 2nd Evolved Tier Unlocked at Lv.15!)
// 4th Ultimate skills have 15s CD, massive visuals & multi-line damage hits!
// ============================================================================
export { SKILL_UNLOCK_LEVELS } from '../sim/progression';
export const SECOND_JOB_LEVEL = 15;
/** 3rd Arch Sigma Skills unlock here (MapleStory-style third advancement). */
export const THIRD_JOB_LEVEL = 30;

export const CLASS_SKILLS: Record<PlayerClass, [SkillDef, SkillDef, SkillDef, SkillDef]> = {
  Warrior: [
    {
      id: 'w_slash',
      classId: 'Warrior',
      slot: 0,
      tier: 1,
      unlockLevel: 1,
      name: 'Sword Slash',
      keyHint: 'J / LMB',
      icon: '⚔',
      mpCost: 0,
      cooldown: 0.34,
      baseMinDmg: 2,
      baseMaxDmg: 8,
      reach: 2.76,
      kind: 'melee',
      description: 'Sweeping broadsword arc matched to your enlarged blade cleave.',
    },
    {
      id: 'w_flaming_slash',
      classId: 'Warrior',
      slot: 1,
      tier: 1,
      unlockLevel: 4,
      name: 'Flaming Slash',
      keyHint: 'L / RMB',
      icon: '🔥',
      mpCost: 20,
      cooldown: 3.0,
      baseMinDmg: 8,
      baseMaxDmg: 16,
      reach: 4.76,
      kind: 'flaming_melee',
      description: 'Colossal blazing crescent wave that scorches enemies.',
    },
    {
      id: 'w_vanguard_charge',
      classId: 'Warrior',
      slot: 2,
      tier: 1,
      unlockLevel: 7,
      name: 'Vanguard Leap',
      keyHint: '2',
      icon: '⚡',
      mpCost: 18,
      cooldown: 4.5,
      baseMinDmg: 7,
      baseMaxDmg: 14,
      reach: 3.4,
      kind: 'dash_melee',
      description: 'Leaps toward your cursor and unleashes a massive circular slash upon landing!',
    },
    {
      id: 'w_war_cry',
      classId: 'Warrior',
      slot: 3,
      tier: 1,
      unlockLevel: 10,
      hitLines: 3,
      name: 'Titan War Cry',
      keyHint: '3',
      icon: '🛡',
      mpCost: 28,
      cooldown: 15.0,
      baseMinDmg: 11,
      baseMaxDmg: 21,
      reach: 5.6,
      kind: 'warcry_aoe',
      description: 'Massive 3-hit shockwave roar + 8s Aura buff (+4 ATK, +3 DEF). 15s CD.',
    },
  ],
  Mage: [
    {
      id: 'm_arcane_bolt',
      classId: 'Mage',
      slot: 0,
      tier: 1,
      unlockLevel: 1,
      name: 'Arcane Bolt',
      keyHint: 'J / LMB',
      icon: '✦',
      mpCost: 0,
      cooldown: 0.36,
      baseMinDmg: 2,
      baseMaxDmg: 8,
      reach: 7.5,
      kind: 'projectile',
      description: 'Fires a crackling arcane bolt along your aim.',
    },
    {
      id: 'm_fireball_nova',
      classId: 'Mage',
      slot: 1,
      tier: 1,
      unlockLevel: 4,
      name: 'Fireball Nova',
      keyHint: 'L / RMB',
      icon: '☄',
      mpCost: 20,
      cooldown: 3.0,
      baseMinDmg: 9,
      baseMaxDmg: 17,
      reach: 8.5,
      kind: 'fireball',
      description: 'Launches an explosive magma orb that splashes AoE damage.',
    },
    {
      id: 'm_frost_blink',
      classId: 'Mage',
      slot: 2,
      tier: 1,
      unlockLevel: 7,
      name: 'Frost Blink',
      keyHint: '2',
      icon: '❄',
      mpCost: 16,
      cooldown: 4.0,
      baseMinDmg: 5,
      baseMaxDmg: 10,
      reach: 3.6,
      kind: 'blink',
      description: 'Blinks toward your cursor and unleashes a freezing frost aura wave at arrival (1s freeze/slow).',
    },
    {
      id: 'm_chain_lightning',
      classId: 'Mage',
      slot: 3,
      tier: 1,
      unlockLevel: 10,
      hitLines: 3,
      name: 'Chain Lightning',
      keyHint: '3',
      icon: '⚡',
      mpCost: 30,
      cooldown: 15.0,
      baseMinDmg: 13,
      baseMaxDmg: 24,
      reach: 7.8,
      kind: 'chain_lightning',
      description: 'Calls down 3-hit high-voltage thunderbolts across up to 5 nearby foes! 15s CD.',
    },
  ],
  Archer: [
    {
      id: 'a_quick_shot',
      classId: 'Archer',
      slot: 0,
      tier: 1,
      unlockLevel: 1,
      name: 'Quick Shot',
      keyHint: 'J / LMB',
      icon: '➶',
      mpCost: 0,
      cooldown: 0.3,
      baseMinDmg: 2,
      baseMaxDmg: 8,
      reach: 8.5,
      kind: 'arrow',
      description: 'Fast, crisp arrow shot with high crit accuracy.',
    },
    {
      id: 'a_blazing_volley',
      classId: 'Archer',
      slot: 1,
      tier: 1,
      unlockLevel: 4,
      name: 'Blazing Volley',
      keyHint: 'L / RMB',
      icon: '🔥',
      mpCost: 20,
      cooldown: 3.0,
      baseMinDmg: 7,
      baseMaxDmg: 14,
      reach: 8.5,
      kind: 'volley',
      description: 'Fires a 5-arrow fan of blazing arrows.',
    },
    {
      id: 'a_vault_shot',
      classId: 'Archer',
      slot: 2,
      tier: 1,
      unlockLevel: 7,
      name: 'Vault Shot',
      keyHint: '2',
      icon: '💨',
      mpCost: 16,
      cooldown: 4.0,
      baseMinDmg: 6,
      baseMaxDmg: 12,
      reach: 3.2,
      kind: 'vault_shot',
      description: 'Leaps backwards away from your cursor while firing a multi-arrow volley forward!',
    },
    {
      id: 'a_arrow_rain',
      classId: 'Archer',
      slot: 3,
      tier: 1,
      unlockLevel: 10,
      hitLines: 3,
      name: 'Rain of Arrows',
      keyHint: '3',
      icon: '🌧',
      mpCost: 30,
      cooldown: 15.0,
      baseMinDmg: 12,
      baseMaxDmg: 22,
      reach: 6.4,
      kind: 'arrow_rain',
      description: 'Calls down a colossal 3-hit storm of golden arrows across a wide zone! 15s CD.',
    },
  ],
};

// 2nd Arch Sigma Skills — Evolved, Bigger & Flashier Upgrades Unlocked at Level 15!
export const CLASS_SKILLS_TIER2: Record<PlayerClass, [SkillDef, SkillDef, SkillDef, SkillDef]> = {
  Warrior: [
    {
      id: 'w2_greatslash',
      classId: 'Warrior',
      slot: 0,
      tier: 2,
      unlockLevel: 15,
      hitLines: 2,
      name: 'Crimson Greatslash',
      keyHint: 'J / LMB',
      icon: '⚔',
      mpCost: 0,
      cooldown: 0.34,
      baseMinDmg: 4,
      baseMaxDmg: 11,
      reach: 3.55,
      kind: 'melee',
      description: 'Evolved 2nd Arch Sigma dual-hit crimson cleave with wider reach.',
    },
    {
      id: 'w2_solar_cleave',
      classId: 'Warrior',
      slot: 1,
      tier: 2,
      unlockLevel: 15,
      hitLines: 3,
      name: 'Solar Triple Cleave',
      keyHint: 'L / RMB',
      icon: '☀',
      mpCost: 24,
      cooldown: 3.0,
      baseMinDmg: 8,
      baseMaxDmg: 15,
      reach: 5.95,
      kind: 'flaming_melee',
      description: 'Three rapid solar slashes, each with 25% more reach than Flaming Slash.',
    },
    {
      id: 'w2_cataclysm_rush',
      classId: 'Warrior',
      slot: 2,
      tier: 2,
      unlockLevel: 15,
      hitLines: 2,
      name: 'Cataclysm Charge',
      keyHint: '2',
      icon: '💥',
      mpCost: 22,
      cooldown: 4.5,
      baseMinDmg: 11,
      baseMaxDmg: 21,
      reach: 4.6,
      kind: 'dash_melee',
      description: 'Blazing evolved charge crashing into foes with an explosive slam.',
    },
    {
      id: 'w2_colossus_quake',
      classId: 'Warrior',
      slot: 3,
      tier: 2,
      unlockLevel: 15,
      hitLines: 4,
      name: 'Colossus Quake Roar',
      keyHint: '3',
      icon: '🌋',
      mpCost: 34,
      cooldown: 15.0,
      baseMinDmg: 15,
      baseMaxDmg: 28,
      reach: 7.2,
      kind: 'warcry_aoe',
      description: 'Cataclysmic 4-hit earthquake shockwave + 10s Warlord Aura! 15s CD.',
    },
  ],
  Mage: [
    {
      id: 'm2_astral_lance',
      classId: 'Mage',
      slot: 0,
      tier: 2,
      unlockLevel: 15,
      name: 'Astral Lance',
      keyHint: 'J / LMB',
      icon: '🌟',
      mpCost: 0,
      cooldown: 0.34,
      baseMinDmg: 5,
      baseMaxDmg: 13,
      reach: 9.2,
      shots: 2,
      kind: 'projectile',
      description: 'Evolved twin-spark starlight lance with longer range and burst.',
    },
    {
      id: 'm2_supernova_meteor',
      classId: 'Mage',
      slot: 1,
      tier: 2,
      unlockLevel: 15,
      name: 'Supernova Meteor',
      keyHint: 'L / RMB',
      icon: '☄',
      mpCost: 24,
      cooldown: 3.0,
      baseMinDmg: 14,
      baseMaxDmg: 26,
      reach: 10.0,
      kind: 'fireball',
      description: 'Colossal volatile meteor that detonates in a huge supernova blast.',
    },
    {
      id: 'm2_glacial_rift',
      classId: 'Mage',
      slot: 2,
      tier: 2,
      unlockLevel: 15,
      hitLines: 2,
      name: 'Glacial Rift Blink',
      keyHint: '2',
      icon: '❄',
      mpCost: 20,
      cooldown: 4.0,
      baseMinDmg: 8,
      baseMaxDmg: 15,
      reach: 4.9,
      kind: 'blink',
      description: 'Rips through space with dual frost explosions at takeoff and arrival.',
    },
    {
      id: 'm2_tempest_storm',
      classId: 'Mage',
      slot: 3,
      tier: 2,
      unlockLevel: 15,
      hitLines: 4,
      name: 'Tempest Arc Storm',
      keyHint: '3',
      icon: '⛈',
      mpCost: 36,
      cooldown: 15.0,
      baseMinDmg: 17,
      baseMaxDmg: 31,
      reach: 9.4,
      kind: 'chain_lightning',
      description: 'Unleashes 4-hit cataclysmic chain lightning through up to 6 foes! 15s CD.',
    },
  ],
  Archer: [
    {
      id: 'a2_starlight_piercer',
      classId: 'Archer',
      slot: 0,
      tier: 2,
      unlockLevel: 15,
      name: 'Starlight Piercer',
      keyHint: 'J / LMB',
      icon: '✨',
      mpCost: 0,
      cooldown: 0.28,
      baseMinDmg: 5,
      baseMaxDmg: 13,
      reach: 10.0,
      shots: 2,
      kind: 'arrow',
      description: 'Twin-feathered starlight twin-shot with rapid draw and crisp crit.',
    },
    {
      id: 'a2_phoenix_volley',
      classId: 'Archer',
      slot: 1,
      tier: 2,
      unlockLevel: 15,
      name: 'Phoenix Fan Volley',
      keyHint: 'L / RMB',
      icon: '🦅',
      mpCost: 24,
      cooldown: 3.0,
      baseMinDmg: 11,
      baseMaxDmg: 21,
      reach: 9.8,
      kind: 'volley',
      description: 'Fires an evolved 7-arrow phoenix fan of scorching flame arrows.',
    },
    {
      id: 'a2_phantom_vault',
      classId: 'Archer',
      slot: 2,
      tier: 2,
      unlockLevel: 15,
      name: 'Gale Phantom Vault',
      keyHint: '2',
      icon: '🌪',
      mpCost: 20,
      cooldown: 4.0,
      baseMinDmg: 10,
      baseMaxDmg: 19,
      reach: 4.2,
      kind: 'vault_shot',
      description: 'High-arc wind vault unleashing a 5-arrow blazing fan mid-air.',
    },
    {
      id: 'a2_celestial_barrage',
      classId: 'Archer',
      slot: 3,
      tier: 2,
      unlockLevel: 15,
      hitLines: 4,
      name: 'Celestial Arrow Barrage',
      keyHint: '3',
      icon: '🌠',
      mpCost: 36,
      cooldown: 15.0,
      baseMinDmg: 16,
      baseMaxDmg: 29,
      reach: 7.8,
      kind: 'arrow_rain',
      description: 'Rains down a giant 4-hit celestial barrage across a massive zone! 15s CD.',
    },
  ],
};

// 3rd Arch Sigma Skills — unlocked at Level 30 (THIRD_JOB_LEVEL).
// Every tier-3 skill deals exactly TIER3_DAMAGE_MULT × the tier-2 skill in the same slot, counting hit lines and shots:
// getScaledSkillDamage derives tier-3 damage from the tier-2 counterpart, so baseMinDmg/baseMaxDmg below mirror tier 2
// and are not read for tier 3.
export const TIER3_DAMAGE_MULT = 2;
/** Warrior Iron Bastion: +50% DEF and +50% max HP for this many seconds, plus a full heal on cast. */
export const IRON_BASTION_DURATION = 12;
export const IRON_BASTION_BONUS = 0.5;
/** Archer Venom Volley poison: 3% max HP per second for 5 s and a 50% slow. Bosses take 0.5% per second (2.5% per cast). */
export const VENOM_DURATION = 5;
export const VENOM_HP_PER_SEC = 0.03;
export const VENOM_BOSS_HP_PER_SEC = 0.005;
export const VENOM_SLOW_FACTOR = 0.5;
/**
 * Archer Skyfall Arrow Ring. The leap peaks SKYFALL_JUMP_HEIGHT above the ground (3× the old ~0.71 m hop), hovers
 * there for SKYFALL_HOVER_TIME, then glides down no faster than SKYFALL_GLIDE_SPEED. From the peak the ring rains
 * SKYFALL_WAVES waves of arrows SKYFALL_WAVE_INTERVAL apart (2.4 s of rain, 2 s longer than the old single volley);
 * each wave is one hit line, so the skill's hitLines equals SKYFALL_WAVES and the cast total stays 2× tier 2.
 */
// Launch height for v = sqrt(2gh); the 60 Hz integration peaks ~0.09 m lower, at ~2.14 m (3 × 0.71 m).
export const SKYFALL_JUMP_HEIGHT = 2.23;
export const SKYFALL_HOVER_TIME = 1.2;
export const SKYFALL_GLIDE_SPEED = 6;
export const SKYFALL_WAVES = 6;
export const SKYFALL_WAVE_INTERVAL = 0.4;
export const SKYFALL_RADIUS = 3.5;
/** Archer Ricochet Comet Arrow: ricochets to fresh enemies after the first hit (6 enemies per cast). */
export const RICOCHET_BOUNCES = 5;
/** The comet arrow's flight speed and homing: it turns at most this many rad/s, rising the longer a leg lasts. */
export const RICOCHET_SPEED = 18;
export const RICOCHET_TURN_RATE = 7;
export const RICOCHET_TURN_ACCEL = 16;
/** Seconds one leg may last before the arrow gives up, and how far it looks for its next target after a hit. */
export const RICOCHET_LEG_TIME = 1.6;
export const RICOCHET_SEEK_RANGE = 9;
/** Mage Aether Beam: MP drained per second while the beam is held. At 0 MP the Mage casts Astral Lance instead. */
export const AETHER_BEAM_MP_PER_SEC = 6;
/**
 * The beam pulses this many times as often as the slot's cast cooldown (twice per Astral Lance cast). Each enemy is hit
 * the moment the beam touches it, then once per pulse interval while it stays in the beam.
 */
export const AETHER_BEAM_PULSE_SPEEDUP = 2;
/** Mage Tidal Surge knockback distance (metres). */
export const TIDAL_PUSH_DISTANCE = 2;
/**
 * Mage Tidal Surge wave shape, shared by the hit test (src/sim/tidalWave.ts) and the wave VFX. The wave is a wedge
 * whose sides meet TIDAL_APEX_BACK metres behind the caster: at `along` metres ahead it is
 * TIDAL_SPREAD × (along + TIDAL_APEX_BACK) wide on each side, out to TIDAL_REACH (1.8 m half-width at the hero,
 * 7.2 m at full reach). It contains both the old 7 m, 42° hit cone and the old drawn wall (0.6 + 0.75 m per metre). The drawn wall travels out over TIDAL_WAVE_TIME and is TIDAL_WAVE_DEPTH of its apex distance deep.
 */
export const TIDAL_REACH = 9;
export const TIDAL_APEX_BACK = 3;
export const TIDAL_SPREAD = 0.6;
export const TIDAL_WAVE_TIME = 0.42;
export const TIDAL_WAVE_DEPTH = 0.09;
/** Mage Rime Spirit: lifetime and seconds between frost bolts. */
export const ICE_SPIRIT_LIFETIME = 12;
export const ICE_SPIRIT_ATTACK_INTERVAL = 1.2;
/** Share of Rime Spirit's cast damage carried by each frost bolt (one bolt = one Glacial Rift Blink cast). */
export const ICE_SPIRIT_BOLT_SHARE = 0.5;
/**
 * Mage Inferno Pulse radius: 25% wider than a circle covering 70% of the default 16:9 camera view (≈11.55 m).
 * Its ground ellipse now spans past every screen edge and covers ~93% of the view; only the corners stay clear.
 */
export const INFERNO_PULSE_RADIUS = Number((screenCoverRadius(0.7) * 1.25).toFixed(2));
/** Warrior Twin Wing Scissor: seconds the wing swords charge before they shear forward. */
export const WING_CHARGE_TIME = 1.4;
/** Twin Wing Scissor reach and cone half-arc (degrees): 25% beyond 1.2× Inferno Triple Cleave (5.95 m, 68°, +15%). */
export const WING_SCISSOR_REACH = Number((5.95 * 1.15 * 1.2 * 1.25).toFixed(4));
export const WING_SCISSOR_HALF_ARC_DEG = Number((68 * 1.15 * 1.2 * 1.25).toFixed(2));

export const CLASS_SKILLS_TIER3: Record<PlayerClass, [SkillDef, SkillDef, SkillDef, SkillDef]> = {
  Warrior: [
    {
      id: 'w3_tempest_thrust',
      classId: 'Warrior',
      slot: 0,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: 3,
      name: 'Tempest Thrust',
      keyHint: 'J / LMB',
      icon: '🗡',
      mpCost: 0,
      cooldown: 0.34,
      baseMinDmg: 4,
      baseMaxDmg: 11,
      reach: 4.2,
      kind: 'rapid_thrust',
      description: 'Three lightning-fast blade thrusts straight ahead, piercing every foe in the line.',
    },
    {
      id: 'w3_inferno_cleave',
      classId: 'Warrior',
      slot: 1,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: 3,
      name: 'Inferno Triple Cleave',
      keyHint: 'L / RMB',
      icon: '🔥',
      mpCost: 28,
      cooldown: 3.0,
      baseMinDmg: 8,
      baseMaxDmg: 15,
      reach: Number((5.95 * 1.15).toFixed(4)),
      kind: 'flaming_melee',
      description: 'Solar Triple Cleave reborn: 15% wider and longer, trailing storms of embers.',
    },
    {
      id: 'w3_iron_bastion',
      classId: 'Warrior',
      slot: 2,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: 2,
      name: 'Iron Bastion',
      keyHint: '2',
      icon: '🛡',
      mpCost: 30,
      cooldown: 30.0,
      baseMinDmg: 11,
      baseMaxDmg: 21,
      reach: 3.6,
      kind: 'guard_buff',
      description: `Full heal, +50% DEF and +50% Max HP for ${IRON_BASTION_DURATION}s. The stance shockwave strikes nearby foes. 30s CD.`,
    },
    {
      id: 'w3_twin_wing_scissor',
      classId: 'Warrior',
      slot: 3,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: 7,
      name: 'Twin Wing Scissor',
      keyHint: '3',
      icon: '✂',
      mpCost: 40,
      cooldown: 15.0,
      baseMinDmg: 15,
      baseMaxDmg: 28,
      reach: WING_SCISSOR_REACH,
      kind: 'wing_scissor',
      description: 'Raises a water sword and a flame sword like wings, then shears them shut: 7 hits on every foe. 15s CD.',
    },
  ],
  Mage: [
    {
      id: 'm3_aether_beam',
      classId: 'Mage',
      slot: 0,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: 2,
      name: 'Aether Beam',
      keyHint: 'J / LMB',
      icon: '🔆',
      mpCost: 0,
      cooldown: 0.34,
      baseMinDmg: 5,
      baseMaxDmg: 13,
      reach: 9.2,
      kind: 'arcane_beam',
      description: `Hold for a constant piercing beam that burns foes the moment it touches them (drains ${AETHER_BEAM_MP_PER_SEC} MP/s). At 0 MP you fire Astral Lance instead.`,
    },
    {
      id: 'm3_tidal_surge',
      classId: 'Mage',
      slot: 1,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      name: 'Tidal Surge',
      keyHint: 'L / RMB',
      icon: '🌊',
      mpCost: 26,
      cooldown: 3.0,
      baseMinDmg: 14,
      baseMaxDmg: 26,
      reach: TIDAL_REACH,
      kind: 'tidal_wave',
      description: `A crashing wave of water that hurls every foe it hits ${TIDAL_PUSH_DISTANCE}m back.`,
    },
    {
      id: 'm3_rime_spirit',
      classId: 'Mage',
      slot: 2,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      name: 'Rime Spirit',
      keyHint: '2',
      icon: '❄',
      mpCost: 30,
      cooldown: 20.0,
      baseMinDmg: 8,
      baseMaxDmg: 15,
      reach: 7.5,
      kind: 'summon_spirit',
      description: `Summons a floating ice centurion for ${ICE_SPIRIT_LIFETIME}s that hurls ice javelins at nearby foes. 20s CD.`,
    },
    {
      id: 'm3_inferno_pulse',
      classId: 'Mage',
      slot: 3,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: 4,
      name: 'Inferno Pulse',
      keyHint: '3',
      icon: '💥',
      mpCost: 44,
      cooldown: 15.0,
      baseMinDmg: 17,
      baseMaxDmg: 31,
      reach: INFERNO_PULSE_RADIUS,
      kind: 'fire_pulse',
      description: 'A four-hit eruption brands the ground where you cast. Enemies inside the fire circle burn once per second for five seconds.',
    },
  ],
  Archer: [
    {
      id: 'a3_storm_burst',
      classId: 'Archer',
      slot: 0,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      shots: 3,
      name: 'Storm Burst Shot',
      keyHint: 'J / LMB',
      icon: '➹',
      mpCost: 0,
      cooldown: 0.28,
      baseMinDmg: 5,
      baseMaxDmg: 13,
      reach: 10.0,
      kind: 'arrow_burst',
      description: 'Looses a rapid burst of three arrows down the same line.',
    },
    {
      id: 'a3_venom_volley',
      classId: 'Archer',
      slot: 1,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      name: 'Venom Volley',
      keyHint: 'L / RMB',
      icon: '☠',
      mpCost: 26,
      cooldown: 3.0,
      baseMinDmg: 11,
      baseMaxDmg: 21,
      reach: 9.8,
      kind: 'poison_volley',
      description: '3 poison arrows: 3% Max HP/s for 5s and 50% slow (bosses: 0.5%/s).',
    },
    {
      id: 'a3_skyfall_ring',
      classId: 'Archer',
      slot: 2,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      hitLines: SKYFALL_WAVES,
      name: 'Skyfall Arrow Ring',
      keyHint: '2',
      icon: '🎯',
      mpCost: 26,
      cooldown: 6.0,
      baseMinDmg: 10,
      baseMaxDmg: 19,
      reach: 9.0,
      kind: 'sky_volley',
      description: `Leap high, hover and rain a 7m ring of arrows on the cursor for ${(SKYFALL_WAVES * SKYFALL_WAVE_INTERVAL).toFixed(1)}s (${SKYFALL_WAVES} waves).`,
    },
    {
      id: 'a3_ricochet_comet',
      classId: 'Archer',
      slot: 3,
      tier: 3,
      unlockLevel: THIRD_JOB_LEVEL,
      name: 'Ricochet Comet Arrow',
      keyHint: '3',
      icon: '☄',
      mpCost: 40,
      cooldown: 15.0,
      baseMinDmg: 16,
      baseMaxDmg: 29,
      reach: 9.0,
      kind: 'bounce_arrow',
      description: `A homing comet arrow that ricochets between enemies ${RICOCHET_BOUNCES} times. 15s CD.`,
    },
  ],
};

/** Damage instances a single target takes from one cast: hit lines × converging shots. */
export function skillStrikes(skill: Readonly<SkillDef>): number {
  return (skill.hitLines ?? 1) * (skill.shots ?? 1);
}

export function getActiveClassSkills(
  className: PlayerClass,
  jobTier: 1 | 2 | 3 = 1,
): [SkillDef, SkillDef, SkillDef, SkillDef] {
  return jobTier === 3
    ? CLASS_SKILLS_TIER3[className]
    : jobTier === 2
      ? CLASS_SKILLS_TIER2[className]
      : CLASS_SKILLS[className];
}

// ============================================================================
// SOCIAL HIERARCHY RANKS
// ============================================================================
export const SOCIAL_RANKS: Array<{ name: string; minLevel: number; minBossKills: number; bonusAtk: number }> = [
  { name: 'Wanderer', minLevel: 1, minBossKills: 0, bonusAtk: 0 },
  { name: 'Pathfinder', minLevel: 5, minBossKills: 0, bonusAtk: 2 },
  { name: 'Trailblazer', minLevel: 12, minBossKills: 0, bonusAtk: 4 },
  { name: 'Realm Guardian', minLevel: 20, minBossKills: 0, bonusAtk: 7 },
  { name: 'Skybreaker', minLevel: 35, minBossKills: 0, bonusAtk: 11 },
  { name: 'Starwarden', minLevel: 50, minBossKills: 0, bonusAtk: 16 },
  { name: 'Rift Champion', minLevel: 70, minBossKills: 0, bonusAtk: 24 },
  { name: 'Celestial Paragon', minLevel: 85, minBossKills: 0, bonusAtk: 34 },
  { name: 'Ascended Legend', minLevel: 100, minBossKills: 0, bonusAtk: 48 },
];

export function computeSocialRank(level: number, bossKills: number): { name: string; bonusAtk: number } {
  let best = SOCIAL_RANKS[0];
  for (const r of SOCIAL_RANKS) {
    if (level >= r.minLevel && bossKills >= r.minBossKills) {
      best = r;
    }
  }
  return best;
}

// ============================================================================
// 125+ CLASS-EXCLUSIVE EQUIPMENT, CONSUMABLES, MOB DROPS & QUEST ITEMS
// Every equipment item is strictly class-exclusive (`classReq`).
// Only the rare `Sigma Trace` contains the word "Sigma".
// ============================================================================
export const ITEMS: ItemDef[] = [
  ...FRONTIER_ITEMS,
  ...HOT_DOG_ITEMS,
  ...EXPANSION_ITEMS,
  // --- STARTER TORN RAG CLOTHES (EVERY NEW CHARACTER STARTS IN TORN RAGS!) ---
  { id: 'warrior_rags', name: 'Torn Burlap Rags', icon: '🧶', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 8, sellValue: 2, description: 'Frayed, torn-up Warrior starter rags.', stats: { def: 1, maxHp: 2 } },
  { id: 'mage_rags', name: 'Torn Linen Rags', icon: '🧶', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'common', levelReq: 1, price: 8, sellValue: 2, description: 'Patched, torn-up Mage starter rags.', stats: { def: 1, maxMp: 4 } },
  { id: 'archer_rags', name: 'Torn Travel Rags', icon: '🧶', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'common', levelReq: 1, price: 8, sellValue: 2, description: 'Shredded, torn-up Archer starter rags.', stats: { def: 1, critChance: 0.01 } },
  { id: 'warrior_rag_wraps', name: 'Frayed Foot Wraps', icon: '🩹', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 6, sellValue: 2, description: 'Rough torn cloth wrapped around feet.', stats: { moveSpeed: 0.08 } },
  { id: 'mage_rag_wraps', name: 'Worn Cloth Wraps', icon: '🩹', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'common', levelReq: 1, price: 6, sellValue: 2, description: 'Tattered Mage foot wraps.', stats: { moveSpeed: 0.08, maxMp: 2 } },
  { id: 'archer_rag_wraps', name: 'Torn Trail Wraps', icon: '🩹', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'common', levelReq: 1, price: 6, sellValue: 2, description: 'Worn-out scout foot bindings.', stats: { moveSpeed: 0.1 } },

  // --- DIVERSE CLASS-EXCLUSIVE MONSTER & QUEST POOL EXPANSION (21 NEW ITEMS!) ---
  // Warrior additions (7)
  { id: 'slime_guard_helm', name: 'Gel-Tempered Cap', icon: '🟢', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'uncommon', levelReq: 2, price: 90, sellValue: 36, description: 'Rare Green Slime Warrior helmet.', stats: { def: 2, maxHp: 12 }, exclusiveFrom: 'slime' },
  { id: 'spore_buckler_ring', name: 'Mycelium Iron Ring', icon: '🍄', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'uncommon', levelReq: 3, price: 135, sellValue: 54, description: 'Rare Forest Mushroom Warrior ring.', stats: { atk: 3, maxHp: 14 }, exclusiveFrom: 'mushroom' },
  { id: 'frost_vanguard_plate', name: 'Glacier Vanguard Plate', icon: '❄', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'rare', levelReq: 6, price: 310, sellValue: 124, description: 'Rare Frost Wolf Warrior breastplate.', stats: { def: 6, maxHp: 30, atk: 3 }, exclusiveFrom: 'frost_wolf' },
  { id: 'bat_iron_greaves', name: 'Duskstride Sabatons', icon: '🦇', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'rare', levelReq: 6, price: 250, sellValue: 100, description: 'Rare Shadow Bat Warrior greaves.', stats: { def: 4, moveSpeed: 0.45, maxHp: 16 }, exclusiveFrom: 'bat' },
  { id: 'caldera_war_axe', name: 'Caldera War Axe', icon: '🪓', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'epic', levelReq: 11, price: 580, sellValue: 230, description: 'Rare Magma Golem cleaving battleaxe.', stats: { atk: 24, critChance: 0.09 }, exclusiveFrom: 'magma_golem' },
  { id: 'sky_paladin_plate', name: 'Aethermoor Skyplate', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'epic', levelReq: 14, price: 760, sellValue: 305, description: 'Rare Cloud Zombie floating-town plate.', stats: { def: 11, maxHp: 56, atk: 5 }, exclusiveFrom: 'cloud_zombie' },
  { id: 'storm_titan_ring', name: 'Thunderhead Signet', icon: '⛈', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'legendary', levelReq: 15, price: 1450, sellValue: 580, description: 'Rare Winged Cloud Slime Warrior relic.', stats: { atk: 15, def: 6, maxHp: 46, critChance: 0.1 }, exclusiveFrom: 'cloud_slime' },

  // Mage additions (7)
  { id: 'goblin_totem_wand', name: 'Goblin Hex Rod', icon: '🪄', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'uncommon', levelReq: 2, price: 95, sellValue: 38, description: 'Rare Baby Goblin Mage wand.', stats: { atk: 5, maxMp: 16, critChance: 0.03 }, exclusiveFrom: 'goblin' },
  { id: 'slime_mana_slippers', name: 'Dewdrop Slippers', icon: '🟢', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'uncommon', levelReq: 2, price: 95, sellValue: 38, description: 'Rare Green Slime Mage footwear.', stats: { def: 1, maxMp: 16, moveSpeed: 0.35 }, exclusiveFrom: 'slime' },
  { id: 'frost_sage_diadem', name: 'Glacier Sage Circlet', icon: '❄', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'rare', levelReq: 5, price: 230, sellValue: 92, description: 'Rare Snow Slime Mage circlet.', stats: { def: 3, maxMp: 28, atk: 3 }, exclusiveFrom: 'snow_slime' },
  { id: 'crypt_spell_tome', name: 'Lichbone Focus Ring', icon: '💀', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'rare', levelReq: 7, price: 290, sellValue: 116, description: 'Rare Armored Skeleton Mage signet.', stats: { atk: 6, maxMp: 32, critChance: 0.06 }, exclusiveFrom: 'skeleton' },
  { id: 'magma_weaver_boots', name: 'Cinderweave Slippers', icon: '🌋', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'epic', levelReq: 11, price: 470, sellValue: 188, description: 'Rare Magma Golem Mage slippers.', stats: { def: 5, maxMp: 36, moveSpeed: 0.55 }, exclusiveFrom: 'magma_golem' },
  { id: 'cloud_mystic_crown', name: 'Nimbus Mystic Hat', icon: '☁', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'epic', levelReq: 14, price: 720, sellValue: 288, description: 'Rare Winged Cloud Slime Mage hat.', stats: { def: 6, maxMp: 48, atk: 8, critChance: 0.08 }, exclusiveFrom: 'cloud_slime' },
  { id: 'zephyr_spell_ring', name: 'Aether Gale Band', icon: '💨', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'legendary', levelReq: 15, price: 1420, sellValue: 568, description: 'Rare Cloud Zombie arcane ring.', stats: { atk: 16, maxMp: 60, critChance: 0.13 }, exclusiveFrom: 'cloud_zombie' },

  // Archer additions (7)
  { id: 'goblin_slingshot_bow', name: 'Scrapwood Shortbow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'uncommon', levelReq: 2, price: 95, sellValue: 38, description: 'Rare Baby Goblin recurve bow.', stats: { atk: 5, critChance: 0.07 }, exclusiveFrom: 'goblin' },
  { id: 'spore_stalker_hood', name: 'Sporecap Ranger Hood', icon: '🍄', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'uncommon', levelReq: 3, price: 125, sellValue: 50, description: 'Rare Forest Mushroom Archer hood.', stats: { def: 2, critChance: 0.06, moveSpeed: 0.25 }, exclusiveFrom: 'mushroom' },
  { id: 'dusk_feather_bow', name: 'Nightwing Longbow', icon: '🦇', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'rare', levelReq: 6, price: 270, sellValue: 108, description: 'Rare Shadow Bat Archer longbow.', stats: { atk: 13, critChance: 0.12 }, exclusiveFrom: 'bat' },
  { id: 'alpine_scout_cap', name: 'Snowpeak Fur Cap', icon: '❄', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'rare', levelReq: 5, price: 210, sellValue: 84, description: 'Rare Snow Goblin Archer cap.', stats: { def: 3, atk: 3, critChance: 0.07 }, exclusiveFrom: 'snow_goblin' },
  { id: 'bone_hunter_vest', name: 'Crypt Stalker Vest', icon: '💀', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'rare', levelReq: 7, price: 320, sellValue: 128, description: 'Rare Armored Skeleton Archer vest.', stats: { def: 6, maxHp: 24, critChance: 0.08 }, exclusiveFrom: 'skeleton' },
  { id: 'cloud_ranger_coat', name: 'Stratus Ranger Coat', icon: '🌫', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'epic', levelReq: 14, price: 740, sellValue: 296, description: 'Rare Cloud Zombie Archer trenchcoat.', stats: { def: 8, maxHp: 38, critChance: 0.12, moveSpeed: 0.4 }, exclusiveFrom: 'cloud_zombie' },
  { id: 'sky_hawk_ring', name: 'Skyhawk Precision Band', icon: '🦅', category: 'equipment', slot: 'accessory', classReq: 'Archer', rarity: 'legendary', levelReq: 15, price: 1440, sellValue: 576, description: 'Rare Winged Cloud Slime Archer ring.', stats: { atk: 15, critChance: 0.16, moveSpeed: 0.45 }, exclusiveFrom: 'cloud_slime' },

  // --- WEAPONS: WARRIOR EXCLUSIVE (11) ---
  { id: 'rusty_blade', name: 'Rusty Shortsword', icon: '🗡', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 25, sellValue: 10, description: 'Well-worn Warrior training steel.', stats: { atk: 2 } },
  { id: 'iron_broadsword', name: 'Iron Broadsword', icon: '⚔', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'common', levelReq: 2, price: 65, sellValue: 26, description: 'Balanced forged iron blade.', stats: { atk: 4 } },
  { id: 'goblin_club', name: 'Spiked Goblin Club', icon: '🏏', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'uncommon', levelReq: 2, price: 85, sellValue: 34, description: 'Exclusive Baby Goblin drop.', stats: { atk: 5, critChance: 0.04 }, exclusiveFrom: 'goblin' },
  { id: 'highland_claymore', name: 'Highland Claymore', icon: '⚔', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'uncommon', levelReq: 4, price: 140, sellValue: 55, description: 'Heavy two-handed meadow steel.', stats: { atk: 7, maxHp: 6 } },
  { id: 'maple_sword', name: 'Maple Leaf Sword', icon: '🍁', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'rare', levelReq: 5, price: 260, sellValue: 104, description: 'Autumn blade with balanced crit.', stats: { atk: 12, critChance: 0.08, maxHp: 12 } },
  { id: 'icicle_club', name: 'Frostbite Cleaver', icon: '❄', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'rare', levelReq: 5, price: 220, sellValue: 88, description: 'Chilled blade dropped by Snow Goblins.', stats: { atk: 10, critChance: 0.06 }, exclusiveFrom: 'snow_goblin' },
  { id: 'knights_greatsword', name: 'Knight Broadsword', icon: '🗡', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'rare', levelReq: 7, price: 300, sellValue: 120, description: 'Dropped by Armored Skeletons.', stats: { atk: 13, def: 2 }, exclusiveFrom: 'skeleton' },
  { id: 'cinder_edge', name: 'Cinder Edge', icon: '🔥', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'epic', levelReq: 10, price: 480, sellValue: 190, description: 'Volcanic basalt-forged warblade.', stats: { atk: 18, critChance: 0.08 } },
  { id: 'magma_hammer', name: 'Magma Golem Hammer', icon: '🔨', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'epic', levelReq: 12, price: 620, sellValue: 250, description: 'Exclusive Magma Golem drop.', stats: { atk: 22, maxHp: 18 }, exclusiveFrom: 'magma_golem' },
  { id: 'inferno_greatsword', name: 'Ignis Greatsword', icon: '🔥', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'legendary', levelReq: 12, price: 1200, sellValue: 500, description: 'Boss relic forged in the heart of Ignis Rex.', stats: { atk: 30, critChance: 0.14, maxHp: 25 }, exclusiveFrom: 'ignis_rex' },
  { id: 'sovereign_blade', name: 'Sovereign Warblade', icon: '👑', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'legendary', levelReq: 18, price: 1800, sellValue: 750, description: 'Pinnacle steel forged for grand champions.', stats: { atk: 38, def: 5, critChance: 0.16 } },

  // --- WEAPONS: MAGE EXCLUSIVE (10) ---
  { id: 'oak_wand', name: 'Apprentice Oak Wand', icon: '🪄', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'common', levelReq: 1, price: 25, sellValue: 10, description: 'Channels starter arcane sparks.', stats: { atk: 2, maxMp: 8 } },
  { id: 'sapphire_staff', name: 'Sapphire Staff', icon: '🔮', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'common', levelReq: 2, price: 70, sellValue: 28, description: 'Polished blue focus crystal.', stats: { atk: 4, maxMp: 14 } },
  { id: 'spore_staff', name: 'Sporebloom Rod', icon: '🍄', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'uncommon', levelReq: 3, price: 120, sellValue: 48, description: 'Exclusive Forest Mushroom drop.', stats: { atk: 6, maxMp: 18 }, exclusiveFrom: 'mushroom' },
  { id: 'maple_staff', name: 'Maple Wisdom Staff', icon: '🍁', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'rare', levelReq: 5, price: 260, sellValue: 104, description: 'Channels golden autumn mana effortlessly.', stats: { atk: 12, maxMp: 32, critChance: 0.07 } },
  { id: 'glacial_orb_staff', name: 'Glacial Orb Staff', icon: '❄', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'rare', levelReq: 5, price: 230, sellValue: 92, description: 'Exclusive Snow Slime crystal focus.', stats: { atk: 10, maxMp: 26, critChance: 0.05 }, exclusiveFrom: 'snow_slime' },
  { id: 'shadow_scepter', name: 'Nightwing Scepter', icon: '🦇', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'rare', levelReq: 6, price: 260, sellValue: 105, description: 'Carved from Shadow Bat essence.', stats: { atk: 12, critChance: 0.09 }, exclusiveFrom: 'bat' },
  { id: 'stormcaller_staff', name: 'Stormcaller Spire', icon: '⚡', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'epic', levelReq: 9, price: 460, sellValue: 185, description: 'Crackles with highland thunder.', stats: { atk: 17, maxMp: 35, critChance: 0.08 } },
  { id: 'obsidian_catalyst', name: 'Obsidian Catalyst', icon: '🌋', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'epic', levelReq: 12, price: 620, sellValue: 250, description: 'Draws raw heat from volcanic vents.', stats: { atk: 23, maxMp: 42 } },
  { id: 'phoenix_staff', name: 'Phoenix Archstaff', icon: '🔥', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'legendary', levelReq: 12, price: 1200, sellValue: 500, description: 'Ignis Rex boss drop pulsing with flame.', stats: { atk: 31, maxMp: 60, critChance: 0.14 }, exclusiveFrom: 'ignis_rex' },
  { id: 'astral_scepter', name: 'Astral Sovereign Scepter', icon: '✨', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'legendary', levelReq: 18, price: 1800, sellValue: 750, description: 'Commands pure starlight.', stats: { atk: 39, maxMp: 80, critChance: 0.16 } },

  // --- WEAPONS: ARCHER EXCLUSIVE (10) ---
  { id: 'hunting_bow', name: 'Meadow Shortbow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'common', levelReq: 1, price: 25, sellValue: 10, description: 'Light ash wood starter bow.', stats: { atk: 2, critChance: 0.04 } },
  { id: 'ash_recurve', name: 'Ash Recurve Bow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'common', levelReq: 2, price: 70, sellValue: 28, description: 'Snappy recurve limbs for faster draw.', stats: { atk: 4, critChance: 0.06 } },
  { id: 'hunter_longbow', name: 'Highland Longbow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'uncommon', levelReq: 4, price: 150, sellValue: 60, description: 'Long-range scout bow.', stats: { atk: 7, critChance: 0.08 } },
  { id: 'maple_bow', name: 'Maple Soul Bow', icon: '🍁', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'rare', levelReq: 5, price: 260, sellValue: 104, description: 'Swift autumn recurve bow.', stats: { atk: 12, critChance: 0.12, moveSpeed: 0.3 } },
  { id: 'frostfang_bow', name: 'Frostfang Warbow', icon: '🐺', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'rare', levelReq: 6, price: 280, sellValue: 112, description: 'Exclusive Frost Wolf bone bow.', stats: { atk: 12, critChance: 0.11 }, exclusiveFrom: 'frost_wolf' },
  { id: 'bone_composite', name: 'Skeletal Composite Bow', icon: '💀', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'rare', levelReq: 8, price: 340, sellValue: 136, description: 'Reinforced with ancient ribs.', stats: { atk: 14, critChance: 0.1 } },
  { id: 'windrunner_bow', name: 'Windrunner Bow', icon: '💨', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'epic', levelReq: 10, price: 500, sellValue: 200, description: 'Featherlight emerald bow.', stats: { atk: 19, moveSpeed: 0.45, critChance: 0.12 } },
  { id: 'cinder_shortbow', name: 'Cinderflame Bow', icon: '🔥', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'epic', levelReq: 12, price: 640, sellValue: 255, description: 'Ignites arrows mid-flight.', stats: { atk: 23, critChance: 0.13 } },
  { id: 'sunfire_longbow', name: 'Sunfire Greatbow', icon: '☀', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'legendary', levelReq: 12, price: 1200, sellValue: 500, description: 'Ignis Rex boss relic bow.', stats: { atk: 30, critChance: 0.18, moveSpeed: 0.4 }, exclusiveFrom: 'ignis_rex' },
  { id: 'horizon_greatbow', name: 'Horizon Greatbow', icon: '👑', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'legendary', levelReq: 18, price: 1800, sellValue: 750, description: 'Never misses its mark.', stats: { atk: 37, critChance: 0.22, moveSpeed: 0.55 } },

  // --- HELMETS: CLASS-EXCLUSIVE (14) ---
  { id: 'red_bandana', name: 'Crimson Fighter Bandana', icon: '🎀', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 45, sellValue: 18, description: 'Classic Warrior training headband.', stats: { atk: 1, def: 1, maxHp: 6 } },
  { id: 'blue_bandana', name: 'Sapphire Mystic Headband', icon: '🎀', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'common', levelReq: 1, price: 45, sellValue: 18, description: 'Arcane focus band for novice Mages.', stats: { def: 1, maxMp: 12 } },
  { id: 'green_bandana', name: 'Maple Green Bandana', icon: '🎀', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'common', levelReq: 1, price: 45, sellValue: 18, description: 'Iconic Archer scout headband.', stats: { def: 1, maxHp: 5, moveSpeed: 0.18 } },
  { id: 'leather_cap', name: 'Scout Leather Cap', icon: '🧢', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'common', levelReq: 2, price: 65, sellValue: 26, description: 'Stitched ranger cap for sharp aim.', stats: { def: 1, maxHp: 6, critChance: 0.03 } },
  { id: 'iron_helm', name: 'Iron Knight Helm', icon: '🪖', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'common', levelReq: 3, price: 85, sellValue: 34, description: 'Sturdy forged steel helmet.', stats: { def: 3, maxHp: 10 } },
  { id: 'arcane_hood', name: 'Starweave Hood', icon: '🧙', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'uncommon', levelReq: 3, price: 95, sellValue: 38, description: 'Boosts Mage mana reserves.', stats: { def: 2, maxMp: 18, atk: 1 } },
  { id: 'bamboo_hat', name: 'Wandering Bamboo Hat', icon: '👒', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'uncommon', levelReq: 3, price: 115, sellValue: 46, description: 'Classic ranger hat (+Speed & Crit).', stats: { def: 2, moveSpeed: 0.35, critChance: 0.04 } },
  { id: 'ranger_cowl', name: 'Forest Ranger Cowl', icon: '🍃', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'uncommon', levelReq: 4, price: 130, sellValue: 52, description: 'Sharpens Archer focus & crit rate.', stats: { def: 2, critChance: 0.06, atk: 2 } },
  { id: 'frost_fur_hood', name: 'Snow Goblin Fur Hood', icon: '❄', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'rare', levelReq: 5, price: 190, sellValue: 76, description: 'Warm frost-woven Mage hood.', stats: { def: 3, maxMp: 24, maxHp: 12 }, exclusiveFrom: 'snow_goblin' },
  { id: 'skeleton_visage', name: 'Knight Steel Visor', icon: '💀', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'rare', levelReq: 7, price: 270, sellValue: 108, description: 'Heavy Warrior visor from Armored Skeletons.', stats: { def: 5, maxHp: 20, atk: 2 }, exclusiveFrom: 'skeleton' },
  { id: 'zakum_style_helm', name: 'Volcanic Sentinel Helm', icon: '🗿', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'epic', levelReq: 10, price: 540, sellValue: 215, description: 'Ancient Warrior stone helm boosting combat power.', stats: { atk: 6, def: 7, maxHp: 32, critChance: 0.06 } },
  { id: 'obsidian_helm', name: 'Obsidian Crown Hood', icon: '🌋', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'epic', levelReq: 11, price: 490, sellValue: 196, description: 'Heat-tempered arcane hood.', stats: { def: 6, maxMp: 38, atk: 5 } },
  { id: 'cinder_mask', name: 'Cinderstalker Visor', icon: '🦅', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'epic', levelReq: 11, price: 490, sellValue: 196, description: 'Volcanic marksman optics.', stats: { def: 5, atk: 6, critChance: 0.1, moveSpeed: 0.25 } },
  { id: 'ignis_crown', name: 'Crown of Ignis Rex', icon: '👑', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'legendary', levelReq: 12, price: 1100, sellValue: 440, description: 'Boss exclusive Warrior crown radiating aura.', stats: { def: 9, atk: 7, maxHp: 38 }, exclusiveFrom: 'ignis_rex' },

  // --- CHEST ARMOR: CLASS-EXCLUSIVE (14) ---
  { id: 'warrior_tunic', name: 'Squire Iron Tunic', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 35, sellValue: 14, description: 'Padded Warrior starter vest.', stats: { def: 2, maxHp: 8 } },
  { id: 'apprentice_robe', name: 'Apprentice Silk Robe', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'common', levelReq: 1, price: 35, sellValue: 14, description: 'Light Mage starter robe.', stats: { def: 1, maxHp: 4, maxMp: 12 } },
  { id: 'cloth_tunic', name: 'Scout Traveler Tunic', icon: '👕', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'common', levelReq: 1, price: 35, sellValue: 14, description: 'Nimble Archer starter tunic.', stats: { def: 1, maxHp: 6, critChance: 0.02 } },
  { id: 'sauna_robe', name: 'Highland Sauna Robe', icon: '🥋', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'uncommon', levelReq: 2, price: 125, sellValue: 50, description: 'Iconic brisk Mage overall!', stats: { def: 2, moveSpeed: 0.45, maxMp: 18 } },
  { id: 'studded_jerkin', name: 'Studded Leather Vest', icon: '🦺', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'common', levelReq: 2, price: 80, sellValue: 32, description: 'Flexible Archer ranger vest.', stats: { def: 2, maxHp: 10, critChance: 0.04 } },
  { id: 'cobalt_robe', name: 'Cobalt Mage Robe', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'uncommon', levelReq: 3, price: 120, sellValue: 48, description: 'Runic cloth woven for Mages.', stats: { def: 2, maxMp: 26, atk: 2 } },
  { id: 'steel_cuirass', name: 'Highland Steel Plate', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'uncommon', levelReq: 4, price: 165, sellValue: 66, description: 'Classic Warrior knight chestplate.', stats: { def: 4, maxHp: 20 } },
  { id: 'pink_cape', name: 'Crimson Vanguard Cape', icon: '🧣', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'rare', levelReq: 6, price: 320, sellValue: 128, description: 'Warrior mantle boosting ATK & HP.', stats: { atk: 5, def: 4, maxHp: 24 } },
  { id: 'wolf_pelt_coat', name: 'Frost Wolf Fur Coat', icon: '🐺', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'rare', levelReq: 6, price: 260, sellValue: 104, description: 'Exclusive Frost Wolf Archer coat.', stats: { def: 5, maxHp: 22, moveSpeed: 0.3, critChance: 0.05 }, exclusiveFrom: 'frost_wolf' },
  { id: 'nightwing_cloak', name: 'Nightwing Spellcloak', icon: '🦇', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'rare', levelReq: 6, price: 280, sellValue: 112, description: 'Shadow Bat exclusive Mage cloak.', stats: { def: 4, maxMp: 30, critChance: 0.08, moveSpeed: 0.25 }, exclusiveFrom: 'bat' },
  { id: 'rusted_plate', name: 'Ancient Knight Plate', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'rare', levelReq: 7, price: 320, sellValue: 128, description: 'Heavy Warrior plate from Armored Skeletons.', stats: { def: 7, maxHp: 34 }, exclusiveFrom: 'skeleton' },
  { id: 'molten_plate', name: 'Molten Basalt Armor', icon: '🌋', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'epic', levelReq: 11, price: 540, sellValue: 215, description: 'Warrior armor forged from Magma Golems.', stats: { def: 9, maxHp: 45, atk: 4 }, exclusiveFrom: 'magma_golem' },
  { id: 'ember_archrobe', name: 'Ember Archmage Robe', icon: '🔥', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'epic', levelReq: 11, price: 540, sellValue: 215, description: 'Channeling robe woven in caldera heat.', stats: { def: 6, maxMp: 55, atk: 7, critChance: 0.08 } },
  { id: 'aegis_mail', name: 'Aegis Sovereign Mail', icon: '👑', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'legendary', levelReq: 15, price: 1400, sellValue: 560, description: 'Peerless golden-navy Warrior armor.', stats: { def: 13, maxHp: 68, atk: 6 } },

  // --- BOOTS: CLASS-EXCLUSIVE (11) ---
  { id: 'warrior_boots', name: 'Soldier Iron Boots', icon: '🥾', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 30, sellValue: 12, description: 'Sturdy Warrior starter boots.', stats: { def: 1, maxHp: 4, moveSpeed: 0.15 } },
  { id: 'mage_slippers', name: 'Arcane Silk Slippers', icon: '🥿', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'common', levelReq: 1, price: 30, sellValue: 12, description: 'Featherlight Mage footwear.', stats: { def: 1, maxMp: 8, moveSpeed: 0.2 } },
  { id: 'leather_boots', name: 'Trailblazer Boots', icon: '🥾', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'common', levelReq: 1, price: 30, sellValue: 12, description: 'Nimble Archer starter boots.', stats: { def: 1, moveSpeed: 0.25 } },
  { id: 'slime_boots', name: 'Bouncy Slime Boots', icon: '🟢', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'uncommon', levelReq: 2, price: 95, sellValue: 38, description: 'Exclusive Slime drop for nimble Archers.', stats: { def: 1, moveSpeed: 0.45, maxHp: 6 }, exclusiveFrom: 'slime' },
  { id: 'snowshoes', name: 'Yellow Snowshoes', icon: '🎿', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'uncommon', levelReq: 3, price: 110, sellValue: 44, description: 'Winter Mage boots with crisp speed.', stats: { def: 2, moveSpeed: 0.45, maxMp: 12 } },
  { id: 'iron_greaves', name: 'Iron Greaves', icon: '🥾', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'uncommon', levelReq: 4, price: 130, sellValue: 52, description: 'Plated Warrior knight greaves.', stats: { def: 3, maxHp: 14 } },
  { id: 'snow_striders', name: 'Frostpeak Striders', icon: '❄', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'rare', levelReq: 5, price: 210, sellValue: 84, description: 'Archer boots gripping icy mountain cliffs.', stats: { def: 3, moveSpeed: 0.55, critChance: 0.04 } },
  { id: 'wind_boots', name: 'Gale Stride Boots', icon: '💨', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'epic', levelReq: 9, price: 380, sellValue: 152, description: 'Swift Archer boots blessed by wind.', stats: { def: 4, moveSpeed: 0.85, critChance: 0.06 } },
  { id: 'arcane_treads', name: 'Starlight Treads', icon: '✨', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'epic', levelReq: 9, price: 380, sellValue: 152, description: 'Hover-light boots for high-tier Mages.', stats: { def: 4, maxMp: 28, moveSpeed: 0.65 } },
  { id: 'obsidian_greaves', name: 'Obsidian Greaves', icon: '🌋', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'epic', levelReq: 11, price: 460, sellValue: 184, description: 'Exclusive Magma Golem Warrior greaves.', stats: { def: 6, maxHp: 26, moveSpeed: 0.35 }, exclusiveFrom: 'magma_golem' },
  { id: 'sovereign_treads', name: 'Sovereign War Treads', icon: '👑', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'legendary', levelReq: 15, price: 1050, sellValue: 420, description: 'Unmatched Warrior speed & stability.', stats: { def: 8, maxHp: 32, moveSpeed: 0.95 } },

  // --- ACCESSORIES: CLASS-EXCLUSIVE (12) ---
  { id: 'copper_ring', name: 'Warrior Copper Band', icon: '💍', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'common', levelReq: 1, price: 40, sellValue: 16, description: 'Forged iron-copper fighter ring.', stats: { atk: 2, maxHp: 6 } },
  { id: 'mana_charm', name: 'Azure Mana Charm', icon: '📿', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'uncommon', levelReq: 2, price: 90, sellValue: 36, description: 'Expands Mage mana pool.', stats: { maxMp: 22, atk: 2 } },
  { id: 'silver_earrings', name: 'Hunter Silver Earring', icon: '💎', category: 'equipment', slot: 'accessory', classReq: 'Archer', rarity: 'uncommon', levelReq: 2, price: 95, sellValue: 38, description: 'Adds crisp Archer precision & crit.', stats: { atk: 3, critChance: 0.05 } },
  { id: 'spore_amulet', name: 'Spore Vitality Charm', icon: '🍄', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'uncommon', levelReq: 3, price: 125, sellValue: 50, description: 'Exclusive Forest Mushroom Warrior charm.', stats: { maxHp: 18, def: 2 }, exclusiveFrom: 'mushroom' },
  { id: 'slime_hunter_medal', name: 'Vanguard Slime Medal', icon: '🏅', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'uncommon', levelReq: 1, price: 100, sellValue: 40, description: 'Warrior medal for squishing Slimes.', stats: { atk: 2, maxHp: 12, critChance: 0.03 } },
  { id: 'glacier_ring', name: 'Glacier Signet', icon: '❄', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'rare', levelReq: 5, price: 210, sellValue: 84, description: 'Exclusive Snow Slime Mage ring.', stats: { maxMp: 30, def: 2, atk: 4 }, exclusiveFrom: 'snow_slime' },
  { id: 'frostfang_pendant', name: 'Frostfang Pendant', icon: '🐺', category: 'equipment', slot: 'accessory', classReq: 'Archer', rarity: 'rare', levelReq: 6, price: 240, sellValue: 96, description: 'Exclusive Frost Wolf Archer amulet.', stats: { atk: 6, critChance: 0.09 }, exclusiveFrom: 'frost_wolf' },
  { id: 'alpha_hunter_charm', name: 'Glacier Hunter Medal', icon: '🏅', category: 'equipment', slot: 'accessory', classReq: 'Archer', rarity: 'rare', levelReq: 5, price: 280, sellValue: 112, description: 'Archer badge for taming Glacier Ridge.', stats: { atk: 6, def: 3, critChance: 0.07 } },
  { id: 'shadow_ring', name: 'Nightstalker Ring', icon: '🦇', category: 'equipment', slot: 'accessory', classReq: 'Archer', rarity: 'epic', levelReq: 8, price: 360, sellValue: 144, description: 'High-precision Archer crit ring.', stats: { atk: 7, critChance: 0.12 } },
  { id: 'ember_signet', name: 'Cinderflame Signet', icon: '🔥', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'epic', levelReq: 11, price: 520, sellValue: 208, description: 'Pulses with volcanic Mage fury.', stats: { atk: 10, maxMp: 34, critChance: 0.07 } },
  { id: 'sovereign_ring', name: 'Inferno Sovereign Ring', icon: '👑', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'legendary', levelReq: 12, price: 1300, sellValue: 520, description: 'Ultimate Ignis Rex Warrior drop.', stats: { atk: 14, def: 6, maxHp: 40, critChance: 0.12 }, exclusiveFrom: 'ignis_rex' },
  { id: 'horntail_neck', name: 'Cinder Dragon Pendant', icon: '🐉', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'legendary', levelReq: 14, price: 1450, sellValue: 580, description: 'Radiant boss pendant for master Mages.', stats: { atk: 16, def: 5, maxMp: 55, critChance: 0.12 } },

  // --- CONSUMABLES & MAPLESTORY UTILITY ITEMS (20) ---
  { id: 'hp_pot_s', name: 'Red Potion', icon: '🧪', category: 'consumable', rarity: 'common', levelReq: 1, price: 15, sellValue: 6, description: 'Restores 20 HP instantly. [Q]', stats: { healHp: 20 } },
  { id: 'mp_pot_s', name: 'Blue Potion', icon: '💧', category: 'consumable', rarity: 'common', levelReq: 1, price: 18, sellValue: 7, description: 'Restores 25 MP instantly. [R]', stats: { healMp: 25 } },
  { id: 'hp_pot_m', name: 'Crimson Potion', icon: '🧪', category: 'consumable', rarity: 'uncommon', levelReq: 3, price: 40, sellValue: 16, description: 'Restores 55 HP instantly. [Q]', stats: { healHp: 55 } },
  { id: 'mp_pot_m', name: 'Sapphire Potion', icon: '💧', category: 'consumable', rarity: 'uncommon', levelReq: 3, price: 45, sellValue: 18, description: 'Restores 60 MP instantly. [R]', stats: { healMp: 60 } },
  { id: 'mushroom_stew', name: 'Forest Mushroom Stew', icon: '🍲', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 35, sellValue: 14, description: 'Hearty meal restoring 35 HP & 20 MP.', stats: { healHp: 35, healMp: 20 }, exclusiveFrom: 'mushroom' },
  { id: 'hp_pot_l', name: 'Ruby Grand Potion', icon: '❤️', category: 'consumable', rarity: 'rare', levelReq: 7, price: 95, sellValue: 38, description: 'Restores 130 HP instantly. [Q]', stats: { healHp: 130 } },
  { id: 'mp_pot_l', name: 'Arcane Grand Potion', icon: '💙', category: 'consumable', rarity: 'rare', levelReq: 7, price: 95, sellValue: 38, description: 'Restores 120 MP instantly. [R]', stats: { healMp: 120 } },
  { id: 'golden_elixir', name: 'Golden Grand Elixir', icon: '✨', category: 'consumable', rarity: 'epic', levelReq: 1, price: 180, sellValue: 75, description: 'Restores 250 HP & 200 MP instantly!', stats: { healHp: 250, healMp: 200 } },
  { id: 'apple_snack', name: 'Meadow Red Apple', icon: '🍎', category: 'consumable', rarity: 'common', levelReq: 1, price: 10, sellValue: 4, description: 'Crisp starter snack. Restores 15 HP.', stats: { healHp: 15 } },
  { id: 'orange_juice', name: 'Maple Orange Juice', icon: '🍊', category: 'consumable', rarity: 'common', levelReq: 1, price: 14, sellValue: 5, description: 'Sweet citrus boost. Restores 20 MP.', stats: { healMp: 20 } },
  { id: 'return_scroll', name: 'Return to Town Scroll', icon: '📜', category: 'consumable', rarity: 'common', levelReq: 1, price: 25, sellValue: 10, description: 'Teleports you straight to Havenbrook Town!', stats: { teleportTown: true } },
  { id: 'warrior_tonic', name: 'Attack Boost Pill', icon: '💊', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 65, sellValue: 25, description: '+6 ATK for 45 seconds!', stats: { buffAtk: 6, buffDuration: 45 } },
  { id: 'iron_guard_pill', name: 'Iron Defense Pill', icon: '🛡', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 65, sellValue: 25, description: '+5 DEF for 45 seconds!', stats: { buffDef: 5, buffDuration: 45 } },
  { id: 'swift_herb', name: 'Haste Wind Pill', icon: '🍃', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 70, sellValue: 28, description: '+1.3 Move Speed for 45 seconds!', stats: { buffSpeed: 1.3, buffDuration: 45 } },
  { id: 'nandino_five_minute_coupon', name: 'Nandino’s 2× EXP Coupon (5 min)', icon: '🎟', category: 'consumable', rarity: 'rare', levelReq: 1, price: 0, sellValue: 0, description: 'Five minutes of double EXP from experience orbs, courtesy of Nandino.', stats: { buffExpMult: 2, buffDuration: 300 } },
  { id: 'exp_coupon_2x', name: '2x EXP Coupon (60s)', icon: '🎟', category: 'consumable', rarity: 'rare', levelReq: 1, price: 180, sellValue: 70, description: 'Double EXP from all EXP Orbs for 60s!', stats: { buffExpMult: 2, buffDuration: 60 } },
  { id: 'weapon_scroll_70', name: 'Weapon Scroll 70%', icon: '✨', category: 'consumable', rarity: 'rare', levelReq: 1, price: 160, sellValue: 64, description: '70% chance to add ★+1 (+2 ATK) to your weapon!', stats: { scrollChance: 0.7, scrollAtkBonus: 2 } },
  { id: 'weapon_scroll_30', name: 'Gambit Weapon Scroll 30%', icon: '✦', category: 'consumable', rarity: 'epic', levelReq: 1, price: 260, sellValue: 104, description: '30% chance to add ★+1 (+7 ATK) to your weapon.', stats: { scrollChance: 0.3, scrollAtkBonus: 7 } },
  { id: 'weapon_scroll_60', name: 'Chaos Weapon Scroll 60%', icon: '🌟', category: 'consumable', rarity: 'epic', levelReq: 1, price: 220, sellValue: 88, description: '60% chance to add ★+1 (+4 ATK) to your weapon!', stats: { scrollChance: 0.6, scrollAtkBonus: 4 } },
  { id: 'ginger_ale', name: 'Highland Ginger Ale', icon: '🍺', category: 'consumable', rarity: 'rare', levelReq: 1, price: 115, sellValue: 46, description: 'Classic RPG elixir: +90 HP & +90 MP!', stats: { healHp: 90, healMp: 90 } },
  { id: 'power_elixir', name: 'Power Elixir', icon: '🔮', category: 'consumable', rarity: 'legendary', levelReq: 1, price: 320, sellValue: 130, description: 'Restores 500 HP & 500 MP instantly!', stats: { healHp: 500, healMp: 500 } },
  { id: 'hot_cocoa', name: 'Frostpeak Hot Cocoa', icon: '☕', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 48, sellValue: 19, description: 'Warms the soul: +45 HP & +35 MP.', stats: { healHp: 45, healMp: 35 } },

  // --- MOB-EXCLUSIVE MATERIALS & THE RARE SIGMA TRACE (11) ---
  { id: 'sigma_trace', name: 'Sigma Trace', icon: '💠', category: 'material', rarity: 'rare', levelReq: 1, price: 450, sellValue: 240, description: 'A rare radiant shard humming with a faint trace of the ancient Sigma Core.' },
  { id: 'slime_gel', name: 'Green Slime Gel', icon: '🟢', category: 'material', rarity: 'common', levelReq: 1, price: 16, sellValue: 12, description: 'Jiggly gel exclusive to Green Slimes.', exclusiveFrom: 'slime' },
  { id: 'goblin_ear', name: 'Baby Goblin Ear', icon: '👂', category: 'material', rarity: 'common', levelReq: 1, price: 20, sellValue: 15, description: 'Proof of a defeated Baby Goblin.', exclusiveFrom: 'goblin' },
  { id: 'spore_cap', name: 'Glowing Spore Cap', icon: '🍄', category: 'material', rarity: 'common', levelReq: 1, price: 24, sellValue: 18, description: 'Luminescent Forest Mushroom cap.', exclusiveFrom: 'mushroom' },
  { id: 'bat_wing', name: 'Shadow Bat Wing', icon: '🦇', category: 'material', rarity: 'uncommon', levelReq: 1, price: 32, sellValue: 24, description: 'Velvety wing dropped by Shadow Bats.', exclusiveFrom: 'bat' },
  { id: 'frost_jelly', name: 'Frozen Slime Crystal', icon: '🧊', category: 'material', rarity: 'uncommon', levelReq: 1, price: 38, sellValue: 28, description: 'Chilled core exclusive to Snow Slimes.', exclusiveFrom: 'snow_slime' },
  { id: 'snow_fur_pelt', name: 'Snow Goblin Pelt', icon: '❄', category: 'material', rarity: 'uncommon', levelReq: 1, price: 45, sellValue: 34, description: 'Thick alpine fur from Snow Goblins.', exclusiveFrom: 'snow_goblin' },
  { id: 'wolf_fang', name: 'Alpha Frost Fang', icon: '🦷', category: 'material', rarity: 'rare', levelReq: 1, price: 60, sellValue: 46, description: 'Razor-sharp fang from Frost Wolves.', exclusiveFrom: 'frost_wolf' },
  { id: 'ancient_bone', name: 'Enchanted Knight Bone', icon: '🦴', category: 'material', rarity: 'rare', levelReq: 1, price: 68, sellValue: 52, description: 'Relic dropped by Armored Skeletons.', exclusiveFrom: 'skeleton' },
  { id: 'molten_core', name: 'Magma Golem Core', icon: '🔥', category: 'material', rarity: 'epic', levelReq: 1, price: 110, sellValue: 85, description: 'White-hot volcanic core.', exclusiveFrom: 'magma_golem' },
  { id: 'ignis_heart', name: 'Heart of Ignis Rex', icon: '💎', category: 'material', rarity: 'legendary', levelReq: 1, price: 350, sellValue: 260, description: 'Trophy proof of slaying the Inferno Overlord!', exclusiveFrom: 'ignis_rex' },
  { id: 'cloud_shroud', name: 'Tattered Cloud Shroud', icon: '🌫', category: 'material', rarity: 'rare', levelReq: 1, price: 95, sellValue: 70, description: 'Century-old mist cloth from Cloud Zombies.', exclusiveFrom: 'cloud_zombie' },
  { id: 'winged_gel', name: 'Winged Cloud Gel', icon: '🪽', category: 'material', rarity: 'rare', levelReq: 1, price: 90, sellValue: 66, description: 'Featherlight sky gel from Winged Cloud Slimes.', exclusiveFrom: 'cloud_slime' },
  { id: 'stormheart_core', name: 'Stormheart Core', icon: '⛈', category: 'material', rarity: 'legendary', levelReq: 1, price: 480, sellValue: 350, description: 'Crackling trophy heart of Stratus Colossus!', exclusiveFrom: 'cloud_colossus' },

  // --- FLOATING SKY ISLAND CLASS-EXCLUSIVE GEAR (6) ---
  { id: 'cloudplate_helm', name: 'Cloudguard Helm', icon: '🪖', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'epic', levelReq: 13, price: 680, sellValue: 270, description: 'Sky-marble Warrior helm dropped by Cloud Zombies.', stats: { def: 8, atk: 5, maxHp: 36 }, exclusiveFrom: 'cloud_zombie' },
  { id: 'aether_veil', name: 'Aethermoor Silk Mantle', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'epic', levelReq: 13, price: 680, sellValue: 270, description: 'Ancient Mage mantle woven from cloud mist.', stats: { def: 6, atk: 8, maxMp: 64, critChance: 0.08 }, exclusiveFrom: 'cloud_zombie' },
  { id: 'skyfeather_boots', name: 'Skyfeather Boots', icon: '🪽', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'epic', levelReq: 13, price: 640, sellValue: 255, description: 'Winged Cloud Slime Archer boots for soaring speed.', stats: { def: 5, moveSpeed: 1.05, critChance: 0.08 }, exclusiveFrom: 'cloud_slime' },
  { id: 'tempest_greatsword', name: 'Tempest Greatsword', icon: '⛈', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'legendary', levelReq: 16, price: 1600, sellValue: 640, description: 'Stratus Colossus boss relic crackling with thunder.', stats: { atk: 36, def: 4, maxHp: 32, critChance: 0.16 }, exclusiveFrom: 'cloud_colossus' },
  { id: 'nimbus_archstaff', name: 'Nimbus Archstaff', icon: '🌩', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'legendary', levelReq: 16, price: 1600, sellValue: 640, description: 'Stratus Colossus Mage relic channeling storm lightning.', stats: { atk: 37, maxMp: 75, critChance: 0.16 }, exclusiveFrom: 'cloud_colossus' },
  { id: 'galewing_bow', name: 'Galewing Skybow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'legendary', levelReq: 16, price: 1600, sellValue: 640, description: 'Stratus Colossus Archer relic firing wind-charged arrows.', stats: { atk: 35, critChance: 0.22, moveSpeed: 0.55 }, exclusiveFrom: 'cloud_colossus' },

  // --- TOWN-EXCLUSIVE BLACKSMITH ARMORS (12 — 3 per Town Area!) ---
  { id: 'hb_citadel_plate', name: 'Havenbrook Citadel Plate', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'rare', levelReq: 8, price: 420, sellValue: 168, description: 'Havenbrook Forge exclusive heavy vanguard cuirass.', stats: { def: 11, maxHp: 45, atk: 4 } },
  { id: 'hb_spire_vestment', name: 'Havenbrook Spire Vestment', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'rare', levelReq: 8, price: 420, sellValue: 168, description: 'Havenbrook Forge exclusive woven arcane vestment.', stats: { def: 8, maxMp: 50, atk: 6 } },
  { id: 'hb_ward_tunic', name: 'Havenbrook Ward Tunic', icon: '🧥', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'rare', levelReq: 8, price: 420, sellValue: 168, description: 'Havenbrook Forge exclusive ranger leather tunic.', stats: { def: 9, critChance: 0.07, moveSpeed: 0.4, atk: 5 } },
  { id: 'reed_lacquer_armor', name: 'Reed Ferry Lacquer Mail', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'epic', levelReq: 18, price: 1150, sellValue: 460, description: 'Reed Lantern Ferry exclusive lacquered battle armor.', stats: { def: 18, maxHp: 95, atk: 10 } },
  { id: 'reed_river_robe', name: 'River Mist Silk Robe', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'epic', levelReq: 18, price: 1150, sellValue: 460, description: 'Reed Lantern Ferry exclusive river-enchanted robe.', stats: { def: 13, maxMp: 95, atk: 14 } },
  { id: 'reed_bamboo_coat', name: 'Bamboo Stalker Coat', icon: '🧥', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'epic', levelReq: 18, price: 1150, sellValue: 460, description: 'Reed Lantern Ferry exclusive agile bamboo-weave coat.', stats: { def: 14, critChance: 0.1, moveSpeed: 0.55, atk: 11 } },
  { id: 'brine_shell_plate', name: 'Brineglass Shell Cuirass', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'epic', levelReq: 42, price: 3200, sellValue: 1280, description: 'Brineglass Reach exclusive salt-forged plate armor.', stats: { def: 34, maxHp: 240, atk: 24 } },
  { id: 'brine_nacre_robe', name: 'Nacre Tide Archrobe', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'epic', levelReq: 42, price: 3200, sellValue: 1280, description: 'Brineglass Reach exclusive pearlescent mage robe.', stats: { def: 26, maxMp: 220, atk: 28, critChance: 0.08 } },
  { id: 'brine_coral_brigandine', name: 'Coral Reef Brigandine', icon: '🧥', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'epic', levelReq: 42, price: 3200, sellValue: 1280, description: 'Brineglass Reach exclusive sea-glass archer armor.', stats: { def: 28, critChance: 0.14, moveSpeed: 0.65, atk: 26 } },
  { id: 'orrery_brass_aegis', name: 'Orrery Brass Aegis', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'legendary', levelReq: 52, price: 5400, sellValue: 2160, description: 'Dusk Orrery exclusive clockwork knight cuirass.', stats: { def: 46, maxHp: 360, atk: 36 } },
  { id: 'orrery_star_mantle', name: 'Astral Pendulum Mantle', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'legendary', levelReq: 52, price: 5400, sellValue: 2160, description: 'Dusk Orrery exclusive starlight observatory mantle.', stats: { def: 36, maxMp: 320, atk: 42, critChance: 0.1 } },
  { id: 'orrery_eclipse_coat', name: 'Eclipse Horizon Coat', icon: '🧥', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'legendary', levelReq: 52, price: 5400, sellValue: 2160, description: 'Dusk Orrery exclusive dusk-forged sharpshooter coat.', stats: { def: 38, critChance: 0.16, moveSpeed: 0.75, atk: 39 } },

  // --- LV.70+ ALIEN EXPANSE MATERIALS & CLASS-EXCLUSIVE GEAR (12) ---
  { id: 'plasma_cell', name: 'Crackling Plasma Cell', icon: '⚡', category: 'material', rarity: 'epic', levelReq: 1, price: 320, sellValue: 210, description: 'Unstable neon core dropped by Plasma Monsters.', exclusiveFrom: 'plasma_fiend' },
  { id: 'star_antler_shard', name: 'Cosmic Antler Shard', icon: '🦌', category: 'material', rarity: 'epic', levelReq: 1, price: 360, sellValue: 240, description: 'Starlight horn fragment from Space Reindeer.', exclusiveFrom: 'space_reindeer' },
  { id: 'jester_visor', name: 'Clown Astro Visor', icon: '🤡', category: 'material', rarity: 'legendary', levelReq: 1, price: 420, sellValue: 280, description: 'Iridescent cracked visor from Clown Astronauts.', exclusiveFrom: 'clown_astronaut' },
  { id: 'crag_shell', name: 'Crag Hopper Plate', icon: '🪨', category: 'material', rarity: 'rare', levelReq: 1, price: 85, sellValue: 64, description: 'Heavy shock-absorbing carapace from Crag Hoppers.', exclusiveFrom: 'crag_hopper' },
  { id: 'xenon_plasma_blade', name: 'Xenon Plasma Claymore', icon: '⚔', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'legendary', levelReq: 70, price: 8200, sellValue: 3280, description: 'Alien plasma greatsword forged in the Xenon Rift.', stats: { atk: 95, maxHp: 180, critChance: 0.18 }, exclusiveFrom: 'plasma_fiend' },
  { id: 'xenon_nebula_staff', name: 'Nebula Singularity Staff', icon: '🔮', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'legendary', levelReq: 70, price: 8200, sellValue: 3280, description: 'Channels unstable cosmic plasma for master Mages.', stats: { atk: 98, maxMp: 240, critChance: 0.18 }, exclusiveFrom: 'plasma_fiend' },
  { id: 'xenon_pulsar_bow', name: 'Pulsar Starlight Bow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'legendary', levelReq: 70, price: 8200, sellValue: 3280, description: 'Fires hyper-velocity starlight bolts.', stats: { atk: 94, critChance: 0.24, moveSpeed: 0.8 }, exclusiveFrom: 'space_reindeer' },
  { id: 'xenon_exo_plate', name: 'Xenon Exosuit Plate', icon: '🛡', category: 'equipment', slot: 'armor', classReq: 'Warrior', rarity: 'legendary', levelReq: 72, price: 7800, sellValue: 3120, description: 'Alien alloy vanguard exosuit with heavy plating.', stats: { def: 68, maxHp: 520, atk: 48 }, exclusiveFrom: 'clown_astronaut' },
  { id: 'xenon_void_robe', name: 'Cosmic Void Vestment', icon: '👘', category: 'equipment', slot: 'armor', classReq: 'Mage', rarity: 'legendary', levelReq: 72, price: 7800, sellValue: 3120, description: 'Woven from shimmering nebula threads.', stats: { def: 54, maxMp: 460, atk: 56, critChance: 0.14 }, exclusiveFrom: 'clown_astronaut' },
  { id: 'xenon_astro_suit', name: 'Starstrider Astro Suit', icon: '🧥', category: 'equipment', slot: 'armor', classReq: 'Archer', rarity: 'legendary', levelReq: 72, price: 7800, sellValue: 3120, description: 'Zero-gravity marksman suit for extreme agility.', stats: { def: 58, critChance: 0.19, moveSpeed: 0.9, atk: 50 }, exclusiveFrom: 'space_reindeer' },
  { id: 'xenon_visor_helm', name: 'Plasma Vanguard Visor', icon: '🪖', category: 'equipment', slot: 'helmet', classReq: 'Warrior', rarity: 'legendary', levelReq: 70, price: 6200, sellValue: 2480, description: 'Sealed alien battle visor for Warriors.', stats: { def: 36, maxHp: 220, atk: 24 }, exclusiveFrom: 'plasma_fiend' },
  { id: 'xenon_halo_crown', name: 'Astral Halo Diadem', icon: '👑', category: 'equipment', slot: 'helmet', classReq: 'Mage', rarity: 'legendary', levelReq: 70, price: 6200, sellValue: 2480, description: 'Hovering plasma crown for archmages.', stats: { def: 28, maxMp: 200, atk: 28, critChance: 0.1 }, exclusiveFrom: 'clown_astronaut' },
  { id: 'xenon_comet_hood', name: 'Comet Antler Hood', icon: '🎩', category: 'equipment', slot: 'helmet', classReq: 'Archer', rarity: 'legendary', levelReq: 70, price: 6200, sellValue: 2480, description: 'Star-tracked ranger cowl from Space Reindeer.', stats: { def: 30, critChance: 0.14, atk: 26, moveSpeed: 0.4 }, exclusiveFrom: 'space_reindeer' },

  // --- QUEST ITEMS (12) ---
  { id: 'q_elder_seal', name: 'Elder Marcus Seal', icon: '📜', category: 'quest', rarity: 'uncommon', levelReq: 1, price: 0, sellValue: 0, description: 'Official Havenbrook novice seal.' },
  { id: 'q_training_emblem', name: 'Training Grounds Emblem', icon: '🔰', category: 'quest', rarity: 'common', levelReq: 1, price: 0, sellValue: 0, description: 'Proof of completing your first mentor quest.' },
  { id: 'q_pure_slime_drop', name: 'Pure Slime Essence', icon: '💧', category: 'quest', rarity: 'uncommon', levelReq: 1, price: 0, sellValue: 0, description: 'Condensed essence from Green Slimes.' },
  { id: 'q_goblin_banner', name: 'Torn Goblin Banner', icon: '🚩', category: 'quest', rarity: 'uncommon', levelReq: 1, price: 0, sellValue: 0, description: 'Recovered from the East Wilds camp.' },
  { id: 'q_forest_spore', name: 'Golden Spore Vial', icon: '🧪', category: 'quest', rarity: 'uncommon', levelReq: 1, price: 0, sellValue: 0, description: 'Rare spore sample for Alchemist Lyra.' },
  { id: 'q_forge_blueprint', name: 'Borin Forge Blueprint', icon: '📐', category: 'quest', rarity: 'rare', levelReq: 1, price: 0, sellValue: 0, description: 'Ancient smithing scroll from Blacksmith Borin.' },
  { id: 'q_shadow_crest', name: 'Whispering Shadow Crest', icon: '🌙', category: 'quest', rarity: 'rare', levelReq: 1, price: 0, sellValue: 0, description: 'Proof of clearing the Shadow Bats.' },
  { id: 'q_knights_sigil', name: 'Fallen Knight Sigil', icon: '⚜', category: 'quest', rarity: 'rare', levelReq: 1, price: 0, sellValue: 0, description: 'Ancient chivalric crest from Whispering Woods.' },
  { id: 'q_frostpeak_shard', name: 'Frostpeak Summit Shard', icon: '❄', category: 'quest', rarity: 'rare', levelReq: 1, price: 0, sellValue: 0, description: 'Unmelting crystal from the snowy peak.' },
  { id: 'q_glacier_totem', name: 'Glacier Ridge Totem', icon: '🐺', category: 'quest', rarity: 'epic', levelReq: 1, price: 0, sellValue: 0, description: 'Frost Wolf pack alpha token.' },
  { id: 'q_ember_sigil', name: 'Obsidian Ember Sigil', icon: '🔥', category: 'quest', rarity: 'epic', levelReq: 1, price: 0, sellValue: 0, description: 'Keystone resonating with the Caldera of Ignis.' },
  { id: 'q_overlord_crest', name: 'Overlord Victory Crest', icon: '👑', category: 'quest', rarity: 'legendary', levelReq: 1, price: 0, sellValue: 0, description: 'Eternal mark of defeating Ignis Rex!' },
  { id: 'q_xenon_gate_key', name: 'Xenon Rift Passkey', icon: '🗝', category: 'quest', rarity: 'legendary', levelReq: 1, price: 0, sellValue: 0, description: 'Tempered in Vermilion Kilns and attuned on Cloudstep Terraces. Unseals the grand Xenon Rift Gate!' },

  // --- RARE STORYLINE RELICS (Subtle hints to the True Source of Sigma) ---
  { id: 'shepherd_cedar_token', name: "Shepherd's Cedar Token", icon: '🪵', category: 'equipment', slot: 'accessory', rarity: 'uncommon', levelReq: 5, price: 180, sellValue: 75, description: 'A humble carved cedar charm etched with a crook. "He leads beside still waters."', stats: { def: 3, maxHp: 28, maxMp: 16 } },
  { id: 'mustard_seed_pendant', name: 'Mustard Seed Pendant', icon: '🌱', category: 'equipment', slot: 'accessory', rarity: 'rare', levelReq: 20, price: 650, sellValue: 260, description: 'A tiny golden seed held in clear glass. "Even the smallest faith can move a mountain."', stats: { atk: 10, def: 8, maxHp: 65, critChance: 0.06 } },
  { id: 'living_water_phial', name: 'Living Water Phial', icon: '💧', category: 'consumable', rarity: 'epic', levelReq: 1, price: 320, sellValue: 120, description: 'Crystal-clear spring water restoring full HP & MP. "Whoever drinks shall never thirst again."', stats: { healHpFraction: 1.0, healMpFraction: 1.0 } },
  { id: 'carpenter_oak_shard', name: "Carpenter's Oak Shard", icon: '✨', category: 'material', rarity: 'rare', levelReq: 1, price: 240, sellValue: 110, description: 'Smooth hand-planed oak radiating a quiet, warm Trace of Sigma.' },

  // --- HOLLOWVALE CULT 8-QUEST STORYLINE ITEMS & REWARDS ---
  { id: 'q_cult_pamphlet', name: 'False Sermon Pamphlet', icon: '📄', category: 'quest', rarity: 'uncommon', levelReq: 1, price: 0, sellValue: 0, description: 'Deceptive cult pamphlet promising fake "shortcut power" in Hollowvale.' },
  { id: 'q_cellar_key', name: 'Hollowvale Cellar Key', icon: '🗝', category: 'quest', rarity: 'rare', levelReq: 1, price: 0, sellValue: 0, description: 'Heavy iron key unlocking the hidden hostage basement in Hollowvale Hamlet.' },
  { id: 'q_true_sigma_essence', name: 'True Sigma Trace Essence', icon: '🌟', category: 'quest', rarity: 'legendary', levelReq: 1, price: 0, sellValue: 0, description: 'Pure radiant light of the True Master Sigma capable of breaking counterfeit curses and restoring captive villagers!' },
  { id: 'hollow_goblin_mask', name: 'Cracked Cultist Mask', icon: '🎭', category: 'material', rarity: 'uncommon', levelReq: 1, price: 65, sellValue: 45, description: 'Shattered porcelain mask dropped by Cursed Hollow Goblins.', exclusiveFrom: 'hollow_goblin' },
  { id: 'hollowvale_liberator_band', name: 'Band of True Light', icon: '💍', category: 'equipment', slot: 'accessory', rarity: 'epic', levelReq: 8, price: 680, sellValue: 270, description: 'Awarded for breaking the Hollowvale cult curse and freeing all 8 villagers.', stats: { atk: 9, def: 6, maxHp: 48, critChance: 0.07 } },

  // --- XENON OCTOPUS OVERLORD BOSS DROPS & FRIENDLY ALIEN CIVILIZATION UNIQUE WARES ---
  { id: 'xenon_octopus_ink', name: 'Cosmic Nebula Ink', icon: '🐙', category: 'material', rarity: 'legendary', levelReq: 1, price: 950, sellValue: 640, description: 'Iridescent star-ink dropped by the Xenon Octopus Overlord!', exclusiveFrom: 'xenon_octopus' },
  { id: 'xenon_tentacle_blade', name: 'Abyssal Rift Greatsword', icon: '⚔', category: 'equipment', slot: 'weapon', classReq: 'Warrior', rarity: 'legendary', levelReq: 82, price: 11200, sellValue: 4480, description: 'Xenon Octopus Overlord boss relic forged from condensed starlight.', stats: { atk: 128, maxHp: 280, critChance: 0.22 }, exclusiveFrom: 'xenon_octopus' },
  { id: 'xenon_astral_codex', name: 'Astral Cephalopod Staff', icon: '🔮', category: 'equipment', slot: 'weapon', classReq: 'Mage', rarity: 'legendary', levelReq: 82, price: 11200, sellValue: 4480, description: 'Xenon Octopus Overlord boss relic resonating with cosmic waves.', stats: { atk: 132, maxMp: 340, critChance: 0.22 }, exclusiveFrom: 'xenon_octopus' },
  { id: 'xenon_void_longbow', name: 'Nebula Void Greatbow', icon: '🏹', category: 'equipment', slot: 'weapon', classReq: 'Archer', rarity: 'legendary', levelReq: 82, price: 11200, sellValue: 4480, description: 'Xenon Octopus Overlord boss relic firing gravity-warped arrows.', stats: { atk: 126, critChance: 0.28, moveSpeed: 0.95 }, exclusiveFrom: 'xenon_octopus' },
  { id: 'alien_plasma_tonic', name: 'Zephira Plasma Tonic', icon: '🧃', category: 'consumable', rarity: 'epic', levelReq: 1, price: 240, sellValue: 96, description: 'Friendly alien colony brew: restores 650 HP & 400 MP!', stats: { healHp: 650, healMp: 400 } },
  { id: 'star_nectar_vial', name: 'Starlight Nectar Vial', icon: '🍸', category: 'consumable', rarity: 'epic', levelReq: 1, price: 290, sellValue: 116, description: 'Glowing colony nectar: +24 ATK for 60 seconds!', stats: { buffAtk: 24, buffDuration: 60 } },
  { id: 'nebula_ration', name: 'Zero-G Starlight Ration', icon: '🍱', category: 'consumable', rarity: 'rare', levelReq: 1, price: 160, sellValue: 64, description: 'Alien street food restoring 45% Max HP & 45% Max MP!', stats: { healHpFraction: 0.45, healMpFraction: 0.45 } },
  { id: 'alien_shield_chip', name: 'Aegis Colony Barrier Pill', icon: '💠', category: 'consumable', rarity: 'epic', levelReq: 1, price: 280, sellValue: 112, description: 'Hardlight shield supplement: +22 DEF for 60 seconds!', stats: { buffDef: 22, buffDuration: 60 } },
  { id: 'zero_g_boots_w', name: 'Zephira Grav-Greaves', icon: '🥾', category: 'equipment', slot: 'boots', classReq: 'Warrior', rarity: 'legendary', levelReq: 74, price: 6800, sellValue: 2720, description: 'Zephira Colony exclusive Warrior anti-gravity greaves.', stats: { def: 34, maxHp: 210, moveSpeed: 1.05 } },
  { id: 'zero_g_boots_m', name: 'Zephira Nebula Slippers', icon: '🥿', category: 'equipment', slot: 'boots', classReq: 'Mage', rarity: 'legendary', levelReq: 74, price: 6800, sellValue: 2720, description: 'Zephira Colony exclusive Mage hover-silk footwear.', stats: { def: 26, maxMp: 220, moveSpeed: 1.1 } },
  { id: 'zero_g_boots_a', name: 'Zephira Thruster Boots', icon: '🥾', category: 'equipment', slot: 'boots', classReq: 'Archer', rarity: 'legendary', levelReq: 74, price: 6800, sellValue: 2720, description: 'Zephira Colony exclusive Archer micro-thruster boots.', stats: { def: 28, critChance: 0.14, moveSpeed: 1.25 } },
  { id: 'xenon_halo_ring_w', name: 'Zephira Titan Signet', icon: '💍', category: 'equipment', slot: 'accessory', classReq: 'Warrior', rarity: 'legendary', levelReq: 76, price: 7400, sellValue: 2960, description: 'Zephira Colony exclusive Warrior star-alloy ring.', stats: { atk: 44, def: 20, maxHp: 260, critChance: 0.12 } },
  { id: 'xenon_halo_ring_m', name: 'Zephira Pulsar Band', icon: '💍', category: 'equipment', slot: 'accessory', classReq: 'Mage', rarity: 'legendary', levelReq: 76, price: 7400, sellValue: 2960, description: 'Zephira Colony exclusive Mage cosmic focus band.', stats: { atk: 48, maxMp: 280, critChance: 0.14 } },
  { id: 'xenon_halo_ring_a', name: 'Zephira Horizon Loop', icon: '💍', category: 'equipment', slot: 'accessory', classReq: 'Archer', rarity: 'legendary', levelReq: 76, price: 7400, sellValue: 2960, description: 'Zephira Colony exclusive Archer targeting loop.', stats: { atk: 45, critChance: 0.2, moveSpeed: 0.6 } },
  // Unique consumables so every single shop NPC sells distinct wares!
  { id: 'bao_skewer', name: "Chef Bao's Flame Skewer", icon: '🍢', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 32, sellValue: 13, description: 'Charcoal-grilled Havenbrook street skewer (+75 HP & +25 MP).', stats: { healHp: 75, healMp: 25 } },
  { id: 'bao_dumpling', name: 'Steamed Bao Dumpling', icon: '🥟', category: 'consumable', rarity: 'common', levelReq: 1, price: 22, sellValue: 9, description: 'Fluffy hot bao restoring 45 HP & 30 MP.', stats: { healHp: 45, healMp: 30 } },
  { id: 'bao_noodle_bowl', name: 'Havenbrook Dragon Noodles', icon: '🍜', category: 'consumable', rarity: 'rare', levelReq: 1, price: 85, sellValue: 34, description: 'Spicy market noodle bowl: +160 HP, +110 MP!', stats: { healHp: 160, healMp: 110 } },
  { id: 'hollow_herb_tea', name: 'Hollowvale Sage Tea', icon: '🍵', category: 'consumable', rarity: 'uncommon', levelReq: 1, price: 42, sellValue: 17, description: 'Aromatic woodland tea brewed in Hollowvale (+65 HP & +65 MP).', stats: { healHp: 65, healMp: 65 } },
  { id: 'hollow_lantern_oil', name: 'Ward Lantern Elixir', icon: '🏮', category: 'consumable', rarity: 'rare', levelReq: 1, price: 110, sellValue: 44, description: 'Glowing ward oil boosting +10 DEF for 60s.', stats: { buffDef: 10, buffDuration: 60 } },
  { id: 'sky_cloud_cake', name: 'Aethermoor Cloud Cake', icon: '🍰', category: 'consumable', rarity: 'rare', levelReq: 1, price: 120, sellValue: 48, description: 'Featherlight sky-ruin delicacy restoring 190 HP & 190 MP.', stats: { healHp: 190, healMp: 190 } },
  { id: 'alpha_omega_seal', name: 'Alpha & Omega Seal', icon: '✴', category: 'equipment', slot: 'accessory', rarity: 'legendary', levelReq: 35, price: 2800, sellValue: 1120, description: 'Ancient bronze-and-gold crest bearing Α·Ω. Scholars whisper all Traces of Sigma flow from Him.', stats: { atk: 24, def: 20, maxHp: 180, maxMp: 140, critChance: 0.1 } },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((item) => [item.id, item]));

export interface MobDropRule {
  itemId: string;
  chance: number; // 0..1
}

// Rare ~5% equipment drop chances across regular monsters so collecting gear feels exciting!
export const MOB_LOOT_TABLES: Record<MobKind, MobDropRule[]> = {
  healing_pillar: [],
  ...FRONTIER_LOOT,
  ...HOT_DOG_LOOT,
  reed_heron:[{itemId:'mp_pot_m',chance:.24}], bamboo_marten:[{itemId:'hp_pot_m',chance:.27}],
  tea_hare:[{itemId:'hot_cocoa',chance:.32}], cinder_gecko:[{itemId:'ginger_ale',chance:.25}],
  bell_crane:[{itemId:'mp_pot_l',chance:.23}],
  kilnmaster:[{itemId:'weapon_scroll_60',chance:1},{itemId:'sigma_trace',chance:.45},{itemId:'carpenter_oak_shard',chance:.3}],
  bell_keeper:[{itemId:'weapon_scroll_30',chance:1},{itemId:'sigma_trace',chance:.65},{itemId:'living_water_phial',chance:.4}],
  slime: [
    { itemId: 'slime_gel', chance: 0.6 },
    { itemId: 'hp_pot_s', chance: 0.22 },
    { itemId: 'slime_boots', chance: 0.05 },
    { itemId: 'slime_guard_helm', chance: 0.05 },
    { itemId: 'slime_mana_slippers', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.02 },
  ],
  goblin: [
    { itemId: 'goblin_ear', chance: 0.6 },
    { itemId: 'mp_pot_s', chance: 0.2 },
    { itemId: 'goblin_club', chance: 0.05 },
    { itemId: 'goblin_totem_wand', chance: 0.05 },
    { itemId: 'goblin_slingshot_bow', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.025 },
  ],
  mushroom: [
    { itemId: 'spore_cap', chance: 0.6 },
    { itemId: 'mushroom_stew', chance: 0.28 },
    { itemId: 'spore_staff', chance: 0.05 },
    { itemId: 'spore_amulet', chance: 0.05 },
    { itemId: 'spore_buckler_ring', chance: 0.05 },
    { itemId: 'spore_stalker_hood', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.03 },
  ],
  bat: [
    { itemId: 'bat_wing', chance: 0.62 },
    { itemId: 'mp_pot_m', chance: 0.2 },
    { itemId: 'shadow_scepter', chance: 0.05 },
    { itemId: 'nightwing_cloak', chance: 0.05 },
    { itemId: 'bat_iron_greaves', chance: 0.05 },
    { itemId: 'dusk_feather_bow', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.035 },
  ],
  snow_slime: [
    { itemId: 'frost_jelly', chance: 0.65 },
    { itemId: 'mp_pot_m', chance: 0.22 },
    { itemId: 'glacial_orb_staff', chance: 0.05 },
    { itemId: 'glacier_ring', chance: 0.05 },
    { itemId: 'frost_sage_diadem', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.04 },
  ],
  snow_goblin: [
    { itemId: 'snow_fur_pelt', chance: 0.65 },
    { itemId: 'hp_pot_m', chance: 0.22 },
    { itemId: 'icicle_club', chance: 0.05 },
    { itemId: 'frost_fur_hood', chance: 0.05 },
    { itemId: 'alpine_scout_cap', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.045 },
  ],
  frost_wolf: [
    { itemId: 'wolf_fang', chance: 0.68 },
    { itemId: 'frostfang_bow', chance: 0.05 },
    { itemId: 'wolf_pelt_coat', chance: 0.05 },
    { itemId: 'frostfang_pendant', chance: 0.05 },
    { itemId: 'frost_vanguard_plate', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.05 },
  ],
  // One fight per hero, so the shrine's mini-boss pays out generously.
  rimebound_yaroslav: [
    { itemId: 'frost_jelly', chance: 1 },
    { itemId: 'hp_pot_m', chance: 1 },
    { itemId: 'glacier_ring', chance: 0.35 },
    { itemId: 'frostfang_pendant', chance: 0.35 },
    { itemId: 'frost_vanguard_plate', chance: 0.2 },
    { itemId: 'sigma_trace', chance: 0.12 },
  ],
  skeleton: [
    { itemId: 'ancient_bone', chance: 0.7 },
    { itemId: 'knights_greatsword', chance: 0.05 },
    { itemId: 'skeleton_visage', chance: 0.05 },
    { itemId: 'rusted_plate', chance: 0.05 },
    { itemId: 'crypt_spell_tome', chance: 0.05 },
    { itemId: 'bone_hunter_vest', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.055 },
  ],
  magma_golem: [
    { itemId: 'molten_core', chance: 0.75 },
    { itemId: 'hp_pot_l', chance: 0.3 },
    { itemId: 'magma_hammer', chance: 0.05 },
    { itemId: 'molten_plate', chance: 0.05 },
    { itemId: 'obsidian_greaves', chance: 0.05 },
    { itemId: 'caldera_war_axe', chance: 0.05 },
    { itemId: 'magma_weaver_boots', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.07 },
  ],
  ignis_rex: [
    { itemId: 'ignis_heart', chance: 1.0 },
    { itemId: 'golden_elixir', chance: 0.85 },
    { itemId: 'sigma_trace', chance: 0.45 },
    { itemId: 'ignis_crown', chance: 0.25 },
    { itemId: 'inferno_greatsword', chance: 0.2 },
    { itemId: 'phoenix_staff', chance: 0.2 },
    { itemId: 'sunfire_longbow', chance: 0.2 },
    { itemId: 'sovereign_ring', chance: 0.2 },
  ],
  cloud_zombie: [
    { itemId: 'cloud_shroud', chance: 0.72 },
    { itemId: 'hp_pot_l', chance: 0.25 },
    { itemId: 'cloudplate_helm', chance: 0.05 },
    { itemId: 'aether_veil', chance: 0.05 },
    { itemId: 'sky_paladin_plate', chance: 0.05 },
    { itemId: 'cloud_ranger_coat', chance: 0.05 },
    { itemId: 'zephyr_spell_ring', chance: 0.04 },
    { itemId: 'sigma_trace', chance: 0.08 },
  ],
  cloud_slime: [
    { itemId: 'winged_gel', chance: 0.72 },
    { itemId: 'mp_pot_l', chance: 0.25 },
    { itemId: 'skyfeather_boots', chance: 0.05 },
    { itemId: 'cloud_mystic_crown', chance: 0.05 },
    { itemId: 'storm_titan_ring', chance: 0.04 },
    { itemId: 'sky_hawk_ring', chance: 0.04 },
    { itemId: 'sigma_trace', chance: 0.08 },
  ],
  cloud_colossus: [
    { itemId: 'stormheart_core', chance: 1.0 },
    { itemId: 'golden_elixir', chance: 0.9 },
    { itemId: 'sigma_trace', chance: 1.0 },
    { itemId: 'tempest_greatsword', chance: 0.25 },
    { itemId: 'nimbus_archstaff', chance: 0.25 },
    { itemId: 'galewing_bow', chance: 0.25 },
  ],
  plasma_fiend: [
    { itemId: 'plasma_cell', chance: 0.72 },
    { itemId: 'power_elixir', chance: 0.25 },
    { itemId: 'xenon_plasma_blade', chance: 0.05 },
    { itemId: 'xenon_nebula_staff', chance: 0.05 },
    { itemId: 'xenon_visor_helm', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.1 },
  ],
  space_reindeer: [
    { itemId: 'star_antler_shard', chance: 0.72 },
    { itemId: 'golden_elixir', chance: 0.28 },
    { itemId: 'xenon_pulsar_bow', chance: 0.05 },
    { itemId: 'xenon_astro_suit', chance: 0.05 },
    { itemId: 'xenon_comet_hood', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.1 },
  ],
  clown_astronaut: [
    { itemId: 'jester_visor', chance: 0.75 },
    { itemId: 'power_elixir', chance: 0.3 },
    { itemId: 'xenon_exo_plate', chance: 0.05 },
    { itemId: 'xenon_void_robe', chance: 0.05 },
    { itemId: 'xenon_halo_crown', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.12 },
  ],
  crag_hopper: [
    { itemId: 'crag_shell', chance: 0.72 },
    { itemId: 'hp_pot_m', chance: 0.28 },
    { itemId: 'knights_greatsword', chance: 0.05 },
    { itemId: 'stormcaller_staff', chance: 0.05 },
    { itemId: 'windrunner_bow', chance: 0.05 },
    { itemId: 'sigma_trace', chance: 0.06 },
  ],
  hollow_goblin: [
    { itemId: 'hollow_goblin_mask', chance: 0.72 },
    { itemId: 'hollow_herb_tea', chance: 0.3 },
    { itemId: 'sigma_trace', chance: 0.06 },
  ],
  xenon_octopus: [
    { itemId: 'xenon_octopus_ink', chance: 1.0 },
    { itemId: 'power_elixir', chance: 1.0 },
    { itemId: 'sigma_trace', chance: 1.0 },
    { itemId: 'xenon_tentacle_blade', chance: 0.3 },
    { itemId: 'xenon_astral_codex', chance: 0.3 },
    { itemId: 'xenon_void_longbow', chance: 0.3 },
  ],
};

// Gear expansion drops (sets, rings, boss-only pieces) join each monster's table.
for (const [kind, extra] of Object.entries(EXPANSION_LOOT) as Array<[MobKind, MobDropRule[]]>) {
  MOB_LOOT_TABLES[kind] = [...MOB_LOOT_TABLES[kind], ...extra];
}
