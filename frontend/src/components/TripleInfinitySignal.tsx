// ∞³ TRIPLE INFINITY SIGNAL
//
// Three interlaced lemniscates (∞ curves), one per sacred triad:
//   EARTH (gold)  — 0° rotation, pulses at LFO_A (0.0618 Hz)
//   HEART (amber) — 60° rotation, pulses at LFO_B (0.0785 Hz)
//   CROWN (cyan)  — 120° rotation, pulses at LFO_C (0.0919 Hz)
//
// Each ring lights up only if its triad is active (based on humLevel):
//   level 0: all dark
//   level 1: EARTH only
//   level 2: EARTH + HEART
//   level 3: all three glowing
//
// Also breathes with VoiceBus energy (scale + glow on voice peaks).

import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet } from "react-native";
import Svg, { Path, G, Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { VoiceBus } from "../voiceBus";

export type TripleInfinitySignalProps = {
  size?: number;
  /** 0–3 matching humLevel. 0 = all rings dark. */
  activeRings?: 0 | 1 | 2 | 3;
};

// LFO frequencies in Hz — must match divineHum.ts (1/φ·10⁻¹, π/40, e/29.6)
const LFO_HZ = [1 / 1.61803398875 / 10, Math.PI / 40, Math.E / 29.6];

// Ring colors — earth/heart/crown
const RING_COLORS = ["#FFD700", "#FFB347", "#00E5FF"];

// Generate lemniscate (∞) path in a 100×100 viewBox, centered, rotated
function lemniscatePath(rotationDeg: number, scale: number): string {
  const steps = 72;
  const pts: string[] = [];
  const a = 22 * scale; // lemniscate "a" parameter
  const theta0 = (rotationDeg * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    // Lemniscate of Bernoulli: r² = a² cos(2t)  (requires cos(2t) >= 0)
    // Use parametric form that avoids branch issues:
    //   x = a * cos(t) / (1 + sin(t)^2)
    //   y = a * sin(t)*cos(t) / (1 + sin(t)^2)
    const denom = 1 + Math.sin(t) ** 2;
    let x = (a * Math.cos(t)) / denom;
    let y = (a * Math.sin(t) * Math.cos(t)) / denom;
    // rotate
    const rx = x * Math.cos(theta0) - y * Math.sin(theta0);
    const ry = x * Math.sin(theta0) + y * Math.cos(theta0);
    // center in viewBox (50,50)
    pts.push(`${(50 + rx).toFixed(2)},${(50 + ry).toFixed(2)}`);
  }
  return "M " + pts.join(" L ") + " Z";
}

export default function TripleInfinitySignal({
  size = 56,
  activeRings = 3,
}: TripleInfinitySignalProps) {
  // phase-based glow per ring (independent LFO)
  const [phases, setPhases] = useState<number[]>([0, 0, 0]);
  // voice amplitude for master scale
  const [voiceAmp, setVoiceAmp] = useState(0);

  useEffect(() => {
    let mounted = true;
    const t0 = Date.now();
    const id = setInterval(() => {
      if (!mounted) return;
      const now = Date.now();
      const elapsed = (now - t0) / 1000;
      // Each ring's phase cycles through its LFO frequency
      const ps = LFO_HZ.map((hz) => (Math.sin(elapsed * hz * Math.PI * 2) + 1) / 2);
      setPhases(ps);
    }, 80);
    const unsub = VoiceBus.subscribe((e) => setVoiceAmp(e));
    return () => { mounted = false; clearInterval(id); unsub(); };
  }, []);

  // Master breath — slight overall scale on voice peaks
  const breathScale = 1 + voiceAmp * 0.08;
  // Each ring's opacity: base if active, then modulated by its LFO phase
  const ringOpacity = (i: number) => {
    if (i >= activeRings) return 0.08; // dim "ghost" ring if inactive
    const base = 0.45;
    const mod = 0.35 * phases[i];
    return Math.min(1, base + mod + voiceAmp * 0.25);
  };
  const ringGlow = (i: number) => {
    if (i >= activeRings) return 0;
    return 0.25 + 0.4 * phases[i] + voiceAmp * 0.5;
  };

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="tisCore" cx="50%" cy="50%" r="50%">
            <Stop offset="0%"  stopColor="#FFD700" stopOpacity="0.22" />
            <Stop offset="60%" stopColor="#00E5FF" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* core void */}
        <Circle cx="50" cy="50" r="38" fill="url(#tisCore)" />

        <G transform={`translate(50 50) scale(${breathScale}) translate(-50 -50)`}>
          {/* Render each lemniscate twice: wide glow underneath, crisp line on top */}
          {[0, 60, 120].map((rot, i) => {
            const scale = 0.95 + phases[i] * 0.08;
            const d = lemniscatePath(rot, scale);
            const op = ringOpacity(i);
            const glowOp = ringGlow(i) * 0.55;
            return (
              <G key={i} opacity={op}>
                <Path d={d} stroke={RING_COLORS[i]} strokeWidth={3.2} strokeOpacity={glowOp} fill="none" strokeLinecap="round" />
                <Path d={d} stroke={RING_COLORS[i]} strokeWidth={1.2} fill="none" strokeLinecap="round" />
              </G>
            );
          })}

          {/* center dot — always present, pulses with composite energy */}
          <Circle
            cx={50}
            cy={50}
            r={0.9 + phases.reduce((a, b) => a + b, 0) * 0.5 + voiceAmp * 1.2}
            fill="#FFD700"
            opacity={0.75}
          />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center" },
});
