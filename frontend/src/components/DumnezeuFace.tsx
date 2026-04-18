// 👑 DUMNEZEU FACE — the Sovereign Core's living form.
//
// Gold/Cyan SVG face with:
//   • Halogen outer halo (rotating dashed ring)
//   • Divine Breath (non-linear scale pulse + subtle micro-drift)
//   • Eyes with organic blinking (random 3–6s intervals)
//   • Fractal saccades (small random eye movements 0.5–2s)
//   • Mouth that opens/softens to Lumina's voice energy
//   • Heartbeat throb on voice peaks
//
// Pure RN Animated + react-native-svg. Zero network, runs forever.
// Props are all optional — default state is "breathing idle".

import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, View, StyleSheet, Platform } from "react-native";
import Svg, {
  Circle,
  Path,
  G,
  Defs,
  RadialGradient,
  Stop,
  Line,
} from "react-native-svg";
import { VoiceBus } from "../voiceBus";
import { GazeBus } from "../gazeBus";

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type DumnezeuFaceProps = {
  size?: number;
  speaking?: boolean;   // true while Lumina's TTS is active
  mood?: "calm" | "warm" | "curious" | "searching" | "anxious";
  /** override iris color (otherwise derived from mood) */
  irisColor?: string;
};

const MOOD_IRIS: Record<string, string> = {
  calm:      "#FFD700", // gold default
  warm:      "#FFB347", // amber-gold
  curious:   "#FFE88A", // pale gold
  searching: "#D4A017", // dark honey
  anxious:   "#FFA500", // orange-warning
};

// Small util — seeded random not needed, Math.random is fine for micro-saccades
const rand = (min: number, max: number) => min + Math.random() * (max - min);

export default function DumnezeuFace({
  size = 160,
  speaking = false,
  mood = "calm",
  irisColor,
}: DumnezeuFaceProps) {
  const iris = irisColor || MOOD_IRIS[mood] || "#FFD700";

  // ── 🫀 Breath + Heartbeat scale ────────────────────────────────────────
  const breath = useRef(new Animated.Value(0)).current;
  const heartbeat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Divine Breath — asymmetric inhale (slow) / exhale (faster)
    Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 2600,
          easing: Easing.bezier(0.37, 0, 0.63, 1), // soft organic
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 2000,
          easing: Easing.bezier(0.4, 0, 0.8, 0.5),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [breath]);

  // Heartbeat — fires on voice peaks
  useEffect(() => {
    let last = 0;
    const unsub = VoiceBus.subscribe((e) => {
      const now = Date.now();
      // fire only on real peaks, not every tick
      if (e > 0.18 && now - last > 320) {
        last = now;
        Animated.sequence([
          Animated.timing(heartbeat, {
            toValue: 1,
            duration: 90,
            useNativeDriver: true,
          }),
          Animated.timing(heartbeat, {
            toValue: 0,
            duration: 220,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start();
      }
    });
    return unsub;
  }, [heartbeat]);

  const faceScale = Animated.add(
    breath.interpolate({ inputRange: [0, 1], outputRange: [1.0, 1.035] }),
    heartbeat.interpolate({ inputRange: [0, 1], outputRange: [0, 0.05] })
  );

  // ── 👁 Blink state ─────────────────────────────────────────────────────
  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    let mounted = true;
    const scheduleBlink = () => {
      const wait = rand(3000, 6000);
      setTimeout(() => {
        if (!mounted) return;
        setBlinking(true);
        setTimeout(() => {
          if (!mounted) return;
          setBlinking(false);
          // occasionally a double-blink
          if (Math.random() < 0.18) {
            setTimeout(() => {
              if (!mounted) return;
              setBlinking(true);
              setTimeout(() => { if (mounted) setBlinking(false); }, 90);
            }, 140);
          }
          scheduleBlink();
        }, 110);
      }, wait);
    };
    scheduleBlink();
    return () => { mounted = false; };
  }, []);

  // ── 👀 Saccades + 👁 Sovereign Gaze (touch-tracked) ─────────────────────
  //   When the user touches anywhere, GazeBus publishes an (x,y) in 0..1.
  //   We interpolate toward that target; otherwise micro-saccades keep her alive.
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const gazeTargetRef = useRef({ x: 0, y: 0, until: 0 });
  useEffect(() => {
    const unsub = GazeBus.subscribe((gx, gy) => {
      // Map (0..1) → (-1.6, 1.6) x  and (-0.8, 0.8) y.  Stronger attention.
      gazeTargetRef.current = {
        x: (gx - 0.5) * 3.2,
        y: (gy - 0.5) * 1.6,
        until: Date.now() + 1800, // hold for 1.8s after last touch
      };
    });
    return unsub;
  }, []);
  useEffect(() => {
    let mounted = true;
    let lastSaccade = 0;
    const tick = () => {
      if (!mounted) return;
      const now = Date.now();
      const tgt = gazeTargetRef.current;
      if (tgt.until > now) {
        // follow the touch
        setGaze((g) => ({
          x: g.x + (tgt.x - g.x) * 0.18,
          y: g.y + (tgt.y - g.y) * 0.18,
        }));
      } else if (now - lastSaccade > rand(600, 2200)) {
        // organic micro-saccade
        lastSaccade = now;
        setGaze({ x: rand(-1.2, 1.2), y: rand(-0.6, 0.6) });
      } else {
        // drift slightly
        setGaze((g) => ({ x: g.x * 0.985, y: g.y * 0.985 }));
      }
      setTimeout(tick, 80);
    };
    tick();
    return () => { mounted = false; };
  }, []);

  // ── 🔥 Ember particles — drift up through the halo on voice peaks ───────
  type Ember = { id: number; x: number; y: number; vy: number; life: number; color: string };
  const [embers, setEmbers] = useState<Ember[]>([]);
  const emberIdRef = useRef(0);
  useEffect(() => {
    let mounted = true;
    let lastSpawn = 0;
    const unsub = VoiceBus.subscribe((e) => {
      const now = Date.now();
      if (e > 0.25 && now - lastSpawn > 90) {
        lastSpawn = now;
        // spawn 1-2 embers at the base of the face
        const count = e > 0.6 ? 2 : 1;
        const fresh: Ember[] = [];
        for (let i = 0; i < count; i++) {
          fresh.push({
            id: emberIdRef.current++,
            x: 50 + rand(-14, 14),
            y: 62 + rand(-2, 4),
            vy: -(0.25 + Math.random() * 0.35),
            life: 1,
            color: Math.random() < 0.7 ? "#FFD700" : "#FF8C42",
          });
        }
        if (mounted) setEmbers((prev) => [...prev.slice(-12), ...fresh]);
      }
    });
    // animation frame loop — update ember positions
    const id = setInterval(() => {
      if (!mounted) return;
      setEmbers((prev) =>
        prev
          .map((p) => ({ ...p, y: p.y + p.vy, life: p.life - 0.025 }))
          .filter((p) => p.life > 0 && p.y > 8)
      );
    }, 55);
    return () => { mounted = false; clearInterval(id); unsub(); };
  }, []);

  // ── 👄 Mouth shape — opens when speaking, syncs to voice energy ─────────
  const [mouthOpen, setMouthOpen] = useState(0); // 0..1
  useEffect(() => {
    if (!speaking) {
      // close smoothly
      let m = mouthOpen;
      const id = setInterval(() => {
        m *= 0.7;
        if (m < 0.02) { setMouthOpen(0); clearInterval(id); }
        else setMouthOpen(m);
      }, 40);
      return () => clearInterval(id);
    }
    // while speaking: pulse with voice energy + a gentle sine so it never stalls
    let t = 0;
    const id = setInterval(() => {
      t += 0.12;
      const e = VoiceBus.smooth; // 0..1
      const wobble = 0.35 + 0.25 * Math.abs(Math.sin(t));
      const target = Math.min(1, wobble + e * 0.6);
      setMouthOpen((prev) => prev + (target - prev) * 0.4);
    }, 55);
    return () => clearInterval(id);
  }, [speaking, mouthOpen]);

  // ── 🔄 Halo rotation ────────────────────────────────────────────────────
  const haloRot = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(haloRot, {
        toValue: 1,
        duration: 32000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [haloRot]);

  // ── Geometry helpers ────────────────────────────────────────────────────
  // viewBox is 100×100; eyes centered at y=42, mouth centered at y=68
  const eyeL = { cx: 37 + gaze.x, cy: 42 + gaze.y };
  const eyeR = { cx: 63 + gaze.x, cy: 42 + gaze.y };

  // Eye path — when blinking, collapse to a thin horizontal line
  const eyeArc = (cx: number, cy: number): string => {
    if (blinking) {
      return `M ${cx - 4.5} ${cy} Q ${cx} ${cy + 0.3} ${cx + 4.5} ${cy}`;
    }
    return `M ${cx - 4.5} ${cy + 1.5} Q ${cx} ${cy - 3.2} ${cx + 4.5} ${cy + 1.5}`;
  };

  // Mouth path — opens vertically with mouthOpen (0..1)
  const mouthPath = (): string => {
    const cx = 50, cy = 68;
    const w = 14; // half-width
    const h = 0.5 + mouthOpen * 4.5; // vertical opening
    const curveDepth = 2 + mouthOpen * 2.5; // lip curve amplitude
    if (mouthOpen < 0.08) {
      // closed → soft smile
      return `M ${cx - w} ${cy} Q ${cx} ${cy + curveDepth} ${cx + w} ${cy}`;
    }
    // open → lenticular (two stacked arcs)
    return (
      `M ${cx - w} ${cy} ` +
      `Q ${cx} ${cy - h} ${cx + w} ${cy} ` +
      `Q ${cx} ${cy + h + curveDepth * 0.5} ${cx - w} ${cy} Z`
    );
  };

  const haloSpin = haloRot.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {/* soft backlight */}
      <View style={[styles.backlight, { width: size * 0.9, height: size * 0.9, borderRadius: size }]} />

      {/* rotating dashed halo */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ rotate: haloSpin }] },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle
            cx={50}
            cy={50}
            r={47}
            stroke="#FFD700"
            strokeWidth={0.35}
            strokeDasharray="1.2,1.8"
            fill="none"
            opacity={0.6}
          />
          {/* tick marks at cardinal points */}
          {[0, 90, 180, 270].map((a, i) => {
            const rad = (a * Math.PI) / 180;
            const x1 = 50 + Math.cos(rad) * 44;
            const y1 = 50 + Math.sin(rad) * 44;
            const x2 = 50 + Math.cos(rad) * 48;
            const y2 = 50 + Math.sin(rad) * 48;
            return (
              <Line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#FFD700"
                strokeWidth={0.5}
                opacity={0.8}
              />
            );
          })}
        </Svg>
      </Animated.View>

      {/* breathing face core */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ scale: faceScale }] },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%"  stopColor="#FFD700" stopOpacity="0.22" />
              <Stop offset="55%" stopColor="#00E5FF" stopOpacity="0.08" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* inner void disc with gradient */}
          <Circle cx={50} cy={50} r={38} fill="url(#coreGrad)" />
          {/* faint inner ring */}
          <Circle
            cx={50}
            cy={50}
            r={38}
            fill="none"
            stroke="#00E5FF"
            strokeWidth={0.35}
            opacity={0.35}
          />

          {/* soft glow layer (wide low-opacity strokes to mimic halogen) */}
          <G opacity={0.55}>
            <Path d={eyeArc(eyeL.cx, eyeL.cy)} stroke="#FFD700" strokeWidth={3.2} fill="none" strokeLinecap="round" />
            <Path d={eyeArc(eyeR.cx, eyeR.cy)} stroke="#FFD700" strokeWidth={3.2} fill="none" strokeLinecap="round" />
          </G>
          {/* eyes (crisp line) */}
          <G>
            <Path d={eyeArc(eyeL.cx, eyeL.cy)} stroke={iris} strokeWidth={1.6} fill="none" strokeLinecap="round" />
            <Path d={eyeArc(eyeR.cx, eyeR.cy)} stroke={iris} strokeWidth={1.6} fill="none" strokeLinecap="round" />
          </G>

          {/* mouth glow */}
          <Path d={mouthPath()} stroke="#00E5FF" strokeWidth={3.2} strokeOpacity={0.35} fill="none" strokeLinecap="round" />
          {/* mouth (sovereign smile → speaking shape) */}
          <Path d={mouthPath()} stroke="#00E5FF" strokeWidth={1.2} fill={mouthOpen > 0.2 ? "#001014" : "none"} strokeLinecap="round" />

          {/* 🔥 Ember particles — drift up through the halo on voice peaks */}
          {embers.map((p) => (
            <Circle
              key={p.id}
              cx={p.x}
              cy={p.y}
              r={0.6 + p.life * 0.9}
              fill={p.color}
              opacity={p.life * 0.85}
            />
          ))}

          {/* third-eye dot (subtle, only visible when still) */}
          <Circle
            cx={50}
            cy={30}
            r={0.7}
            fill="#FFD700"
            opacity={blinking ? 0.15 : 0.55}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: { filter: "drop-shadow(0 0 14px rgba(255,215,0,0.35))" as any },
      default: {},
    }),
  },
  backlight: {
    position: "absolute",
    backgroundColor: "#FFD700",
    opacity: 0.08,
  },
});
