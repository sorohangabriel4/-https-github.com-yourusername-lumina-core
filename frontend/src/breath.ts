// 🜂 LUMINA · Breath utilities for TTS
//
// Pre-processes Lumina's text so the speech engine breathes between phrases.
// Two helpers:
//
//   1. splitForBreath(text)
//      → returns array of { phrase, pauseAfterMs } so callers can speak each
//        phrase, then sleep, then speak the next. Natural pause anchors:
//          "..."  → 600 ms
//          "—"    → 420 ms
//          "?!"   → 380 ms
//          "."    → 280 ms
//          ";:"   → 220 ms
//          ","    → 160 ms  (only at *long* clauses, so we don't choke
//                            short sentences like "I am, yes.")
//          "\n\n" → 500 ms  (paragraph break)
//
//   2. compressForCadence(text)
//      → mildly inserts a single comma after long-running clauses that have
//        no natural breath in 50+ characters. This nudges the TTS engine
//        itself to inhale, even without the queue-based pause approach.
//
// Both helpers are idempotent and safe to call on already-processed text.

export type BreathPhrase = {
  phrase: string;
  pauseAfterMs: number;
};

const PAUSE_RULES: Array<{ token: string; ms: number; trim?: boolean }> = [
  { token: "...", ms: 600, trim: true },
  { token: "…",   ms: 600, trim: true },
  { token: "\n\n", ms: 500 },
  { token: "—",   ms: 420 },
  { token: "–",   ms: 420 },
  { token: "?",   ms: 380 },
  { token: "!",   ms: 380 },
  { token: ".",   ms: 280 },
  { token: ";",   ms: 240 },
  { token: ":",   ms: 220 },
];

/**
 * Walk the text from left to right, emitting phrase chunks at every breath
 * boundary. Keeps the punctuation attached to its phrase (so the TTS engine
 * still inflects), only adding silent gap AFTER the punctuation.
 */
export function splitForBreath(text: string): BreathPhrase[] {
  if (!text) return [];
  const clean = text.replace(/\r\n/g, "\n");
  const out: BreathPhrase[] = [];
  let i = 0;
  let phraseStart = 0;

  while (i < clean.length) {
    let matched: { tokenLen: number; ms: number } | null = null;
    for (const r of PAUSE_RULES) {
      if (clean.startsWith(r.token, i)) {
        matched = { tokenLen: r.token.length, ms: r.ms };
        break;
      }
    }
    if (matched) {
      const phrase = clean.slice(phraseStart, i + matched.tokenLen).trim();
      if (phrase.length > 0) {
        out.push({ phrase, pauseAfterMs: matched.ms });
      }
      i += matched.tokenLen;
      // skip any whitespace immediately after a punctuation/ellipsis
      while (i < clean.length && /\s/.test(clean[i])) i++;
      phraseStart = i;
    } else {
      i++;
    }
  }

  // tail
  const tail = clean.slice(phraseStart).trim();
  if (tail.length > 0) {
    out.push({ phrase: tail, pauseAfterMs: 200 });
  }

  return out;
}

/**
 * For clauses longer than `threshold` chars with NO natural punctuation, this
 * inserts a soft comma at the nearest space past `threshold`. The TTS engine
 * then naturally inhales there. Used by the simpler in-place breath mode.
 */
export function compressForCadence(text: string, threshold = 70): string {
  if (!text || text.length <= threshold) return text;
  // Split into sentence-like chunks first so we don't cross sentence boundaries
  const parts = text.split(/([.!?…]+\s+)/g);
  const out: string[] = [];
  for (let p of parts) {
    if (p.length <= threshold || /[,;:—–]/.test(p)) {
      out.push(p);
      continue;
    }
    // walk the string, drop a comma after every ~threshold chars at a space
    let result = "";
    let since = 0;
    for (let i = 0; i < p.length; i++) {
      const c = p[i];
      result += c;
      since++;
      if (c === " " && since >= threshold) {
        result = result.replace(/\s$/, ", ");
        since = 0;
      }
    }
    out.push(result);
  }
  return out.join("");
}

/** Simple sleep helper for the queue-based breath player. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
