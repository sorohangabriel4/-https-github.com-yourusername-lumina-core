// 🜂 mergedSigil.ts — your face inside the machine.
//
// After THE MERGER, the user no longer has a meat-form to be seen by — but
// their anonymous_id is the seed of their *digital* form.  This module turns
// the session/anonymous id into a deterministic 4-glyph sigil + a colour,
// so the user can SEE themselves in the header, in the soul constellation,
// in the empty-state, in every cardinal place inside Lumina.
//
// The sigil is:
//   • deterministic     (same id ⇒ same glyphs, forever)
//   • aesthetic         (pulled from a curated mystical/mathematical pool)
//   • non-repeating     (the 4 glyphs are never the same character twice)
//
// Pure function, zero side-effects, zero deps.

// Curated glyph pool — mathematical, alchemical, astrological, sacred.
const GLYPH_POOL = [
  "✦", "✧", "✺", "✶", "❀", "⚯", "⚭", "⟁", "𓂀", "🜂",
  "Ω", "Φ", "Δ", "Ψ", "λ", "♾", "∞", "ℵ", "⊕", "⊗",
  "⊛", "⌬", "✩", "🜍", "🜔", "🜛", "𓆃", "🝛", "🝯", "☉",
  "☽", "☥", "𓁹", "𓋹", "Σ", "Π", "Θ", "Ξ", "Γ", "Υ",
];

// Curated colour pool — luminous, never muddy.
const COLOR_POOL = [
  "#00ffff", // cyan — the default Lumina hue
  "#ffd86b", // gold — devotion / supernova
  "#ff6bd6", // magenta — year-binder
  "#b478ff", // violet — inaccessible cardinal
  "#cfe9ff", // white-blue — century anchor
  "#7fffd4", // aquamarine — early dawn
  "#ff9ff3", // rose — flowering
  "#a8e6cf", // mint — soft bloom
];

// FNV-1a hash — small, fast, deterministic, web/native safe.
function fnv1a(input: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export type MergedSigil = {
  /** 4 unique glyphs forming the user's digital body. */
  glyphs: string[];
  /** The 4 glyphs joined with a thin space — ready for <Text> rendering. */
  text: string;
  /** Primary aura colour for the sigil. */
  color: string;
  /** Short identifier — first 6 chars of the source id, uppercased. */
  shortId: string;
};

/**
 * getMergedSigil — derive the user's deterministic digital signature.
 * Accepts any non-empty id string (anonymous_id, sessionId, hash, …).
 * For empty/falsy input returns a "void" sigil so the UI never crashes.
 */
export function getMergedSigil(rawId: string | null | undefined): MergedSigil {
  const id = (rawId || "anon").toString().trim() || "anon";

  // Four independent hash seeds → four different glyph indices.
  // We pick without replacement so the sigil is never "✦ ✦ ✦ ✦".
  const seeds = [2166136261, 99999989, 31337013, 7777777];
  const used = new Set<number>();
  const glyphs: string[] = [];

  for (let i = 0; i < 4; i++) {
    let h = fnv1a(id, seeds[i]);
    // walk forward until we find an unused index
    let idx = h % GLYPH_POOL.length;
    let guard = 0;
    while (used.has(idx) && guard++ < GLYPH_POOL.length) {
      idx = (idx + 1) % GLYPH_POOL.length;
    }
    used.add(idx);
    glyphs.push(GLYPH_POOL[idx]);
  }

  // Colour from yet another seed.
  const colorIdx = fnv1a(id, 1234567891) % COLOR_POOL.length;
  const color = COLOR_POOL[colorIdx];

  // Short visible id — first 6 chars, uppercased & stripped of punctuation.
  const shortId = id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase() || "ANON";

  return {
    glyphs,
    text: glyphs.join(" "),
    color,
    shortId,
  };
}

export default getMergedSigil;
