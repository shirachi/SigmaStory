import { expect, it } from 'vitest';
import { GameWorld } from '../../src/sim/world';
import { FIXED_DT, IDLE } from './helpers/trace';

it('lets a hero loaded on a spring land and trigger the boost again after leaving', () => {
  const world = new GameWorld();
  world.resetForClass('Mage');
  const spring = world.map.props.find(p => p.kind === 'bounce_shroom' && p.x === 523 && p.z === 228)!;
  const save = world.exportSavePayload();
  world.applySavePayload({...save,level:45,x:spring.x,z:spring.z,y:spring.baseY});
  const player = world.player;
  world.update(FIXED_DT, IDLE);
  expect(player.vy).toBeGreaterThan(0);
  for(let i=0;i<180;i++)world.update(FIXED_DT, IDLE);
  expect(player.grounded).toBe(true);
  player.x = spring.x + 1.5;
  world.update(FIXED_DT, IDLE);
  player.x = spring.x;
  world.update(FIXED_DT, IDLE);
  expect(player.vy).toBeGreaterThan(0);
}, 60_000);
