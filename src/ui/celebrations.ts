import type { CharacterAppearance, PlayerClass } from '../sim/types';
import { IntroCutscene } from './introCutscene';
import { RankCelebration } from './rankCelebration';

export class CelebrationsOverlay {
  private readonly intro: IntroCutscene;
  private readonly rank: RankCelebration;
  private lastKnownRank = 'Goy Slop';

  constructor(root: HTMLElement, onSfx: (sound: string) => void) {
    this.intro = new IntroCutscene(root, onSfx);
    this.rank = new RankCelebration(root);
  }

  startIntro(className: PlayerClass, appearance: CharacterAppearance): void {
    this.lastKnownRank = 'Goy Slop';
    this.intro.start(className, appearance);
  }

  isBlocking(): boolean {
    return this.intro.isPlaying();
  }

  syncRank(rank: string): void {
    this.lastKnownRank = rank;
  }

  showRankUp(newRank: string, level: number): void {
    this.rank.show(newRank, level, this.lastKnownRank);
    this.lastKnownRank = newRank;
  }

  update(dt: number): void {
    this.intro.update(dt);
    this.rank.update(dt);
  }
}
