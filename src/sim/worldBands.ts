import { BASE_DEPTH, BASE_WIDTH } from './worldLayout';

// ============================================================================
// 2× EXPANDED ORGANIC WORLD -> 512 × 476 (Training Meadow kept exact 90×70!)
// BAND 1 SKY (z: 0..109, elevated floating archipelago y: 7.65..8.25):
//   Brineglass Reach (W), Aethermoor Ruins & Storm Sanctuary (Center), Dusk Orrery (E)
// BAND 2 MID (z: 110..205):
//   Glacier Ridge (W), Havenbrook Town (Center), Obsidian Cinderlands (E), Caldera of Ignis (Far E)
// BAND 3 HIGHLANDS (z: 206..285):
//   Frostpeak Mountains (W), Training Meadow (90×70 Spawn), East Wilds (E), Whispering Woods (Far E)
// BAND 4 SILK ROAD (z: 286..379):
//   Reed Lantern Ferry, Kingfisher Grove, Cloudstep Tea Terraces, Vermilion Kilns, Nine Bells Monastery
// BAND 5 ALIEN RIFT (z: 380..475):
//   Xenon Containment Border Wall + Grand Xenon Rift Gate (x=254) + Organic Xenon Expanse
// ============================================================================
export const MAP_WIDTH = BASE_WIDTH;
export const SKY_Z = 110;
export const ALIEN_Z = 380;
export const MAP_DEPTH = BASE_DEPTH;
export const OX = 170;
export const OZ = 206;
/** How far Training Meadow's original 90×70 map moved when the world was doubled around it. */
export const TMX = 80;
export const TMZ = 72;
export const XENON_GATE_X = 254;
export const XENON_WALL_Z = ALIEN_Z + 0.2;
