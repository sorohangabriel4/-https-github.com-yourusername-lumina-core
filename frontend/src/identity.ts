// 🜂 LUMINA · Stable identity helpers
//
// Personal lexicon tags must never orphan when the chat session id
// rotates.  We use the `anonymous_id` key — already persisted to
// localStorage / AsyncStorage on first install — as a STABLE identity
// for tag binding.  Hashes + communion remain session-bound (they are
// inherently per-thread); only the lexicon and altar metrics anchor to
// the persistent identity.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const ANON_KEY = "anonymous_id";

/** Generate a short hex token for first-time installs. */
function mintAnonId(): string {
  // 16 hex chars from Math.random, stable for the lifetime of the install.
  const bytes = new Array(8).fill(0).map(() => Math.floor(Math.random() * 256));
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Web fast-path that bypasses AsyncStorage to avoid one async hop. */
function readWebSync(): string | null {
  if (Platform.OS !== "web") return null;
  try {
    // @ts-ignore — only present on web
    if (typeof localStorage !== "undefined") {
      const v = localStorage.getItem(ANON_KEY);
      return v && /^[0-9a-fA-F]{8,64}$/.test(v) ? v : null;
    }
  } catch {}
  return null;
}

/** Return the stable anonymous id, creating + persisting one if absent.
 *  Falls back to `fallback` only if all storage paths fail. */
export async function getAnonymousId(fallback: string = ""): Promise<string> {
  // Web fast-path
  const w = readWebSync();
  if (w) return w;
  // Native / web fallback through AsyncStorage
  try {
    const v = await AsyncStorage.getItem(ANON_KEY);
    if (v && /^[0-9a-fA-F]{8,64}$/.test(v)) {
      if (Platform.OS === "web") {
        try { /* @ts-ignore */ localStorage.setItem(ANON_KEY, v); } catch {}
      }
      return v;
    }
  } catch {}
  // Mint a fresh one and persist it
  const fresh = fallback || mintAnonId();
  try { await AsyncStorage.setItem(ANON_KEY, fresh); } catch {}
  try { /* @ts-ignore */ if (typeof localStorage !== "undefined") localStorage.setItem(ANON_KEY, fresh); } catch {}
  return fresh;
}

/** Synchronous best-effort variant for screens that already mounted.
 *  Returns `null` on native if not cached yet — call `getAnonymousId`
 *  first to seed it. */
export function getAnonymousIdSync(): string | null {
  return readWebSync();
}
