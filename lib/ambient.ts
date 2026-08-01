// Synthesised ambient pad for ChitChatter — zero audio assets, offline-safe.
//
// Builds a soft evolving drone from a few detuned oscillators routed through a
// lowpass filter, with a slow LFO breathing the master gain and a very low
// noise bed for air. All gain changes are ramped to avoid clicks/pops.
//
// SSR-safe: nothing touches AudioContext until start() is called (from a user
// gesture, per browser autoplay policy).

type MoodKey = 'happy' | 'calm' | 'neutral' | 'sad' | 'distressed';

interface MoodProfile {
  /** Root frequency (Hz) for the chord. */
  root: number;
  /** Lowpass cutoff (Hz) — higher = brighter/warmer. */
  cutoff: number;
}

const MOOD_PROFILES: Record<MoodKey, MoodProfile> = {
  happy:      { root: 220.0, cutoff: 1400 }, // A3, bright
  calm:       { root: 174.6, cutoff: 900 },  // F3, soft
  neutral:    { root: 196.0, cutoff: 1000 }, // G3
  sad:        { root: 146.8, cutoff: 650 },  // D3, dark
  distressed: { root: 130.8, cutoff: 560 },  // C3, darkest
};

const DEFAULT_PROFILE = MOOD_PROFILES.calm;

export class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private noise: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private started = false;
  private volume = 0.5;
  private profile: MoodProfile = DEFAULT_PROFILE;

  get isRunning(): boolean {
    return this.started;
  }

  /** Starts (or resumes) the pad. Must be called from a user gesture. */
  async start(): Promise<void> {
    if (this.started) return;
    const AC =
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;

    const ctx = new AC();
    if (ctx.state === 'suspended') await ctx.resume();
    this.ctx = ctx;

    // Master → destination, ramped up from 0.
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.master = master;

    // Lowpass for warmth.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.profile.cutoff, ctx.currentTime);
    filter.Q.value = 0.7;
    filter.connect(master);
    this.filter = filter;

    // Detuned oscillator chord (root, fifth, octave) for a rich pad.
    const intervals = [1, 1.5, 2];
    const detunes = [-6, 4, -3];
    this.oscillators = intervals.map((mult, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(this.profile.root * mult, ctx.currentTime);
      osc.detune.setValueAtTime(detunes[i], ctx.currentTime);
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.5 : 0.28;
      osc.connect(g).connect(filter);
      osc.start();
      return osc;
    });

    // Slow LFO breathing the master gain (very gentle swell).
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.06; // ~16s cycle
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.12;
    lfo.connect(lfoGain).connect(master.gain);
    lfo.start();
    this.lfo = lfo;
    this.lfoGain = lfoGain;

    // Low noise bed for "air".
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Soft brown-ish noise.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.04;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 700;
    noise.connect(noiseFilter).connect(noiseGain).connect(master);
    noise.start();
    this.noise = noise;
    this.noiseGain = noiseGain;

    this.started = true;
    this.rampMaster(this.volume);
  }

  /** Ramps master to silence and tears down the graph. */
  stop(): void {
    if (!this.started || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
    this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

    const toStop = [...this.oscillators, this.lfo, this.noise];
    window.setTimeout(() => {
      toStop.forEach(n => {
        try { n?.stop(); } catch { /* already stopped */ }
      });
      try { ctx.close(); } catch { /* ignore */ }
    }, 700);

    this.oscillators = [];
    this.lfo = null;
    this.lfoGain = null;
    this.noise = null;
    this.noiseGain = null;
    this.filter = null;
    this.master = null;
    this.ctx = null;
    this.started = false;
  }

  /** 0..1 */
  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.started) this.rampMaster(this.volume);
  }

  setMood(mood: string | null | undefined): void {
    const profile = (mood && MOOD_PROFILES[mood as MoodKey]) || DEFAULT_PROFILE;
    this.profile = profile;
    if (!this.started || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Glide chord + filter to the new mood over a few seconds.
    this.oscillators.forEach((osc, i) => {
      const mult = [1, 1.5, 2][i];
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setValueAtTime(osc.frequency.value, now);
      osc.frequency.linearRampToValueAtTime(profile.root * mult, now + 3);
    });
    if (this.filter) {
      this.filter.frequency.cancelScheduledValues(now);
      this.filter.frequency.setValueAtTime(this.filter.frequency.value, now);
      this.filter.frequency.linearRampToValueAtTime(profile.cutoff, now + 3);
    }
  }

  private rampMaster(target: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    // Scale down so the pad sits softly under the UI.
    const scaled = Math.max(0.0001, target * 0.22);
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
    this.master.gain.exponentialRampToValueAtTime(scaled, now + 1.2);
  }
}
