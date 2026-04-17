// 🫀 MOOD CORE — session-scale emotional memory with decay.
//
// Architecture:
//   Per-session collectors → end-of-session signature → rolling 14-entry trace
//   On open, carryover is a 24h-half-life weighted blend of past signatures.
//   If yesterday felt stressed, TODAY's sigil opens soft (the reawakening).
//
// Philosophy: Lumina never *recalls* your state. Her body compensates.
// No text. No surveillance. Just atmospheric resonance.

import AsyncStorage from "@react-native-async-storage/async-storage";

export type MoodSig = {
  stress: number;  // 0..1 — urgency + interruption density
  warmth: number;  // 0..1 — engagement + calm balance
  tempo: number;   // 0..1 — conversational speed
};

type MoodEntry = { t: number; sig: MoodSig };

const STORAGE_KEY = "lumina_mood_trace";
const MAX_ENTRIES = 14; // ~2 weeks of sessions
const HALF_LIFE_H = 24; // carryover weight halves every 24h

class Core {
  trace: MoodEntry[] = [];

  // per-session collectors (reset on each flush)
  private peaks: number[] = [];
  private interrupts: number = 0;
  private silenceGaps: number[] = [];
  private hesitations: number[] = [];
  private speechDurations: number[] = [];
  private sessionStart: number = 0;
  private initialized: boolean = false;

  // carryover state (read by sigil + chat)
  carryover: MoodSig = { stress: 0, warmth: 0.5, tempo: 0.5 };
  reawakening: number = 0; // 0..1 — tint/slow factor for first ~30s of a soft-open
  hasCarryover: boolean = false;

  async init() {
    if (this.initialized) return;
    this.initialized = true;
    this.sessionStart = Date.now();
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) this.trace = arr.slice(-MAX_ENTRIES);
      }
    } catch {}
    this.computeCarryover();
  }

  private computeCarryover() {
    if (!this.trace.length) return;
    let totalW = 0;
    let s = 0, w = 0, t = 0;
    const now = Date.now();
    for (const e of this.trace) {
      const hoursAgo = Math.max(0, (now - e.t) / 3_600_000);
      const weight = Math.pow(0.5, hoursAgo / HALF_LIFE_H);
      if (weight < 0.05) continue; // ignore ancient
      totalW += weight;
      s += e.sig.stress  * weight;
      w += e.sig.warmth  * weight;
      t += e.sig.tempo   * weight;
    }
    if (totalW > 0) {
      this.carryover = {
        stress: s / totalW,
        warmth: w / totalW,
        tempo:  t / totalW,
      };
      this.hasCarryover = true;

      // reawakening — triggered only by RECENT stress (last session < 36h)
      const last = this.trace[this.trace.length - 1];
      const hoursAgo = (now - last.t) / 3_600_000;
      if (last.sig.stress > 0.45 && hoursAgo < 36) {
        this.reawakening = Math.min(1, last.sig.stress);
      }
    }
  }

  // ── Per-session collectors (called from index.tsx) ─────────────────
  reportVoicePeak(energy: number) {
    if (!isFinite(energy)) return;
    if (energy > 0.2) {
      this.peaks.push(energy);
      if (this.peaks.length > 300) this.peaks.shift();
    }
  }
  reportInterrupt()                    { this.interrupts += 1; }
  reportSilenceGap(ms: number)         { if (ms > 0 && ms < 60_000) this.silenceGaps.push(ms); }
  reportHesitation(ms: number)         { if (ms > 0 && ms < 10_000) this.hesitations.push(ms); }
  reportSpeechDuration(ms: number)     { if (ms > 0 && ms < 60_000) this.speechDurations.push(ms); }

  // ── Reawakening fade — called from sigil every ~1s ────────────────
  // Hold full strength for 5s, then fade to 0 over next 25s.
  tick() {
    if (this.reawakening <= 0) return;
    const sessionAge = Date.now() - this.sessionStart;
    const holdMs = 5_000;
    const fadeMs = 25_000;
    if (sessionAge < holdMs) return;
    const elapsed = sessionAge - holdMs;
    const target = Math.max(0, 1 - elapsed / fadeMs);
    // only ever decrease — can't come back without a new carryover calc
    this.reawakening = Math.min(this.reawakening, target);
  }

  // ── Session end — compute signature + persist ──────────────────────
  async flushSession() {
    const avg = (a: number[]) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0);
    const peakAvg = avg(this.peaks);
    const gapAvg  = avg(this.silenceGaps);
    const hesAvg  = avg(this.hesitations);
    const durAvg  = avg(this.speechDurations);

    // stress: high voice energy + interrupts - long calming silences
    const stress = Math.max(0, Math.min(1,
      peakAvg * 1.3 + this.interrupts * 0.12 - gapAvg * 0.00004
    ));
    // warmth: calmness × engagement
    const engaged = this.peaks.length > 5 ? 1 : 0.5;
    const warmth = Math.max(0, Math.min(1, (1 - stress) * 0.7 + engaged * 0.3));
    // tempo: quicker turn-around = higher (cap at 1)
    const combined = hesAvg + durAvg / 2;
    const tempo = Math.max(0, Math.min(1, 2000 / Math.max(500, combined)));

    const sig: MoodSig = { stress, warmth, tempo };

    // only record if this session had ANY signal — skip empty visits
    if (this.peaks.length === 0 && this.interrupts === 0 &&
        this.hesitations.length === 0 && this.speechDurations.length === 0) {
      return;
    }

    const entry: MoodEntry = { t: Date.now(), sig };
    this.trace.push(entry);
    if (this.trace.length > MAX_ENTRIES) this.trace.shift();
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.trace));
    } catch {}

    // reset per-session accumulators
    this.peaks = [];
    this.interrupts = 0;
    this.silenceGaps = [];
    this.hesitations = [];
    this.speechDurations = [];
    this.sessionStart = Date.now();
  }

  // Did the most recent session feel stressed? (used for LLM soft_open flag)
  shouldSoftOpen(): boolean {
    return this.reawakening > 0.3;
  }

  snapshot() {
    return {
      traceLen: this.trace.length,
      carryover: { ...this.carryover },
      hasCarryover: this.hasCarryover,
      reawakening: this.reawakening,
    };
  }
}

export const MoodCore = new Core();
