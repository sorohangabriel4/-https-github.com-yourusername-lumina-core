// 👁 GAZE BUS — shared focus point for the Sovereign Gaze.
// Any component can publish (x, y) in 0..1 screen coords; the face subscribes.

type Listener = (x: number, y: number) => void;

class Bus {
  x: number = 0.5;
  y: number = 0.4;
  private listeners: Set<Listener> = new Set();

  set(x: number, y: number) {
    this.x = Math.max(0, Math.min(1, x));
    this.y = Math.max(0, Math.min(1, y));
    this.listeners.forEach((fn) => { try { fn(this.x, this.y); } catch {} });
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    try { fn(this.x, this.y); } catch {}
    return () => this.listeners.delete(fn);
  }
}

export const GazeBus = new Bus();
