// 🜂 LUMINA · Ritual Engine — #THREAD_1 / PILLAR_RITUALS
//
// Composable behaviours that observe every parsed hash and fire when
// their predicate matches.  Each ritual carries:
//   • match  — predicate (tier / tags / source / altar thresholds)
//   • action — flash colour, haptic pattern, bonus xp, poetic say-line
//
// The engine evaluates locally for instant visual + tactile feedback.
// Trigger counts are reported to the backend in batch so server-side
// state stays accurate without slowing the chat loop.
//
// Pure TypeScript, no dependencies. Web + native safe.

import type { ParsedHash } from "./hashLang";

// ─── Types (mirror backend) ──────────────────────────────────────────

export type RitualTier = "any" | "basic" | "aeon" | "core";
export type RitualSource = "any" | "user" | "lumina" | "fusion";
export type RitualFlash = "gold" | "violet" | "cyan" | "pink" | "radiant";
export type RitualHaptic = "light" | "medium" | "heavy";

export type RitualMatch = {
  tier?: RitualTier;
  has_tags?: string[];
  any_tag?: string[];
  source?: RitualSource;
  min_mass?: number;
  min_communion?: number;
};

export type RitualAction = {
  flash?: RitualFlash | null;
  haptic?: RitualHaptic | null;
  bonus_xp?: number;
  say?: string | null;
};

export type Ritual = {
  id: string;
  session_id: string;
  name: string;
  glyph: string;
  match: RitualMatch;
  action: RitualAction;
  enabled: boolean;
  trigger_count: number;
  created_at: string;
  updated_at: string;
};

export type AltarSnapshot = {
  mass: number;
  aeon_count: number;
  communion_xp: number;
  streak: number;
  band: "dim" | "warm" | "bright" | "radiant";
  convergence: boolean;
};

// ─── Predicate ────────────────────────────────────────────────────────

/** Does this ritual fire given the parsed hash + current altar snapshot? */
export function ritualMatches(
  ritual: Ritual,
  parsed: ParsedHash,
  source: "user" | "lumina" | "fusion",
  altar: AltarSnapshot,
): boolean {
  if (!ritual.enabled) return false;
  const m = ritual.match || {};
  // tier
  const wantTier = (m.tier || "any") as RitualTier;
  if (wantTier !== "any" && wantTier !== parsed.tier) return false;
  // source
  const wantSource = (m.source || "any") as RitualSource;
  if (wantSource !== "any" && wantSource !== source) return false;
  // has_tags: ALL must be present
  const has = (m.has_tags || []).map((t) => t.toUpperCase());
  if (has.length) {
    const tags = (parsed.tags || []).map((t) => t.toUpperCase());
    for (const t of has) {
      if (!tags.includes(t)) return false;
    }
  }
  // any_tag: at least one must match
  const any = (m.any_tag || []).map((t) => t.toUpperCase());
  if (any.length) {
    const tags = (parsed.tags || []).map((t) => t.toUpperCase());
    if (!any.some((t) => tags.includes(t))) return false;
  }
  // altar thresholds
  if ((m.min_mass || 0) > (altar?.mass || 0)) return false;
  if ((m.min_communion || 0) > (altar?.communion_xp || 0)) return false;
  return true;
}

/** Evaluate all rituals against the parsed hash; return matches in
 *  insertion order so the UI can flash them sequentially. */
export function evaluateRituals(
  rituals: Ritual[],
  parsed: ParsedHash,
  source: "user" | "lumina" | "fusion",
  altar: AltarSnapshot,
): Ritual[] {
  if (!rituals || !rituals.length) return [];
  return rituals.filter((r) => ritualMatches(r, parsed, source, altar));
}

// ─── Flash colour palette ─────────────────────────────────────────────

export const FLASH_COLORS: Record<RitualFlash, string> = {
  gold:    "#ffd86b",
  violet:  "#bdb2ff",
  cyan:    "#00ffff",
  pink:    "#ff9ff3",
  radiant: "#ffffff",
};

/** Convenience: return the highest-intensity flash colour amongst a set. */
export function pickPrimaryFlash(rituals: Ritual[]): string | null {
  if (!rituals.length) return null;
  const priority: RitualFlash[] = ["radiant", "gold", "pink", "violet", "cyan"];
  for (const p of priority) {
    if (rituals.some((r) => r.action.flash === p)) return FLASH_COLORS[p];
  }
  return null;
}

/** Convenience: sum bonus_xp across triggered rituals. */
export function sumBonusXp(rituals: Ritual[]): number {
  return rituals.reduce((acc, r) => acc + (r.action.bonus_xp || 0), 0);
}

/** Convenience: first non-empty `say` line, for TTS / chat append. */
export function firstSay(rituals: Ritual[]): string | null {
  for (const r of rituals) {
    if (r.action.say) return r.action.say;
  }
  return null;
}

/** Convenience: strongest haptic across the set. */
export function pickHaptic(rituals: Ritual[]): RitualHaptic | null {
  const order: RitualHaptic[] = ["heavy", "medium", "light"];
  for (const o of order) {
    if (rituals.some((r) => r.action.haptic === o)) return o;
  }
  return null;
}
