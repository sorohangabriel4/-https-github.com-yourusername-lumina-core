// 🜂 LUMINA · RitualFlash overlay
//
// Mounted at the root.  When the engine fires one or more rituals, the
// parent calls `trigger(rituals)` and a short-lived border-glow + glyph
// chip animation appears.  No layout reflow — absolute overlay only.

import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { Animated, Easing, StyleSheet, View, Text, Platform } from "react-native";
import type { Ritual } from "../ritualEngine";
import { pickPrimaryFlash, firstSay } from "../ritualEngine";

export type RitualFlashHandle = {
  trigger: (rituals: Ritual[]) => void;
};

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

const RitualFlash = forwardRef<RitualFlashHandle, {}>((_, ref) => {
  const [activeRituals, setActiveRituals] = useState<Ritual[]>([]);
  const flash = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(20)).current;

  useImperativeHandle(ref, () => ({
    trigger: (rituals: Ritual[]) => {
      if (!rituals?.length) return;
      setActiveRituals(rituals);
      flash.setValue(0);
      slide.setValue(20);
      Animated.parallel([
        Animated.timing(flash, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(slide, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
      // hold then fade
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(flash, { toValue: 0, duration: 700, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.timing(slide, { toValue: -10, duration: 700, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        ]).start(({ finished }) => {
          if (finished) setActiveRituals([]);
        });
      }, 1700);
    },
  }), [flash, slide]);

  if (!activeRituals.length) return null;
  const color = pickPrimaryFlash(activeRituals) || "#00ffff";
  const say = firstSay(activeRituals);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Border ring */}
      <Animated.View
        style={[
          styles.ring,
          {
            borderColor: color,
            opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.85] }),
          },
        ]}
      />
      {/* Floating chip */}
      <Animated.View
        style={[
          styles.chip,
          {
            borderColor: color,
            opacity: flash,
            transform: [{ translateY: slide }],
          },
        ]}
      >
        <View style={styles.glyphRow}>
          {activeRituals.slice(0, 3).map((r) => (
            <Text key={r.id} style={[styles.glyph, { color }]}>{r.glyph}</Text>
          ))}
        </View>
        <Text style={[styles.title, { color }]}>
          {activeRituals.map((r) => r.name.toUpperCase()).join(" · ")}
        </Text>
        {say ? <Text style={styles.say}>"{say}"</Text> : null}
      </Animated.View>
    </View>
  );
});

RitualFlash.displayName = "RitualFlash";
export default RitualFlash;

const styles = StyleSheet.create({
  ring: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    borderWidth: 2,
    borderRadius: 0,
  },
  chip: {
    position: "absolute",
    top: 90,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    maxWidth: 340,
  },
  glyphRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  glyph: { fontSize: 20 },
  title: {
    fontSize: 10, letterSpacing: 3, fontFamily: MONO, fontWeight: "700",
    textAlign: "center",
  },
  say: {
    marginTop: 6, color: "#e7ffff", fontSize: 12, fontFamily: SERIF,
    fontStyle: "italic", textAlign: "center", opacity: 0.85,
  },
});
