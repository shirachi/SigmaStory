import type { MobState, PlayerState, SimEvent } from '../sim/types';
import type { CameraController } from './camera';

export const CRIT_HITSTOP_SEC = 0.036;
export const HEAVY_HITSTOP_SEC = 0.046;
const HITSTOP_COOLDOWN_SEC = 0.145;
const TELEGRAPH_AUDIO_RANGE = 15.5;
const TELEGRAPH_AUDIO_COOLDOWN_SEC = 0.12;

export class HitFeedbackController {
  private hitStopTimer = 0;
  private hitStopCooldown = 0;
  private telegraphCooldown = 0;
  private enabled = true;
  private readonly reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  private readonly prevMobStates = new Map<string, MobState['state']>();

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.hitStopTimer = 0;
  }

  stepFrameDt(realDt: number): number {
    this.hitStopCooldown = Math.max(0, this.hitStopCooldown - realDt);
    this.telegraphCooldown = Math.max(0, this.telegraphCooldown - realDt);
    if (!this.enabled || this.reducedMotion?.matches || this.hitStopTimer <= 0) {
      this.hitStopTimer = 0;
      return realDt;
    }
    if (realDt <= this.hitStopTimer) {
      this.hitStopTimer -= realDt;
      return 0;
    }
    const remaining = realDt - this.hitStopTimer;
    this.hitStopTimer = 0;
    return remaining;
  }

  get activeHitStop(): number {
    return this.hitStopTimer;
  }

  private armHitStop(duration: number): void {
    if (!this.enabled || this.reducedMotion?.matches || this.hitStopCooldown > 0) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
    this.hitStopCooldown = HITSTOP_COOLDOWN_SEC;
  }

  processEvents(events: readonly SimEvent[], camera?: CameraController): void {
    if (!this.enabled || this.reducedMotion?.matches) return;
    for (const ev of events) {
      if (ev.type === 'mob_hit' || ev.type === 'dummy_hit') {
        const killedBoss = ev.type === 'mob_hit' && ev.killed && (
          ev.kind === 'ignis_rex' || ev.kind === 'cloud_colossus' || ev.kind === 'pearl_regent' ||
          ev.kind === 'last_astronomer' || ev.kind === 'xenon_octopus' || ev.kind === 'frank_king' ||
          ev.kind === 'kilnmaster' || ev.kind === 'bell_keeper' || ev.kind === 'rimebound_yaroslav'
        );
        if (killedBoss) {
          this.armHitStop(0.05);
          camera?.addMicroShake(0.26, 0.14, ev.hitDirX, ev.hitDirZ);
        } else if (ev.isCrit) {
          this.armHitStop(CRIT_HITSTOP_SEC);
          camera?.addMicroShake(0.13, 0.075, ev.hitDirX, ev.hitDirZ);
        } else if (ev.type === 'mob_hit' && ev.killed) {
          camera?.addMicroShake(0.085, 0.055, ev.hitDirX, ev.hitDirZ);
        }
      } else if (
        ev.type === 'ground_slam' ||
        ev.type === 'scissor_slash' ||
        ev.type === 'inferno_pulse'
      ) {
        this.armHitStop(HEAVY_HITSTOP_SEC);
        camera?.addMicroShake(0.22, 0.11, 0, 1);
      } else if (ev.type === 'tidal_wave') {
        this.armHitStop(0.038);
        camera?.addMicroShake(0.15, 0.085, Math.cos(ev.angle), Math.sin(ev.angle));
      } else if (ev.type === 'flaming_slash' && ev.reach >= 4.2) {
        this.armHitStop(0.034);
        camera?.addMicroShake(0.14, 0.08, Math.cos(ev.angle), Math.sin(ev.angle));
      } else if (ev.type === 'aoe_burst' && ev.radius >= 3.2) {
        this.armHitStop(0.035);
        camera?.addMicroShake(0.16, 0.09, 0, 0);
      }
    }
  }

  trackEnemyTelegraphs(
    mobs: readonly Readonly<MobState>[],
    player: Readonly<PlayerState>,
    playSfx: (sound: string) => void,
  ): void {
    const seen = new Set<string>();
    for (const mob of mobs) {
      if (!mob.alive) continue;
      if (Math.abs(mob.x - player.x) > TELEGRAPH_AUDIO_RANGE || Math.abs(mob.z - player.z) > TELEGRAPH_AUDIO_RANGE) {
        continue;
      }
      seen.add(mob.id);
      const prev = this.prevMobStates.get(mob.id);
      this.prevMobStates.set(mob.id, mob.state);
      if (prev === undefined || prev === mob.state || this.telegraphCooldown > 0) continue;
      if (mob.state === 'windup') {
        playSfx(mob.isBoss ? 'mob_windup_heavy' : 'mob_windup');
        this.telegraphCooldown = TELEGRAPH_AUDIO_COOLDOWN_SEC;
      } else if (mob.state === 'ranged' || mob.state === 'special') {
        playSfx(mob.isBoss ? 'mob_windup_heavy' : 'mob_cast_windup');
        this.telegraphCooldown = TELEGRAPH_AUDIO_COOLDOWN_SEC;
      }
    }
    if (this.prevMobStates.size > 64) {
      for (const id of this.prevMobStates.keys()) {
        if (!seen.has(id)) this.prevMobStates.delete(id);
      }
    }
  }
}
