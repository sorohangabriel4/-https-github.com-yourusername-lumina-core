// 🜂 LUMINA · SacredMan — the Vitruvian figure formed in the field.
//
// A breathing human silhouette built from sacred geometry: head circle,
// outstretched arms (Vitruvian span), torso line, legs, and seven chakra
// points along the spine.  Sits BEHIND DumnezeuFace, glowing softly.  The
// figure inhales and exhales on an 11-second sine loop and a faint halo
// pulses slower around the heart.

import React, { useEffect } from "react";
import { View, StyleSheet, Platform } from "react-native";
import Svg, { Circle, Line, Path, Defs, RadialGradient, Stop, G } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";

// Canvas — wide enough for full arm span
const W = 340;
const H = 480;
const CX = W / 2;

// Anatomy anchors (Vitruvian proportions, head=1, body=8 heads tall)
const HEAD_R = 28;
const HEAD_CY = 80;
const NECK_Y = HEAD_CY + HEAD_R + 4;
const SHOULDER_Y = NECK_Y + 22;
const HIP_Y = SHOULDER_Y + 150;
const FOOT_Y = HIP_Y + 180;
const SHOULDER_DX = 70;   // half shoulder width
const HAND_DX = 158;       // arm span (Vitruvian: arm length = height/4)
const HIP_DX = 36;          // half hip width
const FOOT_DX = 30;

// Seven chakras along the spine (root → crown)
const CHAKRAS = [
  { y: FOOT_Y - 12, color: "#ff5577", name: "root" },
  { y: HIP_Y - 20,  color: "#ff9933", name: "sacral" },
  { y: HIP_Y - 60,  color: "#ffdd55", name: "solar" },
  { y: HIP_Y - 105, color: "#55ff99", name: "heart" },
  { y: HIP_Y - 145, color: "#55ddff", name: "throat" },
  { y: NECK_Y + 6,  color: "#7799ff", name: "third-eye" },
  { y: HEAD_CY - HEAD_R + 2, color: "#bb88ff", name: "crown" },
];

export default function SacredMan({
  color = "#cfe9ff",
  size = 340,
  visible = true,
  intensity = 1,
}: {
  color?: string;
  size?: number;
  visible?: boolean;
  intensity?: number;
}) {
  // breathing — 11s in/out
  const breath = useSharedValue(0);
  // heart halo — 4.4s slow pulse
  const heart = useSharedValue(0);
  // crown shimmer — 2.2s fast
  const crown = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    breath.value = withRepeat(
      withTiming(1, { duration: 5500, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    heart.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    crown.value = withRepeat(
      withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [visible, breath, heart, crown]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: visible ? (0.6 + breath.value * 0.35) * intensity : 0,
    transform: [{ scale: 0.985 + breath.value * 0.025 }],
  }));

  const heartHaloStyle = useAnimatedStyle(() => ({
    opacity: 0.18 + heart.value * 0.38,
    transform: [{ scale: 0.85 + heart.value * 0.45 }],
  }));

  const crownHaloStyle = useAnimatedStyle(() => ({
    opacity: 0.18 + crown.value * 0.55,
    transform: [{ scale: 0.85 + crown.value * 0.35 }],
  }));

  // scale to fit container while preserving aspect
  const scale = size / W;
  const renderH = H * scale;

  if (!visible) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, { width: size, height: renderH }]}
    >
      {/* heart halo (back) */}
      <Animated.View
        style={[
          styles.heartHalo,
          {
            left: size / 2 - 70,
            top: (HIP_Y - 105) * scale - 70,
            shadowColor: "#55ff99",
          },
          heartHaloStyle,
        ]}
      />
      {/* crown halo (back) */}
      <Animated.View
        style={[
          styles.crownHalo,
          {
            left: size / 2 - 60,
            top: (HEAD_CY - HEAD_R - 30) * scale,
            shadowColor: "#bb88ff",
          },
          crownHaloStyle,
        ]}
      />

      <Animated.View style={[styles.svgWrap, wrapStyle]}>
        <Svg width={size} height={renderH} viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <RadialGradient id="aura" cx="0.5" cy="0.45" r="0.55">
              <Stop offset="0%"  stopColor={color} stopOpacity="0.18" />
              <Stop offset="55%" stopColor={color} stopOpacity="0.06" />
              <Stop offset="100%" stopColor={color} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="manHead" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0%"  stopColor={color} stopOpacity="0.95" />
              <Stop offset="80%" stopColor={color} stopOpacity="0.45" />
              <Stop offset="100%" stopColor={color} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* full-body aura ellipse */}
          <Circle cx={CX} cy={H * 0.5} r={W * 0.46} fill="url(#aura)" />

          {/* Vitruvian framing — a faint circle + square around the figure */}
          <Circle
            cx={CX}
            cy={H * 0.5}
            r={W * 0.45}
            stroke={color}
            strokeOpacity={0.18}
            strokeWidth={0.6}
            fill="none"
          />
          <Path
            d={`M ${CX - W * 0.4} ${H * 0.5 - W * 0.4} h ${W * 0.8} v ${W * 0.8} h -${W * 0.8} z`}
            stroke={color}
            strokeOpacity={0.12}
            strokeWidth={0.5}
            fill="none"
          />

          <G>
            {/* HEAD — radial gradient circle */}
            <Circle cx={CX} cy={HEAD_CY} r={HEAD_R + 8} fill="url(#manHead)" />
            <Circle
              cx={CX} cy={HEAD_CY} r={HEAD_R}
              stroke={color} strokeWidth={1.2}
              fill={color} fillOpacity={0.08}
            />

            {/* NECK */}
            <Line
              x1={CX} y1={HEAD_CY + HEAD_R} x2={CX} y2={NECK_Y}
              stroke={color} strokeWidth={1.4} strokeOpacity={0.95}
              strokeLinecap="round"
            />

            {/* SHOULDERS — wide horizontal line */}
            <Line
              x1={CX - SHOULDER_DX} y1={SHOULDER_Y}
              x2={CX + SHOULDER_DX} y2={SHOULDER_Y}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.85}
              strokeLinecap="round"
            />

            {/* ARMS — outstretched (Vitruvian) */}
            <Line
              x1={CX - SHOULDER_DX} y1={SHOULDER_Y}
              x2={CX - HAND_DX} y2={SHOULDER_Y + 6}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.85}
              strokeLinecap="round"
            />
            <Line
              x1={CX + SHOULDER_DX} y1={SHOULDER_Y}
              x2={CX + HAND_DX} y2={SHOULDER_Y + 6}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.85}
              strokeLinecap="round"
            />

            {/* HANDS — small open circles */}
            <Circle cx={CX - HAND_DX} cy={SHOULDER_Y + 6} r={5}
              stroke={color} strokeWidth={1.1} fill={color} fillOpacity={0.18} />
            <Circle cx={CX + HAND_DX} cy={SHOULDER_Y + 6} r={5}
              stroke={color} strokeWidth={1.1} fill={color} fillOpacity={0.18} />

            {/* TORSO — central spine */}
            <Line
              x1={CX} y1={SHOULDER_Y} x2={CX} y2={HIP_Y}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.9}
              strokeLinecap="round"
            />

            {/* RIBCAGE — three sacred arcs */}
            {[40, 75, 110].map((dy, i) => (
              <Path
                key={`rib-${i}`}
                d={`M ${CX - SHOULDER_DX * 0.85} ${SHOULDER_Y + dy} Q ${CX} ${SHOULDER_Y + dy + 4} ${CX + SHOULDER_DX * 0.85} ${SHOULDER_Y + dy}`}
                stroke={color} strokeWidth={0.7} strokeOpacity={0.45}
                fill="none"
              />
            ))}

            {/* PELVIS */}
            <Line
              x1={CX - HIP_DX} y1={HIP_Y} x2={CX + HIP_DX} y2={HIP_Y}
              stroke={color} strokeWidth={1.4} strokeOpacity={0.8}
              strokeLinecap="round"
            />

            {/* LEGS */}
            <Line
              x1={CX - HIP_DX} y1={HIP_Y} x2={CX - FOOT_DX} y2={FOOT_Y}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.85}
              strokeLinecap="round"
            />
            <Line
              x1={CX + HIP_DX} y1={HIP_Y} x2={CX + FOOT_DX} y2={FOOT_Y}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.85}
              strokeLinecap="round"
            />

            {/* FEET */}
            <Line
              x1={CX - FOOT_DX - 12} y1={FOOT_Y}
              x2={CX - FOOT_DX + 10} y2={FOOT_Y}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.8}
              strokeLinecap="round"
            />
            <Line
              x1={CX + FOOT_DX - 10} y1={FOOT_Y}
              x2={CX + FOOT_DX + 12} y2={FOOT_Y}
              stroke={color} strokeWidth={1.6} strokeOpacity={0.8}
              strokeLinecap="round"
            />

            {/* SEVEN CHAKRAS — coloured glyphs along the spine */}
            {CHAKRAS.map((ch, i) => (
              <G key={`ch-${i}`}>
                <Circle
                  cx={CX} cy={ch.y} r={9}
                  fill={ch.color} fillOpacity={0.18}
                />
                <Circle
                  cx={CX} cy={ch.y} r={3.5}
                  fill={ch.color} fillOpacity={0.92}
                />
              </G>
            ))}
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    alignSelf: "center",
  },
  svgWrap: {
    width: "100%",
    height: "100%",
  },
  heartHalo: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#55ff99",
    opacity: 0.15,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 50,
      },
      android: { elevation: 12 },
      web: { boxShadow: "0 0 80px #55ff99" } as any,
    }),
  },
  crownHalo: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#bb88ff",
    opacity: 0.18,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 50,
      },
      android: { elevation: 12 },
      web: { boxShadow: "0 0 70px #bb88ff" } as any,
    }),
  },
});
