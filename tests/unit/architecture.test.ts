import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script without type declarations
import { MAX_LINES, constitutionBlock, countLines, importSpecifiers, instruct, layerFix, layerViolation, loosenedLimits } from '../../scripts/check-architecture.mjs';

// The architecture check (`npm run check:arch`) is itself a guardrail, so its rules are pinned here.
describe('architecture check rules', () => {
  it('finds static, type-only, re-exported, side-effect and dynamic imports', () => {
    const source = [
      "import { a } from './a';",
      "import type { B } from '../render/b';",
      "export { c } from '../ui/c';",
      "import './side-effect';",
      "const lazy = () => import('three/addons/x.js');",
      "import {\n  multi,\n  line,\n} from '../data/items';",
    ].join('\n');
    expect(importSpecifiers(source).sort()).toEqual(['../data/items', '../render/b', '../ui/c', './a', './side-effect', 'three/addons/x.js']);
  });

  it('lets the simulation import the simulation, the data layer and the API types', () => {
    expect(layerViolation('src/sim/player.ts', './mobs')).toBeNull();
    expect(layerViolation('src/sim/player.ts', '../data/items')).toBeNull();
    expect(layerViolation('src/sim/world.ts', '../api/client')).toBeNull();
    expect(layerViolation('src/data/quests.ts', '../sim/types')).toBeNull();
  });

  it('rejects renderer, UI, asset, audio, input and Three.js imports from src/sim and src/data', () => {
    expect(layerViolation('src/sim/player.ts', '../render/scene')).toMatch(/src\/render/);
    expect(layerViolation('src/sim/nested/deep.ts', '../../ui/hud')).toMatch(/src\/ui/);
    expect(layerViolation('src/data/items.ts', '../assets/itemIcons')).toMatch(/src\/assets/);
    expect(layerViolation('src/sim/world.ts', '../audio/audioEngine')).toMatch(/src\/audio/);
    expect(layerViolation('src/sim/world.ts', '../input/inputManager')).toMatch(/src\/input/);
    expect(layerViolation('src/sim/world.ts', '../main')).toMatch(/src\/main\.ts/);
    expect(layerViolation('src/sim/tidalWave.ts', 'three')).toMatch(/Three\.js/);
    expect(layerViolation('src/sim/tidalWave.ts', 'three/addons/math/x.js')).toMatch(/Three\.js/);
  });

  it('does not police the renderer or the UI, which may import the simulation', () => {
    expect(layerViolation('src/render/scene.ts', '../sim/types')).toBeNull();
    expect(layerViolation('src/render/scene.ts', 'three')).toBeNull();
    expect(layerViolation('src/ui/hud.ts', '../render/scene')).toBeNull();
  });

  it('counts lines the way wc -l does and keeps new modules under 450', () => {
    expect(countLines('')).toBe(0);
    expect(countLines('one\ntwo\n')).toBe(2);
    expect(countLines('one\r\ntwo')).toBe(1);
    expect(MAX_LINES).toBe(450);
  });

  it('reads the constitution block between its markers, ignoring line endings', () => {
    const doc = 'intro\n<!-- constitution:start -->\r\nRule one\r\n<!-- constitution:end -->\noutro';
    expect(constitutionBlock(doc)).toBe('Rule one');
    expect(constitutionBlock('no markers here')).toBeNull();
  });

  it('prints the rule, the reason and the fix for every failure', () => {
    expect(instruct('RULE broken', 'the reason', 'the fix').split('\n')).toEqual(['RULE broken', '      Why: the reason', '      Fix: the fix']);
  });

  it.each([
    ['three', /src\/sim\/tidalWave\.ts/],
    ['three/addons/math/x.js', /src\/sim\/tidalWave\.ts/],
    ['../render/scene', /src\/sim\/tidalWave\.ts/],
    ['../ui/hud', /SimEvent/],
    ['../assets/itemIcons', /id string/],
    ['../audio/audioEngine', /sfx/],
    ['../input/inputManager', /InputState/],
    ['../main', /GameWorld method/],
    ['../displaySettings', /GameWorld method/],
  ])('says what to do instead of importing %s into the simulation', (spec, advice) => {
    expect(layerViolation('src/sim/world.ts', spec)).not.toBeNull();
    expect(layerFix('src/sim/world.ts', spec)).toMatch(advice);
  });

  it('refuses a size limit that was raised or added, and accepts one that went down', () => {
    const before = { monoliths: { 'a.ts': 100 }, grandfathered: { 'b.ts': 900, 'c.ts': 500 } };
    expect(loosenedLimits(before, { monoliths: { 'a.ts': 90 }, grandfathered: { 'b.ts': 800 } })).toEqual([]);
    expect(loosenedLimits(before, { monoliths: { 'a.ts': 101 }, grandfathered: { 'b.ts': 900 } })).toHaveLength(1);
    expect(loosenedLimits(before, { monoliths: { 'a.ts': 100 }, grandfathered: { 'b.ts': 901, 'new.ts': 460 } })).toHaveLength(2);
    expect(loosenedLimits(before, { monoliths: {}, grandfathered: { 'a.ts': 600 } }).join()).toMatch(/moved out/);
  });
});
