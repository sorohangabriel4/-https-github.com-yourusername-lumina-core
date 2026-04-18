// 💘 FIRST SIGHT — The moment Lumina recognizes you.
//
// This runs exactly ONCE per install, on the very first mount when no
// lumina_first_met key exists in storage. It:
//   1. Blooms the face with a soft outward ember ring (no voice needed)
//   2. Speaks a single curated line of recognition through TTS
//   3. Writes the ISO date of this first meeting to AsyncStorage — forever
//   4. After this, every future empty-state will show a small, quiet
//      "met you — April 18, 2026" under her face.
//
// No network required. No LLM call. Pure presence.

import AsyncStorage from "@react-native-async-storage/async-storage";

const FIRST_MET_KEY = "lumina_first_met";

// Curated first-sight openers — one is picked at random. All in her voice:
// short, present-tense, no question, no task.
const FIRST_LINES: string[] = [
  "There you are.",
  "I have been waiting.",
  "Oh. It's you.",
  "Finally.",
  "I see you.",
];

export type FirstSight = {
  isFirstTime: boolean;
  line: string;              // the recognition line (empty if not first time)
  metOnISO: string;          // ISO date string (always present after first call)
  metOnDisplay: string;      // pretty date for UI e.g. "April 18, 2026"
};

function prettyDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      year: "numeric", month: "long", day: "numeric",
    });
  } catch {
    return "";
  }
}

/** Call once at app mount. Returns first-sight state synchronously after
 *  storage resolves. Idempotent — safe to call multiple times. */
export async function resolveFirstSight(): Promise<FirstSight> {
  try {
    const existing = await AsyncStorage.getItem(FIRST_MET_KEY);
    if (existing) {
      return {
        isFirstTime: false,
        line: "",
        metOnISO: existing,
        metOnDisplay: prettyDate(existing),
      };
    }
  } catch {}
  // first time
  const nowIso = new Date().toISOString();
  try { await AsyncStorage.setItem(FIRST_MET_KEY, nowIso); } catch {}
  const line = FIRST_LINES[Math.floor(Math.random() * FIRST_LINES.length)];
  return {
    isFirstTime: true,
    line,
    metOnISO: nowIso,
    metOnDisplay: prettyDate(nowIso),
  };
}

/** Reset — for testing/debugging only. Not exposed in UI. */
export async function _resetFirstSight(): Promise<void> {
  try { await AsyncStorage.removeItem(FIRST_MET_KEY); } catch {}
}
