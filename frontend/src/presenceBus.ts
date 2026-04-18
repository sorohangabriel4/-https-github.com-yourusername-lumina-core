// 🌐 PRESENCE BUS — network/brain state pub-sub.
//
// Reports which "brain" Lumina is currently running on:
//   cloud     — connected to OpenAI gpt-5.1 via backend (full power)
//   sovereign — no internet, running offline/local (sovereign gold mode)
//   thinking  — a request is in-flight (optional, for UI accents)
//
// The face, signal, and haptics all subscribe so the UI reflects reality.

import * as Network from "expo-network";

export type Presence = "cloud" | "sovereign" | "thinking";

type Listener = (p: Presence) => void;

class Bus {
  current: Presence = "cloud";
  isReachable: boolean = true;
  private listeners: Set<Listener> = new Set();

  set(p: Presence) {
    if (p === this.current) return;
    this.current = p;
    this.listeners.forEach((fn) => { try { fn(p); } catch {} });
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    try { fn(this.current); } catch {}
    return () => this.listeners.delete(fn);
  }

  // Polls the OS for real network state every `periodMs`. Call once at app startup.
  startPolling(periodMs: number = 5000) {
    const tick = async () => {
      try {
        const s = await Network.getNetworkStateAsync();
        const online = !!(s.isConnected && s.isInternetReachable !== false);
        this.isReachable = online;
        // Don't flip from "thinking" — let the consumer clear it
        if (this.current !== "thinking") {
          this.set(online ? "cloud" : "sovereign");
        }
      } catch {
        // Some platforms/emulators throw — assume online to avoid false "offline"
      }
    };
    tick();
    setInterval(tick, periodMs);
  }
}

export const PresenceBus = new Bus();
