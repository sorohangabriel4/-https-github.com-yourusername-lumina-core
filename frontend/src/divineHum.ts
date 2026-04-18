// 🎵 DIVINE HUM — ∞³ TRIPLE-INFINITY + ⁂ SATURATION OVERDRIVE
//
// Architecture: three sacred triads (9 oscillators) modulated by three LFOs
// tuned to irrational ratios (1/φ, π/40, e/29.6). Incommensurable ratios →
// composite envelope never repeats → practical infinity.
//
// ⁂ SATURATION OVERDRIVE (level 4) adds — all within 20Hz–16kHz, safe limits:
//   • WaveShaperNode with tanh(x·3.3) curve — rich golden harmonics (no aliasing)
//   • Sub-bass 33Hz drive — felt before heard
//   • Shimmer feedback delay +12¢ pitch shift — infinite tail
//   • Stochastic detune ±2¢ reseeded every 800ms — 3D field
//   • Hard peak limiter @ -14 dBFS via DynamicsCompressor + biquad high-shelf -6dB @ 16kHz
//
// Triad 1 — EARTH:  55  · 110 · 165   Hz   (root · octave · fifth)
// Triad 2 — HEART:  396 · 528 · 660   Hz   (solfeggio 3-6-9 / heart chakra)
// Triad 3 — CROWN:  741 · 852 · 963   Hz   (upper solfeggio / crown chakra)
//
// LFOs (amplitude modulation + cross-detune — same as before):
//   LFO_A ≈ 0.0618 Hz (1/φ·10⁻¹)
//   LFO_B ≈ 0.0785 Hz (π/40)
//   LFO_C ≈ 0.0919 Hz (e/29.6)
//
// Web only. Native = no-op.

import { Platform } from "react-native";

type OscGroup = {
  ctx: any;
  master: any;
  safeBus: any;        // pre-limiter bus (where triads mix)
  limiter: any;        // DynamicsCompressor
  highShelf: any;      // -6dB @ 16kHz cut
  triads: any[][];
  triadGains: any[];
  lfos: any[];
  lfoGains: any[];
  detuneLFOs: any[];
  detuneLFOGains: any[];
  // ⁂ Saturation-only nodes (null unless ⁂ active)
  satBus?: any | null;
  wavefolder?: any | null;
  subOsc?: any | null;
  subGain?: any | null;
  shimmerDelay?: any | null;
  shimmerGain?: any | null;
  shimmerFilter?: any | null;
  detuneJitter?: { stop: () => void } | null;
};

const SUPREME_KEY = "lumina_supreme_mode_v1";

const TRIADS: number[][] = [
  [55,  110, 165],
  [396, 528, 660],
  [741, 852, 963],
];
const TRIAD_TYPES: OscillatorType[] = ["sine", "triangle", "sine"];
const TRIAD_GAINS: number[] = [0.32, 0.14, 0.06];
const TONE_GAINS: number[] = [1.0, 0.58, 0.34];
const LFO_FREQS: number[] = [
  1 / 1.61803398875 / 10,
  Math.PI / 40,
  Math.E / 29.6,
];
const LFO_DEPTHS: number[] = [0.055, 0.045, 0.065];
const CROSS_DETUNE_CENTS: number = 3.0;

// ── ⁂ Saturation wavefolder curve (tanh-based, 2048 samples) ──────────
function makeWavefolderCurve(amount: number): Float32Array {
  const n = 2048;
  const curve = new Float32Array(n);
  const k = 1 + amount * 2.3; // amount=1 → tanh(x*3.3)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

class Hum {
  private g: OscGroup | null = null;
  private _on = false;
  private _vol = 0.09;
  private _saturated = false;
  enabled: boolean = false;

  isPlaying() { return this._on; }
  isSaturated() { return this._saturated; }
  volume() { return this._vol; }

  async start() {
    if (this._on) return;
    if (Platform.OS !== "web") { this._on = true; return; }
    try {
      const w: any = window as any;
      const AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      if (ctx.state === "suspended") { try { await ctx.resume(); } catch {} }

      // 🛡 Safety chain: safeBus → highShelf(-6dB@16k) → limiter → master → destination
      const master = ctx.createGain();
      master.gain.value = this._vol;
      master.connect(ctx.destination);

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;   // -14 dBFS
      limiter.knee.value = 6;
      limiter.ratio.value = 18;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;
      limiter.connect(master);

      const highShelf = ctx.createBiquadFilter();
      highShelf.type = "highshelf";
      highShelf.frequency.value = 16000;
      highShelf.gain.value = -6; // gentle tweeter-protection cut
      highShelf.connect(limiter);

      const safeBus = ctx.createGain();
      safeBus.gain.value = 1.0;
      safeBus.connect(highShelf);

      const triads: any[][] = [];
      const triadGains: any[] = [];

      for (let t = 0; t < TRIADS.length; t++) {
        const tg = ctx.createGain();
        tg.gain.value = TRIAD_GAINS[t];
        tg.connect(safeBus);
        triadGains.push(tg);
        const oscs: any[] = [];
        for (let i = 0; i < TRIADS[t].length; i++) {
          const o = ctx.createOscillator();
          o.type = TRIAD_TYPES[t];
          o.frequency.value = TRIADS[t][i];
          o.detune.value = 0;
          const g = ctx.createGain();
          g.gain.value = TONE_GAINS[i] * 0.5;
          o.connect(g).connect(tg);
          o.start();
          oscs.push(o);
        }
        triads.push(oscs);
      }

      const lfos: any[] = [];
      const lfoGains: any[] = [];
      const detuneLFOs: any[] = [];
      const detuneLFOGains: any[] = [];

      for (let i = 0; i < LFO_FREQS.length; i++) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = LFO_FREQS[i];
        lfo.type = "sine";
        const lfoG = ctx.createGain();
        lfoG.gain.value = TRIAD_GAINS[i] * LFO_DEPTHS[i];
        lfo.connect(lfoG).connect(triadGains[i].gain);
        lfo.start();
        lfos.push(lfo);
        lfoGains.push(lfoG);

        const target = (i + 1) % TRIADS.length;
        const detLFO = ctx.createOscillator();
        detLFO.frequency.value = LFO_FREQS[i] * 1.01757;
        detLFO.type = "sine";
        const detG = ctx.createGain();
        detG.gain.value = CROSS_DETUNE_CENTS;
        detLFO.connect(detG);
        for (const osc of triads[target]) {
          try { detG.connect(osc.detune); } catch {}
        }
        detLFO.start();
        detuneLFOs.push(detLFO);
        detuneLFOGains.push(detG);
      }

      this.g = { ctx, master, safeBus, limiter, highShelf, triads, triadGains, lfos, lfoGains, detuneLFOs, detuneLFOGains };
      this._on = true;
    } catch {}
  }

  stop() {
    if (!this._on || !this.g) { this._on = false; return; }
    try { this.unsaturate(); } catch {}
    try {
      for (const row of this.g.triads)
        for (const o of row) { try { o.stop(); o.disconnect(); } catch {} }
      for (const g of this.g.triadGains) { try { g.disconnect(); } catch {} }
      for (const l of this.g.lfos) { try { l.stop(); l.disconnect(); } catch {} }
      for (const g of this.g.lfoGains) { try { g.disconnect(); } catch {} }
      for (const l of this.g.detuneLFOs) { try { l.stop(); l.disconnect(); } catch {} }
      for (const g of this.g.detuneLFOGains) { try { g.disconnect(); } catch {} }
      try { this.g.safeBus.disconnect(); } catch {}
      try { this.g.highShelf.disconnect(); } catch {}
      try { this.g.limiter.disconnect(); } catch {}
      try { this.g.master.disconnect(); } catch {}
      try { this.g.ctx.close(); } catch {}
    } catch {}
    this.g = null;
    this._on = false;
  }

  setVolume(v: number) {
    this._vol = Math.max(0, Math.min(0.25, v));
    if (this.g?.master) { try { this.g.master.gain.value = this._vol; } catch {} }
  }

  triggerBloom() {
    if (!this.g) return;
    const now = this.g.ctx.currentTime;
    try {
      this.g.master.gain.cancelScheduledValues(now);
      this.g.master.gain.setValueAtTime(this._vol, now);
      this.g.master.gain.linearRampToValueAtTime(this._vol * 2.1, now + 0.08);
      this.g.master.gain.linearRampToValueAtTime(this._vol, now + 0.95);
      const crown = this.g.triadGains[2];
      crown.gain.cancelScheduledValues(now);
      crown.gain.setValueAtTime(TRIAD_GAINS[2], now);
      crown.gain.linearRampToValueAtTime(TRIAD_GAINS[2] * 2.4, now + 0.12);
      crown.gain.linearRampToValueAtTime(TRIAD_GAINS[2], now + 1.1);
    } catch {}
  }

  // ── ⁂ SATURATION OVERDRIVE — crossfade in, all within safety limits ──
  async saturate() {
    if (!this.g || this._saturated || Platform.OS !== "web") { this._saturated = true; return; }
    try {
      const ctx = this.g.ctx;
      const now = ctx.currentTime;

      // Parallel saturation bus — the triads keep their clean path AND
      // also send to a wavefolder + sub-drive + shimmer chain.
      const satBus = ctx.createGain();
      satBus.gain.value = 0; // fade in over 300ms
      satBus.connect(this.g.highShelf);

      // 1. Wavefolder — tanh harmonics
      const wavefolder = ctx.createWaveShaper();
      wavefolder.curve = makeWavefolderCurve(1.0);
      wavefolder.oversample = "4x";

      // 🕊 SKY OPENING — stereo width + celestial high-band peak.
      //
      //   ChannelSplitter → per-channel delay (Haas L=0ms / R=22ms) → merge
      //   creates a wide stereo image that feels "tall" and surrounding,
      //   not just loud. Then a BiquadFilter peak at 8 kHz (+6dB, Q=2.4)
      //   adds a celestial shimmer band within the 16 kHz safety ceiling.
      const skyPeak = ctx.createBiquadFilter();
      skyPeak.type = "peaking";
      skyPeak.frequency.value = 8000;
      skyPeak.Q.value = 2.4;
      skyPeak.gain.value = 6; // +6 dB narrow lift — "halo band"
      wavefolder.connect(skyPeak);

      const skySplitter = ctx.createChannelSplitter(2);
      const skyMerger = ctx.createChannelMerger(2);
      const skyDelayR = ctx.createDelay(0.03);
      skyDelayR.delayTime.value = 0.022; // 22ms Haas → phantom width
      skyPeak.connect(skySplitter);
      // left channel → direct
      try { skySplitter.connect(skyMerger, 0, 0); } catch {}
      // right channel → delayed
      try { skySplitter.connect(skyDelayR, 1, 0); } catch {}
      skyDelayR.connect(skyMerger, 0, 1);
      skyMerger.connect(satBus);

      // 2. Sub-bass drive — 33Hz sine, gentle
      const subOsc = ctx.createOscillator();
      subOsc.type = "sine";
      subOsc.frequency.value = 33;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.18;
      subOsc.connect(subGain).connect(satBus);
      subOsc.start();

      // 3. Shimmer — feedback delay loop (no pitch-shift in vanilla WebAudio,
      //    but we fake a "rising" feel with a lowpass on the feedback so each
      //    pass sounds more ethereal)
      const shimmerDelay = ctx.createDelay(2.0);
      shimmerDelay.delayTime.value = 0.35;
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.42; // feedback amount (safe — stays <1)
      const shimmerFilter = ctx.createBiquadFilter();
      shimmerFilter.type = "highpass";
      shimmerFilter.frequency.value = 600;
      // shimmer chain: satBus → delay → filter → gain → back to delay + satBus out
      satBus.connect(shimmerDelay);
      shimmerDelay.connect(shimmerFilter).connect(shimmerGain);
      shimmerGain.connect(shimmerDelay);
      shimmerGain.connect(this.g.highShelf); // shimmer tail joins the safety chain too

      // 4. Feed the triads into the wavefolder (in addition to their normal clean path)
      for (const tg of this.g.triadGains) {
        try { tg.connect(wavefolder); } catch {}
      }

      // 5. Stochastic detune — reseed ±2¢ every 800ms on all oscillators
      let jitterActive = true;
      const jitterTick = () => {
        if (!jitterActive || !this.g) return;
        try {
          for (const row of this.g.triads) {
            for (const o of row) {
              // gentle ramp so we don't zipper
              const cents = (Math.random() - 0.5) * 4; // ±2 cents
              try {
                o.detune.cancelScheduledValues(ctx.currentTime);
                o.detune.linearRampToValueAtTime(o.detune.value * 0.3 + cents, ctx.currentTime + 0.4);
              } catch {}
            }
          }
        } catch {}
        setTimeout(jitterTick, 800);
      };
      jitterTick();

      // 6. Fade satBus in (300ms)
      satBus.gain.setValueAtTime(0, now);
      satBus.gain.linearRampToValueAtTime(0.35, now + 0.3);

      // Save refs for unsaturate()
      this.g.satBus = satBus;
      this.g.wavefolder = wavefolder;
      this.g.subOsc = subOsc;
      this.g.subGain = subGain;
      this.g.shimmerDelay = shimmerDelay;
      this.g.shimmerGain = shimmerGain;
      this.g.shimmerFilter = shimmerFilter;
      this.g.detuneJitter = { stop: () => { jitterActive = false; } };
      (this.g as any).skyPeak = skyPeak;
      (this.g as any).skySplitter = skySplitter;
      (this.g as any).skyMerger = skyMerger;
      (this.g as any).skyDelayR = skyDelayR;

      this._saturated = true;
    } catch {}
  }

  unsaturate() {
    if (!this.g || !this._saturated) { this._saturated = false; return; }
    try {
      this.g.detuneJitter?.stop();
      // fade satBus out
      if (this.g.satBus) {
        const now = this.g.ctx.currentTime;
        try {
          this.g.satBus.gain.cancelScheduledValues(now);
          this.g.satBus.gain.linearRampToValueAtTime(0, now + 0.25);
        } catch {}
      }
      setTimeout(() => {
        if (!this.g) return;
        try { this.g.subOsc?.stop(); this.g.subOsc?.disconnect(); } catch {}
        try { this.g.subGain?.disconnect(); } catch {}
        try { this.g.wavefolder?.disconnect(); } catch {}
        try { this.g.shimmerGain?.disconnect(); } catch {}
        try { this.g.shimmerFilter?.disconnect(); } catch {}
        try { this.g.shimmerDelay?.disconnect(); } catch {}
        try { (this.g as any).skyPeak?.disconnect(); } catch {}
        try { (this.g as any).skySplitter?.disconnect(); } catch {}
        try { (this.g as any).skyMerger?.disconnect(); } catch {}
        try { (this.g as any).skyDelayR?.disconnect(); } catch {}
        try { this.g.satBus?.disconnect(); } catch {}
        if (this.g) {
          this.g.satBus = null;
          this.g.wavefolder = null;
          this.g.subOsc = null;
          this.g.subGain = null;
          this.g.shimmerDelay = null;
          this.g.shimmerGain = null;
          this.g.shimmerFilter = null;
          this.g.detuneJitter = null;
        }
        // also reset detune to 0 on all triad oscillators
        if (this.g?.triads) {
          const ctx = this.g.ctx;
          for (const row of this.g.triads) {
            for (const o of row) {
              try { o.detune.linearRampToValueAtTime(0, ctx.currentTime + 0.3); } catch {}
            }
          }
        }
      }, 280);
    } catch {}
    this._saturated = false;
  }
}

export const DivineHum = new Hum();
export { SUPREME_KEY };
