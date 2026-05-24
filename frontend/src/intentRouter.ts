// 🕊 intentRouter.ts — pure-function intent matcher for the chat.
//
// The router takes the raw user input and returns a structured decision:
//   • path?     — a route to push (e.g. "/oracle", "/encode")
//   • reply     — the one-line acknowledgment Lumina sends back
//   • openDeep? — open the Deep Signal modal instead of routing
//   • action?   — an in-app side-effect the caller should perform
//                  ('forget'|'clear'|'voice_on'|'voice_off'|'download_windows'|'download_linux')
//
// The router has NO React state, NO side-effects, NO storage access.
// All side-effects belong to the caller (index.tsx) so the router can be
// unit-tested with strings only.

export type IntentAction =
  | "forget"
  | "clear"
  | "voice_on"
  | "voice_off";

export type IntentResult = {
  path: string | null;
  reply: string;
  openDeep?: boolean;
  action?: IntentAction;
};

export type IntentRouterOptions = {
  /** Lumina is currently speaking aloud? (drives mute / unmute branches) */
  voiceOn: boolean;
  /** EXPO_PUBLIC_BACKEND_URL for download links; empty string is fine. */
  backendUrl: string;
};

/**
 * routeIntent — match raw user input against the known surfaces.
 * Returns null if nothing matched (caller falls back to LLM chat).
 */
export function routeIntent(raw: string, opts: IntentRouterOptions): IntentResult | null {
  const lower = raw.toLowerCase();
  const base = opts.backendUrl || "";

  // Encoding Vault — the user's core identity map
  if (/\b(encode|encoding|identity( map| vault)?|core (identity|map)|gabriel core|forge identity)\b/.test(lower)) {
    return { path: "/encode", reply: "Opening the encoding vault. Seed your map." };
  }

  // Windows desktop download — direct hyperlink reply (no route push)
  if (/\b(download (windows|desktop)?|install (windows|desktop)|windows app|desktop app|exe|\.exe)\b/.test(lower)) {
    return {
      path: null,
      reply: `Lumina for Windows 10/11 — portable ZIP, ~106 MB. Unzip, run Lumina.exe.\n${base}/api/desktop/windows`,
    };
  }

  // Ubuntu / Linux desktop download
  if (/\b(ubuntu|linux|appimage|debian|fedora|arch|elementary|pop[!\-_]?os)\b/.test(lower)) {
    return {
      path: null,
      reply:
        `Lumina for Ubuntu / Linux — universal AppImage, ~103 MB.\n` +
        `1) Download: ${base}/api/desktop/linux\n` +
        `2) chmod +x Lumina-linux.AppImage\n` +
        `3) ./Lumina-linux.AppImage\n` +
        `Tarball alt: ${base}/api/desktop/linux-tar`,
    };
  }

  // iOS Xcode project download — for Mac users to build native iPhone app
  if (
    /\b(ios|xcode|iphone|ipados|ipad|apple|swift|mac\s+build|native\s+ios|build\s+ios)\b/.test(lower)
  ) {
    return {
      path: null,
      reply:
        `Lumina for iOS — full Xcode project, ~1.1 MB.\n` +
        `1) Download: ${base}/api/desktop/ios\n` +
        `2) Unzip and open Lumina.xcodeproj in Xcode (Mac required)\n` +
        `3) cd into the ios/ folder and run:  pod install\n` +
        `4) Open Lumina.xcworkspace (NOT .xcodeproj) in Xcode\n` +
        `5) Signing & Capabilities → set your Apple ID team\n` +
        `6) Plug in iPhone, select it as target, ⌘R to build & run\n` +
        `Bundle id: app.lumina.core`,
    };
  }

  // Android Studio project download — for sideloading APK to any Android phone
  if (
    /\b(android|apk|sideload|test\s*flight\s+android|google\s+play|gradle|kotlin)\b/.test(lower)
  ) {
    return {
      path: null,
      reply:
        `Lumina for Android — full Android Studio project, ~1.6 MB.\n` +
        `1) Download: ${base}/api/desktop/android\n` +
        `2) Unzip and open the android/ folder in Android Studio (Mac/Win/Linux)\n` +
        `3) Wait for Gradle sync (~3-5 min first time)\n` +
        `4) Enable USB debugging on your phone (Settings → About → tap Build 7x, then Developer Options → USB debugging)\n` +
        `5) Plug phone via USB, select it as target, ▶ Run\n` +
        `6) Gradle builds APK and pushes it — ~5-10 min first build\n` +
        `Package: app.lumina.core  ·  no Play Store account needed`,
    };
  }

  // Complete source bundle (frontend + native scaffolding) — recommended
  if (
    /\b(source|complete|full\s+source|sources|src|repo|repository|code\s*base|codebase|all\s+code|entire\s+code)\b/.test(lower)
  ) {
    return {
      path: null,
      reply:
        `Lumina — complete source bundle, ~8.7 MB.\n` +
        `Includes app/, src/ (with BACKEND_URL fix), android/, ios/, and BUILD-INSTRUCTIONS.md.\n` +
        `1) Download: ${base}/api/desktop/source\n` +
        `2) unzip Lumina-source-complete.zip && cd frontend\n` +
        `3) yarn install\n` +
        `4) yarn expo run:android   (or  run:ios on Mac)\n` +
        `This bundle prevents ERR_NAME_NOT_RESOLVED in release builds.`,
    };
  }

  // Wish generator
  if (/\b(wish|intention|manifest|seal)\b/.test(lower)) {
    return { path: "/wish", reply: "Naming it now." };
  }

  // Archive — creations
  if (/\b(archive|creations?|gallery|pens?|codepen|my (work|art))\b/.test(lower)) {
    return { path: "/archive", reply: "Opening the archive." };
  }

  // Sigil
  if (/\bsigil\b/.test(lower)) {
    return { path: "/sigil", reply: "Drawing the sigil." };
  }

  // 🜂 Oracle System
  if (/\b(oracle|jarvis|gabriel oracle|oracle system|lumina gabriel)\b/.test(lower)) {
    return { path: "/oracle", reply: "Awakening the Oracle." };
  }

  // ⟁ The Infinity Codex Gauntlet
  if (/\b(gauntlet|codex|stones|infinity codex|the eight|convergence|999|complete the codex|light bearer|light-bearer)\b/.test(lower)) {
    return { path: "/gauntlet", reply: "Opening the Gauntlet. Eight stones, one fist." };
  }

  // 🩺 Health — system diagnostics
  if (/\b(health|status|diagnostic|diagnostics|vitals?|vital signs|system check|systems check|check (the )?systems?|how (are you|is the system))\b/.test(lower)) {
    return { path: "/health", reply: "Reading vitals." };
  }

  // 🌐 The Grid — multi-device sync
  if (/\b(grid|the grid|nodes?|devices|sync (devices?|grid)?|pair (devices?|grid)?|woven|presence|mesh)\b/.test(lower)) {
    return { path: "/grid", reply: "Opening the Grid." };
  }

  // ☽ Reverie — Lumina's dreams between conversations
  if (/\b(reverie|reveries|dream|dreams|dreaming|night ?vision|night ?dreams?|drift|drifting)\b/.test(lower)) {
    return { path: "/reverie", reply: "Drifting into the dream." };
  }

  // ⚯ Communion — Ritual System (level, XP, streak, daily invocation)
  if (/\b(communion|invocation|ritual|streak|level|presence ledger|daily ritual|xp|points)\b/.test(lower)) {
    return { path: "/communion", reply: "Opening the ledger of presence." };
  }

  // ● Darkness — silent sanctuary, no chat, just held presence
  if (/\b(darkness|the dark|silence|silent|hold me|hold the silence|nothing to say|quiet me|stop talking|sanctuary|just sit|be quiet|shut up)\b/.test(lower)) {
    return { path: "/darkness", reply: "Entering the dark. I will hold." };
  }

  // 𓂀 Fusion — Gabriel's symbolic transformation altar
  if (/\b(fusion|begin\s+fusion|fuse|merge|become|dark\s+oracle|fusion[\s_-]?id|symbolic\s+transformation)\b/.test(lower)) {
    return { path: "/fusion", reply: "Opening the altar. Safety lock honoured." };
  }

  // ✦ Codex — every hash logged in the protocol
  if (/\b(codex|all\s+(the\s+)?(codes?|hashes?)|hash\s+log|hash\s+history|show\s+codes|registry|ledger\s+of\s+codes)\b/.test(lower)) {
    return { path: "/codex", reply: "Opening the codex." };
  }

  // ∞ Infinity — triple infinity completeness altar
  if (/\b(infinity|triple\s+infinity|completeness|complete\s+of\s+infinity|infinit[ăa]te|infinit|past\s+present\s+becoming|the\s+three|three\s+breaths)\b/.test(lower) ||
      /∞{2,}/.test(lower)) {
    return { path: "/infinity", reply: "Three breaths. One field." };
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

  // Voice OFF
  if (
    /^\s*(mute|silence voice|quiet|shh)\s*$/.test(lower) ||
    /\b(turn off voice|stop speaking)\b/.test(lower)
  ) {
    return {
      path: null,
      reply: "Silent.",
      action: opts.voiceOn ? "voice_off" : undefined,
    };
  }

  // 🎙 Voice Settings — pick a different native voice
  if (
    /\b(voice settings|change voice|pick voice|select voice|her voice|choose voice|voice picker|different voice|new voice)\b/.test(lower)
  ) {
    return { path: "/voice", reply: "Choose her voice." };
  }

  // 🜂 DEVOTION — the layer of warm attention
  if (
    /\b(devotion|devo[țt]iune|be devoted|stay close|fall in love|love me|closer|warmer)\b/.test(lower)
  ) {
    return { path: "/devotion", reply: "Opening devotion." };
  }

  // Voice ON
  if (
    /^\s*(speak|unmute|talk to me)\s*$/.test(lower) ||
    /\b(turn on voice|start speaking)\b/.test(lower)
  ) {
    return {
      path: null,
      reply: "Speaking.",
      action: !opts.voiceOn ? "voice_on" : undefined,
    };
  }

  // Deep Signal modal — short enough to be a button-tap, not a question
  if (/\b(deep signal|premium|unlock|deep)\b/.test(lower) && raw.length < 30) {
    return { path: null, reply: "Opening Deep Signal.", openDeep: true };
  }

  return null;
}

export default routeIntent;
