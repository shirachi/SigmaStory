import assert from 'node:assert/strict';
import { createServer } from 'vite';

const values = new Map();
globalThis.window = { localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) } };
const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const { FramePacer, frameIntervalMs, FRAME_CAPS, normalizeFrameCap } = await vite.ssrLoadModule('/src/render/framePacing.ts');
  const { GameWorld, FIXED_DT } = await vite.ssrLoadModule('/src/sim/world.ts');

  // Intervals for every cap.
  assert.deepEqual([...FRAME_CAPS], [30, 60, 100, 120, 144, 0]);
  for (const cap of [30, 60, 100, 120, 144]) assert(Math.abs(frameIntervalMs(cap) - 1000 / cap) < 1e-9);
  assert.equal(frameIntervalMs(0), 0);
  assert.equal(normalizeFrameCap(77), 0);
  assert.equal(normalizeFrameCap('100'), 100);

  // Carry-over keeps the average rate on displays that do not divide evenly into the cap.
  for (const hz of [60, 144, 165, 240]) {
    for (const cap of [30, 60, 100, 120, 144]) {
      if (cap > hz) continue;
      const pacer = new FramePacer(cap);
      const step = 1000 / hz;
      let shown = 0;
      const seconds = 20;
      for (let i = 0; i < hz * seconds; i++) if (pacer.shouldRender(5000 + i * step + (i % 2 ? 0.2 : -0.2))) shown++;
      const fps = shown / seconds;
      assert(Math.abs(fps - cap) / cap < 0.02, `${cap} cap on ${hz} Hz gave ${fps}`);
    }
  }
  // Unlimited renders every refresh.
  const free = new FramePacer(0);
  assert([0, 6, 12, 18].every(t => free.shouldRender(t)));
  // A long stall resyncs instead of bursting to catch up.
  const p = new FramePacer(60);
  p.shouldRender(0);
  assert(p.shouldRender(5000));
  assert(!p.shouldRender(5001));

  // Game speed at a 30 fps cap: 33 ms frames still advance the sim in real time.
  const idle = { moveX: 1, moveZ: 0, jumpHeld: false, jumpPressedThisTick: false, skillSlotPressed: null,
    skillFromMouse: false, interactPressed: false, useHpPotionPressed: false, useMpPotionPressed: false };
  const run = frameDt => {
    const w = new GameWorld();
    const x0 = w.player.x;
    let snap;
    for (let t = 0; t < 3; t += frameDt) snap = w.update(frameDt, idle);
    return { w, snap, dx: Math.abs(w.player.x - x0) + Math.abs(w.player.z - w.map.spawn.z) };
  };
  const a = run(1 / 30), b = run(1 / 60);
  assert(Math.abs(a.w.player.x - b.w.player.x) < 0.5 && Math.abs(a.w.player.z - b.w.player.z) < 0.5, 'sim speed matches');
  assert(a.dx > 1, 'hero moved');

  // Interpolation: render position lies between ticks, alpha in range, and teleports snap.
  const w = new GameWorld();
  w.update(FIXED_DT, idle);
  let s = w.update(FIXED_DT * 1.5, idle);
  assert(s.alpha >= 0 && s.alpha < 1);
  assert(Math.hypot(s.renderPos.x - w.player.x, s.renderPos.z - w.player.z) <= 2.5);
  w.player.x += 40;
  s = w.update(0.001, { ...idle, moveX: 0 });
  assert(Math.abs(s.renderPos.x - w.player.x) < 0.5, 'teleport snaps');
} finally {
  await vite.close();
}
console.log('frame pacing ok');
