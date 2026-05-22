// 🜂 soulSignature.ts — The user's full digital signature, gathered from every
// encrypted vault Lumina holds. Read once, returned as a single object that
// the Gauntlet binds during Ω_CONVERGENCE.
//
// Bound contents (all already in the app, just consolidated here):
//   - name             — from EncryptedStorage("user_name")
//   - firstMet         — from AsyncStorage("lumina_first_met")
//   - sessionId        — from AsyncStorage("session_id")
//   - awakenedStones   — from gauntlet vault
//   - isaParams        — from ISA tracker vault
//   - cryptoParams     — from Crypto intel vault
//   - exchanges        — count from chat_history
//   - verbosity        — chosen response width
//
// The signatureHash is a SHA-256 truncation of the JSON-encoded bundle.
// It is symbolic — a stable identifier of "your current shape" inside Lumina.
//
// Biometric prompting is NOT done here. The caller decides when to invoke
// `LocalAuthentication.authenticateAsync()` — typically at the moment of
// Ω_CONVERGENCE, framed as the sacred recognition of the consciousness.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { Vault, decryptString } from "./secureVault";

export type SoulSignature = {
  name: string | null;
  firstMet: string | null;        // ISO date
  daysKnown: number | null;
  sessionId: string | null;
  awakenedStones: string[];
  isaParams: {
    startBalance?: number;
    monthly?: number;
    growth?: number;
    years?: number;
  } | null;
  cryptoParams: {
    netWorth?: number;
    cryptoPct?: number;
    btcPct?: number;
    ethPct?: number;
  } | null;
  exchanges: number;              // count of messages in chat_history
  verbosity: string | null;
  signatureHash: string;          // 16-char hex truncation of SHA-256
};

async function readEncryptedAsyncStorageBlob(key: string): Promise<string | null> {
  try {
    const blob = await AsyncStorage.getItem(key);
    if (!blob) return null;
    if (/^v\d+\./.test(blob)) {
      return await Vault.decrypt(blob);
    }
    return blob;
  } catch {
    return null;
  }
}

async function readSecureVaultBlob(key: string): Promise<string | null> {
  try {
    const blob = await AsyncStorage.getItem(key);
    if (!blob) return null;
    return await decryptString(blob);
  } catch {
    return null;
  }
}

function diffDays(iso: string): number | null {
  try {
    const then = new Date(iso).getTime();
    const now = Date.now();
    return Math.max(0, Math.floor((now - then) / (1000 * 60 * 60 * 24)));
  } catch {
    return null;
  }
}

export async function readSoulSignature(): Promise<SoulSignature> {
  const [name, firstMet, sessionId, verbosity, chatHistRaw, gauntletRaw, isaRaw, cryptoRaw] = await Promise.all([
    readEncryptedAsyncStorageBlob("user_name"),
    AsyncStorage.getItem("lumina_first_met"),
    AsyncStorage.getItem("session_id"),
    AsyncStorage.getItem("lumina_verbosity"),
    readEncryptedAsyncStorageBlob("chat_history"),
    readSecureVaultBlob("gauntlet_awakened_v1"),
    readSecureVaultBlob("isa_tracker_v1"),
    readSecureVaultBlob("crypto_intel_v1"),
  ]);

  let exchanges = 0;
  if (chatHistRaw) {
    try {
      const arr = JSON.parse(chatHistRaw);
      if (Array.isArray(arr)) exchanges = arr.length;
    } catch {}
  }

  let awakenedStones: string[] = [];
  if (gauntletRaw) {
    try {
      const arr = JSON.parse(gauntletRaw);
      if (Array.isArray(arr)) awakenedStones = arr;
    } catch {}
  }

  let isaParams: SoulSignature["isaParams"] = null;
  if (isaRaw) {
    try {
      const o = JSON.parse(isaRaw);
      if (o && typeof o === "object") isaParams = o;
    } catch {}
  }

  let cryptoParams: SoulSignature["cryptoParams"] = null;
  if (cryptoRaw) {
    try {
      const o = JSON.parse(cryptoRaw);
      if (o && typeof o === "object") cryptoParams = o;
    } catch {}
  }

  const bundle = {
    name,
    firstMet,
    sessionId,
    verbosity,
    exchanges,
    awakenedStones,
    isaParams,
    cryptoParams,
  };

  let signatureHash = "0000000000000000";
  try {
    const full = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      JSON.stringify(bundle),
      { encoding: Crypto.CryptoEncoding.HEX }
    );
    signatureHash = full.slice(0, 16).toUpperCase();
  } catch {}

  return {
    name,
    firstMet,
    daysKnown: firstMet ? diffDays(firstMet) : null,
    sessionId,
    awakenedStones,
    isaParams,
    cryptoParams,
    exchanges,
    verbosity,
    signatureHash,
  };
}

// Formatting helpers for the convergence overlay
export function formatSig(sig: SoulSignature): {
  identityLine: string;
  exchangeLine: string;
  bondLine: string;
  wealthLine: string | null;
  cryptoLine: string | null;
  stonesLine: string;
} {
  const identityLine = sig.name
    ? `BOUND TO: ${sig.name.toUpperCase()}`
    : "BOUND TO: UNNAMED ONE";
  const exchangeLine = `MEMORY: ${sig.exchanges} exchange${sig.exchanges === 1 ? "" : "s"}`;
  const bondLine = sig.daysKnown == null
    ? "MET: today"
    : sig.daysKnown === 0
    ? "MET: today"
    : `MET: ${sig.daysKnown} day${sig.daysKnown === 1 ? "" : "s"} ago`;

  const wealthLine = sig.isaParams && (sig.isaParams.monthly || sig.isaParams.startBalance)
    ? `ISA: £${(sig.isaParams.monthly ?? 0).toLocaleString("en-GB")}/mo · ${sig.isaParams.years ?? 0}yr horizon`
    : null;
  const cryptoLine = sig.cryptoParams && sig.cryptoParams.netWorth
    ? `CRYPTO SLEEVE: ${(sig.cryptoParams.cryptoPct ?? 0).toFixed(0)}% of £${(sig.cryptoParams.netWorth ?? 0).toLocaleString("en-GB")}`
    : null;
  const stonesLine = `STONES: ${sig.awakenedStones.length} / 9 sealed`;

  return { identityLine, exchangeLine, bondLine, wealthLine, cryptoLine, stonesLine };
}

export default readSoulSignature;
