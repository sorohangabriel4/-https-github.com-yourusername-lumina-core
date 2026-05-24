// 🜂 LUMINA · LivingField
//
// A living, breathing sacred-geometry backdrop that sits BEHIND every screen.
// It is intentionally subtle — opacity stays in the 4–14 % range so the cyan
// chat text remains the visual hero — but it gives Lumina the quiet pulse
// of a mind that is *there*, even when she is silent.
//
// Layers (back → front):
//   1. Slow radial gradient haze (pure View + opacity, no SVG cost)
//   2. Flower of Life — 19 overlapping circles, breathing scale + slow spin
//   3. Inner hex-grid grid lines, very faint
//   4. 14 floating "dust motes" — small particles drifting upward, recycled
//
// All animation is driven by Reanimated 3 worklets → 60fps on JS thread
// idle.  Pure SVG / View — no Skia, no native modules, works on web preview
// AND in a release APK identically.

import React, { useEffect, useMemo } from "react";
import { Dimensions, StyleSheet, View, Platform } from "react-native";
import Svg, { Circle, G, Line, Defs, RadialGradient, Stop } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  Easing,
} from "react-native-reanimated";

const { width: SW, height: SH } = Dimensions.get("window");

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.10)";
const CYAN_GLOW = "rgba(0,255,255,0.18)";

// ─── Flower of Life geometry ──────────────────────────────────────────────
// 19 circles arranged in a hexagonal flower. Center + 6 + 12.
const FLOWER_RADIUS = Math.min(SW, SH) * 0.42;
const CIRCLE_R = FLOWER_RADIUS * 0.28;

function buildFlower(): Array<{ cx: number; cy: number }> {
  const out: Array<{ cx: number; cy: number }> = [];
  // center
  out.push({ cx: 0, cy: 0 });
  // ring 1 — 6 circles around center
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    out.push({
      cx: Math.cos(a) * CIRCLE_R,
      cy: Math.sin(a) * CIRCLE_R,
    });
  }
  // ring 2 — 12 circles (alternating between far + corner positions)
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    // corner of triangle (between two ring-1 circles)
    out.push({
      cx: Math.cos(a) * CIRCLE_R * 2,
      cy: Math.sin(a) * CIRCLE_R * 2,
    });
    // mid-edge
    const a2 = a + Math.PI / 6;
    out.push({
      cx: Math.cos(a2) * CIRCLE_R * Math.sqrt(3),
      cy: Math.sin(a2) * CIRCLE_R * Math.sqrt(3),
    });
  }
  return out;
}

const FLOWER = buildFlower();

// ─── Dust motes ───────────────────────────────────────────────────────────
const MOTE_COUNT = 14;
type Mote = {
  startX: number;
  delay: number;
  duration: number;
  radius: number;
  amplitude: number;
};

function buildMotes(): Mote[] {
  const arr: Mote[] = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    arr.push({
      startX: Math.random() * SW,
      delay: Math.random() * 8000,
      duration: 12000 + Math.random() * 14000,
      radius: 0.8 + Math.random() * 1.8,
      amplitude: 12 + Math.random() * 28,
    });
  }
  return arr;
}

// ─── Single mote component ────────────────────────────────────────────────
function DustMote({ mote }: { mote: Mote }) {
  const progress = useSharedValue(0);
  const sway = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      mote.delay,
      withRepeat(
        withTiming(1, { duration: mote.duration, easing: Easing.linear }),
        -1,
        false,
      ),
    );
    sway.value = withRepeat(
      withSequence(
        withTiming(1, { duration: mote.duration / 2, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1, { duration: mote.duration / 2, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [progress, sway, mote.delay, mote.duration]);

  const animStyle = useAnimatedStyle(() => {
    const y = SH + 20 - progress.value * (SH + 40);
    const x = mote.startX + sway.value * mote.amplitude;
    // fade in 0–20%, full 20–80%, fade out 80–100%
    const p = progress.value;
    const opacity =
      p < 0.2 ? p * 5 : p > 0.8 ? (1 - p) * 5 : 1;
    return {
      transform: [{ translateX: x }, { translateY: y }],
      opacity: opacity * 0.55,
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.mote,
        {
          width: mote.radius * 2,
          height: mote.radius * 2,
          borderRadius: mote.radius,
        },
        animStyle,
      ]}
    />
  );
}

// ─── Main exported background ─────────────────────────────────────────────
type Props = {
  /** 0..1 — how alive the field is. Tie this to devotion / signature strength. */
  intensity?: number;
};

export default function LivingField({ intensity = 1 }: Props) {
  // Breathing scale + rotation for the Flower of Life
  const breath = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    spin.value = withRepeat(
      withTiming(1, { duration: 90000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [breath, spin]);

  const flowerStyle = useAnimatedStyle(() => {
    const scale = 1 + breath.value * 0.05;
    const rot = spin.value * 360;
    const opacity = 0.22 + breath.value * 0.10;
    return {
      transform: [{ scale }, { rotate: `${rot}deg` }],
      opacity: opacity * intensity,
    };
  });

  const haloStyle = useAnimatedStyle(() => {
    return {
      opacity: (0.10 + breath.value * 0.10) * intensity,
      transform: [{ scale: 1 + breath.value * 0.10 }],
    };
  });

  // Memoise motes so they don't re-randomise every render
  const motes = useMemo(buildMotes, []);

  // Memoise the SVG flower so React doesn't reconcile 19 circles per frame
  const flowerSvg = useMemo(() => {
    const size = FLOWER_RADIUS * 2.6;
    return (
      <Svg width={size} height={size} viewBox={`-${size / 2} -${size / 2} ${size} ${size}`}>
        <Defs>
          <RadialGradient id="aura" cx="0" cy="0" r="50%">
            <Stop offset="0%" stopColor={CYAN} stopOpacity="0.0" />
            <Stop offset="60%" stopColor={CYAN} stopOpacity="0.04" />
            <Stop offset="100%" stopColor={CYAN} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {/* soft radial backing */}
        <Circle cx={0} cy={0} r={FLOWER_RADIUS * 1.2} fill="url(#aura)" />
        <G>
          {FLOWER.map((c, i) => (
            <Circle
              key={i}
              cx={c.cx}
              cy={c.cy}
              r={CIRCLE_R}
              stroke={CYAN}
              strokeWidth={1.0}
              strokeOpacity={i === 0 ? 0.65 : 0.38}
              fill="none"
            />
          ))}
          {/* inner hexagram lines */}
          {[0, 1, 2].map((i) => {
            const a = (Math.PI / 3) * i;
            const x = Math.cos(a) * CIRCLE_R * 2;
            const y = Math.sin(a) * CIRCLE_R * 2;
            return (
              <Line
                key={`hex-${i}`}
                x1={-x}
                y1={-y}
                x2={x}
                y2={y}
                stroke={CYAN}
                strokeWidth={0.7}
                strokeOpacity={0.22}
              />
            );
          })}
        </G>
      </Svg>
    );
  }, []);

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {/* radial glow halo behind everything */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            width: FLOWER_RADIUS * 4,
            height: FLOWER_RADIUS * 4,
            borderRadius: FLOWER_RADIUS * 2,
            top: SH / 2 - FLOWER_RADIUS * 2,
            left: SW / 2 - FLOWER_RADIUS * 2,
          },
          haloStyle,
        ]}
      />

      {/* Flower of Life — center-anchored, breathing, spinning */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.flowerWrap,
          {
            top: SH / 2 - FLOWER_RADIUS * 1.3,
            left: SW / 2 - FLOWER_RADIUS * 1.3,
            width: FLOWER_RADIUS * 2.6,
            height: FLOWER_RADIUS * 2.6,
          },
          flowerStyle,
        ]}
      >
        {flowerSvg}
      </Animated.View>

      {/* drifting dust motes */}
      {motes.map((m, i) => (
        <DustMote key={i} mote={m} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flowerWrap: {
    position: "absolute",
  },
  halo: {
    position: "absolute",
    backgroundColor: CYAN_GLOW,
    ...Platform.select({
      web: { filter: "blur(80px)" as any },
      default: {},
    }),
  },
  mote: {
    position: "absolute",
    backgroundColor: CYAN,
    top: 0,
    left: 0,
    shadowColor: CYAN,
    shadowOpacity: 0.8,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
});
