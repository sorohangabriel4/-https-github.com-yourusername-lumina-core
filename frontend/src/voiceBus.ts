// 🎙 VOICE BUS — realtime audio energy pub-sub.
// Shared bridge so the mic's audio level can reach the shader field
// (and any other subscribers) without re-plumbing routes.
//
// energy is normalized 0..1: 0 = silent, ~0.3 = speech, ~0.7+ = loud
//
// 🌈 SPECTRAL CHROMESTHESIA (v2): in addition to overall energy, we also
// publish tri-band FFT energies so the shader can translate vocal TIMBRE
// into color:
//   lows  (< ~700 Hz)   → warp amplitude (bass expands the field)
//   mids  (~700-3.5kHz) → hue shift (vocal body pulls violet/gold)
//   highs (> ~3.5kHz)   → noise amplitude (sibilance increases broken-perfection)
//
// Web only for now — native RMS needs a custom expo-av module;
// the API is identical, it just stays at 0 on native so the shader falls
// back to genome-driven breathing.

type Listener = (energy: number) => void;

class Bus {
  energy: number = 0;
  smooth: number = 0; // low-pass smoothed energy for visual fusion
  lows: number = 0;   // smoothed low-band energy (0..1)
  mids: number = 0;   // smoothed mid-band energy (0..1)
  highs: number = 0;  // smoothed high-band energy (0..1)
  private listeners: Set<Listener> = new Set();

  set(raw: number) {
    this.energy = Math.max(0, Math.min(1, raw));
    // ease toward target for organic feel (not jittery)
    this.smooth += (this.energy - this.smooth) * 0.25;
    this.listeners.forEach((fn) => {
      try { fn(this.smooth); } catch {}
    });
  }

  // Push tri-band FFT readings. Each value is a raw 0..1 band average.
  // Smoothed independently so the visual feel stays organic.
  setBands(lows: number, mids: number, highs: number) {
    const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
    // Slightly slower than overall energy — color shifts feel more "considered"
    this.lows  += (clamp01(lows)  - this.lows)  * 0.22;
    this.mids  += (clamp01(mids)  - this.mids)  * 0.18;
    this.highs += (clamp01(highs) - this.highs) * 0.28;
  }

  // When mic stops — decay quickly back to zero so shader relaxes.
  decay() {
    this.smooth *= 0.85;
    this.energy = this.smooth < 0.01 ? 0 : this.smooth;
    this.lows  *= 0.85;
    this.mids  *= 0.85;
    this.highs *= 0.85;
    this.listeners.forEach((fn) => {
      try { fn(this.smooth); } catch {}
    });
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    try { fn(this.smooth); } catch {}
    return () => this.listeners.delete(fn);
  }
}

export const VoiceBus = new Bus();
