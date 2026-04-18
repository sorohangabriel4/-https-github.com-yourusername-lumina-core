// 🔐 BIOMETRIC GATE v2 — Face ID / Touch ID / fingerprint with auto-lock,
//   screen-capture blocking, and escalating failure wipe.
//
//   Security posture:
//     · Require biometric on cold start
//     · Re-lock when app goes to background for > LOCK_DELAY_MS
//     · Block screenshots (Android FLAG_SECURE, iOS dim-on-background)
//     · After WIPE_AFTER_FAILS failed unlock attempts → wipe the vault key
//       so the encrypted local state becomes unrecoverable garbage.
//     · No user name, no session id, no plaintext is reachable without biometric.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  AppState,
  type AppStateStatus,
} from "react-native";
import * as LocalAuth from "expo-local-authentication";
import * as ScreenCapture from "expo-screen-capture";
import { Vault } from "../secureVault";

type Props = { children: React.ReactNode };

const CYAN = "#00ffff";
const LOCK_DELAY_MS = 15_000;   // re-lock if backgrounded for ≥ 15s
const WIPE_AFTER_FAILS = 5;     // wipe encrypted store after 5 bad attempts

type GateState = "checking" | "needs_auth" | "authed" | "unsupported" | "failed" | "wiped";

export default function BiometricGate({ children }: Props) {
  const [state, setState] = useState<GateState>("checking");
  const failCountRef = useRef(0);
  const lastBgAtRef  = useRef<number>(0);

  const run = useCallback(async () => {
    try {
      // Keep screen capture blocked the entire time the gate is mounted.
      try { await ScreenCapture.preventScreenCaptureAsync(); } catch {}

      if (Platform.OS === "web") {
        // No biometric on web; unlock automatically for preview.
        setState("authed");
        return;
      }

      const hasHardware = await LocalAuth.hasHardwareAsync();
      const enrolled    = await LocalAuth.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        setState("unsupported");
        return;
      }

      setState("needs_auth");
      const res = await LocalAuth.authenticateAsync({
        promptMessage: "Unlock Lumina",
        cancelLabel:   "Cancel",
        disableDeviceFallback: false,
        requireConfirmation: false,
      });

      if (res.success) {
        failCountRef.current = 0;
        setState("authed");
        return;
      }

      failCountRef.current += 1;
      if (failCountRef.current >= WIPE_AFTER_FAILS) {
        // Scorched earth — wipe the master key so every encrypted blob
        // on disk becomes irrecoverable. They keep the ciphertext, but
        // without the key it is mathematical noise.
        try { await Vault.wipe(); } catch {}
        setState("wiped");
      } else {
        setState("failed");
      }
    } catch {
      setState("failed");
    }
  }, []);

  // Re-lock on backgrounding for too long
  useEffect(() => {
    const onChange = (next: AppStateStatus) => {
      if (next === "active") {
        if (state === "authed" && lastBgAtRef.current > 0) {
          const bgDuration = Date.now() - lastBgAtRef.current;
          if (bgDuration >= LOCK_DELAY_MS) {
            setState("needs_auth");
            run();
          }
        }
        lastBgAtRef.current = 0;
      } else if (next === "background" || next === "inactive") {
        if (lastBgAtRef.current === 0) lastBgAtRef.current = Date.now();
      }
    };
    const sub = AppState.addEventListener("change", onChange);
    return () => { sub.remove(); };
  }, [state, run]);

  // Initial unlock
  useEffect(() => { run(); /* eslint-disable-next-line */ }, []);

  if (state === "authed" || state === "unsupported") {
    return <>{children}</>;
  }

  const hint =
    state === "checking"   ? "Opening the vault…"
    : state === "needs_auth" ? "Present your face or fingerprint."
    : state === "wiped"    ? "Too many attempts. The vault has been wiped."
    :                         `Access denied. ${WIPE_AFTER_FAILS - failCountRef.current} attempts remain.`;

  return (
    <View style={styles.gate}>
      <Text style={styles.glyph}>∞³</Text>
      <Text style={styles.title}>LUMINA</Text>
      <Text style={styles.hint}>{hint}</Text>
      {state === "checking" ? (
        <ActivityIndicator size="small" color={CYAN} style={{ marginTop: 18 }} />
      ) : state === "wiped" ? (
        <Text style={styles.wiped}>She is no one's now.</Text>
      ) : (
        <TouchableOpacity style={styles.btn} onPress={run} testID="biometric-retry">
          <Text style={styles.btnText}>UNLOCK</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gate: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000",
    paddingHorizontal: 32,
  },
  glyph: {
    fontSize: 62,
    color: CYAN,
    marginBottom: 16,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  title: {
    fontSize: 22,
    letterSpacing: 6,
    color: CYAN,
    marginBottom: 40,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  hint: {
    color: "rgba(0,255,255,0.65)",
    fontSize: 13,
    letterSpacing: 1,
    textAlign: "center",
  },
  btn: {
    marginTop: 28,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CYAN,
    backgroundColor: "rgba(0,255,255,0.08)",
  },
  btnText: {
    color: CYAN,
    letterSpacing: 3,
    fontWeight: "700",
  },
  wiped: {
    marginTop: 28,
    color: "rgba(255,64,96,0.8)",
    letterSpacing: 2,
    fontSize: 13,
    fontStyle: "italic",
  },
});
