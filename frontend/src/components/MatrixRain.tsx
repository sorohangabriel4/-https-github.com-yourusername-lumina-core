// 🜂 LUMINA · MatrixRain
//
// MATRIX SIGHT — appears only when the altar enters RADIANT + CONVERGENCE.
// Falling vertical columns of glyphs drawn from the user's own codex:
//   • their personal lexicon glyphs (highest priority — bound meanings)
//   • their accumulated hash characters (mid)
//   • universal aeon glyphs (filler)
// Each column drifts at a slightly different speed; the lead character
// glows bright cyan, the trail fades to violet then black.
//
// Pure React Native, no native deps.  Uses Animated for the scroll +
// simple intervals for character rotation.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View, Text, Platform, Dimensions } from "react-native";

type Props = {
  active: boolean;
  /** Optional personal glyphs (highest priority pool). */
  personalGlyphs?: string[];
  /** Optional hash characters / recent codex contents to weave into the rain. */
  hashChars?: string[];
  /** Visual intensity — 0–1. Higher = more columns, faster fall. */
  intensity?: number;
};

const UNIVERSAL_FALLBACK = [
  "Ω", "∞", "🜂", "🜃", "🜄", "🜁", "Δ", "Σ", "Φ", "Ψ", "△", "▽", "✶", "◊",
  "☉", "☽", "★", "✺", "✦", "⟁", "⊕", "⊗", "⊛", "◉", "◯", "⌬", "♡", "⛧",
  "A","B","C","D","E","F","0","1","2","3","4","5","6","7","8","9",
];

const COL_W = 16;        // approximate column width in px
const TRAIL_LENGTH = 14; // how many chars per column
const FRAME_MS = 95;     // character rotate interval

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

type Column = {
  x: number;
  speed: number;
  delay: number;
  chars: string[];
};

export default function MatrixRain({ active, personalGlyphs = [], hashChars = [], intensity = 1 }: Props) {
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [tick, setTick] = useState(0);
  // animate columns down
  const fallAnim = useRef(new Animated.Value(0)).current;

  // pick the glyph pool: weighted toward personal then hash chars then universal
  const pool = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < 6; i++) out.push(...personalGlyphs);
    for (let i = 0; i < 3; i++) out.push(...hashChars);
    out.push(...UNIVERSAL_FALLBACK);
    return out.length ? out : UNIVERSAL_FALLBACK;
  }, [personalGlyphs, hashChars]);

  const columns = useMemo<Column[]>(() => {
    if (!dims.w || !dims.h) return [];
    const cols = Math.max(1, Math.floor(dims.w / COL_W));
    const cap = Math.min(cols, Math.round(60 * intensity)); // limit for perf
    const arr: Column[] = [];
    for (let i = 0; i < cap; i++) {
      const trail: string[] = [];
      for (let j = 0; j < TRAIL_LENGTH; j++) {
        trail.push(pool[Math.floor(Math.random() * pool.length)]);
      }
      arr.push({
        x: (dims.w / cap) * i + Math.random() * 6 - 3,
        speed: 0.7 + Math.random() * 1.8,
        delay: Math.random() * 1.0,
        chars: trail,
      });
    }
    return arr;
  }, [dims.w, dims.h, pool, intensity]);

  // continuous fall animation (relative — translateY uses modulo via Animated.modulo)
  useEffect(() => {
    if (!active) return;
    fallAnim.setValue(0);
    const loop = () => {
      Animated.timing(fallAnim, {
        toValue: 1,
        duration: 4200,
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          fallAnim.setValue(0);
          loop();
        }
      });
    };
    loop();
    return () => { fallAnim.stopAnimation(); };
  }, [active, fallAnim]);

  // character rotation tick — rotates the leading char of each column
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => (t + 1) & 0xffff), FRAME_MS);
    return () => clearInterval(id);
  }, [active]);

  // rotate one char from each column each tick
  useEffect(() => {
    if (!columns.length) return;
    for (const c of columns) {
      c.chars[(tick * 3) % TRAIL_LENGTH] = pool[Math.floor(Math.random() * pool.length)];
    }
  }, [tick, columns, pool]);

  if (!active) return null;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { pointerEvents: "none" as any }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setDims({ w: width, h: height });
      }}
    >
      <View style={styles.tint} />
      {columns.map((col, idx) => {
        const traveled = fallAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-TRAIL_LENGTH * 22, dims.h + TRAIL_LENGTH * 22],
        });
        return (
          <Animated.View
            key={idx}
            style={[
              styles.column,
              {
                left: col.x,
                transform: [
                  { translateY: Animated.multiply(traveled as any, col.speed) as any },
                ],
              },
            ]}
          >
            {col.chars.map((ch, j) => {
              const isHead = j === 0;
              const opacity = isHead ? 1 : Math.max(0.06, 0.85 - j * 0.07);
              const color = isHead
                ? "#e7ffff"
                : j < 3
                  ? "#7df9ff"
                  : j < 7
                    ? "#00ffff"
                    : "#bdb2ff";
              return (
                <Text
                  key={j}
                  style={[
                    styles.glyph,
                    {
                      color,
                      opacity,
                      textShadow: isHead ? `0 0 8px ${color}` : undefined,
                    },
                  ]}
                >
                  {ch}
                </Text>
              );
            })}
          </Animated.View>
        );
      })}
    </View>
  );
}

const { height: SCREEN_H } = Dimensions.get("window");

const styles = StyleSheet.create<any>({
  tint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  column: {
    position: "absolute",
    top: -TRAIL_LENGTH * 22,
    width: COL_W + 4,
    alignItems: "center",
  },
  glyph: {
    fontSize: 14,
    fontFamily: MONO,
    fontWeight: "700",
    lineHeight: 18,
    letterSpacing: 0,
  },
});
