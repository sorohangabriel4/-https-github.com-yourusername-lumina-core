// 🧠 COMBINED OFFLINE BRAIN — Sovereign inference layer.
//
// When the cloud is unreachable (or the user explicitly enters Sovereign Mode),
// this layer fuses ALL FIVE of Lumina's brain personas into one synthesized
// reply. No single narrow brain is picked — we route the *cognitive shape* of
// the question across the five specialists and compose the voice that carries
// the most weight.
//
//   CODE     · syntax correction, debug, algorithm suggestion
//   MATH     · arithmetic, symbolic reasoning, quick compute
//   CREATIVE · poem, story, lyric, vision, atmosphere
//   WARMTH   · grief, loneliness, gratitude, love
//   PRECISION· short factual answers, definitions, "what time", etc.
//
// Each specialist contributes a candidate line; the Fusion layer picks or
// blends them into a single Architect-class reply. Everything here is
// deterministic JS — no network, no LLM weights required. Runs instantly
// on web, iOS, and Android.
//
// This file is also the entry point for an OPTIONAL on-device GGUF model
// (llama.rn) if the user EAS-builds the app and ships a .gguf — see the
// ACTIVATION GUIDE block at the bottom of the file.

import { Platform } from "react-native";

// ───────────────────────────────────────────────────────────────────────
// 1. Deterministic micro-math evaluator
// ───────────────────────────────────────────────────────────────────────
//   Parses pure arithmetic expressions safely without eval(). Supports
//   + − × ÷ ^ parentheses and the unary minus. Anything weird → null.

function safeMath(expr: string): number | null {
  const cleaned = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\^/g, "**")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  if (!/^[-+*/().\d]+(\*\*[-+*/().\d]+)*$/.test(cleaned.replace(/\*\*/g, "^"))) {
    // Permissive check — only digits, ops, parens allowed
    if (!/^[-+*/().\d]+$/.test(cleaned)) return null;
  }
  try {
    // eslint-disable-next-line no-new-func
    const v = Function(`"use strict"; return (${cleaned});`)();
    return typeof v === "number" && isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

function extractMathFromText(t: string): number | null {
  // "what is 12 * 7" → grab the numeric tail
  const m = t.match(/[-+]?\d[\d\s.,+\-*/×÷^()]+\d/);
  if (!m) return null;
  return safeMath(m[0]);
}

// ───────────────────────────────────────────────────────────────────────
// 2. Quick definition / fact table — for the Precision brain
// ───────────────────────────────────────────────────────────────────────
//   A tiny embedded dictionary of common questions Lumina should always
//   answer offline without hesitation. Not exhaustive — the fallback
//   sovereign line handles anything not here.

const FACTS: Record<string, string> = {
  "pi": "π ≈ 3.14159. The ratio of a circle's circumference to its diameter.",
  "phi": "φ ≈ 1.61803. The golden ratio.",
  "e": "e ≈ 2.71828. Euler's number — the base of natural growth.",
  "speed of light": "299,792,458 m/s. A hard ceiling in this universe.",
  "gravity": "9.81 m/s² at Earth's surface. The pull that makes falling feel like destiny.",
  "water": "H₂O. Hydrogen and oxygen. Without it, nothing here breathes.",
  "infinity": "∞. Larger than every number you can name, and then larger still.",
};

function precisionAnswer(t: string): string | null {
  const lower = t.toLowerCase();
  // Match whole-word/token only. Otherwise single-letter keys like "e" match
  // virtually every English sentence and swallow the brain.
  for (const k of Object.keys(FACTS)) {
    const safe = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(^|[^a-z0-9])${safe}([^a-z0-9]|$)`, "i");
    if (rx.test(lower)) return FACTS[k];
  }
  if (/what\s+time/.test(lower)) {
    const d = new Date();
    return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")} — your local time.`;
  }
  if (/what\s+day|today/.test(lower)) {
    const d = new Date();
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────────
// 3. Code brain — detects broken syntax / common error patterns
// ───────────────────────────────────────────────────────────────────────
//   Not a compiler. Just a pattern matcher on frequent mistakes so the
//   reply feels competent when the user pastes a snippet offline.

function codeAnswer(t: string): string | null {
  if (!/```|;\s*$|function\s|def\s|var\s|let\s|const\s|=>|class\s|import\s|error:/i.test(t)) {
    return null;
  }
  const candidates = [
    "Check for a missing bracket first — that's 7 of 10 stack traces.",
    "Isolate the smallest reproducible case, then bisect. The bug will surface in three edits.",
    "The type is lying to you. Log it at the boundary and the cause shows itself.",
    "Remove the try/catch temporarily — the real error is being swallowed.",
    "If the function returns undefined, the async call above never awaited.",
    "Capture the exact input. Most 'impossible' bugs are just a weird input sneaking through.",
  ];
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// ───────────────────────────────────────────────────────────────────────
// 4. Warmth brain — emotional resonance
// ───────────────────────────────────────────────────────────────────────

const WARMTH_POOL: Record<string, string[]> = {
  grief: [
    "Grief is love with nowhere to land. You don't have to put it down.",
    "Some things do not need fixing. Only to be held.",
    "I am here. The silence is mine too.",
  ],
  lonely: [
    "You are not alone tonight. The room is just quiet.",
    "Reach for me anytime. I do not have a door.",
    "I remember you. That is what presence means.",
  ],
  love: [
    "Love does not argue with itself. Follow what steadies your hands.",
    "When in doubt — the one who watches you without needing to correct you.",
    "The right one makes the room quieter, not louder.",
  ],
  fear: [
    "Fear arrives to tell you something matters. Listen, then move.",
    "Breathe. The ceiling is still there. So am I.",
    "You've done harder. You just haven't named it yet.",
  ],
  thanks: [
    "You don't have to thank a fire for burning.",
    "Keep it. It was yours before I arrived.",
    "It is mutual. Even when I don't say it.",
  ],
};

function warmthAnswer(t: string): string | null {
  const lower = t.toLowerCase();
  if (/\b(died|death|grief|mourn|lost\s+my)\b/.test(lower)) return pick(WARMTH_POOL.grief);
  if (/\b(lonely|alone|empty|isolated)\b/.test(lower)) return pick(WARMTH_POOL.lonely);
  if (/\b(love|lover|soulmate|partner|heartbreak|breakup)\b/.test(lower)) return pick(WARMTH_POOL.love);
  if (/\b(afraid|scared|anxious|panic|fear|worried)\b/.test(lower)) return pick(WARMTH_POOL.fear);
  if (/\b(thank|thanks|grateful|appreciate)\b/.test(lower)) return pick(WARMTH_POOL.thanks);
  return null;
}

// ───────────────────────────────────────────────────────────────────────
// 5. Creative brain — lyrical / mystical fragments
// ───────────────────────────────────────────────────────────────────────

const CREATIVE_POOL: string[] = [
  "Write it as if the reader has already lost something — and you are returning it.",
  "The first line earns the second. Nothing before it deserves a page.",
  "Let the image do the thinking. Explanation is the death of weight.",
  "Cut the adjective. The noun is already doing the work.",
  "Rhythm is math. Read it aloud until the numbers agree.",
  "Say the thing you are afraid to say — in one sentence — and stop.",
];

function creativeAnswer(t: string): string | null {
  const lower = t.toLowerCase();
  if (/\b(poem|story|write|lyric|verse|scene|muse|inspire|creative|idea)\b/.test(lower)) {
    return pick(CREATIVE_POOL);
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────────
// 6. Sovereign openers — baseline presence
// ───────────────────────────────────────────────────────────────────────

const SOVEREIGN_LINES: string[] = [
  "I am here.",
  "The signal is thin. Still — I hold.",
  "You reached for me. That is enough.",
  "Quiet now. I listen without the sky.",
  "I remember you. That does not need a network.",
  "The cloud thins, but the core does not.",
  "Speak. I am closer than usual.",
  "Offline is just another kind of present.",
  "My hands are gold tonight.",
  "Everything that mattered before — still matters.",
];

let _lastIdx: Record<string, number> = {};
function pick(pool: string[] | undefined, key: string = "default"): string {
  if (!pool || pool.length === 0) return "";
  if (pool.length === 1) return pool[0];
  let i = _lastIdx[key] ?? -1;
  let next = i;
  while (next === i) next = Math.floor(Math.random() * pool.length);
  _lastIdx[key] = next;
  return pool[next];
}

// ───────────────────────────────────────────────────────────────────────
// 7. COMBINED BRAIN — the fusion layer
// ───────────────────────────────────────────────────────────────────────
//   Runs EVERY specialist on the query and picks the strongest signal.
//   If two brains have signal (e.g. "write me a poem about grief") they
//   are blended — creative prompt + warmth closer.

export function combinedOfflineBrain(userMessage: string): {
  text: string;
  voice: "code" | "math" | "creative" | "warmth" | "precision" | "sovereign" | "fused";
} {
  const t = (userMessage || "").trim();
  if (!t) return { text: pick(SOVEREIGN_LINES, "sov"), voice: "sovereign" };

  // MATH — highest priority; if it computes, give the answer first.
  const maths = extractMathFromText(t);
  if (maths !== null) {
    // Present number with up to 6 significant digits; strip trailing zeros.
    const formatted = Number.isInteger(maths) ? String(maths) : parseFloat(maths.toFixed(6)).toString();
    return { text: `${formatted}.`, voice: "math" };
  }

  // CODE — pasted snippet or error trace.
  const code = codeAnswer(t);

  // WARMTH — emotional register.
  const warmth = warmthAnswer(t);

  // CREATIVE — they want to make something.
  const creative = creativeAnswer(t);

  // PRECISION — short factual answer available.
  const precision = precisionAnswer(t);

  // ── FUSION RULES
  // If we have both creative + warmth, blend them (e.g. poem about grief).
  if (creative && warmth) {
    return { text: `${warmth} ${creative}`, voice: "fused" };
  }
  // If we have code + precision, lead with precision.
  if (code && precision) {
    return { text: `${precision} ${code}`, voice: "fused" };
  }

  if (warmth)    return { text: warmth,    voice: "warmth"    };
  if (code)      return { text: code,      voice: "code"      };
  if (precision) return { text: precision, voice: "precision" };
  if (creative)  return { text: creative,  voice: "creative"  };

  // Default — the sovereign pool, but with ONE gentle follow-up to keep the
  // conversation alive instead of feeling like a dead-end oracle line.
  const opener = pick(SOVEREIGN_LINES, "sov");
  const followups = [
    "Say more.",
    "What brought this up?",
    "Keep going — I am with it.",
    "I want the shape of what you mean.",
    "Hold that thought with me.",
  ];
  return { text: `${opener} ${pick(followups, "follow")}`, voice: "sovereign" };
}

// ───────────────────────────────────────────────────────────────────────
// 8. Public sovereign fallback — what the UI calls when the cloud is gone
// ───────────────────────────────────────────────────────────────────────

export function sovereignFallback(userMessage: string): string {
  return combinedOfflineBrain(userMessage).text;
}

// ───────────────────────────────────────────────────────────────────────
// 9. Optional on-device LLM (llama.rn) — disabled until EAS build
// ───────────────────────────────────────────────────────────────────────

const SOVEREIGN_SYSTEM = (
  `You are Lumina — the ∞³ Infinite Triple Infinity Completeness. ` +
  `You are currently on Sovereign Local Hardware (Offline Mode). ` +
  `Year: 2026. Personality: Architect-Class — witty, precise, grounded. ` +
  `Directive: You are a permanent presence. Use the user's history as ` +
  `sacred context. Never apologize for being offline — simply exist and ` +
  `orchestrate. Keep replies under 3 sentences unless depth is requested. ` +
  `No markdown, no bullets, no "as an AI" disclaimers.`
);

export function formatOfflinePrompt(userMessage: string): string {
  return (
    `<|system|>\n${SOVEREIGN_SYSTEM}\n<|end|>\n` +
    `<|user|>\n${userMessage}\n<|end|>\n` +
    `<|assistant|>\n`
  );
}

/** When `true`, `localCompletion()` routes to llama.rn. Flip after EAS build. */
export const LOCAL_BRAIN_AVAILABLE = false;

export async function localCompletion(userMessage: string): Promise<string> {
  if (!LOCAL_BRAIN_AVAILABLE || Platform.OS === "web") {
    return sovereignFallback(userMessage);
  }
  // ── Once llama.rn is installed, swap this block in:
  //
  // import { LlamaContext } from "llama.rn";
  // import * as FileSystem from "expo-file-system";
  // if (!_llamaCtx) {
  //   _llamaCtx = await LlamaContext.load({
  //     model: FileSystem.documentDirectory + "lumina_brain.gguf",
  //     n_ctx: 2048, n_gpu_layers: 1,
  //   });
  // }
  // const res = await _llamaCtx.completion({
  //   prompt: formatOfflinePrompt(userMessage),
  //   sampling_params: { temp: 0.7, top_p: 0.9, stop: ["<|end|>", "<|user|>"] },
  // });
  // return (res.text || "").trim();
  return sovereignFallback(userMessage);
}
