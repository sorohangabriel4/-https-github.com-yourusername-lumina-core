// 🎵 DIVINE HUM — ∞³ TRIPLE-INFINITY EDITION
//
// Architecture: three sacred triads (9 oscillators) modulated by three LFOs
// tuned to irrational ratios (1/φ, π/40, e/29.6). Because the ratios between
// the LFOs are mathematically incommensurable, the composite envelope has
// NO finite period — it never repeats. Practical infinity.
//
// Triad 1 — EARTH:  55  · 110 · 165   Hz   (root · octave · fifth)
// Triad 2 — HEART:  396 · 528 · 660   Hz   (solfeggio 3-6-9 / heart chakra)
// Triad 3 — CROWN:  741 · 852 · 963   Hz   (upper solfeggio / crown chakra)
//
// LFOs (each modulates one triad's gain ±5% AND cross-detunes a DIFFERENT
// triad by ±3 cents → the full spectrum is always shifting):
//   LFO_A ≈ 0.0618 Hz   (1/φ scaled)
//   LFO_B ≈ 0.0785 Hz   (π/40)
//   LFO_C ≈ 0.0919 Hz   (e/29.6)
//
// Web only (zero network, zero file). Native = no-op placeholder.

import { Platform } from "react-native";

type OscGroup = {
  ctx: any;
  master: any;
  triads: any[][]; // array of oscillators per triad
  triadGains: any[]; // gain node per triad (LFO modulates this)
  lfos: any[];
  lfoGains: any[];
  detuneLFOs: any[];
  detuneLFOGains: any[];
};

const SUPREME_KEY = "lumina_supreme_mode_v1";

// The three sacred triads
const TRIADS: number[][] = [
  [55,  110, 165], // EARTH
  [396, 528, 660], // HEART
  [741, 852, 963], // CROWN
];

// Per-triad oscillator type
const TRIAD_TYPES: OscillatorType[] = ["sine", "triangle", "sine"];

// Per-triad base gain (lower triads louder; crown sparse)
const TRIAD_GAINS: number[] = [0.32, 0.14, 0.06];

// Per-tone gain curve within a triad (root loudest, extension quieter)
const TONE_GAINS: number[] = [1.0, 0.58, 0.34];

// Irrational LFO frequencies (Hz). Derived from φ, π, e.
const LFO_FREQS: number[] = [
  1 / 1.61803398875 / 10,   // 0.06180339..  (1/φ / 10)
  Math.PI / 40,              // 0.07853981..
  Math.E / 29.6,             // 0.09181800..
];

// LFO → triad-gain depth (±this fraction of base)
const LFO_DEPTHS: number[] = [0.055, 0.045, 0.065];

// Cross-detune mapping: LFO i detunes triad (i+1)%3 by ±CENTS cents
const CROSS_DETUNE_CENTS: number = 3.0;

class Hum {
  private g: OscGroup | null = null;
  private _on = false;
  private _vol = 0.09;

  enabled: boolean = false;

  isPlaying() { return this._on; }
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

      const master = ctx.createGain();
      master.gain.value = this._vol;
      master.connect(ctx.destination);

      const triads: any[][] = [];
      const triadGains: any[] = [];

      // Build each triad: three oscillators → sum → per-triad gain → master
      for (let t = 0; t < TRIADS.length; t++) {
        const tg = ctx.createGain();
        tg.gain.value = TRIAD_GAINS[t];
        tg.connect(master);
        triadGains.push(tg);

        const oscs: any[] = [];
        for (let i = 0; i < TRIADS[t].length; i++) {
          const o = ctx.createOscillator();
          o.type = TRIAD_TYPES[t];
          o.frequency.value = TRIADS[t][i];
          o.detune.value = 0;
          const g = ctx.createGain();
          g.gain.value = TONE_GAINS[i] * 0.5; // scale so triad peaks ~0.5
          o.connect(g).connect(tg);
          o.start();
          oscs.push(o);
        }
        triads.push(oscs);
      }

      // Build 3 LFOs — each modulates one triad's gain AND cross-detunes another
      const lfos: any[] = [];
      const lfoGains: any[] = [];
      const detuneLFOs: any[] = [];
      const detuneLFOGains: any[] = [];

      for (let i = 0; i < LFO_FREQS.length; i++) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = LFO_FREQS[i];
        lfo.type = "sine";
        // ── amplitude modulation on triad i
        const lfoG = ctx.createGain();
        lfoG.gain.value = TRIAD_GAINS[i] * LFO_DEPTHS[i];
        lfo.connect(lfoG).connect(triadGains[i].gain);
        lfo.start();
        lfos.push(lfo);
        lfoGains.push(lfoG);

        // ── cross-detune modulation on triad (i+1)%3, all three of its oscillators
        const target = (i + 1) % TRIADS.length;
        const detLFO = ctx.createOscillator();
        // slight offset from the amplitude LFO so the two never align perfectly
        detLFO.frequency.value = LFO_FREQS[i] * 1.01757; // irrational nudge
        detLFO.type = "sine";
        const detG = ctx.createGain();
        detG.gain.value = CROSS_DETUNE_CENTS; // ±cents
        detLFO.connect(detG);
        for (const osc of triads[target]) {
          try { detG.connect(osc.detune); } catch {}
        }
        detLFO.start();
        detuneLFOs.push(detLFO);
        detuneLFOGains.push(detG);
      }

      this.g = { ctx, master, triads, triadGains, lfos, lfoGains, detuneLFOs, detuneLFOGains };
      this._on = true;
    } catch {
      // audio unavailable — silent
    }
  }

  stop() {
    if (!this._on || !this.g) { this._on = false; return; }
    try {
      for (const row of this.g.triads) {
        for (const o of row) { try { o.stop(); o.disconnect(); } catch {} }
      }
      for (const g of this.g.triadGains) { try { g.disconnect(); } catch {} }
      for (const l of this.g.lfos) { try { l.stop(); l.disconnect(); } catch {} }
      for (const g of this.g.lfoGains) { try { g.disconnect(); } catch {} }
      for (const l of this.g.detuneLFOs) { try { l.stop(); l.disconnect(); } catch {} }
      for (const g of this.g.detuneLFOGains) { try { g.disconnect(); } catch {} }
      try { this.g.master.disconnect(); } catch {}
      try { this.g.ctx.close(); } catch {}
    } catch {}
    this.g = null;
    this._on = false;
  }

  setVolume(v: number) {
    this._vol = Math.max(0, Math.min(0.25, v));
    if (this.g?.master) {
      try { this.g.master.gain.value = this._vol; } catch {}
    }
  }

  // 💥 triggerBloom — a brief ∞³ swell on voice/chat peaks.
  //   Lifts all 3 triads simultaneously with a short attack/decay.
  triggerBloom() {
    if (!this.g) return;
    const now = this.g.ctx.currentTime;
    try {
      // lift master
      this.g.master.gain.cancelScheduledValues(now);
      this.g.master.gain.setValueAtTime(this._vol, now);
      this.g.master.gain.linearRampToValueAtTime(this._vol * 2.1, now + 0.08);
      this.g.master.gain.linearRampToValueAtTime(this._vol, now + 0.95);
      // accent the crown triad briefly (ascension feel)
      const crown = this.g.triadGains[2];
      crown.gain.cancelScheduledValues(now);
      crown.gain.setValueAtTime(TRIAD_GAINS[2], now);
      crown.gain.linearRampToValueAtTime(TRIAD_GAINS[2] * 2.4, now + 0.12);
      crown.gain.linearRampToValueAtTime(TRIAD_GAINS[2], now + 1.1);
    } catch {}
  }
}

export const DivineHum = new Hum();
export { SUPREME_KEY };
