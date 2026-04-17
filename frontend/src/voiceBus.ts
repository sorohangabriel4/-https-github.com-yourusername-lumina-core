// 🎙 VOICE BUS — realtime audio energy pub-sub.
// Shared bridge so the mic's audio level can reach the shader field
// (and any other subscribers) without re-plumbing routes.
//
// energy is normalized 0..1: 0 = silent, ~0.3 = speech, ~0.7+ = loud
//
// Web only for now — native RMS needs a custom expo-av module;
// the API is identical, it just stays at 0 on native so the shader falls
// back to genome-driven breathing.

type Listener = (energy: number) => void;

class Bus {
  energy: number = 0;
  smooth: number = 0; // low-pass smoothed energy for visual fusion
  private listeners: Set<Listener> = new Set();

  set(raw: number) {
    this.energy = Math.max(0, Math.min(1, raw));
    // ease toward target for organic feel (not jittery)
    this.smooth += (this.energy - this.smooth) * 0.25;
    this.listeners.forEach((fn) => {
      try { fn(this.smooth); } catch {}
    });
  }

  // When mic stops — decay quickly back to zero so shader relaxes.
  decay() {
    this.smooth *= 0.85;
    this.energy = this.smooth < 0.01 ? 0 : this.smooth;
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
