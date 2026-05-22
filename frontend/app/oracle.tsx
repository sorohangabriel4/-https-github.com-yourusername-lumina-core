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
const ORACLE_URL = `${BACKEND_URL}/api/archive/pen/oracle_surface`;
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SKY = "#38bdf8";

export default function OracleScreen() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);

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
            src={ORACLE_URL}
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
            source={{ uri: ORACLE_URL }}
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
        {loading ? (
          <View style={styles.loaderOverlay} pointerEvents="none">
            <ActivityIndicator color={SKY} size="small" />
            <Text style={styles.loaderText}>oracle awakening</Text>
          </View>
        ) : null}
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
