// The [F3] debug panel: coordinates, hero stats, what is nearby and the frame rate, with a copy button.
import { CameraMode } from '../render/camera';
import { FrameCap } from '../render/framePacing';
import { RING_SLOTS } from '../sim/gearSlots';
import { getTileAt } from '../sim/map';
import { getCdrPercent } from '../sim/player';
import { GameMap, MobState, NpcDef, PlayerState, ZoneInfo } from '../sim/types';
import { HudHost } from './hudHost';

export interface DebugInfo {
  player: Readonly<PlayerState>;
  zone: ZoneInfo;
  map: GameMap;
  mobs: readonly Readonly<MobState>[];
  nearbyNpc: NpcDef | null;
  doorway: string | null;
  activeBoss: Readonly<MobState> | null;
  cameraMode: CameraMode;
  pixelScale: number;
  frameCap: FrameCap;
}

export class DebugPanel {
  private lastDebugPlainText = '';
  private debugVisible = false;
  private fpsSmoothed = 60;
  private debugRefreshAccum = 0;
  private readonly debugPanel: HTMLElement;
  private readonly debugBody: HTMLElement;

  constructor(container: HTMLElement, private readonly host: Pick<HudHost, 'callbacks'>) {
    this.debugPanel = container.querySelector('[data-role="debug-panel"]')!;
    this.debugBody = container.querySelector('[data-role="debug-body"]')!;

    container.querySelector('[data-btn="copy-debug"]')?.addEventListener('click', () => {
      this.host.callbacks.onUiClick();
      const copyBtn = container.querySelector<HTMLButtonElement>('[data-btn="copy-debug"]');
      const text = this.lastDebugPlainText || 'No debug data captured yet.';
      const flashCopied = () => {
        if (!copyBtn) return;
        copyBtn.textContent = '✓ Copied!';
        window.setTimeout(() => {
          copyBtn.textContent = '📋 Copy';
        }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        void navigator.clipboard.writeText(text).then(flashCopied).catch(() => {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          flashCopied();
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        flashCopied();
      }
    });
  }

  toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    this.debugPanel.classList.toggle('hidden', !this.debugVisible);
  }

  sampleFrameTime(dt:number):void {
    if(dt>.0001 && dt<.5)this.fpsSmoothed=this.fpsSmoothed*.9+.1/dt;
  }

  update(info: DebugInfo, dt: number): void {
    const { player, zone, map, mobs, nearbyNpc, doorway, activeBoss, cameraMode, pixelScale, frameCap } = info;
    if (this.debugVisible) {
      this.debugRefreshAccum += dt;
      if (this.debugRefreshAccum < 0.1) return;
      this.debugRefreshAccum = 0;
      const tile = getTileAt(map, Math.floor(player.x), Math.floor(player.z));
      let nearestMob: Readonly<MobState> | null = null;
      let nearestDist = Infinity;
      let nearbyCount = 0;
      for (const m of mobs) {
        if (!m.alive) continue;
        const d = Math.hypot(m.x - player.x, m.z - player.z);
        if (d <= 34) nearbyCount++;
        if (d < nearestDist) {
          nearestDist = d;
          nearestMob = m;
        }
      }
      const eqSummary = `W:${player.equipped.weapon ?? '-'} H:${player.equipped.helmet ?? '-'} A:${player.equipped.armor ?? '-'} B:${player.equipped.boots ?? '-'} X:${player.equipped.accessory ?? '-'} R:[${RING_SLOTS.map((r) => player.equipped[r] ?? '-').join(',')}]`;
      const lines = [
        `Pos: x=${player.x.toFixed(2)}, y=${player.y.toFixed(2)}, z=${player.z.toFixed(2)} | Tile: (${Math.floor(player.x)}, ${Math.floor(player.z)}) ${tile?.surface ?? 'void'} h=${tile?.height.toFixed(2) ?? '-'}`,
        `Vel: vx=${player.vx.toFixed(2)}, vy=${player.vy.toFixed(2)}, vz=${player.vz.toFixed(2)} | State: ${player.grounded ? 'ground' : 'air'} ${player.inWater ? 'SWIM' : player.inLava ? 'LAVA' : ''} ${player.burnTimer > 0 ? `BURN(${player.burnTimer.toFixed(1)}s)` : ''}`.trim(),
        `Zone: ${zone.id} ("${zone.name}") | ${zone.region} | ${zone.levelRange ?? zone.subtitle}${player.journal.roomId ? ` | Room: ${player.journal.roomId}` : ''}`,
        `Hero: LV.${player.level} ${player.className} (Arch Sigma Tier ${player.jobTier}) | HP ${player.hp}/${player.maxHp} | MP ${player.mp}/${player.maxMp} | XP ${player.xp}/${player.xpToNext}`,
        `Stats: STR ${player.stats.str} DEX ${player.stats.dex} INT ${player.stats.int} LUK ${player.stats.luk} HST ${player.stats.cdr} (-${getCdrPercent(player.stats.cdr)}%CD) | ATK+${player.bonusAtk} DEF+${player.bonusDef} Crit ${Math.round(player.critChance * 100)}%`,
        `AP: ${player.ap} | SP 1st/2nd/3rd/4th: ${player.tierSp.join('/')} | Skills: 1st[${player.skillRanks[0].join(',')}] 2nd[${player.skillRanks[1].join(',')}] 3rd[${player.skillRanks[2].join(',')}]`,
        `Jumps: ${player.jumpsRemaining}/${player.maxJumps} | Gold: ${player.gold}G`,
        `Gear: ${eqSummary}`,
        `Nearby: ${nearbyCount} mobs in 34m | Closest: ${nearestMob ? `${nearestMob.kind}(LV.${nearestMob.level} ${nearestMob.hp}/${nearestMob.maxHp} ${nearestMob.state} ${nearestDist.toFixed(1)}m)` : 'none'}`,
        `Interact: NPC=${nearbyNpc?.id ?? 'none'} | Door/Sign=${doorway ?? 'none'} | Boss=${activeBoss?.kind ?? 'none'}`,
        `View: Cam=${cameraMode} | Pixel=${pixelScale}x | Win=${window.innerWidth}x${window.innerHeight} | FPS=${Math.round(this.fpsSmoothed)} (cap ${frameCap === 0 ? 'unlimited' : frameCap}) | Map=${map.width}x${map.depth}`,
      ];
      this.lastDebugPlainText = lines.join('\n');
      this.debugBody.innerHTML = lines.join('<br>');
    }
  }
}
