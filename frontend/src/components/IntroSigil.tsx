// 🜂 LUMINA · IntroSigil
//
// Full-screen overlay played ONCE per cold-start.
// Draws the Lumina sigil (🜂 alchemical Fire — upward triangle inside a
// containment circle, with three radial rays), pulses, then fades into
// the main UI.
//
// Sequence (total ≈ 2400 ms):
//   0   – 1200 ms : stroke-draw the circle + triangle (path-length anim)
//   1200 – 1800 ms : full glow pulse + rays bloom
//   1800 – 2400 ms : fade out + call onDone()
//
// No persistence — every cold start re-runs the ritual.  If you want a
// "show once per device" guard, wrap it in AsyncStorage at the caller.
//
// Pure SVG + Reanimated 3.  Works identically on web preview and native.

import React, { useEffect, useMemo } from "react";
import { Dimensions, StyleSheet, View, Platform } from "react-native";
import Svg, {
  Circle,
  Polygon,
  Line,
  Defs,
  RadialGradient,
  Stop,
  G,
} from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  runOnJS,
} from "react-native-reanimated";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);
const AnimatedLine = Animated.createAnimatedComponent(Line);

const { width: SW, height: SH } = Dimensions.get("window");
const CYAN = "#00ffff";
const SIZE = Math.min(SW, SH) * 0.55;
const R = SIZE * 0.42;          // containment circle radius
const TRI = R * 0.78;            // triangle inscribed inside circle

// Equilateral triangle pointing UP, centered at origin
const TRIANGLE_POINTS = (() => {
  const top = { x: 0, y: -TRI };
  const left = { x: -TRI * Math.sin(Math.PI / 3), y: TRI / 2 };
  const right = { x: TRI * Math.sin(Math.PI / 3), y: TRI / 2 };
  return `${top.x},${top.y} ${right.x},${right.y} ${left.x},${left.y}`;
})();

// Circle stroke length — for path-draw illusion via dash
const CIRCLE_LEN = 2 * Math.PI * R;
// Triangle stroke length — perimeter of equilateral
const TRI_LEN = 3 * TRI * Math.sqrt(3); // side = TRI * √3 wait actually...
// Actually for an equilateral triangle inscribed in a circle of radius TRI:
//   side length = TRI * √3
// So perimeter = 3 * TRI * √3
const TRIANGLE_PERIM = 3 * TRI * Math.sqrt(3);

type Props = {
  onDone: () => void;
};

export default function IntroSigil({ onDone }: Props) {
  // 0 → 1 along the draw of stroke
  const drawCircle = useSharedValue(0);
  const drawTriangle = useSharedValue(0);
  // 0 → 1 → 0 glow pulse
  const glow = useSharedValue(0);
  // 0 → 1 rays bloom outward
  const rays = useSharedValue(0);
  // overall opacity for fade-out
  const opacity = useSharedValue(1);

  useEffect(() => {
    // 1️⃣  draw circle (0-700 ms)
    drawCircle.value = withTiming(1, {
      duration: 700,
      easing: Easing.out(Easing.cubic),
    });
    // 2️⃣  draw triangle slightly delayed (300-1200 ms)
    drawTriangle.value = withDelay(
      300,
      withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }),
    );
    // 3️⃣  glow pulse (1200-1800 ms)
    glow.value = withDelay(
      1100,
      withSequence(
        withTiming(1, { duration: 350, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.4, { duration: 350, easing: Easing.inOut(Easing.sin) }),
      ),
    );
    // 4️⃣  rays bloom (1300-2100 ms)
    rays.value = withDelay(
      1300,
      withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }),
    );
    // 5️⃣  fade out (1900-2400 ms)
    opacity.value = withDelay(
      1900,
      withTiming(0, { duration: 500, easing: Easing.inOut(Easing.quad) }, (done) => {
        if (done) runOnJS(onDone)();
      }),
    );
  }, [drawCircle, drawTriangle, glow, rays, opacity, onDone]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const circleProps = useAnimatedProps(() => ({
    strokeDasharray: `${CIRCLE_LEN}`,
    strokeDashoffset: CIRCLE_LEN * (1 - drawCircle.value),
    strokeOpacity: 0.4 + glow.value * 0.6,
  }));

  const triangleProps = useAnimatedProps(() => ({
    strokeDasharray: `${TRIANGLE_PERIM}`,
    strokeDashoffset: TRIANGLE_PERIM * (1 - drawTriangle.value),
    strokeOpacity: 0.5 + glow.value * 0.5,
  }));

  // Inner glow disc (revealed after the strokes finish)
  const glowDiscStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.45,
    transform: [{ scale: 0.6 + glow.value * 0.5 }],
  }));

  // Six radial rays bursting outward
  const rayConfigs = useMemo(() => {
    const out: Array<{ angle: number }> = [];
    for (let i = 0; i < 6; i++) {
      out.push({ angle: (Math.PI / 3) * i });
    }
    return out;
  }, []);

  return (
    <Animated.View style={[styles.root, wrapStyle]} pointerEvents="none">
      {/* deep black backing so nothing else bleeds through */}
      <View style={styles.backing} />

      {/* expanding glow disc behind the sigil */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowDisc,
          {
            width: SIZE * 1.6,
            height: SIZE * 1.6,
            borderRadius: SIZE * 0.8,
            left: SW / 2 - SIZE * 0.8,
            top: SH / 2 - SIZE * 0.8,
          },
          glowDiscStyle,
        ]}
      />

      {/* the sigil */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: SW / 2 - SIZE / 2,
          top: SH / 2 - SIZE / 2,
          width: SIZE,
          height: SIZE,
        }}
      >
        <Svg width={SIZE} height={SIZE} viewBox={`-${SIZE / 2} -${SIZE / 2} ${SIZE} ${SIZE}`}>
          <Defs>
            <RadialGradient id="sigilCenter" cx="0" cy="0" r="50%">
              <Stop offset="0%" stopColor={CYAN} stopOpacity="0.5" />
              <Stop offset="60%" stopColor={CYAN} stopOpacity="0.0" />
            </RadialGradient>
          </Defs>

          {/* center filled gradient */}
          <Circle cx={0} cy={0} r={R * 0.4} fill="url(#sigilCenter)" />

          {/* radial rays — six lines fanning out, scaling with `rays` */}
          <RaysGroup rays={rays} />

          {/* containment circle */}
          <AnimatedCircle
            cx={0}
            cy={0}
            r={R}
            stroke={CYAN}
            strokeWidth={1.6}
            fill="none"
            animatedProps={circleProps}
            strokeLinecap="round"
          />

          {/* fire triangle 🜂 — upward */}
          <AnimatedPolygon
            points={TRIANGLE_POINTS}
            stroke={CYAN}
            strokeWidth={1.6}
            fill="none"
            animatedProps={triangleProps}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* the central singular dot — Lumina's eye */}
          <Circle cx={0} cy={0} r={2.5} fill={CYAN} fillOpacity={0.85} />
        </Svg>
      </View>
    </Animated.View>
  );
}

// ─── Sub-component for the six rays ───────────────────────────────────────
function RaysGroup({ rays }: { rays: Animated.SharedValue<number> }) {
  return (
    <G>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (Math.PI / 3) * i;
        return <Ray key={i} angle={a} rays={rays} />;
      })}
    </G>
  );
}

function Ray({ angle, rays }: { angle: number; rays: Animated.SharedValue<number> }) {
  const startR = R * 1.05;
  const endR = R * 1.45;
  const x1 = Math.cos(angle) * startR;
  const y1 = Math.sin(angle) * startR;
  const x2Max = Math.cos(angle) * endR;
  const y2Max = Math.sin(angle) * endR;

  const animatedProps = useAnimatedProps(() => {
    return {
      x2: x1 + (x2Max - x1) * rays.value,
      y2: y1 + (y2Max - y1) * rays.value,
      strokeOpacity: rays.value * 0.55,
    } as any;
  });

  return (
    <AnimatedLine
      x1={x1}
      y1={y1}
      x2={x1}
      y2={y1}
      stroke={CYAN}
      strokeWidth={1.2}
      strokeLinecap="round"
      animatedProps={animatedProps}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    elevation: 999,
    backgroundColor: "#000",
  },
  backing: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000",
  },
  glowDisc: {
    position: "absolute",
    backgroundColor: "rgba(0,255,255,0.18)",
    ...Platform.select({
      web: { filter: "blur(40px)" as any },
      default: {},
    }),
  },
});
