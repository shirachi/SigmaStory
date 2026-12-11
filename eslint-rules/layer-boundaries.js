const WHY = 'Why: the simulation must run without a screen, so tests can replay it exactly and a display change can never alter the game rules.';

function forbid(regex, what, fix) {
  return { regex, message: `src/sim/ and src/data/ may not import ${what}.\n      ${WHY}\n      Fix: ${fix}` };
}

export const simulationImportLimits = {
  patterns: [
    forbid('^three(/|$)', 'Three.js', 'do the maths on plain x, y and z numbers. If a visual needs the same shape, define it once in a pure module both sides import, the way src/sim/tidalWave.ts does, and build the mesh in src/render/.'),
    forbid('(^|/)render/', 'from src/render/', 'move the shape or number both sides need into a pure module under src/sim/ and import it from both, the way src/sim/tidalWave.ts does.'),
    forbid('(^|/)ui/', 'from src/ui/', 'push a SimEvent (see src/sim/types.ts) or put the value on WorldSnapshot, and let src/main.ts hand it to the HUD.'),
    forbid('(^|/)assets/', 'from src/assets/', 'refer to art by its id string and let src/render/ look the sprite up.'),
    forbid('(^|/)audio/', 'from src/audio/', 'push { type: "sfx", sound: "..." } onto the events array; src/main.ts plays it.'),
    forbid('(^|/)input/', 'from src/input/', 'add the player intent as a field of InputState in src/sim/types.ts.'),
    forbid('^\\.\\./(\\.\\./)*(main|displaySettings)(\\.ts)?$', 'from src/main.ts or src/displaySettings.ts', 'pass the value in as an argument of the function or GameWorld method that src/main.ts calls.'),
  ],
};
