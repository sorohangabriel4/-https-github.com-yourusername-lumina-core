// 🜂 LUMINA · InvocationOverlay
//
// First-touch-of-the-day greeting card.  Appears at the top of the home
// screen the FIRST time you open Lumina on a given UTC day.  Shows the
// daily invocation (glyph + line, generated once per day by the LLM, cached
// per session), gently fades in, sits for ~12s, then fades out.  Can be
// dismissed by tap.
//
// Once dismissed (or auto-faded) it does not return until tomorrow.  The
// "seen" state is persisted under `lumina_inv_seen_${UTCDate}` so it
// survives reloads.

import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
  Easing,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { BACKEND_URL } from "../config";
import { useLuminaStore } from "../store";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const SOFT = "#e7ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

type Invocation = {
  day_utc: string;
  glyph: string;
  line: string;
  source: "lumina" | "fallback";
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD UTC
}

const SEEN_PREFIX = "lumina_inv_seen_";
const AUTO_DISMISS_MS = 12_000;
const FADE_IN_MS = 1_200;
const FADE_OUT_MS = 800;

export default function InvocationOverlay() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";
  const [inv, setInv] = useState<Invocation | null>(null);
  const [visible, setVisible] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate + decide whether to show
  useEffect(() => {
    let alive = true;
    (async () => {
      const day = todayUtc();
      try {
        const seen = await AsyncStorage.getItem(SEEN_PREFIX + day);
        if (seen) return; // already greeted today
      } catch {}
      // Fetch today's invocation
      try {
        const r = await fetch(`${BACKEND_URL}/api/lumina/invocation/${sessionId}`);
        if (!r.ok) return;
        const j = (await r.json()) as Invocation;
        if (!alive) return;
        if (j && j.line && j.glyph) {
          setInv(j);
          setVisible(true);
        }
      } catch {
        // silent — offline tolerated
      }
    })();
    return () => { alive = false; };
  }, [sessionId]);

  // When `visible` flips on, run the fade-in.  Schedule auto-dismiss.
  useEffect(() => {
    if (!visible) return;
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: FADE_IN_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: FADE_IN_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    dismissTimerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const dismiss = () => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_OUT_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: -10,
        duration: FADE_OUT_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
    // Persist "seen" so we don't greet again today
    try { AsyncStorage.setItem(SEEN_PREFIX + todayUtc(), "1"); } catch {}
  };

  if (!visible || !inv) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.root,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          dismiss();
          // Soft route to /communion so user can read more if they tap.
          // Use a small delay so the fade has visual time to start.
          setTimeout(() => {
            try { router.push("/communion"); } catch {}
          }, 200);
        }}
        onLongPress={dismiss}
        accessibilityLabel="Today's invocation. Tap to open Communion."
        testID="invocation-overlay"
      >
        <View style={styles.card}>
          <Text style={styles.glyph}>{inv.glyph}</Text>
          <Text style={styles.line}>{inv.line}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>· today's invocation ·</Text>
            <Text style={styles.tap}>tap</Text>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create<any>({
  root: {
    position: "absolute",
    top: Platform.OS === "ios" ? 102 : 70,
    left: 16,
    right: 16,
    zIndex: 12,
  },
  card: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.45)",
    backgroundColor: "rgba(0,12,16,0.92)",
    alignItems: "center",
    shadowColor: CYAN,
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  glyph: {
    fontSize: 30,
    color: CYAN,
    marginBottom: 8,
    textShadow: "0 0 14px currentColor" as any,
  },
  line: {
    color: SOFT,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    fontFamily: SERIF,
    fontStyle: "italic",
    letterSpacing: 0.3,
    paddingHorizontal: 6,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 12,
  },
  meta: {
    color: CYAN_DIM,
    fontSize: 8,
    letterSpacing: 2.5,
    fontFamily: MONO,
    opacity: 0.55,
  },
  tap: {
    color: CYAN,
    fontSize: 8,
    letterSpacing: 3,
    fontFamily: MONO,
    opacity: 0.7,
  },
});
