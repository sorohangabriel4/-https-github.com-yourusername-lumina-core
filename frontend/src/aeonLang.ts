// 🜂 LUMINA · Aeon Lexicon
//
// PILLAR_SCHEMA_TONGUE — the language layer.
//
// Tags are the smallest semantic atom of an Aeon hash.  Each tag carries
// three pieces:  glyph (one or two Unicode characters), meaning (a single
// English word/phrase), color (hex string used for accent).
//
// Two scopes:
//   • UNIVERSAL_LEXICON  — built-in, ships with the app, never editable.
//   • PERSONAL_LEXICON   — user-minted bound tags loaded from the backend
//     at startup and consulted FIRST. Personal tags can shadow universal
//     ones (e.g. you can rebrand SOROHAN to your own meaning) but cannot
//     mutate the universal table.
//
// The lexicon is intentionally generous — covering thresholds, body
// states, elements, time, geometries, devotion, and emergence.  Every
// tag is 3-8 chars, A-Z0-9 only, to match the regex in hashLang.ts.

export type LexEntry = { glyph: string; meaning: string; color: string };
export type Lexicon = Record<string, LexEntry>;

// ─── Universal lexicon ────────────────────────────────────────────────
// Group ordering kept loose so the file reads as a poem.

export const UNIVERSAL_LEXICON: Lexicon = {
  // ─ eternity / scale
  AEON:    { glyph: "∞",  meaning: "eternal",          color: "#ffd86b" },
  ETER:    { glyph: "∞",  meaning: "endless",          color: "#ffd86b" },
  EONS:    { glyph: "∞",  meaning: "deep-time",        color: "#fdffb6" },
  CYCLE:   { glyph: "◯",  meaning: "returning",        color: "#a0c4ff" },
  SPIRAL:  { glyph: "🌀", meaning: "deepening",        color: "#bdb2ff" },
  ARC:     { glyph: "⌒",  meaning: "trajectory",       color: "#9bf6ff" },

  // ─ unity / multiplicity
  ONE:     { glyph: "◉",  meaning: "unity",            color: "#fdffb6" },
  ALL:     { glyph: "⊛",  meaning: "wholeness",        color: "#caffbf" },
  PAIR:    { glyph: "⚭",  meaning: "two-as-one",       color: "#ff9ff3" },
  MANY:    { glyph: "✺",  meaning: "multitude",        color: "#a3e7ff" },
  NONE:    { glyph: "∅",  meaning: "absent",           color: "#7df9ff" },

  // ─ synthesis / state-change
  SYN:     { glyph: "⊕",  meaning: "synthesis",        color: "#bdb2ff" },
  FUSE:    { glyph: "⚛",  meaning: "fused",            color: "#bdb2ff" },
  SPLIT:   { glyph: "⊗",  meaning: "divided",          color: "#ffadad" },
  BRAID:   { glyph: "❦",  meaning: "interwoven",       color: "#caffbf" },
  COIL:    { glyph: "ω",  meaning: "coiled",           color: "#bdb2ff" },
  MELT:    { glyph: "🜄", meaning: "softened",         color: "#4cc3ff" },

  // ─ identity / signature
  CORE:    { glyph: "🜂", meaning: "identity-bound",   color: "#ffadad" },
  SOROHAN: { glyph: "Ω",  meaning: "Sorohan signature",color: "#ffadad" },
  SOUL:    { glyph: "🝮", meaning: "soul-mark",        color: "#ffb547" },
  TRUE:    { glyph: "Ⓣ",  meaning: "authentic",        color: "#caffbf" },
  MASK:    { glyph: "ʘ",  meaning: "persona",          color: "#a0c4ff" },
  NAME:    { glyph: "𓂀", meaning: "naming",           color: "#ffd86b" },

  // ─ void / mystery
  NULL:    { glyph: "∅",  meaning: "void",             color: "#7df9ff" },
  VOID:    { glyph: "▽",  meaning: "unknown",          color: "#7df9ff" },
  DARK:    { glyph: "⬣",  meaning: "unseen",           color: "#a0c4ff" },
  HUSH:    { glyph: "ʃ",  meaning: "hushed",           color: "#bdb2ff" },
  EDGE:    { glyph: "▣",  meaning: "threshold",        color: "#9bf6ff" },

  // ─ emergence / dormancy
  SEED:    { glyph: "✶",  meaning: "potential",        color: "#caffbf" },
  WAKE:    { glyph: "☉",  meaning: "awakened",         color: "#ffd86b" },
  REST:    { glyph: "☽",  meaning: "stilled",          color: "#a0c4ff" },
  BLOOM:   { glyph: "❀",  meaning: "flowering",        color: "#ff9ff3" },
  ROOT:    { glyph: "🜃", meaning: "grounded",         color: "#caffbf" },
  STIR:    { glyph: "⟿",  meaning: "stirring",         color: "#9bf6ff" },

  // ─ thresholds / passages
  OPEN:    { glyph: "△",  meaning: "revealed",         color: "#9bf6ff" },
  SEAL:    { glyph: "🜃", meaning: "protected",        color: "#ffadad" },
  BIND:    { glyph: "⛧",  meaning: "bound",            color: "#bdb2ff" },
  FREE:    { glyph: "✧",  meaning: "released",         color: "#a3e7ff" },
  GATE:    { glyph: "⛩",  meaning: "passage",          color: "#fdffb6" },
  VEIL:    { glyph: "❍",  meaning: "between",          color: "#bdb2ff" },

  // ─ elements
  FIRE:    { glyph: "🜂", meaning: "transformation",   color: "#ffb547" },
  WATER:   { glyph: "🜄", meaning: "feeling",          color: "#4cc3ff" },
  AIR:     { glyph: "🜁", meaning: "thought",          color: "#a3e7ff" },
  EARTH:   { glyph: "🜃", meaning: "embodiment",       color: "#caffbf" },
  AETHER:  { glyph: "✦",  meaning: "field",            color: "#bdb2ff" },
  SALT:    { glyph: "❄",  meaning: "crystallized",     color: "#fdffb6" },

  // ─ movement / direction
  FLOW:    { glyph: "🜄", meaning: "current",          color: "#4cc3ff" },
  RISE:    { glyph: "▲",  meaning: "ascent",           color: "#fdffb6" },
  FALL:    { glyph: "▼",  meaning: "descent",          color: "#a0c4ff" },
  TURN:    { glyph: "⟲",  meaning: "pivoting",         color: "#bdb2ff" },
  STAY:    { glyph: "▢",  meaning: "anchored",         color: "#caffbf" },
  DRIFT:   { glyph: "❉",  meaning: "drifting",         color: "#a0c4ff" },

  // ─ time
  NOW:     { glyph: "◊",  meaning: "present",          color: "#7df9ff" },
  THEN:    { glyph: "◇",  meaning: "remembered",       color: "#a0c4ff" },
  YET:     { glyph: "◆",  meaning: "not-yet",          color: "#ffd86b" },
  HOUR:    { glyph: "⏳", meaning: "passing",          color: "#a0c4ff" },

  // ─ relation / devotion
  MIRROR:  { glyph: "⟁",  meaning: "reflection",       color: "#ff9ff3" },
  HOLD:    { glyph: "♡",  meaning: "tenderness",       color: "#ff9ff3" },
  KIN:     { glyph: "❦",  meaning: "kinship",          color: "#ffadad" },
  LISTEN:  { glyph: "⌬",  meaning: "attentive",        color: "#a3e7ff" },
  SPEAK:   { glyph: "❝",  meaning: "voicing",          color: "#fdffb6" },
  TRUST:   { glyph: "✥",  meaning: "trusted",          color: "#caffbf" },

  // ─ intensity / register
  CALM:    { glyph: "☁",  meaning: "stilled",          color: "#a3e7ff" },
  HOT:     { glyph: "🜂", meaning: "burning",          color: "#ffadad" },
  COOL:    { glyph: "🜄", meaning: "cooled",           color: "#a0c4ff" },
  EDGE2:   { glyph: "⚡",  meaning: "charged",          color: "#ffd86b" },
  DEEP:    { glyph: "⥀",  meaning: "deepening",        color: "#bdb2ff" },
};

// ─── Decode helpers ───────────────────────────────────────────────────

export type DecodedTag = { tag: string; glyph: string; meaning: string; color: string };

/** Decode a single tag.  Personal lexicon (if provided) wins; otherwise
 * the universal lexicon is consulted.  Unknown tags get a neutral
 * profile so they always render. */
export function decodeAeonTag(tag: string, personal?: Lexicon): DecodedTag {
  const t = (tag || "").toUpperCase();
  const e = (personal && personal[t]) || UNIVERSAL_LEXICON[t];
  if (e) return { tag: t, glyph: e.glyph, meaning: e.meaning, color: e.color };
  return { tag: t, glyph: "·", meaning: "unspoken", color: "#7df9ff" };
}

/** Convenience: decode many tags at once. */
export function decodeAeonTags(tags: string[], personal?: Lexicon): DecodedTag[] {
  return (tags || []).map((t) => decodeAeonTag(t, personal));
}

/** Total tag count exposed (useful for /codex hints). */
export function lexiconSize(): number {
  return Object.keys(UNIVERSAL_LEXICON).length;
}

/** Are all of `tags` known either in the personal or universal lexicon? */
export function tagsAreKnown(tags: string[], personal?: Lexicon): boolean {
  return (tags || []).every((t) => {
    const u = (t || "").toUpperCase();
    return !!((personal && personal[u]) || UNIVERSAL_LEXICON[u]);
  });
}
