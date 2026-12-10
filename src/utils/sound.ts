// Rich procedural Animal Crossing-inspired winter Web Audio SFX engine
// Uses master compressor, cached noise buffers, and gesture unlock for clean mobile playback.

export type SurfaceKind = 'snow' | 'ice' | 'stone';

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windStarted = false;
  private windGain: GainNode | null = null;
  private lastStepTime = 0;
  private lastRollTime = 0;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;

      const master = ctx.createGain();
      master.gain.value = 0.92;
      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.noiseBuffer = this.buildNoiseBuffer(ctx, 1.5);

      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else {
          this.ctx.resume().catch(() => {});
        }
      });
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (this.ctx && !this.windStarted) {
      this.startWinterBreeze();
    }
  }

  private buildNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly warm pink-tinted noise so snow sounds plush rather than harsh
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.55) * 0.72));
    }
    return buffer;
  }

  private getBus(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.ctx || !this.masterGain) this.unlock();
    if (!this.ctx || !this.masterGain) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterGain };
  }

  // Ultra-gentle ambient winter breeze so the snowy village feels alive & cozy
  private startWinterBreeze() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    this.windStarted = true;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 1.8;

      // Slow LFO gently swelling the breeze frequency
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = this.ctx.createGain();
      gain.gain.value = 0.015;
      this.windGain = gain;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start();
      lfo.start();
    } catch {
      // Ignore autoplay errors
    }
  }

  private playNoiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    volume: number,
    delay = 0
  ) {
    const bus = this.getBus();
    if (!bus || !this.noiseBuffer) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * Math.max(0.05, this.noiseBuffer.duration - duration - 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    }
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t, offset, duration + 0.02);
  }

  private playTone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    delay = 0
  ) {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.014, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  // 1. Surface-specific footsteps (snow crunch / ice skate / cobblestone tap)
  public playFootstep(surface: SurfaceKind = 'snow') {
    const bus = this.getBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    const minGap = surface === 'ice' ? 0.29 : 0.23;
    if (now - this.lastStepTime < minGap) return;
    this.lastStepTime = now;

    const jitter = 0.9 + Math.random() * 0.22;
    if (surface === 'snow') {
      this.playNoiseBurst(0.075, 'bandpass', 1350 * jitter, 920 * jitter, 1.5, 0.085);
      this.playTone('sine', 165 * jitter, 92, 0.045, 0.045);
    } else if (surface === 'ice') {
      this.playNoiseBurst(0.11, 'highpass', 2600 * jitter, 3400 * jitter, 2.2, 0.055);
      this.playTone('sine', 2100 * jitter, 2650 * jitter, 0.06, 0.022);
    } else {
      // Cobblestone / wood plaza step
      this.playTone('triangle', 310 * jitter, 155 * jitter, 0.04, 0.07);
      this.playNoiseBurst(0.032, 'bandpass', 1900 * jitter, 1200, 2.4, 0.04);
    }
  }

  // 2. Size-reactive snowball rolling rumble (deeper & heavier as snowball grows!)
  public playSnowRoll(radius: number) {
    const bus = this.getBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    const gap = Math.max(0.11, 0.17 - radius * 0.02);
    if (now - this.lastRollTime < gap) return;
    this.lastRollTime = now;

    const sizeT = Math.min(1, Math.max(0, (radius - 0.25) / 1.8));
    const centerFreq = 1150 - sizeT * 620 + Math.random() * 140;
    const rumbleFreq = 185 - sizeT * 85;
    const vol = 0.065 + sizeT * 0.065;

    this.playNoiseBurst(0.11, 'bandpass', centerFreq, centerFreq * 0.72, 1.35, vol);
    this.playTone('sine', rumbleFreq, rumbleFreq * 0.78, 0.09, 0.03 + sizeT * 0.05);
  }

  // Legacy alias kept compatible
  public playSnowCrunch(heavy = false) {
    if (heavy) {
      this.playLand('snow');
    } else {
      this.playFootstep('snow');
    }
  }

  // 3. Cheerful hop spring
  public playJump() {
    this.playTone('sine', 290, 620, 0.13, 0.11);
    this.playTone('triangle', 440, 760, 0.09, 0.05, 0.02);
  }

  // 4. Soft puffy landing
  public playLand(surface: SurfaceKind = 'snow') {
    if (surface === 'snow') {
      this.playNoiseBurst(0.11, 'lowpass', 880, 320, 1.1, 0.12);
      this.playTone('sine', 140, 68, 0.09, 0.09);
    } else if (surface === 'ice') {
      this.playTone('triangle', 520, 220, 0.07, 0.09);
      this.playNoiseBurst(0.08, 'highpass', 2500, 1800, 1.8, 0.055);
    } else {
      this.playTone('triangle', 260, 110, 0.065, 0.11);
      this.playNoiseBurst(0.045, 'bandpass', 1400, 900, 1.8, 0.05);
    }
  }

  // 5. Snowball craft (two quick snow-packing pats + soft chime)
  public playSnowCraft() {
    this.playNoiseBurst(0.065, 'bandpass', 1200, 760, 1.4, 0.1);
    this.playNoiseBurst(0.075, 'bandpass', 1420, 880, 1.5, 0.11, 0.07);
    this.playTone('sine', 420, 660, 0.12, 0.11, 0.08);
  }

  // 6. Ice-chisel carve into uniform igloo snow blocks
  public playCarve() {
    this.playNoiseBurst(0.14, 'bandpass', 2400, 950, 2.0, 0.13);
    this.playTone('triangle', 680, 420, 0.09, 0.1, 0.02);
    this.playTone('sine', 880, 1320, 0.14, 0.09, 0.09);
    this.playTone('sine', 1320, 1760, 0.16, 0.07, 0.15);
  }

  // 7. Ascending pentatonic kalimba/marimba harmony + snow pack thud on igloo block placement!
  public playBlockPlace(placedCount: number) {
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[placedCount % scale.length];

    // Cozy soft pack thump
    this.playNoiseBurst(0.08, 'lowpass', 780, 290, 1.0, 0.09);
    // Warm woody marimba fundamental + gentle octave sparkle
    this.playTone('triangle', freq, freq * 0.995, 0.28, 0.16);
    this.playTone('sine', freq * 2, freq * 2.01, 0.16, 0.055, 0.01);
  }

  // 8. Retrieve / undo placed block scoop chime
  public playBlockRetrieve() {
    this.playNoiseBurst(0.08, 'bandpass', 900, 1700, 1.6, 0.075);
    this.playTone('triangle', 520, 390, 0.1, 0.1);
    this.playTone('sine', 440, 620, 0.12, 0.08, 0.06);
  }

  // 9. Pickup chime (blocks, props, snowballs)
  public playPickup(bright = false) {
    const base = bright ? 587.33 : 440;
    this.playTone('sine', base, base * 1.25, 0.09, 0.11);
    this.playTone('triangle', base * 1.5, base * 1.6, 0.14, 0.09, 0.055);
  }

  // 10. Drop item soft thud
  public playDrop() {
    this.playTone('sine', 340, 190, 0.1, 0.09);
    this.playNoiseBurst(0.06, 'lowpass', 950, 420, 1.2, 0.06);
  }

  // 11. Throw snowball airy whoosh
  public playThrow() {
    this.playNoiseBurst(0.15, 'bandpass', 1800, 420, 1.3, 0.11);
    this.playTone('sine', 640, 280, 0.13, 0.085);
  }

  // 12. Snowball splat impact (ground / wall)
  public playSplat() {
    this.playNoiseBurst(0.16, 'bandpass', 1500, 360, 0.9, 0.16);
    this.playTone('sine', 190, 72, 0.11, 0.12);
  }

  // 12b. Slapstick player-hit splat + cartoon dizzy boing!
  public playPlayerHit() {
    this.playNoiseBurst(0.22, 'bandpass', 1750, 320, 0.85, 0.22);
    this.playTone('sine', 240, 82, 0.14, 0.16);
    // Cute Animal Crossing slapstick spring boing
    this.playTone('triangle', 340, 620, 0.12, 0.12, 0.04);
    this.playTone('sine', 620, 410, 0.16, 0.09, 0.13);
    // Twinkling dizzy star chimes
    this.playTone('sine', 1175, 1318, 0.14, 0.06, 0.18);
    this.playTone('sine', 1568, 1760, 0.16, 0.055, 0.26);
  }

  // 12c. Satisfying hit-confirm pop when your snowball lands on a friend!
  public playHitConfirm() {
    this.playNoiseBurst(0.14, 'bandpass', 1900, 520, 1.1, 0.16);
    this.playTone('triangle', 520, 880, 0.1, 0.14);
    this.playTone('sine', 880, 1320, 0.14, 0.1, 0.06);
  }

  // 13. Decorate snowman sparkle glockenspiel
  public playDecorate() {
    const notes = [659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.playTone('sine', f, f * 1.005, 0.24, 0.095, idx * 0.055);
      this.playTone('triangle', f * 2, f * 2, 0.14, 0.03, idx * 0.055);
    });
  }

  // 14. Cute pop / UI tactile marimba tick
  public playPop(pitch = 460) {
    this.playTone('sine', pitch * 0.78, pitch * 1.42, 0.11, 0.11);
  }

  public playUiTick(pitch = 620) {
    this.playTone('triangle', pitch, pitch * 1.08, 0.048, 0.075);
  }

  // 15. Cozy celebratory harp/celesta fanfare for Snowman / Giant Snowman / Arrival
  public playFanfare(grand = false) {
    const notes = grand
      ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const delay = i * 0.082;
      this.playTone('triangle', freq, freq, 0.42, 0.13, delay);
      this.playTone('sine', freq * 2, freq * 2, 0.28, 0.045, delay + 0.01);
    });
    if (grand) {
      // Warm final shimmer chord
      const chordDelay = notes.length * 0.082 + 0.04;
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
        this.playTone('sine', f, f, 0.65, 0.055, chordDelay);
      });
    }
  }

  public playChatter(length = 4) {
    const count = Math.min(6, Math.max(2, length));
    for (let i = 0; i < count; i++) {
      const base = 480 + Math.random() * 240;
      this.playTone('sine', base, base * 1.18, 0.05, 0.065, i * 0.06);
    }
  }

  // Kept for compatibility if anything references it
  public setMuted(_m: boolean) {
    if (this.windGain) this.windGain.gain.value = 0.015;
  }
}

export const sound = new CozySoundEngine();
