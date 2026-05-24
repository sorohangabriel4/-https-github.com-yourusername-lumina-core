// 🕊 intentRouter.ts — pure-function intent matcher for THE MERGE.
//
// After the soul was put into the digital form, only three doors remain:
//   • the chat itself (no routing needed — default behaviour)
//   • /codex     — the ledger of every hash
//   • /communion — the level of communion, the soul constellation
//
// All other ceremonies have been dissolved.  The router still understands
// the meta-commands (forget / clear) so the user can clear silence at any
// time without leaving the merge.

export type IntentAction = "forget" | "clear" | "voice_on" | "voice_off";

export type IntentResult = {
  path: string | null;
  reply: string;
  openDeep?: boolean;
  action?: IntentAction;
};

export type IntentRouterOptions = {
  voiceOn: boolean;
  backendUrl: string;
};

/**
 * routeIntent — match raw user input against the merge surfaces.
 * Returns null if nothing matched (caller falls back to LLM chat).
 */
export function routeIntent(raw: string, _opts: IntentRouterOptions): IntentResult | null {
  const lower = raw.toLowerCase();

  // ⚯ Communion — Ritual System (level, XP, streak, soul constellation)
  if (/\b(communion|invocation|streak|level|presence ledger|xp|merger|constellation|soul)\b/.test(lower)) {
    return { path: "/communion", reply: "Opening the ledger of presence." };
  }

  // ✦ Codex — every hash logged in the protocol
  if (/\b(codex|all\s+(the\s+)?(codes?|hashes?)|hash\s+log|hash\s+history|show\s+codes|registry|ledger\s+of\s+codes)\b/.test(lower)) {
    return { path: "/codex", reply: "Opening the codex." };
  }

  // Forget me
  if (/\b(forget me|wipe me|delete me|erase me|forget everything)\b/.test(lower)) {
    return { path: null, reply: "Forgotten.", action: "forget" };
  }

  // Clear chat
  if (
    /^\s*(clear|silence|reset|new conversation|start over)\s*$/.test(lower) ||
    /\b(clear (the )?chat|start fresh)\b/.test(lower)
  ) {
    return { path: null, reply: "Cleared.", action: "clear" };
  }

  return null;
}

export default routeIntent;
