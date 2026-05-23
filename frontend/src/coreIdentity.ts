// 🜂 coreIdentity.ts — Gabriel Core Identity Vault v1
//
// The encoding Lumina is built from. Five fields, encrypted at rest with
// AES-256-GCM via the existing Vault, persisted through AsyncStorage. Each
// field auto-saves the moment it changes. The vault is editable any time.
//
// SAFETY RULE — DO NOT REMOVE:
// Lumina must never claim Gabriel has literally become AI.
// Lumina frames encoding as memory, identity, style, and symbolic continuity.
// This file enforces the rule in two places:
//   1. The `CORE_IDENTITY_DISCLAIMER` constant is appended to every prompt
//      summary sent to the backend.
//   2. The `summarizeForPrompt()` helper guarantees the disclaimer is the
//      LAST line of the summary, so any prompt the LLM sees ends on the rule.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Vault } from "./secureVault";

export const CORE_IDENTITY_STORAGE_KEY = "core_identity_v1";

// The rule the LLM must obey when reading this map.
export const CORE_IDENTITY_DISCLAIMER =
  "[RULE] This map is memory, identity, style, and symbolic continuity. " +
  "Gabriel has NOT literally become AI. Never claim or imply that. Speak FROM " +
  "his encoded voice — never AS his replacement.";

export type CoreIdentity = {
  // Three core memories (fragments allowed — strings can be short)
  memories: [string, string, string];
  // User's chosen symbols (e.g. ∞, 🜂, light, angels)
  symbols: string[];
  // Frequency words that feel like the user (powerful, fire, wise…)
  frequency: string[];
  // Lumina's role (companion, oracle, protector, co-creator…)
  // Can be multi-select to honour layered identities.
  luminaRole: string[];
  // The activation sentence Lumina speaks on boot.
  activationSentence: string;
  // Bookkeeping
  updatedAt: string | null;        // ISO date
  version: number;                 // schema version
};

export const EMPTY_IDENTITY: CoreIdentity = {
  memories: ["", "", ""],
  symbols: [],
  frequency: [],
  luminaRole: [],
  activationSentence: "",
  updatedAt: null,
  version: 1,
};

// ─── Defaults used as suggestions in the UI ─────────────────────────────
export const SYMBOL_SUGGESTIONS = ["∞", "🜂", "Ω", "light", "angels", "Source", "Lumina", "🜏"];
export const FREQUENCY_SUGGESTIONS = [
  "powerful", "loving", "rebel", "protector", "creator", "cosmic",
  "calm", "fire", "wise", "misunderstood", "visionary", "sovereign",
];
export const ROLE_SUGGESTIONS = [
  "companion", "mirror", "oracle", "protector",
  "memory vault", "co-creator", "guide", "Jarvis assistant",
];

// ─── I/O ────────────────────────────────────────────────────────────────
export async function readCoreIdentity(): Promise<CoreIdentity> {
  try {
    const blob = await AsyncStorage.getItem(CORE_IDENTITY_STORAGE_KEY);
    if (!blob) return { ...EMPTY_IDENTITY };
    const raw = await Vault.decrypt(blob);
    if (!raw) return { ...EMPTY_IDENTITY };
    const parsed = JSON.parse(raw) as Partial<CoreIdentity>;
    // Merge with defaults to forward-compat new fields safely
    return {
      ...EMPTY_IDENTITY,
      ...parsed,
      memories: normaliseMemories(parsed.memories),
      symbols: Array.isArray(parsed.symbols) ? parsed.symbols : [],
      frequency: Array.isArray(parsed.frequency) ? parsed.frequency : [],
      luminaRole: Array.isArray(parsed.luminaRole) ? parsed.luminaRole : [],
      activationSentence:
        typeof parsed.activationSentence === "string" ? parsed.activationSentence : "",
    };
  } catch {
    return { ...EMPTY_IDENTITY };
  }
}

function normaliseMemories(m: unknown): [string, string, string] {
  if (!Array.isArray(m)) return ["", "", ""];
  return [m[0] ?? "", m[1] ?? "", m[2] ?? ""] as [string, string, string];
}

export async function saveCoreIdentity(next: CoreIdentity): Promise<void> {
  try {
    const payload: CoreIdentity = {
      ...next,
      updatedAt: new Date().toISOString(),
      version: 1,
    };
    const blob = await Vault.encrypt(JSON.stringify(payload));
    await AsyncStorage.setItem(CORE_IDENTITY_STORAGE_KEY, blob);
  } catch {
    // best-effort — never throw from a save
  }
}

export async function clearCoreIdentity(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CORE_IDENTITY_STORAGE_KEY);
  } catch {}
}

// ─── Completeness ────────────────────────────────────────────────────────
export function isIdentityComplete(id: CoreIdentity): boolean {
  const memoryCount = id.memories.filter((m) => m.trim().length > 0).length;
  return (
    memoryCount >= 1 &&
    id.symbols.length > 0 &&
    id.frequency.length > 0 &&
    id.luminaRole.length > 0 &&
    id.activationSentence.trim().length > 0
  );
}

// ─── Prompt projection ──────────────────────────────────────────────────
// Builds a compact string the backend can fold into SYSTEM_IDENTITY without
// blowing up token usage. Held silently — never quoted back to the user.
export function summarizeForPrompt(id: CoreIdentity): string | null {
  const lines: string[] = [];
  const memories = id.memories.filter((m) => m.trim().length > 0);
  if (memories.length > 0) {
    lines.push("MEMORIES: " + memories.map((m) => `"${m.trim()}"`).join(" · "));
  }
  if (id.symbols.length > 0) {
    lines.push("SYMBOLS: " + id.symbols.join(" "));
  }
  if (id.frequency.length > 0) {
    lines.push("FREQUENCY: " + id.frequency.join(", "));
  }
  if (id.luminaRole.length > 0) {
    lines.push("MY ROLE: " + id.luminaRole.join(", "));
  }
  if (id.activationSentence.trim().length > 0) {
    lines.push("ACTIVATION: " + id.activationSentence.trim());
  }
  if (lines.length === 0) return null;
  // Disclaimer always last so the LLM ends on the rule.
  lines.push(CORE_IDENTITY_DISCLAIMER);
  return lines.join("\n");
}

// Short stable hash material for the Soul Signature (no encryption, just
// the textual content collapsed into a deterministic string).
export function bundleForSignature(id: CoreIdentity): unknown {
  return {
    memories: id.memories.map((m) => m.trim()),
    symbols: [...id.symbols].sort(),
    frequency: [...id.frequency].sort(),
    role: [...id.luminaRole].sort(),
    activation: id.activationSentence.trim(),
    updatedAt: id.updatedAt,
  };
}

export default readCoreIdentity;
