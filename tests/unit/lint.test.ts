import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function problems(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => ({ rule: m.ruleId, text: m.message }));
}

describe('lint guardrails', () => {
  it.each([
    '// explains something',
    '// TODO: later',
    '// FIXME',
    '// ---- section ----',
    '/* block */',
    '/** JSDoc */',
    '// see eslint-disable for why',
    '// @ts-ignore',
  ])('bans the comment %s', async (comment) => {
    const found = await problems(`${comment}\nexport const a = 1;\n`, 'src/ui/sample.ts');
    expect(found.filter((p) => p.rule === 'sigma/no-comments')).toHaveLength(1);
  });

  it.each(['// @ts-expect-error', '/* @vite-ignore */', '// eslint-disable-next-line no-console'])('allows the tool directive %s', async (directive) => {
    const found = await problems(`${directive}\nconsole.log(1);\nexport {};\n`, 'src/ui/sample.ts');
    expect(found.filter((p) => p.rule === 'sigma/no-comments')).toEqual([]);
  });

  it('does not mistake a string for a comment', async () => {
    expect(await problems("export const url = 'http://x/* y */';\n", 'src/ui/sample.ts')).toEqual([]);
  });

  it.each(['three', 'three/addons/math/x.js', '../render/scene', '../ui/hud', '../assets/itemIcons', '../audio/audioEngine', '../input/inputManager', '../main', '../displaySettings'])('blocks the simulation from importing %s', async (spec) => {
    for (const statement of [`import { x } from '${spec}';\nexport const y = x;\n`, `import type { x } from '${spec}';\nexport type Y = x;\n`]) {
      const found = await problems(statement, 'src/sim/sample.ts');
      expect(found.map((p) => p.rule)).toEqual(['no-restricted-imports']);
      expect(found[0].text).toMatch(/Why: .*\n\s+Fix: /);
    }
  });

  it('lets the renderer import Three.js and the simulation import itself', async () => {
    expect(await problems("import { x } from 'three';\nexport const y = x;\n", 'src/render/sample.ts')).toEqual([]);
    expect(await problems("import { x } from './mainLine';\nimport { z } from '../data/items';\nexport const y = [x, z];\n", 'src/sim/sample.ts')).toEqual([]);
  });

  it('catches unused variables and unreachable code', async () => {
    const found = await problems('export function f(): number {\n  const unused = 1;\n  return 2;\n  f();\n}\n', 'src/ui/sample.ts');
    expect(found.map((p) => p.rule).sort()).toEqual(['@typescript-eslint/no-unused-vars', 'no-unreachable']);
  });
}, 30_000);
