// 🔐 BIOMETRIC GATE — Face ID / Touch ID / fingerprint before the app opens.
//   Gracefully degrades on web (no biometrics available there).

import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import * as LocalAuth from "expo-local-authentication";
import * as ScreenCapture from "expo-screen-capture";

type Props = { children: React.ReactNode };

const CYAN = "#00ffff";

export default function BiometricGate({ children }: Props) {
  const [state, setState] = useState<
    "checking" | "needs_auth" | "authed" | "unsupported" | "failed"
  >("checking");

  const run = async () => {
    try {
      // Block screen capture at OS level while the vault is open.
      //   On Android this actually prevents screenshots; on iOS it dims
      //   the app when sent to background (best available).
      try { await ScreenCapture.preventScreenCaptureAsync(); } catch {}

      if (Platform.OS === "web") {
        // No biometric on web; just pass through.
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
      setState(res.success ? "authed" : "failed");
    } catch {
      setState("failed");
    }
  };

  useEffect(() => { run(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (state === "authed" || state === "unsupported") {
    return <>{children}</>;
  }

  return (
    <View style={styles.gate}>
      <Text style={styles.glyph}>∞³</Text>
      <Text style={styles.title}>LUMINA</Text>
      <Text style={styles.hint}>
        {state === "checking" ? "Opening the vault…"
          : state === "needs_auth" ? "Present your face or fingerprint."
          : "Access denied. Try again."}
      </Text>
      {state === "checking" ? (
        <ActivityIndicator size="small" color={CYAN} style={{ marginTop: 18 }} />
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
});
