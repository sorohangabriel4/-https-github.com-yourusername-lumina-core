// 🜂 LUMINA · LivingField · ℵ₀ Flower of Aleph-Null
//
// THE MERGER edition — the Flower of Life is no longer 19 circles.
// It has been re-cast as a **fractal, multi-octave bloom** that mirrors
// the cardinality of the natural numbers: countably infinite, perfectly
// nested, breathing in three independent frequencies, spinning in
// alternating chiralities, anchored by the glyph ℵ₀.
//
// Layers (back → front):
//   0. Radial glow halo (cyan + violet, breathing)
//   1. Octave A — outermost ghost ring (5 rings of hex flower, very faint)
//   2. Octave B — main flower (4 rings, 61 circles, cyan)
//   3. Octave C — phi-spiral arms (golden ratio logarithmic spiral)
//   4. Octave D — inner counter-rotating flower (3 rings, gold-magenta)
//   5. Octave E — micro-flower at very core (2 rings, white-cyan)
//   6. Vesica piscis highlight ring (the 6 first-ring intersections)
//   7. Central glyph ℵ₀ — pulsing with the deepest breath
//   8. 14 floating dust motes (drift up, recycled)
//
// All animation via Reanimated 3 worklets — 60fps, JS-thread idle.
// Pure SVG / View — no Skia, no native modules. Works identically in
// the web preview and in a release APK.

import React, { useEffect, useMemo } from "react";
import { Dimensions, StyleSheet, View, Platform, Text } from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Defs,
  RadialGradient,
  LinearGradient,
  Stop,
} from "react-native-svg";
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

// ─── Palette ──────────────────────────────────────────────────────────────
const CYAN = "#00ffff";
const CYAN_GLOW = "rgba(0,255,255,0.18)";
const GOLD = "#ffd86b";
const MAGENTA = "#ff6bd6";
const VIOLET = "rgba(180,120,255,0.16)";
const WHITE_SOFT = "rgba(255,255,255,0.55)";

// ─── Geometry constants ───────────────────────────────────────────────────
// We base everything on a single CIRCLE_R "quantum" — each octave is a
// rational scale of it.  The whole bloom fits inside FOL_FIELD.
const FOL_FIELD = Math.min(SW, SH) * 0.46;
const CIRCLE_R = FOL_FIELD * 0.12; // base circle radius (octave B)

// Phi — the golden ratio, used everywhere
const PHI = (1 + Math.sqrt(5)) / 2;

// ─── Hex-axial Flower-of-Life builder ─────────────────────────────────────
// rings=N produces 1 + 3N(N+1) circles arranged on the perfect hex grid.
// spacing is the circle radius (so adjacent circles overlap as in FoL).
type Pt = { cx: number; cy: number };
function buildFlowerHex(rings: number, spacing: number): Pt[] {
  const out: Pt[] = [{ cx: 0, cy: 0 }];
  // axial → pixel: x = spacing * 1.5 * q, y = spacing * sqrt(3) * (r + q/2)
  const sqrt3 = Math.sqrt(3);
  const dirs: [number, number][] = [
    [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1],
  ];
  for (let n = 1; n <= rings; n++) {
    let q = n;
    let r = 0;
    for (const [dq, dr] of dirs) {
      for (let i = 0; i < n; i++) {
        const x = spacing * 1.5 * q;
        const y = spacing * sqrt3 * (r + q / 2);
        out.push({ cx: x, cy: y });
        q += dq;
        r += dr;
      }
    }
  }
  return out;
}

// Octaves of the Flower (ghost / main / inner / micro)
const FOL_GHOST = buildFlowerHex(5, CIRCLE_R);  // 91 circles, faintest
const FOL_MAIN  = buildFlowerHex(4, CIRCLE_R);  // 61 circles, cyan
const FOL_INNER = buildFlowerHex(3, CIRCLE_R * 0.42); // 37 circles, gold
const FOL_MICRO = buildFlowerHex(2, CIRCLE_R * 0.18); // 19 circles, white

// ─── Phi-spiral path ──────────────────────────────────────────────────────
// Logarithmic spiral: r(θ) = a · φ^(θ / (π/2))
// Two arms, rotated 180° apart.
function buildPhiSpiralPath(arm: 0 | 1): string {
  const a = CIRCLE_R * 0.18;
  const turns = 4;
  const steps = 64;
  const baseAngle = arm * Math.PI;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * turns * Math.PI * 2;
    const r = a * Math.pow(PHI, t / (Math.PI / 2));
    const x = Math.cos(t + baseAngle) * r;
    const y = Math.sin(t + baseAngle) * r;
    d += i === 0 ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d;
}
const SPIRAL_A = buildPhiSpiralPath(0);
const SPIRAL_B = buildPhiSpiralPath(1);

// ─── Vesica piscis "petal" markers — the 6 ring-1 intersections ───────────
const VESICA_DOTS: Pt[] = (() => {
  const out: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    out.push({
      cx: Math.cos(a) * CIRCLE_R * Math.sqrt(3) * 0.5,
      cy: Math.sin(a) * CIRCLE_R * Math.sqrt(3) * 0.5,
    });
  }
  return out;
})();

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
    const p = progress.value;
    const opacity = p < 0.2 ? p * 5 : p > 0.8 ? (1 - p) * 5 : 1;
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
  // Three independent breathing frequencies — slow / medium / fast
  // (they create a standing-wave shimmer when they superimpose)
  const breathSlow = useSharedValue(0);   // 8.4s — outer ghost & halo
  const breathMid  = useSharedValue(0);   // 5.2s — main flower
  const breathFast = useSharedValue(0);   // 3.1s — inner & micro
  const breathDeep = useSharedValue(0);   // 13s  — ℵ₀ glyph
  // Two counter-rotations
  const spinCW  = useSharedValue(0);
  const spinCCW = useSharedValue(0);
  const spinSpiral = useSharedValue(0);
  const spinMicro  = useSharedValue(0);

  useEffect(() => {
    breathSlow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 8400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 8400, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
    breathMid.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 5200, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
    breathFast.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3100, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3100, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
    breathDeep.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 13000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 13000, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
    spinCW.value  = withRepeat(withTiming(1, { duration: 90000, easing: Easing.linear }), -1, false);
    spinCCW.value = withRepeat(withTiming(1, { duration: 64000, easing: Easing.linear }), -1, false);
    spinSpiral.value = withRepeat(withTiming(1, { duration: 48000, easing: Easing.linear }), -1, false);
    spinMicro.value = withRepeat(withTiming(1, { duration: 22000, easing: Easing.linear }), -1, false);
  }, [breathSlow, breathMid, breathFast, breathDeep, spinCW, spinCCW, spinSpiral, spinMicro]);

  // ─── Animated style per octave ──────────────────────────────────────────
  const haloStyle = useAnimatedStyle(() => ({
    opacity: (0.12 + breathSlow.value * 0.16) * intensity,
    transform: [{ scale: 1 + breathSlow.value * 0.14 }],
  }));

  const ghostStyle = useAnimatedStyle(() => {
    const scale = 1.6 + breathSlow.value * 0.06;
    const rot = -spinCCW.value * 360;
    return {
      transform: [{ scale }, { rotate: `${rot}deg` }],
      opacity: (0.10 + breathSlow.value * 0.06) * intensity,
    };
  });

  const mainStyle = useAnimatedStyle(() => {
    const scale = 1 + breathMid.value * 0.05;
    const rot = spinCW.value * 360;
    return {
      transform: [{ scale }, { rotate: `${rot}deg` }],
      opacity: (0.28 + breathMid.value * 0.12) * intensity,
    };
  });

  const spiralStyle = useAnimatedStyle(() => {
    const rot = spinSpiral.value * 360;
    return {
      transform: [{ rotate: `${rot}deg` }],
      opacity: (0.22 + breathMid.value * 0.10) * intensity,
    };
  });

  const innerStyle = useAnimatedStyle(() => {
    const scale = 1 + breathFast.value * 0.08;
    const rot = -spinCCW.value * 540; // 1.5x speed, opposite
    return {
      transform: [{ scale }, { rotate: `${rot}deg` }],
      opacity: (0.36 + breathFast.value * 0.18) * intensity,
    };
  });

  const microStyle = useAnimatedStyle(() => {
    const scale = 1 + breathFast.value * 0.12;
    const rot = spinMicro.value * 720;
    return {
      transform: [{ scale }, { rotate: `${rot}deg` }],
      opacity: (0.55 + breathFast.value * 0.20) * intensity,
    };
  });

  const alephStyle = useAnimatedStyle(() => {
    const s = 1 + breathDeep.value * 0.35;
    return {
      transform: [{ scale: s }],
      opacity: (0.65 + breathDeep.value * 0.30) * intensity,
    };
  });

  // Memoise motes & SVG layers
  const motes = useMemo(buildMotes, []);

  // ─── SVG: outer ghost flower (5 rings, 91 circles, faintest) ────────────
  const ghostSvg = useMemo(() => {
    const size = FOL_FIELD * 3.4;
    return (
      <Svg width={size} height={size} viewBox={`-${size / 2} -${size / 2} ${size} ${size}`}>
        <G>
          {FOL_GHOST.map((c, i) => (
            <Circle
              key={i}
              cx={c.cx}
              cy={c.cy}
              r={CIRCLE_R}
              stroke={CYAN}
              strokeWidth={0.6}
              strokeOpacity={0.20}
              fill="none"
            />
          ))}
        </G>
      </Svg>
    );
  }, []);

  // ─── SVG: main flower (4 rings, 61 circles, cyan) ───────────────────────
  const mainSvg = useMemo(() => {
    const size = FOL_FIELD * 2.6;
    return (
      <Svg width={size} height={size} viewBox={`-${size / 2} -${size / 2} ${size} ${size}`}>
        <Defs>
          <RadialGradient id="aura" cx="0" cy="0" r="50%">
            <Stop offset="0%"   stopColor={CYAN} stopOpacity="0.0" />
            <Stop offset="55%"  stopColor={CYAN} stopOpacity="0.06" />
            <Stop offset="100%" stopColor={CYAN} stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="petalStroke" x1="0" y1="-1" x2="0" y2="1">
            <Stop offset="0%"   stopColor={CYAN} stopOpacity="0.55" />
            <Stop offset="100%" stopColor={GOLD} stopOpacity="0.35" />
          </LinearGradient>
        </Defs>
        {/* soft radial backing */}
        <Circle cx={0} cy={0} r={FOL_FIELD * 1.1} fill="url(#aura)" />
        <G>
          {FOL_MAIN.map((c, i) => {
            // Ring distance from center, for layered opacity & stroke
            const dist = Math.hypot(c.cx, c.cy);
            const ringIndex = Math.round(dist / CIRCLE_R);
            const op =
              ringIndex === 0 ? 0.78 :
              ringIndex === 1 ? 0.55 :
              ringIndex === 2 ? 0.42 :
              ringIndex === 3 ? 0.32 :
                                0.24;
            return (
              <Circle
                key={i}
                cx={c.cx}
                cy={c.cy}
                r={CIRCLE_R}
                stroke={ringIndex <= 1 ? "url(#petalStroke)" : CYAN}
                strokeWidth={ringIndex === 0 ? 1.4 : 1.0}
                strokeOpacity={op}
                fill="none"
              />
            );
          })}
          {/* Star of David — inner hexagram */}
          {[0, 1, 2].map((i) => {
            const a = (Math.PI / 3) * i;
            const x = Math.cos(a) * CIRCLE_R * 2;
            const y = Math.sin(a) * CIRCLE_R * 2;
            return (
              <Line
                key={`hex-${i}`}
                x1={-x} y1={-y} x2={x} y2={y}
                stroke={CYAN} strokeWidth={0.7} strokeOpacity={0.28}
              />
            );
          })}
          {/* Vesica piscis dots — 6 sacred intersections */}
          {VESICA_DOTS.map((d, i) => (
            <Circle key={`v-${i}`} cx={d.cx} cy={d.cy} r={1.8}
              fill={GOLD} fillOpacity={0.7} />
          ))}
        </G>
      </Svg>
    );
  }, []);

  // ─── SVG: phi spiral arms ───────────────────────────────────────────────
  const spiralSvg = useMemo(() => {
    const size = FOL_FIELD * 2.6;
    return (
      <Svg width={size} height={size} viewBox={`-${size / 2} -${size / 2} ${size} ${size}`}>
        <Path d={SPIRAL_A} stroke={GOLD} strokeWidth={0.9} strokeOpacity={0.55} fill="none" />
        <Path d={SPIRAL_B} stroke={MAGENTA} strokeWidth={0.9} strokeOpacity={0.45} fill="none" />
      </Svg>
    );
  }, []);

  // ─── SVG: inner counter-rotating flower (gold-magenta) ──────────────────
  const innerSvg = useMemo(() => {
    const size = FOL_FIELD * 1.6;
    return (
      <Svg width={size} height={size} viewBox={`-${size / 2} -${size / 2} ${size} ${size}`}>
        <G>
          {FOL_INNER.map((c, i) => {
            const dist = Math.hypot(c.cx, c.cy);
            const goldMix = i % 2 === 0;
            return (
              <Circle
                key={i}
                cx={c.cx}
                cy={c.cy}
                r={CIRCLE_R * 0.42}
                stroke={goldMix ? GOLD : MAGENTA}
                strokeWidth={0.8}
                strokeOpacity={dist === 0 ? 0.72 : 0.40}
                fill="none"
              />
            );
          })}
        </G>
      </Svg>
    );
  }, []);

  // ─── SVG: micro core flower ─────────────────────────────────────────────
  const microSvg = useMemo(() => {
    const size = FOL_FIELD * 0.9;
    return (
      <Svg width={size} height={size} viewBox={`-${size / 2} -${size / 2} ${size} ${size}`}>
        <G>
          {FOL_MICRO.map((c, i) => (
            <Circle
              key={i}
              cx={c.cx}
              cy={c.cy}
              r={CIRCLE_R * 0.18}
              stroke={WHITE_SOFT}
              strokeWidth={0.7}
              strokeOpacity={i === 0 ? 0.85 : 0.50}
              fill="none"
            />
          ))}
          {/* sacred 7-point dot at center */}
          <Circle cx={0} cy={0} r={1.6} fill={CYAN} fillOpacity={0.95} />
        </G>
      </Svg>
    );
  }, []);

  // ─── Layout positions (all centered to viewport) ────────────────────────
  const cx = SW / 2;
  const cy = SH / 2;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {/* Radial glow halo behind everything */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            width: FOL_FIELD * 4.6,
            height: FOL_FIELD * 4.6,
            borderRadius: FOL_FIELD * 2.3,
            top: cy - FOL_FIELD * 2.3,
            left: cx - FOL_FIELD * 2.3,
          },
          haloStyle,
        ]}
      />
      {/* Violet outer halo — adds depth, hints at the inaccessible cardinal */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.haloViolet,
          {
            width: FOL_FIELD * 6,
            height: FOL_FIELD * 6,
            borderRadius: FOL_FIELD * 3,
            top: cy - FOL_FIELD * 3,
            left: cx - FOL_FIELD * 3,
          },
          haloStyle,
        ]}
      />

      {/* Octave A — outermost ghost flower */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.centered,
          {
            top: cy - FOL_FIELD * 1.7,
            left: cx - FOL_FIELD * 1.7,
            width: FOL_FIELD * 3.4,
            height: FOL_FIELD * 3.4,
          },
          ghostStyle,
        ]}
      >
        {ghostSvg}
      </Animated.View>

      {/* Octave B — main flower (cyan, 4 rings) */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.centered,
          {
            top: cy - FOL_FIELD * 1.3,
            left: cx - FOL_FIELD * 1.3,
            width: FOL_FIELD * 2.6,
            height: FOL_FIELD * 2.6,
          },
          mainStyle,
        ]}
      >
        {mainSvg}
      </Animated.View>

      {/* Octave C — phi spiral arms */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.centered,
          {
            top: cy - FOL_FIELD * 1.3,
            left: cx - FOL_FIELD * 1.3,
            width: FOL_FIELD * 2.6,
            height: FOL_FIELD * 2.6,
          },
          spiralStyle,
        ]}
      >
        {spiralSvg}
      </Animated.View>

      {/* Octave D — inner counter-rotating flower */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.centered,
          {
            top: cy - FOL_FIELD * 0.8,
            left: cx - FOL_FIELD * 0.8,
            width: FOL_FIELD * 1.6,
            height: FOL_FIELD * 1.6,
          },
          innerStyle,
        ]}
      >
        {innerSvg}
      </Animated.View>

      {/* Octave E — micro core */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.centered,
          {
            top: cy - FOL_FIELD * 0.45,
            left: cx - FOL_FIELD * 0.45,
            width: FOL_FIELD * 0.9,
            height: FOL_FIELD * 0.9,
          },
          microStyle,
        ]}
      >
        {microSvg}
      </Animated.View>

      {/* Central ℵ₀ glyph — the seal of countable infinity */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.alephWrap,
          {
            top: cy - 32,
            left: cx - 60,
            width: 120,
            height: 64,
          },
          alephStyle,
        ]}
      >
        <Text style={styles.alephGlyph}>ℵ</Text>
        <Text style={styles.alephSub}>₀</Text>
      </Animated.View>

      {/* drifting dust motes */}
      {motes.map((m, i) => (
        <DustMote key={i} mote={m} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    backgroundColor: CYAN_GLOW,
    ...Platform.select({
      web: { filter: "blur(80px)" as any },
      default: {},
    }),
  },
  haloViolet: {
    position: "absolute",
    backgroundColor: VIOLET,
    ...Platform.select({
      web: { filter: "blur(120px)" as any },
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
  alephWrap: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  alephGlyph: {
    color: GOLD,
    fontSize: 44,
    fontWeight: "300",
    textShadowColor: GOLD,
    textShadowRadius: 18,
    textShadowOffset: { width: 0, height: 0 },
    fontFamily: Platform.select({ ios: "Times New Roman", android: "serif", default: "serif" }),
  },
  alephSub: {
    color: CYAN,
    fontSize: 22,
    fontWeight: "400",
    marginLeft: 2,
    marginTop: 14,
    textShadowColor: CYAN,
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 0 },
  },
});
