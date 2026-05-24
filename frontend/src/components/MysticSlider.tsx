// 🜂 LUMINA · MysticSlider
//
// A horizontal slider built from scratch — no @react-native-community/slider
// dependency. Pure PanResponder + Animated. Matches the cyan-on-black ritual
// aesthetic: a hairline track, a glowing dot thumb, a numeric value, and a
// live label.
//
// Props:
//   value      — current normalised value (within [min, max])
//   min, max   — bounds of the slider
//   step       — quantisation step (default 0.05)
//   onChange   — called continuously while dragging (use for live preview)
//   onComplete — called once when release happens (use for persistence)
//   label      — short text shown above the value (e.g. "rate")
//   format     — optional formatter (default: 2-decimal "1.00")

import React, { useRef, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, PanResponder, Platform, LayoutChangeEvent,
} from "react-native";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const SOFT = "#e7ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

type Props = {
  value: number;
  min: number;
  max: number;
  step?: number;
  label: string;
  format?: (n: number) => string;
  onChange?: (v: number) => void;
  onComplete?: (v: number) => void;
  testID?: string;
};

const DEFAULT_FORMAT = (n: number) => n.toFixed(2);

export default function MysticSlider({
  value, min, max, step = 0.05, label,
  format = DEFAULT_FORMAT, onChange, onComplete, testID,
}: Props) {
  const [width, setWidth] = useState(0);
  const [localValue, setLocalValue] = useState(value);
  const startValueRef = useRef(value);
  const widthRef = useRef(0);

  // Keep localValue in sync if parent updates it from outside (and we're not dragging)
  React.useEffect(() => {
    setLocalValue(value);
    startValueRef.current = value;
  }, [value]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setWidth(w);
    widthRef.current = w;
  }, []);

  const quantise = useCallback((v: number) => {
    const clamped = Math.max(min, Math.min(max, v));
    if (!step || step <= 0) return clamped;
    const snapped = Math.round((clamped - min) / step) * step + min;
    return Math.max(min, Math.min(max, snapped));
  }, [min, max, step]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startValueRef.current = localValue;
      },
      onPanResponderMove: (_, g) => {
        const w = widthRef.current;
        if (w <= 0) return;
        const startFrac = (startValueRef.current - min) / (max - min);
        const deltaFrac = g.dx / w;
        const next = quantise(min + (startFrac + deltaFrac) * (max - min));
        setLocalValue(next);
        try { onChange?.(next); } catch {}
      },
      onPanResponderRelease: () => {
        try { onComplete?.(localValue); } catch {}
      },
      onPanResponderTerminate: () => {
        try { onComplete?.(localValue); } catch {}
      },
    }),
  ).current;

  // Tap-to-set: clicking on the track jumps the thumb there
  const trackResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const w = widthRef.current;
        if (w <= 0) return;
        const x = e.nativeEvent.locationX;
        const frac = Math.max(0, Math.min(1, x / w));
        const next = quantise(min + frac * (max - min));
        startValueRef.current = next;
        setLocalValue(next);
        try { onChange?.(next); } catch {}
      },
      onPanResponderRelease: () => {
        try { onComplete?.(localValue); } catch {}
      },
    }),
  ).current;

  const frac = (localValue - min) / (max - min);
  const thumbLeft = Math.max(0, Math.min(width - 18, frac * width - 9));

  return (
    <View style={styles.root} testID={testID}>
      <View style={styles.row}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        <Text style={styles.value}>{format(localValue)}</Text>
      </View>

      <View
        style={styles.trackWrap}
        onLayout={onLayout}
        {...trackResponder.panHandlers}
      >
        {/* base hairline */}
        <View style={styles.trackBase} />
        {/* filled portion */}
        <View style={[styles.trackFill, { width: Math.max(0, frac * width) }]} />
        {/* thumb */}
        <View
          style={[styles.thumb, { left: thumbLeft }]}
          {...pan.panHandlers}
        >
          <View style={styles.thumbInner} />
        </View>
      </View>

      <View style={styles.tickRow}>
        <Text style={styles.tick}>{format(min)}</Text>
        <Text style={styles.tick}>{format(max)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingVertical: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  label: {
    color: CYAN_DIM,
    fontSize: 9,
    letterSpacing: 4,
    fontFamily: MONO,
    fontWeight: "700",
  },
  value: {
    color: SOFT,
    fontSize: 14,
    letterSpacing: 2,
    fontFamily: MONO,
    fontWeight: "700",
  },
  trackWrap: {
    height: 28,
    justifyContent: "center",
    // give a hit-area larger than the visual track
  },
  trackBase: {
    height: 1.5,
    backgroundColor: "rgba(0,255,255,0.18)",
    borderRadius: 1,
  },
  trackFill: {
    position: "absolute",
    left: 0,
    height: 1.5,
    backgroundColor: CYAN,
    borderRadius: 1,
    shadowColor: CYAN,
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  thumb: {
    position: "absolute",
    top: 4,
    width: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  thumbInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#000",
    borderWidth: 1.5,
    borderColor: CYAN,
    shadowColor: CYAN,
    shadowOpacity: 1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  tickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  tick: {
    color: "rgba(0,255,255,0.30)",
    fontSize: 8,
    letterSpacing: 2,
    fontFamily: MONO,
  },
});
