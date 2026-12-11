import { noteFrequency, nightInterval, zoneScore, type BgmTheme } from "./zoneMusic";

export interface AudioSettings {
  master: number; // 0..1
  bgm: number; // 0..1
  sfx: number; // 0..1
  muted: boolean;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = { master: 0.65, bgm: 0.42, sfx: 0.78, muted: false };
  private currentScore = zoneScore('training-meadow', 'meadow', false);
  private night = false;
  private bgmStep = 0;
  private bgmInterval: number | null = null;
  private started = false;

  unlockAndStart(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.started) {
      this.started = true;
      this.restartBgmTimer();
    }
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  updateSettings(patch: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...patch };
  }

  setWorldMusic(zoneId: string, theme: BgmTheme, night: boolean, indoors: boolean): void {
    const next = zoneScore(zoneId, theme, indoors);
    if (this.currentScore === next && this.night === night) return;
    if (this.currentScore !== next) this.bgmStep = 0;
    this.currentScore = next;
    this.night = night;
    if (this.started) this.restartBgmTimer();
  }

  private get musicStepMs(): number {
    return Math.round(this.currentScore.stepMs * (this.night ? 1.32 : 1));
  }

  private restartBgmTimer(): void {
    if (this.bgmInterval !== null) window.clearInterval(this.bgmInterval);
    this.bgmInterval = window.setInterval(() => this.playBgmTick(), this.musicStepMs);
  }

  private getSfxGain(): number {
    if (this.settings.muted) return 0;
    return this.settings.master * this.settings.sfx;
  }

  private playMusicNote(
    midi: number, type: OscillatorType, volume: number, duration: number, attack: number, delay = 0,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = noteFrequency(midi);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(this.ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  private playBgmTick(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.settings.muted) return;
    const volume = this.settings.master * this.settings.bgm;
    if (volume <= 0.005) return;

    const { melody, chords, root, voice } = this.currentScore;
    const step = this.bgmStep++ % melody.length;
    const seconds = this.musicStepMs / 1000;
    const note = melody[step];
    const chord = chords[Math.floor(step / 4) % chords.length];
    if (note !== null) {
      const pitch = root + (this.night ? nightInterval(note) - 12 : note);
      this.playMusicNote(pitch, this.night ? 'sine' : voice, volume * (voice === 'sawtooth' ? 0.046 : 0.086),
        seconds * (this.night ? 1.8 : 1.15), this.night ? 0.09 : 0.018);
      if (this.night && step % 4 === 2) {
        this.playMusicNote(pitch + 12, 'sine', volume * 0.019, seconds * 1.75, 0.04, seconds * 0.42);
      }
    }
    if (step % 4 === 0) {
      const bass = root + chord - 24;
      this.playMusicNote(bass, 'sine', volume * 0.11, seconds * 3.75, this.night ? 0.19 : 0.025);
      this.playMusicNote(bass + (this.night ? (step % 8 === 0 ? 6 : 3) : 7), 'triangle',
        volume * (this.night ? 0.032 : 0.035), seconds * 3.4, this.night ? 0.26 : 0.05);
    } else if (!this.night && step % 4 === 2) {
      this.playMusicNote(root + chord - 12, 'sine', volume * 0.045, seconds * 1.35, 0.02);
    }
  }


  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const gainScale = this.getSfxGain();
    if (gainScale <= 0.005) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    g.gain.setValueAtTime(volume * gainScale, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, highpassHz = 600): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const gainScale = this.getSfxGain();
    if (gainScale <= 0.005) return;

    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpassHz;
    const g = this.ctx.createGain();
    g.gain.value = volume * gainScale;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start();
  }

  private playMountWhistle(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const volume = this.getSfxGain();
    if (volume <= 0.005) return;

    const syllables = [
      { delay: 0, duration: 0.19, low: 1050, peak: 1830, end: 1520 },
      { delay: 0.23, duration: 0.4, low: 1410, peak: 2040, end: 975 },
    ];
    for (const { delay, duration, low, peak, end } of syllables) {
      const start = ctx.currentTime + delay;
      const whistle = ctx.createOscillator();
      const envelope = ctx.createGain();
      const vibrato = ctx.createOscillator();
      const depth = ctx.createGain();
      vibrato.frequency.value = 11;
      depth.gain.value = 23;
      vibrato.connect(depth).connect(whistle.frequency);
      whistle.frequency.setValueAtTime(low, start);
      whistle.frequency.exponentialRampToValueAtTime(peak, start + duration * 0.42);
      whistle.frequency.exponentialRampToValueAtTime(end, start + duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(volume * 0.17, start + 0.035);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      whistle.connect(envelope).connect(ctx.destination);
      for (const voice of [whistle, vibrato]) {
        voice.start(start);
        voice.stop(start + duration);
      }
    }
    this.playNoise(0.15, 0.022, 2600);
  }

  playSfx(sound: string): void {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    switch (sound) {
      case 'mount_whistle':
        this.playMountWhistle();
        break;
      case 'slash':
        this.playNoise(0.09, 0.18, 1200);
        this.playTone(380, 140, 0.1, 'triangle', 0.16);
        break;
      case 'flaming_slash':
        this.playNoise(0.22, 0.28, 420);
        this.playTone(260, 80, 0.22, 'sawtooth', 0.22);
        this.playTone(540, 190, 0.16, 'triangle', 0.16, 0.03);
        break;
      case 'magic':
        this.playTone(620, 1180, 0.12, 'sine', 0.16);
        this.playTone(880, 1420, 0.1, 'triangle', 0.12, 0.03);
        break;
      case 'arrow':
        this.playNoise(0.06, 0.15, 2200);
        this.playTone(520, 260, 0.08, 'triangle', 0.14);
        break;
      case 'dash':
        this.playNoise(0.14, 0.22, 900);
        this.playTone(220, 620, 0.14, 'sawtooth', 0.15);
        break;
      case 'lightning':
        this.playNoise(0.16, 0.26, 1800);
        this.playTone(980, 240, 0.16, 'square', 0.16);
        break;
      case 'hit': {
        const pitch = 0.9 + Math.random() * 0.24;
        this.playNoise(0.06, 0.24, 950);
        this.playTone(190 * pitch, 75, 0.09, 'square', 0.22);
        break;
      }
      case 'crit':
        this.playNoise(0.08, 0.28, 1200);
        this.playTone(260, 95, 0.1, 'square', 0.25);
        this.playTone(880, 1320, 0.14, 'triangle', 0.2, 0.02);
        break;
      case 'player_hit':
        this.playTone(165, 65, 0.16, 'sawtooth', 0.24);
        this.playNoise(0.08, 0.18, 400);
        break;
      case 'jump':
        this.playTone(240, 520, 0.11, 'triangle', 0.14);
        break;
      case 'coin':
        this.playTone(987.77, 1318.51, 0.09, 'square', 0.12);
        this.playTone(1318.51, 1567.98, 0.12, 'triangle', 0.12, 0.05);
        break;
      case 'xp':
        this.playTone(660, 990, 0.08, 'sine', 0.1);
        break;
      case 'loot':
        this.playTone(523.25, 659.25, 0.08, 'triangle', 0.16);
        this.playTone(659.25, 783.99, 0.09, 'triangle', 0.16, 0.06);
        this.playTone(783.99, 1046.5, 0.16, 'triangle', 0.18, 0.12);
        break;
      case 'potion':
        this.playTone(420, 740, 0.12, 'sine', 0.16);
        this.playTone(620, 960, 0.14, 'sine', 0.14, 0.08);
        break;
      case 'equip':
        this.playTone(320, 480, 0.07, 'square', 0.13);
        this.playTone(520, 660, 0.08, 'triangle', 0.14, 0.05);
        break;
      case 'level_up':
        this.playTone(523.25, 523.25, 0.1, 'triangle', 0.2, 0);
        this.playTone(659.25, 659.25, 0.1, 'triangle', 0.2, 0.09);
        this.playTone(783.99, 783.99, 0.1, 'triangle', 0.2, 0.18);
        this.playTone(1046.5, 1174.66, 0.34, 'triangle', 0.24, 0.27);
        break;
      case 'boss_roar':
        this.playNoise(0.35, 0.3, 250);
        this.playTone(150, 52, 0.38, 'sawtooth', 0.26);
        break;
      case 'earth_grunt':
        this.playTone(105, 64, 0.24, 'triangle', 0.28);
        this.playNoise(0.13, 0.13, 330);
        break;
      case 'npc_talk':
        this.playTone(540, 680, 0.06, 'triangle', 0.11);
        break;
      case 'ui_click':
        this.playTone(640, 780, 0.04, 'triangle', 0.1);
        break;
    }
  }
}
