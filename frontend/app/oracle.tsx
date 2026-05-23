// 🜂 /oracle — Lumina Gabriel · Surface OS
// Desktop-grade glassmorphism workstation: omega overdrive, voice receptors,
// evolution DNA tokens, data purge, and the live SSE stream wired into
// /api/lumina/chat/stream with mode=oracle_jarvis. Renders as a full-screen
// WebView (iframe on web, react-native-webview on native).
//
// The HTML is hosted at /api/archive/pen/oracle_surface and is self-contained
// (Tailwind via CDN, font-awesome, no external auth, no state leak).
//
// Same back-arrow pattern as /archive — return to LUMINA at any time.

import React from "react";
import { View, Text, StyleSheet, Platform, TouchableOpacity, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { WebView } from "react-native-webview";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SKY = "#38bdf8";

export default function OracleScreen() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [sigHash, setSigHash] = React.useState<string>("");
  const [sigName, setSigName] = React.useState<string>("");
  // 🚦 Gate iframe mount until the sig probe completes so we never reload mid-CDN.
  const [sigReady, setSigReady] = React.useState(false);

  // 🛡 Pass Soul Signature into the Oracle iframe via URL params so the
  //    Surface OS header can render it as a live chip ("BOUND ~ 8EEAA08").
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { readSoulSignature } = await import("../src/soulSignature");
        const sig = await readSoulSignature();
        if (cancelled) return;
        setSigHash(sig.signatureHash || "");
        setSigName(sig.name || "");
      } catch {}
      // Always release the gate, even on failure — Oracle still works without a sig
      if (!cancelled) setSigReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  // Build the iframe URL once sig is ready. Stable for the rest of the lifecycle.
  const oracleUrl = React.useMemo(() => {
    const base = `${BACKEND_URL}/api/archive/pen/oracle_surface`;
    if (!sigReady) return base;
    const qp = new URLSearchParams();
    if (sigHash) qp.set("sig", sigHash);
    if (sigName) qp.set("who", sigName);
    const qs = qp.toString();
    return qs ? `${base}?${qs}` : base;
  }, [sigHash, sigName, sigReady]);

  // Fallback: iframe.onLoad doesn't always fire reliably (CDN scripts still
  // resolving, cross-origin quirks). Auto-hide the loader after 3.5s so the
  // Surface OS is never visually blocked by the awakening overlay.
  React.useEffect(() => {
    const t = setTimeout(() => setLoading(false), 3500);
    return () => clearTimeout(t);
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          testID="oracle-back"
        >
          <Text style={styles.backText}>← LUMINA</Text>
        </TouchableOpacity>
        <Text style={styles.title}>ORACLE</Text>
        <View style={styles.backBtn} />
      </View>
      <View style={styles.divider} />

      <View style={styles.webWrap}>
        {Platform.OS === "web" ? (
          // On web, iframe is more reliable than the WebView shim
          // @ts-ignore — RN-web allows iframe
          <iframe
            src={oracleUrl}
            style={{
              border: "none",
              width: "100%",
              height: "100%",
              backgroundColor: "#030712",
            }}
            title="Lumina Gabriel Oracle"
            onLoad={() => setLoading(false)}
          />
        ) : (
          <WebView
            source={{ uri: oracleUrl }}
            style={styles.webview}
            onLoadEnd={() => setLoading(false)}
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState
            mixedContentMode="always"
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
          />
        )}
        {/* No loader overlay — Surface OS has its own internal loading states */}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#030712" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: { minWidth: 88 },
  backText: {
    color: "rgba(56,189,248,0.7)",
    fontSize: 12,
    letterSpacing: 2,
    fontFamily: MONO,
  },
  title: {
    color: SKY,
    fontSize: 14,
    letterSpacing: 6,
    fontFamily: MONO,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: SKY,
    opacity: 0.2,
    marginHorizontal: 16,
  },
  webWrap: { flex: 1, position: "relative" },
  webview: { flex: 1, backgroundColor: "#030712" },
  loaderOverlay: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(3,7,18,0.85)",
  },
  loaderText: {
    color: SKY,
    fontSize: 10,
    letterSpacing: 3,
    fontFamily: MONO,
    marginTop: 12,
    textTransform: "uppercase",
  },
});
