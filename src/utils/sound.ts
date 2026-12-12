// Rich procedural winter village Web Audio SFX + lush Christmas Carol BGM engine
// Uses master compressor, stereo hall convolution reverb, cached noise buffers,
// and seamless gesture unlock for clean mobile playback.

export type SurfaceKind = 'snow' | 'ice' | 'stone';

interface MelodyNote {
  step: number; // 0..7 within the bar (eighth-note grid)
  midi: number;
  len: number; // in eighth-note steps
  vel?: number;
}

interface BarScore {
  chord: number[]; // MIDI notes for warm felt piano
  pad: number[]; // MIDI notes for soft winter strings
  bass: Array<{ step: number; midi: number }>;
  melody: MelodyNote[];
  sleigh: 'festive' | 'gentle';
  glissStep?: number;
}

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// 32-bar festive Christmas medley in warm F Major (~74s seamless loop @ 104 BPM)
// Section 1 (Bars 1-8): Jingle Bells
// Section 2 (Bars 9-16): Deck the Halls
// Section 3 (Bars 17-24): We Wish You a Merry Christmas
// Section 4 (Bars 25-32): Silent Night (cozy music-box & strings breather)
const CHRISTMAS_MEDLEY: BarScore[] = [
  // ─── Section 1: Jingle Bells (Bars 1-8) ───
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 60, 64],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 69, len: 2, vel: 0.92 },
      { step: 2, midi: 69, len: 2, vel: 0.88 },
      { step: 4, midi: 69, len: 4, vel: 0.98 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 62], // F6 / Dm7
    pad: [53, 57, 62],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 50 }],
    melody: [
      { step: 0, midi: 69, len: 2, vel: 0.92 },
      { step: 2, midi: 69, len: 2, vel: 0.88 },
      { step: 4, midi: 69, len: 4, vel: 0.98 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 60, 65],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 45 }],
    melody: [
      { step: 0, midi: 69, len: 2, vel: 0.92 },
      { step: 2, midi: 72, len: 2, vel: 1.0 },
      { step: 4, midi: 65, len: 3, vel: 0.94 },
      { step: 7, midi: 67, len: 1, vel: 0.85 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 57, 64],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 69, len: 6, vel: 1.0 },
    ],
    sleigh: 'festive',
    glissStep: 6,
  },
  {
    chord: [58, 62, 65, 69], // Bbmaj7
    pad: [58, 62, 65],
    bass: [{ step: 0, midi: 46 }, { step: 4, midi: 41 }],
    melody: [
      { step: 0, midi: 70, len: 2, vel: 0.94 },
      { step: 2, midi: 70, len: 2, vel: 0.9 },
      { step: 4, midi: 70, len: 3, vel: 0.96 },
      { step: 7, midi: 70, len: 1, vel: 0.84 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [57, 60, 64, 65], // Fmaj7/A
    pad: [57, 60, 65],
    bass: [{ step: 0, midi: 45 }, { step: 4, midi: 41 }],
    melody: [
      { step: 0, midi: 70, len: 2, vel: 0.92 },
      { step: 2, midi: 69, len: 2, vel: 0.9 },
      { step: 4, midi: 69, len: 2, vel: 0.92 },
      { step: 6, midi: 69, len: 1, vel: 0.84 },
      { step: 7, midi: 69, len: 1, vel: 0.88 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 60, 64], // C7 / G9 feel
    pad: [55, 60, 64],
    bass: [{ step: 0, midi: 43 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 72, len: 2, vel: 1.0 },
      { step: 2, midi: 72, len: 2, vel: 0.95 },
      { step: 4, midi: 70, len: 2, vel: 0.9 },
      { step: 6, midi: 67, len: 2, vel: 0.86 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 57, 60],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 65, len: 5, vel: 1.0 },
    ],
    sleigh: 'festive',
    glissStep: 5,
  },

  // ─── Section 2: Deck the Halls (Bars 9-16) ───
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 60, 65],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 72, len: 3, vel: 0.98 },
      { step: 3, midi: 70, len: 1, vel: 0.88 },
      { step: 4, midi: 69, len: 2, vel: 0.92 },
      { step: 6, midi: 67, len: 2, vel: 0.88 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [58, 62, 65], // Bb
    pad: [58, 62, 65],
    bass: [{ step: 0, midi: 46 }, { step: 4, midi: 41 }],
    melody: [
      { step: 0, midi: 65, len: 2, vel: 0.92 },
      { step: 2, midi: 67, len: 2, vel: 0.9 },
      { step: 4, midi: 69, len: 2, vel: 0.95 },
      { step: 6, midi: 65, len: 2, vel: 0.86 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 62, 65], // Gm7
    pad: [55, 58, 62],
    bass: [{ step: 0, midi: 43 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 67, len: 1, vel: 0.9 },
      { step: 1, midi: 69, len: 1, vel: 0.92 },
      { step: 2, midi: 70, len: 1, vel: 0.95 },
      { step: 3, midi: 67, len: 1, vel: 0.88 },
      { step: 4, midi: 69, len: 3, vel: 0.96 },
      { step: 7, midi: 67, len: 1, vel: 0.85 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 57, 64],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 65, len: 2, vel: 0.92 },
      { step: 2, midi: 64, len: 2, vel: 0.86 },
      { step: 4, midi: 65, len: 4, vel: 0.98 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 60, 64],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 45 }],
    melody: [
      { step: 0, midi: 72, len: 3, vel: 1.0 },
      { step: 3, midi: 70, len: 1, vel: 0.9 },
      { step: 4, midi: 69, len: 2, vel: 0.94 },
      { step: 6, midi: 67, len: 2, vel: 0.88 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [58, 62, 65, 69], // Bbmaj7
    pad: [58, 62, 69],
    bass: [{ step: 0, midi: 46 }, { step: 4, midi: 45 }],
    melody: [
      { step: 0, midi: 65, len: 2, vel: 0.92 },
      { step: 2, midi: 67, len: 2, vel: 0.9 },
      { step: 4, midi: 69, len: 2, vel: 0.96 },
      { step: 6, midi: 65, len: 2, vel: 0.88 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [58, 62, 65, 69], // Bbmaj7 -> C9 feel
    pad: [58, 62, 65],
    bass: [{ step: 0, midi: 46 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 74, len: 1, vel: 0.98 },
      { step: 1, midi: 74, len: 1, vel: 0.94 },
      { step: 2, midi: 74, len: 1, vel: 0.96 },
      { step: 3, midi: 74, len: 1, vel: 0.92 },
      { step: 4, midi: 72, len: 3, vel: 1.0 },
      { step: 7, midi: 70, len: 1, vel: 0.88 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7 + pickup C4
    pad: [53, 57, 60],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 69, len: 2, vel: 0.94 },
      { step: 2, midi: 67, len: 2, vel: 0.88 },
      { step: 4, midi: 65, len: 2, vel: 0.96 },
      { step: 6, midi: 60, len: 2, vel: 0.82 }, // pickup "We..."
    ],
    sleigh: 'festive',
  },

  // ─── Section 3: We Wish You a Merry Christmas (Bars 17-24) ───
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 57, 65],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 65, len: 2, vel: 0.96 },
      { step: 2, midi: 65, len: 1, vel: 0.9 },
      { step: 3, midi: 67, len: 1, vel: 0.92 },
      { step: 4, midi: 65, len: 1, vel: 0.9 },
      { step: 5, midi: 64, len: 1, vel: 0.86 },
      { step: 6, midi: 62, len: 2, vel: 0.9 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 62, 65], // Gm7 / Bb
    pad: [55, 58, 62],
    bass: [{ step: 0, midi: 46 }, { step: 4, midi: 43 }],
    melody: [
      { step: 0, midi: 62, len: 2, vel: 0.88 },
      { step: 2, midi: 62, len: 2, vel: 0.88 },
      { step: 4, midi: 67, len: 2, vel: 0.96 },
      { step: 6, midi: 67, len: 1, vel: 0.9 },
      { step: 7, midi: 69, len: 1, vel: 0.92 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 60, 64], // C7
    pad: [55, 60, 64],
    bass: [{ step: 0, midi: 48 }, { step: 4, midi: 45 }],
    melody: [
      { step: 0, midi: 67, len: 1, vel: 0.92 },
      { step: 1, midi: 65, len: 1, vel: 0.88 },
      { step: 2, midi: 64, len: 2, vel: 0.92 },
      { step: 4, midi: 60, len: 2, vel: 0.86 },
      { step: 6, midi: 60, len: 2, vel: 0.86 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [57, 60, 62, 65], // Dm7 -> Bbmaj7
    pad: [57, 62, 65],
    bass: [{ step: 0, midi: 50 }, { step: 4, midi: 46 }],
    melody: [
      { step: 0, midi: 69, len: 2, vel: 0.98 },
      { step: 2, midi: 69, len: 1, vel: 0.92 },
      { step: 3, midi: 70, len: 1, vel: 0.95 },
      { step: 4, midi: 69, len: 1, vel: 0.92 },
      { step: 5, midi: 67, len: 1, vel: 0.88 },
      { step: 6, midi: 65, len: 2, vel: 0.92 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 62, 65], // Gm7
    pad: [55, 58, 65],
    bass: [{ step: 0, midi: 43 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 62, len: 2, vel: 0.9 },
      { step: 2, midi: 60, len: 1, vel: 0.84 },
      { step: 3, midi: 60, len: 1, vel: 0.86 },
      { step: 4, midi: 62, len: 2, vel: 0.92 },
      { step: 6, midi: 67, len: 2, vel: 0.96 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 60, 64], // C7 -> Fmaj7
    pad: [53, 57, 60],
    bass: [{ step: 0, midi: 48 }, { step: 2, midi: 41 }],
    melody: [
      { step: 0, midi: 64, len: 2, vel: 0.92 },
      { step: 2, midi: 65, len: 4, vel: 1.0 },
      { step: 6, midi: 60, len: 2, vel: 0.84 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 57, 64],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 65, len: 2, vel: 0.92 },
      { step: 2, midi: 65, len: 2, vel: 0.92 },
      { step: 4, midi: 65, len: 2, vel: 0.94 },
      { step: 6, midi: 64, len: 2, vel: 0.88 },
    ],
    sleigh: 'festive',
  },
  {
    chord: [55, 58, 60, 64], // C9sus -> gentle transition to Silent Night
    pad: [55, 60, 64],
    bass: [{ step: 0, midi: 43 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 64, len: 2, vel: 0.88 },
      { step: 2, midi: 65, len: 2, vel: 0.9 },
      { step: 4, midi: 67, len: 4, vel: 0.9 },
    ],
    sleigh: 'gentle',
    glissStep: 6,
  },

  // ─── Section 4: Silent Night — Dreamy Snowfall Music Box (Bars 25-32) ───
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 60, 64],
    bass: [{ step: 0, midi: 41 }],
    melody: [
      { step: 0, midi: 72, len: 3, vel: 0.85 },
      { step: 3, midi: 74, len: 1, vel: 0.8 },
      { step: 4, midi: 72, len: 2, vel: 0.82 },
      { step: 6, midi: 69, len: 2, vel: 0.78 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [53, 57, 60, 62], // F6
    pad: [53, 57, 62],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 50 }],
    melody: [
      { step: 0, midi: 69, len: 6, vel: 0.82 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 60, 64],
    bass: [{ step: 0, midi: 41 }],
    melody: [
      { step: 0, midi: 72, len: 3, vel: 0.85 },
      { step: 3, midi: 74, len: 1, vel: 0.8 },
      { step: 4, midi: 72, len: 2, vel: 0.82 },
      { step: 6, midi: 69, len: 2, vel: 0.78 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [55, 58, 60, 64], // C7
    pad: [55, 60, 64],
    bass: [{ step: 0, midi: 48 }, { step: 4, midi: 43 }],
    melody: [
      { step: 0, midi: 79, len: 4, vel: 0.88 },
      { step: 4, midi: 79, len: 2, vel: 0.82 },
      { step: 6, midi: 76, len: 2, vel: 0.8 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7
    pad: [53, 57, 65],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 77, len: 4, vel: 0.88 },
      { step: 4, midi: 77, len: 2, vel: 0.82 },
      { step: 6, midi: 72, len: 2, vel: 0.8 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [58, 62, 65, 69], // Bbmaj7
    pad: [58, 62, 69],
    bass: [{ step: 0, midi: 46 }, { step: 4, midi: 41 }],
    melody: [
      { step: 0, midi: 74, len: 4, vel: 0.86 },
      { step: 4, midi: 74, len: 2, vel: 0.82 },
      { step: 6, midi: 77, len: 1, vel: 0.85 },
      { step: 7, midi: 76, len: 1, vel: 0.8 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [55, 58, 62, 65], // Gm7 -> C9
    pad: [55, 58, 64],
    bass: [{ step: 0, midi: 43 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 74, len: 2, vel: 0.84 },
      { step: 2, midi: 72, len: 2, vel: 0.82 },
      { step: 4, midi: 70, len: 2, vel: 0.8 },
      { step: 6, midi: 67, len: 2, vel: 0.78 },
    ],
    sleigh: 'gentle',
  },
  {
    chord: [53, 57, 60, 64], // Fmaj7 -> harp sparkle back to Jingle Bells!
    pad: [53, 57, 64],
    bass: [{ step: 0, midi: 41 }, { step: 4, midi: 48 }],
    melody: [
      { step: 0, midi: 65, len: 5, vel: 0.88 },
    ],
    sleigh: 'gentle',
    glissStep: 4,
  },
];

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windStarted = false;
  private windGain: GainNode | null = null;
  private bgmStarted = false;
  private lastStepTime = 0;
  private lastRollTime = 0;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({ latencyHint: 'balanced' });
      } catch {
        ctx = new AudioCtx();
      }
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

      // Warm Christmas BGM sub-bus with smooth swell-in
      const bgmBus = ctx.createGain();
      bgmBus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bgmBus.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 2.2);
      bgmBus.connect(master);

      // Lush snowy concert-hall stereo convolution reverb for BGM celesta, harp & sleigh bells
      const reverbSend = ctx.createGain();
      reverbSend.gain.value = 0.42;
      try {
        const convolver = ctx.createConvolver();
        convolver.buffer = this.buildReverbImpulse(ctx, 2.0, 2.6);
        const wetFilter = ctx.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.value = 3100;
        reverbSend.connect(convolver);
        convolver.connect(wetFilter);
        wetFilter.connect(bgmBus);
      } catch {
        reverbSend.connect(bgmBus);
      }

      this.ctx = ctx;
      this.masterGain = master;
      this.bgmBus = bgmBus;
      this.reverbSend = reverbSend;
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

    if (this.ctx && !this.bgmStarted) {
      this.startChristmasBgm();
    }
  }

  private buildReverbImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (ctx.sampleRate * 0.015)));
        const white = Math.random() * 2 - 1;
        // Soft low-pass coloring inside the impulse for warm wooden holiday hall ambience
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * env;
      }
    }
    return impulse;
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

  // ═══════════════════════════════════════════════════════════
  // 🎄 Cozy Christmas Village BGM Sequencer (Web Audio API)
  // ═══════════════════════════════════════════════════════════
  private startChristmasBgm() {
    if (!this.ctx || !this.bgmBus || this.bgmStarted) return;
    this.bgmStarted = true;
    // BGM을 실시간 합성하지 않고 한 번만 오프라인 렌더링 → 무한 루프 재생.
    // 메인 스레드가 버벅여도(3D 렌더, GC) 음악이 끊기거나 지지직거리지 않음.
    void this.renderAndLoopBgm();
  }

  private async renderAndLoopBgm() {
    const live = this.ctx;
    const liveBus = this.bgmBus;
    if (!live || !liveBus) return;

    // 104 BPM -> 1 eighth-note step = 60 / 104 / 2
    const eighthSec = 60 / 104 / 2;
    const loopSec = CHRISTMAS_MEDLEY.length * 8 * eighthSec;
    const tailSec = 3;
    const sr = 32000; // 음악용으로 충분한 품질, 메모리 절약
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!OfflineCtx) return;

    let rendered: AudioBuffer;
    try {
      const off = new OfflineCtx(2, Math.ceil((loopSec + tailSec) * sr), sr);
      const offBus = off.createGain();
      offBus.gain.value = 1;
      offBus.connect(off.destination);
      const offSend = off.createGain();
      offSend.gain.value = 0.42;
      try {
        const convolver = off.createConvolver();
        convolver.buffer = this.buildReverbImpulse(off as unknown as AudioContext, 2.0, 2.6);
        const wetFilter = off.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.value = 3100;
        offSend.connect(convolver);
        convolver.connect(wetFilter);
        wetFilter.connect(offBus);
      } catch {
        offSend.connect(offBus);
      }

      // 기존 악기 함수들을 오프라인 그래프에 동기적으로 스케줄
      const saved = { ctx: this.ctx, bus: this.bgmBus, send: this.reverbSend };
      this.ctx = off as unknown as AudioContext;
      this.bgmBus = offBus;
      this.reverbSend = offSend;
      try {
        let t = 0.02;
        for (let bar = 0; bar < CHRISTMAS_MEDLEY.length; bar++) {
          for (let step = 0; step < 8; step++) {
            const swing = step % 2 === 1 ? eighthSec * 0.08 : 0;
            this.scheduleBgmStep(bar, step, t + swing, eighthSec);
            t += eighthSec;
          }
        }
      } finally {
        this.ctx = saved.ctx;
        this.bgmBus = saved.bus;
        this.reverbSend = saved.send;
      }

      rendered = await off.startRendering();
    } catch {
      return;
    }

    // 리버브 꼬리를 루프 앞부분에 겹쳐 넣어 이음새 없이 반복
    const loopLen = Math.floor(loopSec * sr);
    const loopBuf = live.createBuffer(2, loopLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const src = rendered.getChannelData(ch);
      const dst = loopBuf.getChannelData(ch);
      dst.set(src.subarray(0, loopLen));
      const tail = src.subarray(loopLen);
      for (let i = 0; i < tail.length && i < loopLen; i++) dst[i] += tail[i];
    }

    if (this.ctx !== live || !this.bgmBus) return;
    const node = live.createBufferSource();
    node.buffer = loopBuf;
    node.loop = true;
    node.connect(this.bgmBus);
    node.start(live.currentTime + 0.05);
  }

  private scheduleBgmStep(barIdx: number, step: number, when: number, eighthSec: number) {
    const bar = CHRISTMAS_MEDLEY[barIdx];
    if (!bar) return;

    // 1. Warm velvet winter string pad on bar downbeat
    if (step === 0) {
      this.playVelvetPad(bar.pad, when, eighthSec * 8.2);
      // Warm felt-piano chord roll on beat 1
      this.playWarmChord(bar.chord, when, eighthSec * 4.4, 0.125);
    }
    // Gentle syncopated mid-bar chord glow on beat 3 (step 4)
    if (step === 4) {
      this.playWarmChord(bar.chord, when, eighthSec * 3.8, bar.sleigh === 'festive' ? 0.095 : 0.065);
    }

    // 2. Walking pizzicato upright bass
    for (const b of bar.bass) {
      if (b.step === step) {
        this.playWarmBass(b.midi, when, eighthSec * 3.2);
      }
    }

    // 3. Sparkling Christmas Celesta / Music-Box melody
    for (const note of bar.melody) {
      if (note.step === step) {
        this.playCelesta(note.midi, when, Math.max(0.32, note.len * eighthSec * 1.18), note.vel ?? 0.9);
      }
    }

    // 4. Shimmering Sleigh Bells!
    if (bar.sleigh === 'festive') {
      if (step === 0 || step === 4) {
        this.playSleighBell(when, 0.115, true);
      } else if (step === 2 || step === 6) {
        this.playSleighBell(when, 0.088, false);
      } else if (step === 3 || step === 7) {
        this.playSleighBell(when, 0.045, false);
      }
    } else if (step === 0) {
      // Soft sparkling single sleigh chime on Silent Night downbeat
      this.playSleighBell(when, 0.052, true);
    }

    // 5. Festive harp glissando on phrase transitions
    if (bar.glissStep !== undefined && bar.glissStep === step) {
      this.playHarpGliss(when);
    }
  }

  private playCelesta(midi: number, t: number, duration: number, vel: number) {
    if (!this.ctx || !this.bgmBus || !this.reverbSend) return;
    const freq = midiToFreq(midi);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.22 * vel, t + 0.011);
    env.gain.exponentialRampToValueAtTime(0.06 * vel, t + Math.min(0.26, duration * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0006, t + duration + 0.25);

    // Pure warm celesta fundamental
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t);
    osc1.connect(env);

    // Soft wooden 2nd harmonic
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, t);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.18, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.24, duration * 0.45));
    osc2.connect(g2);
    g2.connect(env);

    // Tiny crystalline music-box bell ping (4th harmonic)
    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 4, t);
    const g3 = this.ctx.createGain();
    g3.gain.setValueAtTime(0.055, t);
    g3.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
    osc3.connect(g3);
    g3.connect(env);

    env.connect(this.bgmBus);
    env.connect(this.reverbSend);

    const stopAt = t + duration + 0.28;
    osc1.start(t);
    osc2.start(t);
    osc3.start(t);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(t + 0.14);
  }

  private playWarmChord(midis: number[], t: number, duration: number, gainLevel: number) {
    if (!this.ctx || !this.bgmBus || !this.reverbSend) return;
    const perNote = gainLevel / Math.max(1, Math.sqrt(midis.length));

    midis.forEach((m, i) => {
      if (!this.ctx || !this.bgmBus || !this.reverbSend) return;
      const start = t + i * 0.018;
      const freq = midiToFreq(m);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1350, start);
      filter.frequency.exponentialRampToValueAtTime(620, start + duration);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(perNote, start + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0008, start + duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.bgmBus);
      env.connect(this.reverbSend);

      osc.start(start);
      osc.stop(start + duration + 0.05);
    });
  }

  private playWarmBass(midi: number, t: number, duration: number) {
    if (!this.ctx || !this.bgmBus) return;
    const freq = midiToFreq(midi);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.008, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.045);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(210, t + Math.min(0.45, duration));

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.24, t + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.7, duration));

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.bgmBus);

    osc.start(t);
    osc.stop(t + Math.min(0.75, duration + 0.05));
  }

  private playVelvetPad(midis: number[], t: number, duration: number) {
    if (!this.ctx || !this.bgmBus || !this.reverbSend) return;
    const perNote = 0.052 / Math.max(1, midis.length);

    midis.forEach((m, idx) => {
      if (!this.ctx || !this.bgmBus || !this.reverbSend) return;
      const freq = midiToFreq(m);

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.value = idx % 2 === 0 ? -5 : 5;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 920;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(perNote, t + 0.45);
      env.gain.setValueAtTime(perNote, t + Math.max(0.55, duration - 0.55));
      env.gain.exponentialRampToValueAtTime(0.0005, t + duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.bgmBus);
      env.connect(this.reverbSend);

      osc.start(t);
      osc.stop(t + duration + 0.05);
    });
  }

  private playSleighBell(t: number, volume: number, accent: boolean) {
    if (!this.ctx || !this.bgmBus || !this.reverbSend || !this.noiseBuffer) return;

    // 1. Crisp metallic jingle noise shake
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * Math.max(0.1, this.noiseBuffer.duration - 0.25);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(accent ? 6400 : 7100, t);
    bp.Q.value = 2.6;

    const env = this.ctx.createGain();
    const dur = accent ? 0.14 : 0.085;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(volume, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.bgmBus);
    env.connect(this.reverbSend);
    src.start(t, offset, dur + 0.02);

    // 2. Subtle inharmonic brass sleigh-bell jingle partials
    const partials = accent ? [4890, 6230, 7610] : [5540, 7120];
    partials.forEach((pFreq, i) => {
      if (!this.ctx || !this.reverbSend) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pFreq + (Math.random() - 0.5) * 90, t + i * 0.004);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.004);
      g.gain.linearRampToValueAtTime(volume * 0.16, t + i * 0.004 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0005, t + dur + 0.03);
      osc.connect(g);
      g.connect(this.reverbSend);
      osc.start(t + i * 0.004);
      osc.stop(t + dur + 0.05);
    });
  }

  private playHarpGliss(t: number) {
    // Sparkling ascending Fmaj9 harp cascade
    const arp = [65, 67, 69, 72, 76, 77, 81, 84];
    arp.forEach((m, idx) => {
      this.playCelesta(m, t + idx * 0.048, 0.55, 0.42 + idx * 0.035);
    });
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
      gain.gain.value = 0.011;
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
