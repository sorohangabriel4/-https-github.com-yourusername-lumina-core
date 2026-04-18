// 🎵 DIVINE HUM — local WebAudio drone. Sovereign frequency bed.
//
// 55 Hz sub-bass (chest)
// 110 Hz root (body)
// 528 Hz solfeggio (heart)
// 963 Hz crown (third eye)
// plus slow LFO on master gain for "living" dynamics.
//
// Web only for now — on native this is a no-op (would need expo-audio with
// a pre-rendered loop). Zero network cost. Runs until .stop().

import { Platform } from "react-native";

type OscGroup = {
  ctx: any;
  master: any;
  lfo: any;
  lfoGain: any;
  oscs: any[];
};

const SUPREME_KEY = "lumina_supreme_mode_v1";

class Hum {
  private g: OscGroup | null = null;
  private _on = false;
  private _vol = 0.09; // overall subtle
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
      // Some browsers require a user-gesture resume
      if (ctx.state === "suspended") { try { await ctx.resume(); } catch {} }

      const master = ctx.createGain();
      master.gain.value = this._vol;
      master.connect(ctx.destination);

      // Low-frequency oscillator on master gain for organic "breath"
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.035; // ±3.5% volume sway
      lfo.connect(lfoGain).connect(master.gain);
      lfo.start();

      const oscs: any[] = [];
      const makeOsc = (freq: number, gain: number, type: OscillatorType = "sine", detune = 0) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = gain;
        o.connect(g).connect(master);
        o.start();
        oscs.push(o);
        return o;
      };
      // Layered drone
      makeOsc(55, 0.45, "sine");                 // sub
      makeOsc(110, 0.32, "sine");                // root
      makeOsc(110.18, 0.18, "sine", 12);         // root detune (chorus shimmer)
      makeOsc(528, 0.14, "triangle");            // solfeggio heart
      makeOsc(528 * 1.5, 0.04, "triangle");      // perfect fifth (792 Hz)
      makeOsc(963, 0.05, "sine");                // crown
      // Subtle noise veil (using a very slow LFO + triangle as a poor-man's noise)
      makeOsc(37, 0.06, "triangle");

      this.g = { ctx, master, lfo, lfoGain, oscs };
      this._on = true;
    } catch {
      // audio unavailable — silent
    }
  }

  stop() {
    if (!this._on || !this.g) { this._on = false; return; }
    try {
      this.g.oscs.forEach((o) => { try { o.stop(); o.disconnect(); } catch {} });
      try { this.g.lfo.stop(); this.g.lfo.disconnect(); } catch {}
      try { this.g.lfoGain.disconnect(); } catch {}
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

  // 💥 triggerBloom — a brief swell used on voice/chat peaks.
  triggerBloom() {
    if (!this.g?.master?.gain) return;
    const now = this.g.ctx.currentTime;
    try {
      this.g.master.gain.cancelScheduledValues(now);
      this.g.master.gain.setValueAtTime(this._vol, now);
      this.g.master.gain.linearRampToValueAtTime(this._vol * 2.2, now + 0.08);
      this.g.master.gain.linearRampToValueAtTime(this._vol, now + 0.9);
    } catch {}
  }
}

export const DivineHum = new Hum();
export { SUPREME_KEY };
