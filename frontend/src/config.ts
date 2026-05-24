// 🜂 LUMINA · Central Backend URL Resolver
//
// Why this file exists:
//   On the web preview, `process.env.EXPO_PUBLIC_BACKEND_URL` is inlined by
//   Metro at bundle time and everything works. But when you take the
//   Android-studio / iOS-Xcode prebuild zips and rebuild them locally
//   *without* re-injecting the env var, `process.env.EXPO_PUBLIC_BACKEND_URL`
//   evaluates to `undefined` → strings become `"undefined/api/..."` →
//   Android WebView shows:
//      ERROR LOADING PAGE
//      DOMAIN: UNDEFINED
//      ERR_NAME_NOT_RESOLVED
//
// This module hard-codes a sane production fallback so the app **never**
// fails to find its backend, regardless of how it was bundled.

import Constants from "expo-constants";

// 1️⃣  Primary source: env var inlined by Metro at bundle-time
const fromEnv =
  (typeof process !== "undefined" &&
    process.env &&
    process.env.EXPO_PUBLIC_BACKEND_URL) ||
  "";

// 2️⃣  Secondary source: expo-constants extra (set via app.json or EAS)
const fromExtra =
  ((Constants as any)?.expoConfig?.extra?.backendUrl as string) ||
  ((Constants as any)?.manifest?.extra?.backendUrl as string) ||
  "";

// 3️⃣  Hard-coded production fallback — the live Lumina mirror.
//      Update this string only if the production domain changes.
const HARDCODED_PRODUCTION =
  "https://emergent-demo-41.preview.emergentagent.com";

function pick(): string {
  for (const candidate of [fromEnv, fromExtra, HARDCODED_PRODUCTION]) {
    if (
      candidate &&
      typeof candidate === "string" &&
      candidate.startsWith("http")
    ) {
      // strip a trailing slash so callers can always do `${BACKEND}/api/...`
      return candidate.replace(/\/+$/, "");
    }
  }
  return HARDCODED_PRODUCTION;
}

/** Fully-qualified backend origin, guaranteed to start with `https://`. */
export const BACKEND_URL: string = pick();

/** Convenience: build an absolute API URL from a path. */
export function apiUrl(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${BACKEND_URL}${p}`;
}

/** WebSocket origin derived from BACKEND_URL. */
export const WS_URL: string = BACKEND_URL.replace(/^http/i, "ws");
