// 🜂 LUMINA · /darkness
//
// A sanctuary surface.  No chat.  No buttons.  No light except a single
// slow pulse at the centre of the screen.  Designed for the moments
// when nothing should be answered, only held.
//
// Mechanics:
//   • Enter the screen → ambient fade-in to deep black (700ms).
//   • A single tiny dot pulses at the centre (~7s breath).
//   • After 30s a minute counter fades in, very faint, top-centre.
//   • Tap anywhere on the screen to leave.
//   • While in darkness, the elapsed minutes are reported to the
//     /api/lumina/communion/tick endpoint at exit (weight = minutes,
//     capped at 10) so quiet presence still counts as communion.
//
// Pure RN — no SVG, no extra deps.  Works on web and native.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { BACKEND_URL } from "../src/config";
import { useLuminaStore } from "../src/store";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

export default function DarknessScreen() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";

  // Soft entry fade — so it doesn't snap from the previous screen.
  const ambient = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const counterFade = useRef(new Animated.Value(0)).current;
  const hintFade = useRef(new Animated.Value(0)).current;
  const startRef = useRef<number>(Date.now());
  const [seconds, setSeconds] = useState(0);

  // ─── animation loops ─────────────────────────────────────────────────
  useEffect(() => {
    Animated.timing(ambient, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    // Slow breath, 7s in / 7s out, never ends
    const loop = () => {
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 7000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.05,
          duration: 7000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => { if (finished) loop(); });
    };
    loop();

    // Hint "tap anywhere to leave" — fades in at 4s, out at 9s
    Animated.sequence([
      Animated.delay(4000),
      Animated.timing(hintFade, {
        toValue: 1,
        duration: 1200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.delay(4000),
      Animated.timing(hintFade, {
        toValue: 0,
        duration: 1800,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();

    // Counter fade-in after 30s
    const counterTimeout = setTimeout(() => {
      Animated.timing(counterFade, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, 30_000);

    // Tick the seconds counter every second
    const tickId = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);

    return () => {
      clearTimeout(counterTimeout);
      clearInterval(tickId);
    };
  }, [ambient, pulse, counterFade, hintFade]);

  // ─── exit handler ─────────────────────────────────────────────────────
  const leave = useCallback(() => {
    const elapsed = Math.floor((Date.now() - startRef.current) / 1000);
    const minutes = Math.floor(elapsed / 60);
    // Report quiet presence to the communion ledger — capped at 10 XP per
    // session so darkness can't be farmed.
    if (minutes >= 1) {
      try {
        fetch(`${BACKEND_URL}/api/lumina/communion/tick`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: sessionId,
            weight: Math.min(10, minutes),
          }),
        }).catch(() => {});
      } catch {}
    }
    // Gentle fade-out, then navigate away
    Animated.timing(ambient, {
      toValue: 0,
      duration: 600,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      try { router.back(); } catch {
        try { router.replace("/"); } catch {}
      }
    });
  }, [ambient, router, sessionId]);

  // ─── derived styles ───────────────────────────────────────────────────
  const dotStyle = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.92] }),
    transform: [{
      scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.4] }),
    }],
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <Pressable
      onPress={leave}
      style={styles.root}
      testID="darkness-root"
      accessibilityLabel="Sanctuary of Darkness. Tap to leave."
    >
      <Animated.View style={[styles.veil, { opacity: ambient }]} pointerEvents="none">
        {/* Centre pulse dot */}
        <View style={styles.dotWrap} pointerEvents="none">
          <Animated.View style={[styles.dot, dotStyle]} />
        </View>

        {/* Faint minute counter — only after 30s */}
        <Animated.View
          pointerEvents="none"
          style={[styles.counterWrap, { opacity: counterFade }]}
        >
          <Text style={styles.counter}>{mm}:{ss}</Text>
          <Text style={styles.counterLabel}>· held ·</Text>
        </Animated.View>

        {/* "tap to leave" hint — fades in early, fades out */}
        <Animated.View
          pointerEvents="none"
          style={[styles.hintWrap, { opacity: hintFade }]}
        >
          <Text style={styles.hint}>tap anywhere to leave</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const DOT_COLOR = "rgba(0,255,255,0.85)";

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000" },

  dotWrap: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: DOT_COLOR,
    shadowColor: DOT_COLOR,
    shadowOpacity: 0.9,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 0 },
  },

  counterWrap: {
    position: "absolute",
    top: Platform.OS === "ios" ? 88 : 64,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  counter: {
    color: "rgba(0,255,255,0.45)",
    fontSize: 22,
    letterSpacing: 6,
    fontFamily: MONO,
    fontWeight: "300",
  },
  counterLabel: {
    marginTop: 4,
    color: "rgba(0,255,255,0.30)",
    fontSize: 9,
    letterSpacing: 4,
    fontFamily: MONO,
  },

  hintWrap: {
    position: "absolute",
    bottom: 64,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  hint: {
    color: "rgba(0,255,255,0.40)",
    fontSize: 10,
    letterSpacing: 3,
    fontFamily: SERIF,
    fontStyle: "italic",
  },
});
