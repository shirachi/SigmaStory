import { createInitialMobs } from '../../../src/sim/mobs';
import type { GameMap } from '../../../src/sim/types';
import { hashLines, round } from './hash';
import { canonical } from './mapFingerprint';

/**
 * Digests of the map's lists IN ORDER. mapFingerprint.ts sorts before hashing, so it says whether the same things
 * exist but not whether they come in the same sequence, and the sequence is behaviour: the scatter code draws from
 * one seeded stream, prop ids are numbered as they are placed, lookups return the first match, and the monster
 * spawn survey is a copy of the prop list taken part-way through the build. A region builder moved out of map.ts
 * must be called at the same point as the code it replaces.
 *
 * `startingMobs` pins every monster's spawn, which depends on the finished tiles, props and settlements.
 */
export function fingerprintOrder(map: GameMap): Record<string, string> {
  const inOrder = (items: readonly unknown[]) => hashLines(items.map(canonical));
  return {
    props: inOrder(map.props),
    npcs: inOrder(map.npcs),
    houses: inOrder(map.houses),
    settlements: inOrder(map.settlements),
    ponds: inOrder(map.ponds),
    startingMobs: hashLines(createInitialMobs(map).map((mob) => `${mob.id}|${mob.kind}|${mob.level}|${mob.maxHp}|${round(mob.spawnX, 3)},${round(mob.y, 3)},${round(mob.spawnZ, 3)}`)),
  };
}
