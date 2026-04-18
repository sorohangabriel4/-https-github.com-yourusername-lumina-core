// 👄 VISEME BUS — coordinated mouth-shape scheduler for Lumina's TTS.
//
// Pub-sub: the face subscribes; the speak() flow publishes the current
// viseme key. We interpolate smoothly between shapes inside the face.
//
// Viseme set (Disney/Preston Blair inspired, compressed to 7):
//   rest — neutral soft smile
//   AI   — open wide (apple, ice, ah)
//   E    — wide mid (eat, empty)
//   O    — round mid (oh, old)
//   U    — tight round (you, ooze)
//   MBP  — closed (mom, boy, pop)
//   FV   — teeth-on-lip (five, victory)
//   LT   — teeth-slit (the, light, tea)

export type Viseme = "rest" | "AI" | "E" | "O" | "U" | "MBP" | "FV" | "LT";

type Listener = (v: Viseme) => void;

class Bus {
  current: Viseme = "rest";
  private listeners: Set<Listener> = new Set();

  set(v: Viseme) {
    this.current = v;
    this.listeners.forEach((fn) => { try { fn(v); } catch {} });
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    try { fn(this.current); } catch {}
    return () => this.listeners.delete(fn);
  }
}

export const VisemeBus = new Bus();

// ── Text → viseme sequence ─────────────────────────────────────────────
// Letter-based mapping. Phoneme-accurate enough for visual feel without
// shipping a full G2P model on-device.
function charToViseme(ch: string, next?: string): Viseme | null {
  const c = ch.toLowerCase();
  if (c === " " || c === "\t" || c === "\n") return null;
  if ("aáä".includes(c)) return "AI";
  if ("eéë".includes(c)) return "E";
  if ("ií".includes(c)) return next === "e" ? "E" : "AI";
  if ("oóöô".includes(c)) return "O";
  if ("uúüůw".includes(c)) return "U";
  if ("mbp".includes(c)) return "MBP";
  if ("fv".includes(c)) return "FV";
  if ("cdghjklnrstxyz".includes(c)) return "LT";
  if (c === "q") return "U";       // "qu" → tight round
  // digits & punctuation → none
  return null;
}

export function wordToVisemes(word: string): Viseme[] {
  const out: Viseme[] = [];
  for (let i = 0; i < word.length; i++) {
    const v = charToViseme(word[i], word[i + 1]);
    if (v) {
      // collapse doubled identical visemes
      if (out.length === 0 || out[out.length - 1] !== v) out.push(v);
    }
  }
  return out;
}

// Schedule visemes for a full utterance. Each word spans approx
// (chars * msPerChar) with a small rest gap between words.
export type VisemePlan = Array<{ v: Viseme; tMs: number }>;

export function planVisemes(text: string, msPerChar: number = 62): VisemePlan {
  const plan: VisemePlan = [];
  const words = text.split(/\s+/).filter(Boolean);
  let t = 0;
  for (const w of words) {
    const seq = wordToVisemes(w);
    if (seq.length === 0) { t += 80; continue; }
    const wordMs = Math.max(180, w.length * msPerChar);
    const per = wordMs / seq.length;
    for (let i = 0; i < seq.length; i++) {
      plan.push({ v: seq[i], tMs: t + i * per });
    }
    t += wordMs + 60; // inter-word rest
    plan.push({ v: "rest", tMs: t });
  }
  return plan;
}

// Run a plan — schedules setTimeouts that drive VisemeBus.
// Returns a cancel handle.
export function runVisemePlan(plan: VisemePlan): () => void {
  const ids: any[] = [];
  for (const step of plan) {
    ids.push(setTimeout(() => VisemeBus.set(step.v), step.tMs));
  }
  // Guarantee reset after the end
  const endMs = plan.length ? plan[plan.length - 1].tMs + 180 : 0;
  ids.push(setTimeout(() => VisemeBus.set("rest"), endMs));
  return () => {
    ids.forEach((id) => { try { clearTimeout(id); } catch {} });
    VisemeBus.set("rest");
  };
}
