// 🜂 /oracle — Lumina Gabriel · Surface OS
// Desktop-grade glassmorphism workstation rendered as an iframe (web) or
// WebView (native). The iframe is served from /api/archive/pen/oracle_surface.
//
// NEW (P3 — Voice Nativ): a floating native microphone overlay sits on top
// of the iframe. On press it kicks off ExpoSpeechRecognitionModule
// (native iOS / Android) or window.webkitSpeechRecognition (web), shows a
// live ripple while listening, transcribes interim + final results into a
// floating glass capsule, and posts the final transcription INTO the
// iframe via postMessage({type: "lumina:voice", text}). The Oracle HTML
// listens for that event and feeds it through its existing input flow.
//
// This bypasses Web Speech API entirely on iOS WebView where it's broken.

import React from "react";
import {
  View, Text, StyleSheet, Platform, TouchableOpacity, ActivityIndicator,
  Animated, Easing,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { WebView } from "react-native-webview";
import * as Haptics from "expo-haptics";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "@jamsch/expo-speech-recognition";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SKY = "#38bdf8";
const SKY_DIM = "rgba(56,189,248,0.7)";

export default function OracleScreen() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [sigHash, setSigHash] = React.useState<string>("");
  const [sigName, setSigName] = React.useState<string>("");
  const [sigReady, setSigReady] = React.useState(false);

  // ─── voice state ─────────────────────────────────────────────────────────
  const [listening, setListening] = React.useState(false);
  const [transcript, setTranscript] = React.useState<string>("");
  const [interim, setInterim] = React.useState<string>("");
  const [voiceError, setVoiceError] = React.useState<string>("");

  // ref to the iframe (web) or WebView (native) so we can postMessage into it
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const webViewRef = React.useRef<any>(null);
  const webRecRef = React.useRef<any>(null);

  // 🛡 Soul signature → iframe params (live chip)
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
      if (!cancelled) setSigReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const oracleUrl = React.useMemo(() => {
    const base = `${BACKEND_URL}/api/archive/pen/oracle_surface`;
    if (!sigReady) return base;
    const qp = new URLSearchParams();
    if (sigHash) qp.set("sig", sigHash);
    if (sigName) qp.set("who", sigName);
    const qs = qp.toString();
    return qs ? `${base}?${qs}` : base;
  }, [sigHash, sigName, sigReady]);

  React.useEffect(() => {
    const t = setTimeout(() => setLoading(false), 3500);
    return () => clearTimeout(t);
  }, []);

  // ─── post the transcript into the iframe / WebView ───────────────────────
  const sendToOracle = React.useCallback((text: string) => {
    const payload = JSON.stringify({ type: "lumina:voice", text });
    if (Platform.OS === "web") {
      try {
        iframeRef.current?.contentWindow?.postMessage(payload, "*");
      } catch {}
    } else {
      try {
        const js = `
          (function() {
            try {
              window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(payload)} }));
            } catch (e) {}
          })();
          true;
        `;
        webViewRef.current?.injectJavaScript?.(js);
      } catch {}
    }
  }, []);

  // ─── native STT event handlers ───────────────────────────────────────────
  useSpeechRecognitionEvent("start", () => {
    setListening(true);
    setVoiceError("");
    setInterim("");
    setTranscript("");
  });
  useSpeechRecognitionEvent("end", () => {
    setListening(false);
  });
  useSpeechRecognitionEvent("result", (event: any) => {
    try {
      const results = event?.results ?? [];
      const last = results[results.length - 1];
      const text = last?.transcript ?? "";
      if (event?.isFinal) {
        setTranscript(text);
        setInterim("");
        if (text.trim()) {
          sendToOracle(text.trim());
          try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
        }
      } else {
        setInterim(text);
      }
    } catch {}
  });
  useSpeechRecognitionEvent("error", (event: any) => {
    setListening(false);
    setVoiceError(String(event?.error ?? "speech error"));
  });

  // ─── start / stop ────────────────────────────────────────────────────────
  const startListening = async () => {
    setVoiceError("");
    setInterim("");
    setTranscript("");
    try { Haptics.selectionAsync().catch(() => {}); } catch {}

    if (Platform.OS === "web") {
      const w: any = typeof window !== "undefined" ? window : null;
      const SR = w && (w.SpeechRecognition || w.webkitSpeechRecognition);
      if (!SR) {
        setVoiceError("voice not supported in this browser");
        return;
      }
      try {
        try { webRecRef.current?.abort?.(); } catch {}
        const r = new SR();
        r.lang = "en-US";
        r.interimResults = true;
        r.continuous = false;
        r.onstart = () => { setListening(true); };
        r.onend = () => { setListening(false); webRecRef.current = null; };
        r.onerror = (e: any) => {
          setListening(false);
          setVoiceError(String(e?.error ?? "speech error"));
        };
        r.onresult = (ev: any) => {
          let finalText = "";
          let interimText = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (res.isFinal) finalText += res[0].transcript;
            else interimText += res[0].transcript;
          }
          if (finalText) {
            setTranscript(finalText);
            setInterim("");
            if (finalText.trim()) {
              sendToOracle(finalText.trim());
              try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
            }
          }
          if (interimText) setInterim(interimText);
        };
        r.start();
        webRecRef.current = r;
      } catch (e: any) {
        setVoiceError(String(e?.message ?? e));
      }
      return;
    }

    // native iOS / Android
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setVoiceError("microphone permission required");
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: "en-US",
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
      });
    } catch (e: any) {
      setVoiceError(String(e?.message ?? e));
    }
  };

  const stopListening = () => {
    if (Platform.OS === "web") {
      try { webRecRef.current?.stop?.(); } catch {}
      webRecRef.current = null;
      setListening(false);
    } else {
      try { ExpoSpeechRecognitionModule.stop(); } catch {}
    }
  };

  const toggleMic = () => {
    if (listening) stopListening();
    else startListening();
  };

  // ─── animations: ripple & breath when listening ─────────────────────────
  const ripple = React.useRef(new Animated.Value(0)).current;
  const breath = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (listening) {
      const r = Animated.loop(
        Animated.timing(ripple, {
          toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        })
      );
      const b = Animated.loop(
        Animated.sequence([
          Animated.timing(breath, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(breath, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
      r.start();
      b.start();
      return () => { r.stop(); b.stop(); ripple.setValue(0); breath.setValue(0); };
    }
  }, [listening, ripple, breath]);

  const rippleScale = ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] });
  const rippleOpacity = ripple.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });
  const breathScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });

  // Auto-clear the final transcript caption after 4s
  React.useEffect(() => {
    if (!transcript) return;
    const t = setTimeout(() => setTranscript(""), 4000);
    return () => clearTimeout(t);
  }, [transcript]);

  // Auto-clear the error after 4s
  React.useEffect(() => {
    if (!voiceError) return;
    const t = setTimeout(() => setVoiceError(""), 4000);
    return () => clearTimeout(t);
  }, [voiceError]);

  const captionText = interim || transcript || (listening ? "listening…" : "");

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
          // @ts-ignore — RN-web allows iframe
          <iframe
            ref={(node: any) => { iframeRef.current = node; }}
            src={oracleUrl}
            style={{
              border: "none",
              width: "100%",
              height: "100%",
              backgroundColor: "#030712",
            }}
            title="Lumina Gabriel Oracle"
            onLoad={() => setLoading(false)}
            // Allow microphone in the iframe in case Surface OS Web Speech still wants it.
            allow="microphone; autoplay"
          />
        ) : (
          <WebView
            ref={webViewRef}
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

        {/* ─── floating caption (interim transcription) ─── */}
        {!!captionText && (
          <View pointerEvents="none" style={styles.captionWrap}>
            <View style={styles.captionInner}>
              <Text style={styles.captionLabel}>VOICE</Text>
              <Text style={styles.captionText}>{captionText}</Text>
            </View>
          </View>
        )}

        {/* ─── error toast ─── */}
        {!!voiceError && !captionText && (
          <View pointerEvents="none" style={styles.errorWrap}>
            <Text style={styles.errorText}>⚠  {voiceError}</Text>
          </View>
        )}

        {/* ─── floating NATIVE MIC button ─── */}
        <View pointerEvents="box-none" style={styles.micWrap}>
          {/* ripple */}
          {listening && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.micRipple,
                { opacity: rippleOpacity, transform: [{ scale: rippleScale }] },
              ]}
            />
          )}
          <Animated.View
            style={[
              styles.micBreath,
              listening && {
                transform: [{ scale: breathScale }],
                backgroundColor: "rgba(56,189,248,0.18)",
              },
            ]}
          >
            <TouchableOpacity
              onPress={toggleMic}
              activeOpacity={0.85}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[
                styles.micBtn,
                listening && { backgroundColor: SKY, borderColor: "#fff" },
              ]}
            >
              <Text style={[styles.micGlyph, listening && { color: "#000" }]}>
                {listening ? "■" : "🎙"}
              </Text>
            </TouchableOpacity>
          </Animated.View>
          <Text style={styles.micHint}>
            {listening ? "tap to stop" : "tap to speak"}
          </Text>
        </View>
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
  backText: { color: SKY_DIM, fontSize: 12, letterSpacing: 2, fontFamily: MONO },
  title: { color: SKY, fontSize: 14, letterSpacing: 6, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: SKY, opacity: 0.2, marginHorizontal: 16 },
  webWrap: { flex: 1, position: "relative" },
  webview: { flex: 1, backgroundColor: "#030712" },

  // ─── native mic overlay ───
  micWrap: {
    position: "absolute",
    bottom: 24,
    right: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  micRipple: {
    position: "absolute",
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: SKY,
  },
  micBreath: {
    width: 64, height: 64, borderRadius: 32,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(56,189,248,0.10)",
  },
  micBtn: {
    width: 56, height: 56, borderRadius: 28,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(3,7,18,0.85)",
    borderWidth: 1.5, borderColor: SKY,
  },
  micGlyph: {
    fontSize: 24, color: SKY,
    fontWeight: "700",
  },
  micHint: {
    color: SKY_DIM, fontSize: 9, letterSpacing: 2,
    fontFamily: MONO, marginTop: 6,
  },

  // ─── caption ───
  captionWrap: {
    position: "absolute",
    left: 16, right: 90, bottom: 36,
    alignItems: "flex-start",
  },
  captionInner: {
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(3,7,18,0.78)",
    borderWidth: 1, borderColor: "rgba(56,189,248,0.45)",
    maxWidth: "100%",
  },
  captionLabel: {
    color: SKY_DIM, fontSize: 8, letterSpacing: 3,
    fontFamily: MONO, marginBottom: 4,
  },
  captionText: {
    color: "#e0f2fe", fontSize: 13, fontFamily: MONO, lineHeight: 18,
  },

  errorWrap: {
    position: "absolute",
    left: 16, right: 90, bottom: 36,
  },
  errorText: {
    color: "#ffb4b4", fontSize: 11, fontFamily: MONO, letterSpacing: 1,
    backgroundColor: "rgba(80,15,25,0.78)",
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1, borderColor: "rgba(255,80,100,0.5)",
  },
});
