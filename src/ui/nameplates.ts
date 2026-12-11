// The names and health bars floating over monsters, and the names and quest marks over townsfolk.
import { getNpcQuestMarker } from '../sim/player';
import { MobState, NpcDef, PlayerState } from '../sim/types';

interface PlateRefs {
  root: HTMLElement;
  label: HTMLElement;
  fill: HTMLElement;
}

export class Nameplates {
  private readonly mobHudLayer: HTMLElement;
  private readonly mobPlates = new Map<string, PlateRefs>();
  private readonly npcPlates = new Map<string, { root: HTMLElement; badge: HTMLElement }>();

  constructor(container: HTMLElement) {
    this.mobHudLayer = container.querySelector('[data-role="mob-hud-layer"]')!;
  }

  hideAll(): void {
    for(const p of this.mobPlates.values()) p.root.style.display='none';
    for(const p of this.npcPlates.values()) p.root.style.display='none';
  }

  update(
    player: Readonly<PlayerState>,
    mobs: readonly Readonly<MobState>[],
    npcs: readonly NpcDef[],
    project: (x: number, y: number, z: number) => { x: number; y: number },
  ): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const PLATE_RANGE = 34;
    for (const mob of mobs) {
      if (mob.isBoss) continue;
      const inRange =
        mob.alive &&
        Math.abs(mob.x - player.x) <= PLATE_RANGE &&
        Math.abs(mob.z - player.z) <= PLATE_RANGE;

      if (!inRange) {
        const existing = this.mobPlates.get(mob.id);
        if (existing) existing.root.style.display = 'none';
        continue;
      }

      let plate = this.mobPlates.get(mob.id);
      if (!plate) {
        const root = document.createElement('div');
        root.className = 'mob-plate';
        root.innerHTML = `<span class="mob-name"></span><div class="mob-hp-track"><div class="mob-hp-fill"></div></div>`;
        this.mobHudLayer.appendChild(root);
        plate = {
          root,
          label: root.querySelector('.mob-name') as HTMLElement,
          fill: root.querySelector('.mob-hp-fill') as HTMLElement,
        };
        this.mobPlates.set(mob.id, plate);
      }

      const pos = project(mob.x, mob.y + mob.height + 0.55, mob.z);
      if (pos.x < -60 || pos.x > vw + 60 || pos.y < -40 || pos.y > vh + 40) {
        plate.root.style.display = 'none';
        continue;
      }

      plate.root.style.display = 'flex';
      plate.root.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -100%)`;
      const nextLabel = `LV.${mob.level} ${mob.ownerId?'':mob.size+' '}${mob.name} ${mob.hp}/${mob.maxHp}`;
      if (plate.label.textContent !== nextLabel) plate.label.textContent = nextLabel;
      plate.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, mob.hp / mob.maxHp))})`;
    }

    // Town & World NPC Nameplates + Classic MapleStory (! / ?) Quest Markers (range-culled for FPS!)
    for (const npc of npcs) {
      const inRange = Math.abs(npc.x - player.x) <= 38 && Math.abs(npc.z - player.z) <= 38;
      if (!inRange) {
        const existing = this.npcPlates.get(npc.id);
        if (existing) existing.root.style.display = 'none';
        continue;
      }
      let entry = this.npcPlates.get(npc.id);
      if (!entry) {
        const root = document.createElement('div');
        root.className = 'mob-plate';
        root.innerHTML = `<span class="npc-quest-badge"></span><span class="mob-name npc">★ ${npc.name}</span>`;
        this.mobHudLayer.appendChild(root);
        entry = { root, badge: root.querySelector('.npc-quest-badge') as HTMLElement };
        this.npcPlates.set(npc.id, entry);
      }
      const pos = project(npc.x, npc.baseY + (npc.plateHeight ?? 1.9), npc.z);
      if (pos.x < -60 || pos.x > vw + 60 || pos.y < -40 || pos.y > vh + 40) {
        entry.root.style.display = 'none';
      } else {
        entry.root.style.display = 'flex';
        entry.root.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -100%)`;
        const marker = getNpcQuestMarker(player, npc.id);
        if (marker === 'ready') {
          entry.badge.className = 'npc-quest-badge ready';
          entry.badge.textContent = '?';
        } else if (marker === 'available') {
          entry.badge.className = 'npc-quest-badge available';
          entry.badge.textContent = '!';
        } else if (marker === 'active') {
          entry.badge.className = 'npc-quest-badge active';
          entry.badge.textContent = '…';
        } else {
          entry.badge.textContent = '';
        }
      }
    }
  }
}
