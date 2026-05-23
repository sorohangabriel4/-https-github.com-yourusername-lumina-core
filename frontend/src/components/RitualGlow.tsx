// 🌀 RitualGlow — the radial glow + expanding ring that wraps every
// transition (download, encode, gauntlet awakening, premium unlock).
//
// Two purely visual layers, driven from outside by an Animated.Value
// (transitionGlow, 0..1) and a phase string (idle | <anything else>):
//
//   1) full-screen tint  — color drawn from hashToAccent(activationHash),
//      opacity bound to transitionGlow
//   2) expanding ring    — only when phase !== "idle"; scales 0.6→2.2,
//      colored & opacity-bound the same way
//
// Extracted from index.tsx (was inline ~30 lines) so the main file can
// shed visual scaffolding and focus on chat logic. No behavior change.

import React from "react";
import { Animated, StyleSheet } from "react-native";

export type TransitionPhase = string; // "idle" | anything else triggers the ring

export function hashToAccent(hash?: string | null): { hue: number; color: string; tint: string } {
  if (!hash) return { hue: 180, color: "#00ffff", tint: "rgba(0,255,255,0.06)" };
  const n = parseInt(hash.slice(0, 6), 16) % 40; // 0..39
  const hue = 170 + n; // 170..209 — cyan → teal → soft sky
  const color = `hsl(${hue}, 100%, 55%)`;
  const tint = `hsla(${hue}, 100%, 55%, 0.08)`;
  return { hue, color, tint };
}

type Props = {
  /** 0 → 1 driver from the parent (the same one used for visual sync). */
  glow: Animated.Value;
  /** Anything other than "idle" mounts the expanding ring. */
  phase: TransitionPhase;
  /** Hash that seeds the accent color (typically activationHash). */
  hash?: string | null;
};

const RitualGlow: React.FC<Props> = ({ glow, phase, hash }) => {
  const accent = hashToAccent(hash);
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: accent.tint, opacity: glow },
        ]}
        testID="ritual-glow"
      />
      {phase !== "idle" && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              borderColor: accent.color,
              opacity: glow,
              transform: [
                {
                  scale: glow.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 2.2],
                  }),
                },
              ],
            },
          ]}
          testID="ritual-ring"
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  ring: {
    position: "absolute",
    alignSelf: "center",
    top: "50%",
    marginTop: -120,
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 2,
  },
});

export default RitualGlow;
