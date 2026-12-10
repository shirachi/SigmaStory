import type { GameMap, ZoneInfo } from './types';

/**
 * The Dusk Orrery's golden bell: a giant bell rocking under a star-trimmed frame on the island's
 * southern gallery, with the wizard who keeps it. World coordinates; the void starts around z≈89 here,
 * so the frame and the wizard sit a few tiles inside the edge. The renderer rocks the bell
 * (src/render/placeProps.ts) from its shared ambient update.
 */

export const GOLDEN_BELL = { x: 877, z: 83.5 } as const;

export function addGoldenBell(world: GameMap, zoneAt: (x: number, z: number) => ZoneInfo): void {
  const tileAt = (x: number, z: number) => world.tiles[Math.floor(z) * world.width + Math.floor(x)];
  const { x, z } = GOLDEN_BELL;
  world.props.push({
    id: 'orrery-golden-bell', kind: 'golden_bell', x, z, baseY: tileAt(x, z).height,
    halfWidth: 2.35, halfDepth: 1.35, height: 6.3, standable: false, solid: true,
  });
  const wx = x - 4.2, wz = z + 1.8;
  world.npcs.push({
    id: 'npc_orrery_bell_wizard', name: 'Bellkeeper Ondrel', title: 'Wizard of the Dusk Bell', role: 'wizard', facing: 'right',
    x: wx, z: wz, baseY: tileAt(wx, wz).height, dialogueZone: zoneAt(wx, wz).id, shirtColor: '#4d395b', accentColor: '#ecd18a',
    greeting: 'Hear it? Not the clang. The quiet after. That is the part I keep.',
    lines: [
      'The astronomers cast this bell to ring the hours of the stars. It has not stopped swinging since the night they left, and no hand pushes it.',
      'Dial Wisps drift closer when it tolls. I think they are trying to remember what time it is.',
      'Every star in the galleries follows a road someone else laid out. The old charts say the brightest of them was hung by a carpenter’s hands. I have never understood that note.',
      'Ring it? Gracious, no. It rings itself. I only polish it, and listen.',
    ],
  });
}
