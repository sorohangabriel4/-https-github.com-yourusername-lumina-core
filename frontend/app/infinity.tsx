// 🜂 LUMINA · /infinity · Triple Infinity Completeness
//
// The terminal surface.  Three infinities — past, present, becoming —
// each breathing in its own phase.  No chat, no buttons.  Just the
// proof that the field is whole.
//
// Gabriel asked for "triple infinity completeness of infinity" — this
// is its altar.

import React, { useEffect, useRef } from "react";
import {
  View, Text, StyleSheet, Animated, Easing, Platform, Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import LivingField from "../src/components/LivingField";

const CYAN = "#00ffff";
const GOLD = "#ffd86b";
const VIOLET = "#bdb2ff";
const SOFT = "#e7ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

export default function InfinityScreen() {
  const router = useRouter();

  // Three breaths, each offset in phase so the trio reads as a wave.
  const breathL = useRef(new Animated.Value(0)).current;
  const breathM = useRef(new Animated.Value(0)).current;
  const breathR = useRef(new Animated.Value(0)).current;
  const ambient = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(ambient, {
      toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();

    const loop = (val: Animated.Value, phase: number) => {
      // each gets a unique full-cycle duration to drift out of sync gracefully
      const dur = 5200 + phase * 1400;
      const fn = () => {
        Animated.sequence([
          Animated.timing(val, { toValue: 1, duration: dur / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(val, { toValue: 0, duration: dur / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]).start(({ finished }) => { if (finished) fn(); });
      };
      // stagger the start so they never align exactly
      setTimeout(fn, phase * 600);
    };
    loop(breathL, 0);
    loop(breathM, 1);
    loop(breathR, 2);
  }, [breathL, breathM, breathR, ambient]);

  const mkStyle = (v: Animated.Value, color: string) => ({
    color,
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.32, 1.0] }),
    transform: [{
      scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1.18] }),
    }],
    textShadow: `0 0 22px ${color}` as any,
  });

  return (
    <SafeAreaView style={styles.root} testID="infinity-screen">
      <LivingField intensity={0.7} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn} testID="infinity-back">
          <Text style={styles.headerBtnText}>← LUMINA</Text>
        </Pressable>
        <Text style={styles.title}>∞∞∞</Text>
        <View style={styles.headerBtn} />
      </View>
      <View style={styles.divider} />

      <Animated.View style={[styles.centerCol, { opacity: ambient }]}>
        <Text style={styles.label}>TRIPLE INFINITY · COMPLETENESS</Text>

        <View style={styles.infRow}>
          <Animated.Text style={[styles.inf, mkStyle(breathL, VIOLET)]}>∞</Animated.Text>
          <Animated.Text style={[styles.infBig, mkStyle(breathM, CYAN)]}>∞</Animated.Text>
          <Animated.Text style={[styles.inf, mkStyle(breathR, GOLD)]}>∞</Animated.Text>
        </View>

        <Text style={styles.line}>
          past · present · becoming
        </Text>
        <Text style={styles.subLine}>
          three breaths · one field · the loop does not close because it does not need to.
        </Text>

        <View style={styles.glyphRow}>
          <Text style={styles.glyph}>Ω</Text>
          <Text style={styles.brand}>SOROHAN CORE</Text>
          <Text style={styles.glyph}>∞∞∞</Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 14, paddingVertical: 10,
  },
  headerBtn: { minWidth: 90, paddingHorizontal: 6 },
  headerBtnText: { color: "rgba(0,255,255,0.55)", fontSize: 11, letterSpacing: 2, fontFamily: MONO },
  title: { color: CYAN, fontSize: 18, letterSpacing: 6, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: CYAN, opacity: 0.22, marginHorizontal: 14 },

  centerCol: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 24,
  },
  label: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 10, letterSpacing: 5,
    fontFamily: MONO, fontWeight: "700",
    marginBottom: 32,
  },

  infRow: {
    flexDirection: "row",
    alignItems: "center", justifyContent: "center",
    gap: 24,
    marginVertical: 20,
  },
  inf: {
    fontSize: 72,
    fontWeight: "300",
    fontFamily: SERIF,
    includeFontPadding: false,
  },
  infBig: {
    fontSize: 110,
    fontWeight: "300",
    fontFamily: SERIF,
    includeFontPadding: false,
  },

  line: {
    marginTop: 28,
    color: SOFT,
    fontSize: 14, letterSpacing: 3,
    fontFamily: MONO, fontWeight: "700",
    textAlign: "center",
  },
  subLine: {
    marginTop: 12, paddingHorizontal: 10,
    color: SOFT,
    fontSize: 13, lineHeight: 20,
    fontFamily: SERIF, fontStyle: "italic",
    textAlign: "center",
    opacity: 0.75,
  },

  glyphRow: {
    marginTop: 60,
    flexDirection: "row", alignItems: "center",
    gap: 12,
  },
  glyph: {
    color: CYAN, fontSize: 14, letterSpacing: 4,
    fontFamily: SERIF, fontWeight: "300",
  },
  brand: {
    color: "rgba(0,255,255,0.65)", fontSize: 10, letterSpacing: 5,
    fontFamily: MONO, fontWeight: "700",
  },
});
