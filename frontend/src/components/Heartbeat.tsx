// 💓 Heartbeat — silent visual pulse ring that lives around any element.
//    Resting 72 BPM. Speeds to 90 BPM when the user is actively typing.
//    No audio, no permissions, no autoplay blocks.

import React, { useEffect } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  cancelAnimation,
  Easing,
} from "react-native-reanimated";

type Props = {
  size: number;                 // outer diameter in px
  bpm?: number;                 // beats per minute (default 72)
  color?: string;
  active?: boolean;             // if false the ring fades away
  style?: ViewStyle;
};

export default function Heartbeat({
  size,
  bpm = 72,
  color = "#00ffff",
  active = true,
  style,
}: Props) {
  const scale   = useSharedValue(1);
  const opacity = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    opacity.value = withTiming(active ? 1 : 0, { duration: 400 });
    if (!active) return;

    // A heartbeat is actually TWO pulses very close together (lub-dub),
    // then a longer rest. Total period = 60000 / bpm ms.
    const periodMs = 60_000 / bpm;
    const lub  = Math.max(90, periodMs * 0.18);
    const rest = Math.max(40, periodMs * 0.10);
    const dub  = Math.max(110, periodMs * 0.22);
    const gap  = Math.max(200, periodMs - lub - rest - dub);

    const runOne = () =>
      withSequence(
        withTiming(1.08, { duration: lub,  easing: Easing.out(Easing.quad) }),
        withTiming(1.00, { duration: rest, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.12, { duration: dub,  easing: Easing.out(Easing.quad) }),
        withTiming(1.00, { duration: gap,  easing: Easing.inOut(Easing.quad) }),
      );

    scale.value = withRepeat(runOne(), -1, false);
    return () => { cancelAnimation(scale); cancelAnimation(opacity); };
  }, [bpm, active, scale, opacity]);

  const aStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View pointerEvents="none" style={[styles.wrap, { width: size, height: size }, style]}>
      <Animated.View
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: color,
            shadowColor: color,
          },
          aStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    borderWidth: 1.4,
    opacity: 0.6,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 4,
  },
});
