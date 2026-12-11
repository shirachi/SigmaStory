/**
 * Pinned traces of the hero simulation (src/sim/player.ts) on a small hand-built arena, see ../player.trace.test.ts.
 *
 * When a pin fails, hero behaviour changed: movement, a skill's damage, cost, cooldown, timing or events.
 * A behaviour-preserving split of player.ts must not touch this file. If the change is intended, update the pin
 * (run with SIGMA_DUMP_PINS=<directory> to get the actual values as JSON) and say so in the commit message.
 *
 * How to read a line:
 *   skills    "cd" cooldown set by the cast, "mp" cost, "ticks" until the hero is idle again,
 *             "dummies"/"mob" hits/total damage/crits, "shots" style:damage@speed of each projectile spawned,
 *             then event counts and the hero's final state.
 *   movement  the hero after each step of the script (t = tick number).
 *   fight     the hero once per second of a 12 s script, with running totals.
 */
export const PLAYER_TRACE_PINS: {
  skills: Record<string, string[]>;
  movement: string[];
  fight: Record<string, string[]>;
} = {
  skills: {
    Warrior: [
      'T1.0 w_slash: cd 0.31 mp -0 ticks 16 | dummies 1/52/0 | mob 1/67/1 | shots none | summons 0 | cast_art×1 dummy_hit×1 mob_hit×1 sfx:crit×1 sfx:hit×1 sfx:slash×1 slash×1 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 189/189 | cd 0.06/0/0/0 | idle SE | tier 1 slot 0',
      'T1.1 w_flaming_slash: cd 2.7 mp -20 ticks 24 | dummies 1/102/0 | mob 1/82/0 | shots none | summons 0 | cast_art×1 dummy_hit×1 flaming_slash×1 mob_hit×1 sfx:flaming_slash×1 sfx:hit×2 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 169/189 | cd 0/2.32/0/0 | idle SE | tier 1 slot 1',
      'T1.2 w_vanguard_charge: cd 4.05 mp -18 ticks 39 | dummies 2/156/0 | mob 1/67/0 | shots none | summons 0 | cast_art×1 dummy_hit×2 flaming_slash×1 ground_slam×1 jumped×1 landed×1 mob_hit×1 sfx:flaming_slash×1 sfx:hit×3 sfx:jump×1 | pos 11.578,0,12 | vel 0,0,0 | hp 266/266 | mp 171/189 | cd 0/0/3.42/0 | idle SE | tier 1 slot 2',
      'T1.3 w_war_cry: cd 13.5 mp -28 ticks 24 | dummies 6/600/0 | mob 3/320/0 | shots none | summons 0 | aoe_burst×2 cast_art×1 dummy_hit×6 flaming_slash×1 mob_hit×3 sfx:boss_roar×1 sfx:hit×3 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 161/189 | cd 0/0/0/13.12 | idle SE | tier 1 slot 3 | warcry 7.75',
      'T2.0 w2_greatslash: cd 0.31 mp -0 ticks 16 | dummies 2/129/0 | mob 2/143/0 | shots none | summons 0 | aoe_burst×1 cast_art×1 dummy_hit×2 mob_hit×2 sfx:hit×2 sfx:slash×1 slash×1 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 189/189 | cd 0.06/0/0/0 | idle SE | tier 2 slot 0',
      'T2.1 w2_solar_cleave: cd 2.7 mp -24 ticks 29 | dummies 6/474/0 | mob 3/259/0 | shots none | summons 0 | cast_art×3 dummy_hit×6 flaming_slash×3 mob_hit×3 sfx:flaming_slash×3 sfx:hit×9 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 165/189 | cd 0/2.23/0/0 | idle SE | tier 2 slot 1',
      'T2.2 w2_cataclysm_rush: cd 4.05 mp -22 ticks 43 | dummies 2/248/0 | mob 2/180/0 | shots none | summons 0 | cast_art×1 dummy_hit×2 flaming_slash×1 ground_slam×1 jumped×1 landed×1 mob_hit×2 sfx:flaming_slash×1 sfx:hit×3 sfx:jump×1 | pos 11.578,0,12 | vel 0,0,0 | hp 266/266 | mp 167/189 | cd 0/0/3.35/0 | idle SE | tier 2 slot 2',
      'T2.3 w2_colossus_quake: cd 13.5 mp -34 ticks 24 | dummies 8/1107/0 | mob 4/500/0 | shots none | summons 0 | aoe_burst×2 cast_art×1 dummy_hit×8 flaming_slash×1 mob_hit×4 sfx:boss_roar×1 sfx:hit×3 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 155/189 | cd 0/0/0/13.12 | idle SE | tier 2 slot 3 | warcry 9.75',
      'T3.0 w3_tempest_thrust: cd 0.31 mp -0 ticks 16 | dummies 3/309/1 | mob 3/275/1 | shots none | summons 0 | cast_art×3 dummy_hit×3 mob_hit×3 sfx:crit×2 sfx:hit×4 sfx:slash×3 thrust×3 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 189/189 | cd 0.06/0/0/0 | idle SE | tier 3 slot 0',
      'T3.1 w3_inferno_cleave: cd 2.7 mp -28 ticks 29 | dummies 6/1169/1 | mob 3/569/0 | shots none | summons 0 | cast_art×3 dummy_hit×6 ember_storm×3 flaming_slash×3 mob_hit×3 sfx:crit×1 sfx:flaming_slash×3 sfx:hit×8 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 161/189 | cd 0/2.23/0/0 | idle SE | tier 3 slot 1',
      'T3.2 w3_iron_bastion: cd 27 mp -30 ticks 24 | dummies 2/343/0 | mob 2/461/1 | shots none | summons 0 | aoe_burst×1 cast_art×1 dummy_hit×2 ground_slam×1 mob_hit×2 sfx:boss_roar×1 sfx:crit×1 sfx:hit×1 | pos 10,0,12 | vel 0,0,0 | hp 399/399 | mp 159/189 | cd 0/0/26.62/0 | idle SE | tier 3 slot 2 | guard 11.75',
      'T3.3 w3_twin_wing_scissor: cd 13.5 mp -40 ticks 100 | dummies 14/1936/0 | mob 7/1043/0 | shots none | summons 0 | dummy_hit×14 mob_hit×7 scissor_slash×1 sfx:boss_roar×1 sfx:flaming_slash×1 sfx:hit×3 | pos 10,0,12 | vel 0,0,0 | hp 266/266 | mp 150/189 | cd 0/0/0/11.85 | idle SE | tier 3 slot 3',
    ],
    Mage: [
      'T1.0 m_arcane_bolt: cd 0.77 mp -0 ticks 16 | dummies 0/0/0 | mob 0/0/0 | shots arcane_bolt:52@13.5 | summons 0 | cast_art×1 sfx:magic×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 221/221 | cd 0.52/0/0/0 | idle SE | tier 1 slot 0',
      'T1.1 m_fireball_nova: cd 2.7 mp -20 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots fireball:107@10.5 | summons 0 | cast_art×1 sfx:flaming_slash×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 201/221 | cd 0/2.32/0/0 | idle SE | tier 1 slot 1',
      'T1.2 m_frost_blink: cd 3.6 mp -16 ticks 24 | dummies 1/54/0 | mob 1/73/0 | shots none | summons 0 | aoe_burst×2 camera_lock×1 cast_art×1 dash_blink×1 dummy_hit×1 mob_hit×1 sfx:hit×2 sfx:magic×1 | pos 11.5,0,12 | vel 0,0,0 | hp 256/256 | mp 205/221 | cd 0/0/3.22/0 | idle SE | tier 1 slot 2',
      'T1.3 m_chain_lightning: cd 13.5 mp -30 ticks 24 | dummies 0/0/0 | mob 3/366/0 | shots none | summons 0 | aoe_burst×2 cast_art×1 chain_arc×1 mob_hit×3 sfx:lightning×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 191/221 | cd 0/0/0/13.12 | idle SE | tier 1 slot 3',
      'T2.0 m2_astral_lance: cd 0.76 mp -0 ticks 16 | dummies 0/0/0 | mob 0/0/0 | shots arcane_bolt:62@15.5,arcane_bolt:81@15.5 | summons 0 | cast_art×1 sfx:magic×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 221/221 | cd 0.51/0/0/0 | idle SE | tier 2 slot 0',
      'T2.1 m2_supernova_meteor: cd 2.7 mp -24 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots fireball:116@12.2 | summons 0 | cast_art×1 sfx:flaming_slash×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 197/221 | cd 0/2.32/0/0 | idle SE | tier 2 slot 1',
      'T2.2 m2_glacial_rift: cd 3.6 mp -20 ticks 24 | dummies 4/326/0 | mob 2/159/0 | shots none | summons 0 | aoe_burst×2 camera_lock×1 cast_art×1 dash_blink×1 dummy_hit×4 mob_hit×2 sfx:hit×3 sfx:magic×1 | pos 11.225,0,12 | vel 0,0,0 | hp 256/256 | mp 201/221 | cd 0/0/3.22/0 | idle SE | tier 2 slot 2',
      'T2.3 m2_tempest_storm: cd 13.5 mp -36 ticks 24 | dummies 0/0/0 | mob 4/567/0 | shots none | summons 0 | aoe_burst×2 cast_art×1 chain_arc×1 mob_hit×4 sfx:lightning×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 185/221 | cd 0/0/0/13.12 | idle SE | tier 2 slot 3',
      'T3.0 m3_aether_beam: cd 0.03 mp -4 ticks 52 | dummies 6/887/2 | mob 6/781/0 | shots none | summons 0 | cast_art×1 dummy_hit×6 mob_hit×6 sfx:crit×1 sfx:hit×5 sfx:magic×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 216/221 | cd 0/0/0/0 | idle SE | tier 3 slot 0',
      'T3.1 m3_tidal_surge: cd 2.7 mp -26 ticks 24 | dummies 2/523/0 | mob 1/243/0 | shots none | summons 0 | dummy_hit×2 mob_hit×1 sfx:hit×3 sfx:magic×1 tidal_wave×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 195/221 | cd 0/2.32/0/0 | idle SE | tier 3 slot 1',
      'T3.2 m3_rime_spirit: cd 18 mp -30 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots none | summons 1 | aoe_burst×1 sfx:magic×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 191/221 | cd 0/0/17.62/0 | idle SE | tier 3 slot 2',
      'T3.3 m3_inferno_pulse: cd 13.5 mp -44 ticks 302 | dummies 18/2830/1 | mob 9/1477/0 | shots none | summons 0 | dummy_hit×18 inferno_pulse×1 mob_hit×9 sfx:boss_roar×1 sfx:crit×1 sfx:flaming_slash×1 sfx:hit×17 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 182/221 | cd 0/0/0/8.48 | idle SE | tier 3 slot 3',
    ],
    Archer: [
      'T1.0 a_quick_shot: cd 0.72 mp -0 ticks 16 | dummies 0/0/0 | mob 0/0/0 | shots arrow:52@15.5 | summons 0 | cast_art×1 sfx:arrow×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 189/189 | cd 0.47/0/0/0 | idle SE | tier 1 slot 0',
      'T1.1 a_blazing_volley: cd 2.7 mp -20 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots flame_arrow:93@15.5,flame_arrow:75@15.5,flame_arrow:65@15.5,flame_arrow:71@15.5,flame_arrow:99@15.5 | summons 0 | cast_art×1 sfx:flaming_slash×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 169/189 | cd 0/2.32/0/0 | idle SE | tier 1 slot 1',
      'T1.2 a_vault_shot: cd 3.6 mp -16 ticks 35 | dummies 0/0/0 | mob 0/0/0 | shots arrow:60@15.5,arrow:81@15.5,arrow:75@15.5,arrow:129@15.5,arrow:77@15.5 | summons 0 | camera_lock×1 cast_art×1 landed×1 sfx:arrow×1 sfx:dash×1 | pos 6.7,0,12 | vel 0,0,0 | hp 256/256 | mp 173/189 | cd 0/0/3.03/0 | idle SE | tier 1 slot 2',
      'T1.3 a_arrow_rain: cd 13.5 mp -30 ticks 24 | dummies 0/0/0 | mob 3/398/1 | shots none | summons 0 | aoe_burst×2 arrow_ring×1 cast_art×1 mob_hit×3 sfx:flaming_slash×1 sfx:hit×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 159/189 | cd 0/0/0/13.12 | idle SE | tier 1 slot 3',
      'T2.0 a2_starlight_piercer: cd 0.7 mp -0 ticks 16 | dummies 0/0/0 | mob 0/0/0 | shots flame_arrow:62@17,flame_arrow:81@17 | summons 0 | cast_art×1 sfx:arrow×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 189/189 | cd 0.45/0/0/0 | idle SE | tier 2 slot 0',
      'T2.1 a2_phoenix_volley: cd 2.7 mp -24 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots flame_arrow:98@17,flame_arrow:81@17,flame_arrow:125@17,flame_arrow:80@17,flame_arrow:109@17,flame_arrow:106@17,flame_arrow:86@17 | summons 0 | cast_art×1 sfx:flaming_slash×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 165/189 | cd 0/2.32/0/0 | idle SE | tier 2 slot 1',
      'T2.2 a2_phantom_vault: cd 3.6 mp -20 ticks 37 | dummies 0/0/0 | mob 0/0/0 | shots flame_arrow:71@17,flame_arrow:120@17,flame_arrow:99@17,flame_arrow:94@17,flame_arrow:105@17,flame_arrow:117@17,flame_arrow:119@17 | summons 0 | camera_lock×1 cast_art×1 landed×1 sfx:arrow×1 sfx:dash×1 | pos 5.8,0,12 | vel 0,0,0 | hp 256/256 | mp 169/189 | cd 0/0/3/0 | idle SE | tier 2 slot 2',
      'T2.3 a2_celestial_barrage: cd 13.5 mp -36 ticks 24 | dummies 0/0/0 | mob 4/541/0 | shots none | summons 0 | aoe_burst×2 arrow_ring×1 cast_art×1 mob_hit×4 sfx:flaming_slash×1 sfx:hit×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 153/189 | cd 0/0/0/13.12 | idle SE | tier 2 slot 3',
      'T3.0 a3_storm_burst: cd 0.7 mp -0 ticks 17 | dummies 0/0/0 | mob 0/0/0 | shots flame_arrow:139@17,flame_arrow:102@17,flame_arrow:80@17 | summons 0 | cast_art×3 sfx:arrow×3 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 189/189 | cd 0.43/0/0/0 | idle SE | tier 3 slot 0',
      'T3.1 a3_venom_volley: cd 2.7 mp -26 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots venom_arrow:312@17,venom_arrow:334@17,venom_arrow:206@17 | summons 0 | cast_art×1 sfx:arrow×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 163/189 | cd 0/2.32/0/0 | idle SE | tier 3 slot 1',
      'T3.2 a3_skyfall_ring: cd 5.4 mp -26 ticks 158 | dummies 12/423/2 | mob 6/188/1 | shots none | summons 0 | arrow_ring×6 cast_art×1 dummy_hit×12 jumped×1 landed×1 mob_hit×6 sfx:arrow×5 sfx:crit×3 sfx:flaming_slash×1 sfx:hit×15 sfx:jump×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 165/189 | cd 0/0/2.78/0 | idle SE | tier 3 slot 2',
      'T3.3 a3_ricochet_comet: cd 13.5 mp -40 ticks 24 | dummies 0/0/0 | mob 0/0/0 | shots comet_arrow:848@18 | summons 0 | cast_art×1 sfx:flaming_slash×1 | pos 10,0,12 | vel 0,0,0 | hp 256/256 | mp 149/189 | cd 0/0/0/13.12 | idle SE | tier 3 slot 3',
    ],
  },
  movement: [
    't20 stand: pos 10,0,12 | vel 0,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | idle S | tier 1 slot 0',
    't53 walk west onto the crate: pos 7.213,0.3,12 | vel -5.52,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk NW | tier 1 slot 0',
    't65 walk west off the crate: pos 6.109,0,12 | vel -5.52,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk NW | tier 1 slot 0',
    't80 stop: pos 5.89,0,12 | vel 0,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | idle NW | tier 1 slot 0',
    't130 walk south into the tree (blocked): pos 5.89,0,13.778 | vel 0,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | idle SW | tier 1 slot 0',
    't131 jump: pos 5.89,0.149,13.778 | vel 0,8.96,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | jump air SW | tier 1 slot 0 | jumps 1/2',
    't145 rise: pos 5.89,1.467,13.778 | vel 0,2.78,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | jump air SW | tier 1 slot 0 | jumps 1/2',
    't146 double jump east: pos 6.064,1.603,13.778 | vel 10.42,8.15,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | jump air SE | tier 1 slot 0 | jumps 0/2',
    't186 fly east: pos 11.037,1.001,13.778 | vel 5.52,-9.51,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | fall air SE | tier 1 slot 0 | jumps 0/2',
    't281 run east to the pool: pos 19.777,0,13.778 | vel 5.52,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk SE | tier 1 slot 0',
    't326 swim east: pos 22.696,-0.16,13.778 | vel 3.75,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk SE | tier 1 slot 0 | swimming',
    't381 climb the bank: pos 26.799,0.3,13.778 | vel 5.52,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk SE | tier 1 slot 0',
    't411 walk into the ledge: pos 27.679,0.3,13.778 | vel 0.87,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk SE | tier 1 slot 0',
    't412 jump at the ledge: pos 27.679,0.449,13.778 | vel 0,8.96,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | jump air SE | tier 1 slot 0 | jumps 1/2',
    't457 land on the ledge: pos 31.048,1.2,13.778 | vel 5.52,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | walk SE | tier 1 slot 0',
    't607 run off the ledge to the east edge: pos 39.33,0,13.778 | vel 0,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | idle SE | tier 1 slot 0',
    't608 tap jump (short hop): pos 39.33,0.143,13.778 | vel 0,8.58,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | jump air SE | tier 1 slot 0 | jumps 1/2',
    't648 fall back down: pos 39.33,0,13.778 | vel 0,0,0 | hp 122/122 | mp 99/99 | cd 0/0/0/0 | idle SE | tier 1 slot 0',
    'events: double_jumped×1 jumped×3 landed×4 sfx:dash×1 sfx:jump×3 swim_splash×4',
  ],
  fight: {
    Warrior: [
      't60: pos 11.683,0.887,10.317 | vel 2.24,-2.06,-2.24 | hp 266/266 | mp 170/189 | cd 0/2.62/0/0 | fall air E | tier 1 slot 1 | anim 0.15 jumps 1/2 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 2 | dummies 3/195/0 | mob 2/80/0 | shots 0 | summons 0',
      't120: pos 12.452,0.714,11.378 | vel 1.54,-2.88,0 | hp 266/266 | mp 153/189 | cd 0/1.62/3.79/0 | fall air SW | tier 1 slot 2 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 3 | dummies 3/195/0 | mob 2/80/0 | shots 0 | summons 0',
      't180: pos 12.61,0,12.603 | vel 0,0,0 | hp 214/266 | mp 126/189 | cd 0/0.62/2.79/13.52 | idle N | tier 1 slot 3 | warcry 7.4 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 4 | dummies 11/810/0 | mob 6/386/0 | shots 0 | summons 0',
      't240: pos 12.61,0,12.603 | vel 0,0,0 | hp 215/266 | mp 107/189 | cd 0/2.32/1.79/12.52 | idle N | tier 1 slot 1 | anim 0.15 warcry 6.4 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 13/933/0 | mob 8/549/0 | shots 0 | summons 0',
      't300: pos 12.61,0,12.603 | vel 0,0,0 | hp 216/266 | mp 108/189 | cd 0/1.32/0.79/11.52 | idle N | tier 2 slot 1 | warcry 5.4 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 13/933/0 | mob 8/549/0 | shots 0 | summons 0',
      't360: pos 7.52,1.213,8.387 | vel -3.7,-6.97,-3.7 | hp 217/266 | mp 109/189 | cd 0/0.32/0/10.52 | fall air N | tier 2 slot 1 | warcry 4.4 jumps 0/2 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 13/933/0 | mob 8/549/0 | shots 0 | summons 0',
      't420: pos 6.526,0,7.936 | vel 0,0,0 | hp 229/266 | mp 86/189 | cd 0/2.62/0/9.52 | idle S | tier 2 slot 1 | anim 0.22 warcry 3.4 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 8 | dummies 13/933/0 | mob 8/549/0 | shots 0 | summons 0',
      't480: pos 9.997,1.052,10.423 | vel 9.92,-2.05,7.1 | hp 230/266 | mp 65/189 | cd 0/1.62/3.79/8.52 | fall air S | tier 2 slot 2 | warcry 2.4 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 9 | dummies 13/933/0 | mob 8/549/0 | shots 0 | summons 0',
      't540: pos 11.578,0,12.32 | vel 0,0,0 | hp 231/266 | mp 66/189 | cd 0/0.62/2.79/7.52 | idle S | tier 3 slot 2 | warcry 1.4 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 9 | dummies 15/1101/0 | mob 10/754/0 | shots 0 | summons 0',
      't600: pos 11.578,0,12.32 | vel 0,0,0 | hp 232/266 | mp 39/189 | cd 0/2.62/1.79/6.52 | idle E | tier 3 slot 1 | anim 0.22 warcry 0.4 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 22/1889/3 | mob 15/1212/0 | shots 0 | summons 0',
      't660: pos 11.035,0,12.32 | vel 0,0,0 | hp 189/266 | mp 40/189 | cd 0/1.62/0.79/5.52 | idle E | tier 3 slot 1 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 24/2173/3 | mob 16/1335/0 | shots 0 | summons 0',
      't720: pos 11.035,0,12.32 | vel 0,0,0 | hp 190/266 | mp 41/189 | cd 0/0.62/0/4.52 | idle E | tier 3 slot 1 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 24/2173/3 | mob 16/1335/0 | shots 0 | summons 0',
      'events: aoe_burst×3 cast_art×17 double_jumped×1 dummy_hit×24 ember_storm×3 flaming_slash×11 ground_slam×2 jumped×4 landed×4 mob_hit×16 player_hit×3 sfx:boss_roar×1 sfx:crit×3 sfx:dash×1 sfx:equip×4 sfx:flaming_slash×10 sfx:hit×30 sfx:jump×4 sfx:player_hit×3 sfx:potion×1 sfx:slash×6 slash×3 thrust×3',
    ],
    Mage: [
      't60: pos 11.683,0.887,10.317 | vel 2.24,-2.06,-2.24 | hp 256/256 | mp 202/221 | cd 0/2.62/0/0 | fall air E | tier 1 slot 1 | anim 0.15 jumps 1/2 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 2 | dummies 0/0/0 | mob 0/0/0 | shots 2 | summons 0',
      't120: pos 12.091,0,11.273 | vel 0,0,0 | hp 256/256 | mp 187/221 | cd 0/1.62/3.32/0 | idle SW | tier 1 slot 2 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 3 | dummies 2/118/0 | mob 1/57/0 | shots 2 | summons 0',
      't180: pos 11.548,0,11.273 | vel 0,0,0 | hp 201/256 | mp 158/221 | cd 0/0.62/2.32/13.52 | idle S | tier 1 slot 3 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 4 | dummies 2/118/0 | mob 4/342/0 | shots 2 | summons 0',
      't240: pos 11.548,0,11.273 | vel 0,0,0 | hp 202/256 | mp 139/221 | cd 0/2.32/1.32/12.52 | idle S | tier 1 slot 1 | anim 0.15 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 2/118/0 | mob 4/342/0 | shots 4 | summons 0',
      't300: pos 11.548,0,11.273 | vel 0,0,0 | hp 203/256 | mp 140/221 | cd 0/1.32/0.32/11.52 | idle S | tier 2 slot 1 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 2/118/0 | mob 4/342/0 | shots 4 | summons 0',
      't360: pos 6.442,1.213,6.167 | vel -3.7,-6.97,-3.7 | hp 204/256 | mp 141/221 | cd 0/0.32/0/10.52 | fall air N | tier 2 slot 1 | jumps 0/2 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 2/118/0 | mob 4/342/0 | shots 4 | summons 0',
      't420: pos 5.448,0,5.716 | vel 0,0,0 | hp 204/256 | mp 118/221 | cd 0/2.62/0/9.52 | idle S | tier 2 slot 1 | anim 0.15 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 8 | dummies 2/118/0 | mob 4/342/0 | shots 7 | summons 0',
      't480: pos 9.035,0,9.055 | vel 0,0,0 | hp 205/256 | mp 99/221 | cd 0/1.62/3.32/8.52 | idle S | tier 2 slot 2 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 9 | dummies 4/260/0 | mob 6/470/0 | shots 7 | summons 0',
      't540: pos 9.035,0,9.055 | vel 0,0,0 | hp 206/256 | mp 100/221 | cd 0/0.62/2.32/7.52 | idle S | tier 3 slot 2 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 9 | dummies 4/260/0 | mob 6/470/0 | shots 7 | summons 0',
      't600: pos 9.035,0,9.055 | vel 0,0,0 | hp 207/256 | mp 75/221 | cd 0/2.62/1.32/6.52 | idle S | tier 3 slot 1 | anim 0.15 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 8/839/0 | mob 9/879/0 | shots 7 | summons 0',
      't660: pos 8.492,0,9.055 | vel 0,0,0 | hp 152/256 | mp 76/221 | cd 0/1.62/0.32/5.52 | idle S | tier 3 slot 1 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 8/839/0 | mob 9/879/0 | shots 7 | summons 0',
      't720: pos 8.492,0,9.055 | vel 0,0,0 | hp 153/256 | mp 77/221 | cd 0/0.62/0/4.52 | idle S | tier 3 slot 1 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 8/839/0 | mob 9/879/0 | shots 7 | summons 0',
      'events: aoe_burst×6 camera_lock×2 cast_art×10 chain_arc×1 dash_blink×2 double_jumped×1 dummy_hit×8 jumped×2 landed×2 mob_hit×9 player_hit×3 sfx:dash×1 sfx:equip×4 sfx:flaming_slash×3 sfx:hit×10 sfx:jump×2 sfx:lightning×1 sfx:magic×7 sfx:player_hit×3 sfx:potion×1 tidal_wave×1',
    ],
    Archer: [
      't60: pos 11.714,0.887,10.286 | vel 2.31,-2.06,-2.31 | hp 256/256 | mp 170/189 | cd 0/2.62/0/0 | fall air E | tier 1 slot 1 | anim 0.15 jumps 1/2 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 2 | dummies 0/0/0 | mob 0/0/0 | shots 6 | summons 0',
      't120: pos 11.555,0.264,6.766 | vel 0,-2.39,0 | hp 256/256 | mp 155/189 | cd 0/1.62/3.32/0 | fall air SW | tier 1 slot 2 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 3 | dummies 0/0/0 | mob 0/0/0 | shots 11 | summons 0',
      't180: pos 11.011,0,6.766 | vel 0,0,0 | hp 201/256 | mp 126/189 | cd 0/0.62/2.32/13.52 | idle SW | tier 1 slot 3 | ranks 1111 1111 1111 sp 6/6/6/0 ap 3 lv 30 | casts 4 | dummies 0/0/0 | mob 3/299/1 | shots 11 | summons 0',
      't240: pos 11.011,0,6.766 | vel 0,0,0 | hp 202/256 | mp 107/189 | cd 0/2.32/1.32/12.52 | idle SW | tier 1 slot 1 | anim 0.15 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 0/0/0 | mob 3/299/1 | shots 17 | summons 0',
      't300: pos 11.011,0,6.766 | vel 0,0,0 | hp 203/256 | mp 108/189 | cd 0/1.32/0.32/11.52 | idle SW | tier 2 slot 1 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 0/0/0 | mob 3/299/1 | shots 17 | summons 0',
      't360: pos 5.839,1.213,1.594 | vel -3.77,-6.97,-3.77 | hp 204/256 | mp 109/189 | cd 0/0.32/0/10.52 | fall air N | tier 2 slot 1 | jumps 0/2 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 6 | dummies 0/0/0 | mob 3/299/1 | shots 17 | summons 0',
      't420: pos 4.834,0,1.132 | vel 0,0,0 | hp 204/256 | mp 86/189 | cd 0/2.62/0/9.52 | idle S | tier 2 slot 1 | anim 0.15 | ranks 1511 1111 1111 sp 2/6/6/0 ap 3 lv 30 | casts 8 | dummies 0/0/0 | mob 3/299/1 | shots 26 | summons 0',
      't480: pos 4.516,0.396,0.67 | vel 0,-1.97,0 | hp 205/256 | mp 67/189 | cd 0/1.62/3.32/8.52 | fall air S | tier 2 slot 2 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 9 | dummies 0/0/0 | mob 3/299/1 | shots 33 | summons 0',
      't540: pos 4.516,0,0.67 | vel 0,0,0 | hp 206/256 | mp 68/189 | cd 0/0.62/2.32/7.52 | idle S | tier 3 slot 2 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 9 | dummies 0/0/0 | mob 3/299/1 | shots 33 | summons 0',
      't600: pos 4.516,0,0.67 | vel 0,0,0 | hp 207/256 | mp 43/189 | cd 0/2.62/1.32/6.52 | idle S | tier 3 slot 1 | anim 0.15 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 0/0/0 | mob 3/299/1 | shots 39 | summons 0',
      't660: pos 3.972,0,0.67 | vel 0,0,0 | hp 152/256 | mp 44/189 | cd 0/1.62/0.32/5.52 | idle S | tier 3 slot 1 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 0/0/0 | mob 3/299/1 | shots 39 | summons 0',
      't720: pos 3.972,0,0.67 | vel 0,0,0 | hp 153/256 | mp 45/189 | cd 0/0.62/0/4.52 | idle S | tier 3 slot 1 | ranks 1511 7111 1111 sp 2/0/6/0 ap 3 lv 30 | casts 11 | dummies 0/0/0 | mob 3/299/1 | shots 39 | summons 0',
      'events: aoe_burst×2 arrow_ring×1 camera_lock×2 cast_art×13 double_jumped×1 jumped×2 landed×4 mob_hit×3 player_hit×3 sfx:arrow×9 sfx:crit×1 sfx:dash×3 sfx:equip×4 sfx:flaming_slash×4 sfx:jump×2 sfx:player_hit×3 sfx:potion×1',
    ],
  },
};
