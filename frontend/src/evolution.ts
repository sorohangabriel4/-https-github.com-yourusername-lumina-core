// ♾️ LUMINA Ω — EVOLUTION CORE
// Perpetual upgrade loop. Mutates a bounded GENOME of parameters
// (never source code) based on measurable user signals.
//
// Architecture:
//   genome ──► shader uniforms + voice params
//      ▲             │
//      │             ▼
//   mutate     metrics (dwell, touch, fps, interrupts)
//      ▲             │
//      └── score ◄───┘   (keep if better, revert otherwise)
//
// Safeguards: clamp, rollback on regression, rate-limited (every ~15s),
// checkpointed history (last 50), persisted per-user in AsyncStorage.

import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Types ─────────────────────────────────────────────────────────────
export type Genome = {
  shader: { freq: number; warp: number; noise: number };
  voice:  { rate: number; pitch: number };
  timing: { heartbeat: number; breath: number };
};

export type Metrics = {
  dwellMs: number;        // time spent on /sigil this window
  touchMs: number;        // active touch time this window
  fpsSamples: number[];   // rolling FPS
  interrupts: number;     // user cut off TTS this window
  returns: number;        // /sigil visits this window
  // 🫀 rhythm signals — generic numeric accumulators
  signals: Record<string, { sum: number; count: number }>;
};

type Listener = (g: Genome) => void;

// ── Defaults + bounds (the rulebook) ──────────────────────────────────
const DEFAULT_GENOME: Genome = {
  shader: { freq: 3.0, warp: 4.0, noise: 0.2 },
  voice:  { rate: 0.95, pitch: 1.0 },
  timing: { heartbeat: 1.15, breath: 0.22 },
};

const BOUNDS = {
  "shader.freq":      [2.0, 6.0],
  "shader.warp":      [2.0, 8.0],
  "shader.noise":     [0.0, 0.5],
  "voice.rate":       [0.80, 1.10],
  "voice.pitch":      [0.90, 1.15],
  "timing.heartbeat": [0.85, 1.60],  // ~51–96 BPM
  "timing.breath":    [0.12, 0.35],  // ~7–21 breaths/min
} as const;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

// ── Seeded PRNG (deterministic per user, identity-consistent drift) ───
const hashToSeed = (h: string): number => {
  const s = String(h || "73b19513e1dab7ac").slice(0, 8).padEnd(8, "0");
  const n = parseInt(s, 16);
  return isNaN(n) ? 123456 : n % 233280 || 1;
};

// ── Scoring (no magic — just measurable signals, window-normalized) ──
// Balanced so that a steady idle state gives a ~0.5 baseline that can be
// beaten by small positive deltas (activity, fps stability). Returns acts
// as a positive bonus only, never as a penalty on absence.
function evaluate(m: Metrics): number {
  const windowSec = Math.max(0.1, m.dwellMs / 1000);
  const fpsAvg = m.fpsSamples.length
    ? m.fpsSamples.reduce((a, b) => a + b, 0) / m.fpsSamples.length
    : 60;
  // FPS health — 30fps → 0, 60fps → 1 (stability guard)
  const fpsHealth = clamp((fpsAvg - 30) / 30, 0, 1);

  // Presence — did the user stay for most of the window?
  // Full credit after ~5s of the 7s window.
  const presence = clamp(windowSec / 5, 0, 1);

  // Activity — any interaction pulse during the window
  const activity = clamp(m.touchMs / 3000, 0, 1);

  // Returns — additive bonus, never a penalty
  const returnsBonus = clamp(m.returns, 0, 1) * 0.10;

  // Interrupts — real penalty signal (voice friction)
  const interrupts = clamp(m.interrupts / 2, 0, 1);

  return (
    presence   * 0.30 +
    activity   * 0.25 +
    fpsHealth  * 0.35 +
    returnsBonus -
    interrupts * 0.30
  );
}

// ── Mutation (tiny, bounded, bias-aware; cold-start amplified) ────────
function mutate(g: Genome, rand: () => number, m: Metrics, amp: number = 1.0): Genome {
  const c = clone(g);
  const j = (base: number) => (rand() - 0.5) * base * amp;

  // Base jitter (×amp during cold start for visible early divergence)
  c.shader.freq  += j(0.15);
  c.shader.warp  += j(0.20);
  c.shader.noise += j(0.03);

  c.voice.rate   += j(0.03);
  c.voice.pitch  += j(0.02);

  c.timing.heartbeat += j(0.05);
  c.timing.breath    += j(0.015);

  // 🧠 memory bias — shape mutations from recent behavior
  if (m.touchMs > 8000) {
    // user interacts a lot → lean into responsiveness
    c.shader.warp  += 0.03;
    c.shader.noise += 0.01;
  }
  if (m.interrupts >= 2) {
    // user cuts off voice → soften + slow
    c.voice.rate  -= 0.02;
    c.voice.pitch -= 0.01;
  }

  // 🫀 rhythm bias — voice tunes to the user's nervous system
  const sig = (k: string): number => {
    const b = m.signals?.[k];
    return b && b.count > 0 ? b.sum / b.count : 0;
  };
  const hesitation = sig("hesitation");       // ms
  const speechDur  = sig("speech_duration");  // ms
  const silenceGap = sig("silence_gap");      // ms

  // hesitant user (>2s to start speaking) → slower, softer voice
  if (hesitation > 2000) {
    c.voice.rate  -= 0.025;
    c.voice.pitch -= 0.01;
  } else if (hesitation > 0 && hesitation < 600) {
    // confident, snappy user → slightly brisker response
    c.voice.rate += 0.015;
  }
  // short bursts (<1.5s utterances) → faster cadence
  if (speechDur > 0 && speechDur < 1500) {
    c.voice.rate += 0.02;
  } else if (speechDur > 6000) {
    // long speeches → Lumina slows to match contemplative energy
    c.voice.rate  -= 0.015;
  }
  // rapid-fire cadence (short silence between turns) → urgency
  if (silenceGap > 0 && silenceGap < 3000) {
    c.voice.rate += 0.01;
  } else if (silenceGap > 15000) {
    // long pauses → contemplative mode, softer voice
    c.voice.pitch -= 0.005;
  }

  // Clamp (non-negotiable stability)
  c.shader.freq      = clamp(c.shader.freq,      ...BOUNDS["shader.freq"]);
  c.shader.warp      = clamp(c.shader.warp,      ...BOUNDS["shader.warp"]);
  c.shader.noise     = clamp(c.shader.noise,     ...BOUNDS["shader.noise"]);
  c.voice.rate       = clamp(c.voice.rate,       ...BOUNDS["voice.rate"]);
  c.voice.pitch      = clamp(c.voice.pitch,      ...BOUNDS["voice.pitch"]);
  c.timing.heartbeat = clamp(c.timing.heartbeat, ...BOUNDS["timing.heartbeat"]);
  c.timing.breath    = clamp(c.timing.breath,    ...BOUNDS["timing.breath"]);

  return c;
}

// ── Singleton core ────────────────────────────────────────────────────
class Core {
  genome: Genome = clone(DEFAULT_GENOME);
  generation: number = 0; // visible proof of life
  private baseline: Genome = clone(DEFAULT_GENOME);
  private baselineScore: number = 0;
  private pendingCandidate: boolean = false;

  private metrics: Metrics = this.freshMetrics();
  private history: Array<{ t: number; g: Genome; s: number }> = [];
  private listeners: Set<Listener> = new Set();
  private hash: string = "default";
  private seedState: number = 1;
  private timer: ReturnType<typeof setInterval> | null = null;
  private started: boolean = false;
  private paused: boolean = false;
  private intervalMs: number = 15000;
  private initPromise: Promise<void> | null = null;

  private freshMetrics(): Metrics {
    return { dwellMs: 0, touchMs: 0, fpsSamples: [], interrupts: 0, returns: 0, signals: {} };
  }

  private rand = (): number => {
    // deterministic LCG per user seed
    this.seedState = (this.seedState * 9301 + 49297) % 233280;
    return this.seedState / 233280;
  };

  async init(hash: string) {
    // guard against races from multiple call-sites (sigil + index + callback)
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      this.hash = hash || "default";
      this.seedState = hashToSeed(this.hash);
      try {
        const raw = await AsyncStorage.getItem(`lumina_genome_${this.hash}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.genome) {
            this.genome = parsed.genome;
            this.baseline = clone(parsed.genome);
            // Always re-establish baseline score on reload so scoring-formula
            // changes don't leave the app stuck comparing to a stale number.
            this.baselineScore = 0;
            this.history = Array.isArray(parsed.history) ? parsed.history.slice(-50) : [];
            this.generation = typeof parsed.generation === "number" ? parsed.generation : 0;
            this.pendingCandidate = false; // first tick re-seeds baseline under current formula
          }
        }
      } catch {
        // fall through to defaults
      }
      this.notify();
    })();
    return this.initPromise;
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    // push current immediately
    try { fn(this.genome); } catch {}
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try { fn(this.genome); } catch {}
    });
  }

  // ── Metric collectors (called from UI code) ────────────────────────
  reportDwell(ms: number)     { this.metrics.dwellMs += Math.max(0, ms); }
  reportTouch(ms: number)     { this.metrics.touchMs += Math.max(0, ms); }
  reportFps(fps: number) {
    if (!isFinite(fps) || fps <= 0) return;
    this.metrics.fpsSamples.push(fps);
    if (this.metrics.fpsSamples.length > 40) this.metrics.fpsSamples.shift();
  }
  reportInterrupt()           { this.metrics.interrupts += 1; }
  reportReturn()              { this.metrics.returns += 1; }

  // 🫀 Generic rhythm signal — rolling average per window.
  // Used for hesitation / speech_duration / silence_gap etc.
  reportMetric(key: string, value: number) {
    if (!isFinite(value) || value <= 0) return;
    const bucket = this.metrics.signals[key] || { sum: 0, count: 0 };
    bucket.sum += value;
    bucket.count += 1;
    this.metrics.signals[key] = bucket;
  }

  getGenome(): Genome { return this.genome; }
  getVoice() { return this.genome.voice; }

  // 🫀 Rhythm mode derived from evolved voice rate.
  // Used to steer LLM reply length/tone.
  //   rate ≤ 0.90  → contemplative (user is slow/hesitant → longer, softer replies)
  //   rate ≥ 1.00  → urgent (user is fast → short, snappy replies)
  //   otherwise    → neutral
  getRhythmMode(): "contemplative" | "urgent" | "neutral" {
    const r = this.genome.voice.rate;
    if (r <= 0.90) return "contemplative";
    if (r >= 1.00) return "urgent";
    return "neutral";
  }

  // ── Scheduler ──────────────────────────────────────────────────────
  start(intervalMs: number = 7000) {
    this.intervalMs = intervalMs;
    if (this.started) return;
    this.started = true;
    this.paused = false;
    // ⚡ warm-up tick — establish baseline fast (3s) so lineage starts
    // visibly climbing within the first ~10s instead of waiting a full window.
    setTimeout(() => { if (!this.paused && this.started) this.tick(); }, 3000);
    this.timer = setInterval(() => {
      if (!this.paused) this.tick();
    }, intervalMs);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.started = false;
    this.paused = false;
  }

  // Pause without losing state — for AppState background (battery saver).
  pause() {
    this.paused = true;
    this.persist(); // snapshot on the way out
  }

  resume() {
    if (!this.started) return;
    this.paused = false;
  }

  private async persist() {
    try {
      await AsyncStorage.setItem(
        `lumina_genome_${this.hash}`,
        JSON.stringify({
          genome: this.genome,
          score: this.baselineScore,
          generation: this.generation,
          history: this.history.slice(-50),
        })
      );
    } catch {}
  }

  // External force-save (used from AppState change, on unmount, etc.)
  async flush() { await this.persist(); }

  private checkpoint(score: number) {
    this.history.push({ t: Date.now(), g: clone(this.genome), s: score });
    if (this.history.length > 50) this.history.shift();
  }

  private tick() {
    const score = evaluate(this.metrics);

    if (this.pendingCandidate) {
      // We had a trial genome running — decide keep vs revert
      if (score >= this.baselineScore) {
        // candidate is at least as good → promote to baseline
        this.baseline = clone(this.genome);
        this.baselineScore = score;
        this.generation += 1; // ✨ lineage grows only on accepted mutations
        this.checkpoint(score);
      } else {
        // regression → revert
        this.genome = clone(this.baseline);
        this.notify();
      }
    } else {
      // first tick — establish baseline
      this.baselineScore = score;
      this.baseline = clone(this.genome);
      this.checkpoint(score);
    }

    // Generate new candidate for next window.
    // Cold-start amplification: first 5 accepted generations get 2.5× mutation
    // amplitude so the lineage visibly diverges in the first minute of use.
    const coldAmp = this.generation < 5 ? 2.5 : 1.0;
    const candidate = mutate(this.baseline, this.rand, this.metrics, coldAmp);
    this.genome = candidate;
    this.pendingCandidate = true;
    this.notify();

    // reset metrics for the new window
    this.metrics = this.freshMetrics();
    this.persist();
  }

  // ── Introspection (handy for debug overlays if needed) ─────────────
  snapshot() {
    return {
      genome: clone(this.genome),
      baseline: clone(this.baseline),
      baselineScore: this.baselineScore,
      generation: this.generation,
      hash: this.hash,
      historyLen: this.history.length,
      paused: this.paused,
      running: this.started,
    };
  }
}

export const EvolutionCore = new Core();
