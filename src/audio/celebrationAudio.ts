function tone(
  ctx: AudioContext,
  gainScale: number,
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  delay = 0,
): void {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(volume * gainScale, now + Math.min(0.025, duration * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function noiseBurst(
  ctx: AudioContext,
  gainScale: number,
  duration: number,
  volume: number,
  filterType: BiquadFilterType,
  freqHz: number,
  delay = 0,
): void {
  const now = ctx.currentTime + delay;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const env = Math.pow(1 - i / sampleCount, 1.4);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freqHz, now);
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume * gainScale, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(now);
}

export function playRadiantLevelUp(ctx: AudioContext, gainScale: number): void {
  tone(ctx, gainScale, 130.81, 261.63, 0.55, 'sine', 0.24, 0);
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
  notes.forEach((freq, i) => {
    const d = i * 0.062;
    tone(ctx, gainScale, freq, freq * 1.006, 0.26 + i * 0.06, 'triangle', 0.2, d);
    tone(ctx, gainScale, freq * 2, freq * 2.01, 0.2 + i * 0.04, 'sine', 0.09, d + 0.015);
  });
  tone(ctx, gainScale, 1046.5, 1046.5, 0.72, 'sine', 0.16, 0.34);
  tone(ctx, gainScale, 1318.51, 1318.51, 0.72, 'sine', 0.14, 0.36);
  tone(ctx, gainScale, 1567.98, 1567.98, 0.78, 'triangle', 0.14, 0.38);
  tone(ctx, gainScale, 2093.0, 2217.46, 0.45, 'sine', 0.08, 0.44);
  noiseBurst(ctx, gainScale, 0.32, 0.09, 'highpass', 3600, 0.28);
}

export function playRankUpFanfare(ctx: AudioContext, gainScale: number): void {
  const brass = [
    [392.0, 0.14, 0],
    [523.25, 0.14, 0.11],
    [659.25, 0.16, 0.22],
    [783.99, 0.22, 0.33],
    [1046.5, 0.9, 0.48],
  ] as const;
  for (const [freq, dur, delay] of brass) {
    tone(ctx, gainScale, freq, freq * 1.004, dur, 'sawtooth', 0.11, delay);
    tone(ctx, gainScale, freq, freq, dur * 1.1, 'triangle', 0.2, delay);
  }
  tone(ctx, gainScale, 261.63, 261.63, 0.95, 'sine', 0.22, 0.48);
  tone(ctx, gainScale, 659.25, 659.25, 0.85, 'sine', 0.15, 0.5);
  tone(ctx, gainScale, 783.99, 783.99, 0.85, 'sine', 0.14, 0.52);
  const sparkles = [1567.98, 1975.53, 2093.0, 2637.02, 3135.96];
  sparkles.forEach((f, i) => {
    tone(ctx, gainScale, f, f * 1.02, 0.32, 'sine', 0.085, 0.54 + i * 0.065);
  });
  noiseBurst(ctx, gainScale, 0.5, 0.1, 'highpass', 4200, 0.46);
}

export function playCutsceneCue(ctx: AudioContext, gainScale: number, cue: 'ambush' | 'charge' | 'burst'): void {
  if (cue === 'ambush') {
    tone(ctx, gainScale, 155, 58, 0.14, 'sawtooth', 0.2, 0);
    noiseBurst(ctx, gainScale, 0.09, 0.18, 'bandpass', 720, 0);
    return;
  }
  if (cue === 'charge') {
    tone(ctx, gainScale, 110, 440, 1.85, 'sawtooth', 0.13, 0);
    tone(ctx, gainScale, 220, 880, 1.85, 'triangle', 0.14, 0);
    for (let i = 0; i < 6; i++) {
      tone(ctx, gainScale, 600 + i * 190, 920 + i * 240, 0.14, 'sine', 0.09, 0.22 * i);
    }
    noiseBurst(ctx, gainScale, 1.7, 0.08, 'highpass', 2400, 0.1);
    return;
  }
  tone(ctx, gainScale, 160, 38, 0.72, 'sawtooth', 0.3, 0);
  tone(ctx, gainScale, 120, 48, 0.85, 'sine', 0.32, 0);
  noiseBurst(ctx, gainScale, 0.65, 0.34, 'lowpass', 1800, 0);
  noiseBurst(ctx, gainScale, 0.55, 0.18, 'highpass', 3200, 0.06);
  const chord = [523.25, 659.25, 783.99, 1046.5, 1567.98];
  chord.forEach((f, i) => {
    tone(ctx, gainScale, f, f * 1.01, 1.15, 'triangle', 0.16, 0.06 + i * 0.035);
    tone(ctx, gainScale, f * 2, f * 2.01, 0.8, 'sine', 0.07, 0.1 + i * 0.04);
  });
}
