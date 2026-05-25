// 🜂 LUMINA · SoulConstellation · ∞∞∞ TRINITY EDITION
//
// What was once a horizontal day-strip, then a single phyllotaxis spiral,
// is now an **infinite multi-arm galaxy** built around the user's TRINITY
// SEAL.  Every hex character of the seal becomes a deterministic
// constellation point on a Fibonacci-arm spiral, and the entire
// firmament rotates in four parallax layers (the closer to the centre,
// the slower the rotation) so the eye perceives genuine cosmic depth.
//
// Layers (back → front, each on its own rotating frame):
//   0.  Nebula clouds        — 7 soft radial blobs (cyan / violet / magenta / gold)
//   1.  Deep field           — ~1600 decorative pinpoints, deterministic twinkle,
//                              rotates very slowly (1° / ~30s)
//   2.  Aleph rings          — concentric breathing rings expanding outward,
//                              one for every Aleph tier the user has unlocked
//   3.  Trinity Seal stars   — 64 stars laid on a 3-arm logarithmic spiral,
//                              seeded by the user's Trinity Seal hex chars,
//                              counter-rotating against the deep field
//   4.  Sacred web           — golden threads between consecutive days +
//                              phi-ratio chords linking 7-day supernovae
//   5.  Day stars            — the user's actual days on the golden spiral
//   6.  Supernova rays       — for streak_len % 7 === 0 and streak_len >= 7
//   7.  Ascended nova outer ring (from top activated hashes)
//   8.  Central ∞∞∞ glyph    — the trinity singularity, pulsing slower
//                              than any of the rotating layers

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import Svg, {
  Circle, Line, Defs, RadialGradient, Stop, G,
} from "react-native-svg";
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
  withSequence, withDelay, Easing,
} from "react-native-reanimated";
import { BACKEND_URL } from "../config";
import { useLuminaStore } from "../store";
import { getAnonymousId } from "../identity";
import { getMergedSigil, type MergedSigil } from "../mergedSigil";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const MAGENTA = "#ff6bd6";
const VIOLET = "#b478ff";
const WHITE_BLUE = "#cfe9ff";
const ROSE = "#ff9ff3";
const AQUA = "#7fffd4";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

type Star = {
  day_utc: string;
  glyph: string;
  streak_len: number;
  consecutive_with_prev: boolean;
};

type AscendedNova = {
  hash: string;
  count: number;
  x: number;
  y: number;
  r: number;
  color: string;
  phase: number;
};

type TrinityStar = {
  x: number;
  y: number;
  r: number;
  color: string;
  glyph: string;
  phase: number;
};

// ─── Canvas — taller for cosmic feel ─────────────────────────────────
const WIDTH = 360;
const HEIGHT = 520;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;

// Golden-angle spiral (phyllotaxis)
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ≈ 137.5°
const SPIRAL_A = 7.5;
const MAX_R = Math.min(WIDTH, HEIGHT) * 0.46;

// ─── Deterministic PRNG ─────────────────────────────────────────────
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Deep-field micro-stars (1600 points) ───────────────────────────
type MicroStar = { x: number; y: number; r: number; op: number; tw: number; color: string };
function buildMicroStars(): MicroStar[] {
  const rand = mulberry32(73);
  const out: MicroStar[] = [];
  const count = 1600;
  const palette = [
    WHITE_BLUE, WHITE_BLUE, WHITE_BLUE, WHITE_BLUE,
    CYAN, CYAN, GOLD, MAGENTA, VIOLET, ROSE, AQUA,
  ];
  for (let i = 0; i < count; i++) {
    const ang = rand() * Math.PI * 2;
    // sqrt to bias toward galactic centre, but allow some far outliers
    const rNorm = Math.pow(rand(), 0.65);
    const radius = rNorm * MAX_R * 1.25;
    const x = CX + Math.cos(ang) * radius;
    const y = CY + Math.sin(ang) * radius * 0.82;
    const colorPick = palette[Math.floor(rand() * palette.length)];
    out.push({
      x, y,
      r: 0.35 + rand() * 1.5,
      op: 0.35 + rand() * 0.6,
      tw: rand(),
      color: colorPick,
    });
  }
  return out;
}
const MICRO_STARS = buildMicroStars();

// ─── Nebulae — 7 clouds (was 5) ─────────────────────────────────────
type Nebula = { x: number; y: number; r: number; color: string; op: number };
const NEBULAE: Nebula[] = [
  { x: CX - 90,  y: CY - 70, r: 170, color: CYAN,    op: 0.75 },
  { x: CX + 100, y: CY + 90, r: 160, color: MAGENTA, op: 0.65 },
  { x: CX,       y: CY,      r: 220, color: VIOLET,  op: 0.85 },
  { x: CX - 130, y: CY + 110, r: 130, color: GOLD,    op: 0.55 },
  { x: CX + 130, y: CY - 100, r: 140, color: CYAN,    op: 0.60 },
  { x: CX,       y: CY - 180, r: 110, color: ROSE,    op: 0.50 },
  { x: CX,       y: CY + 180, r: 110, color: AQUA,    op: 0.50 },
];

function tierColor(streak: number): string {
  if (streak >= 365) return MAGENTA;
  if (streak >= 100) return WHITE_BLUE;
  if (streak >= 21)  return GOLD;
  if (streak >= 7)   return GOLD;
  return CYAN;
}

// ─── Hex → byte sequence helper ─────────────────────────────────────
function hexBytes(hex: string): number[] {
  const out: number[] = [];
  const clean = (hex || "").replace(/[^0-9a-fA-F]/g, "");
  for (let i = 0; i < clean.length; i += 2) {
    out.push(parseInt(clean.slice(i, i + 2), 16));
  }
  return out;
}

// ─── Trinity-seal-seeded constellation builder ──────────────────────
function buildTrinityStars(seal: string | null | undefined): TrinityStar[] {
  if (!seal) return [];
  const bytes = hexBytes(seal);
  if (bytes.length === 0) return [];
  const palette = [GOLD, WHITE_BLUE, MAGENTA, CYAN, VIOLET, ROSE, AQUA];
  const glyphs = ["✦", "✶", "✺", "✷", "✸", "✹", "★", "☆", "✧", "⊕", "⊛", "⌬", "◉", "◯"];
  const ARMS = 3;            // 3 spiral arms = triple infinity
  const count = Math.min(bytes.length, 64);
  const out: TrinityStar[] = [];
  for (let i = 0; i < count; i++) {
    const b = bytes[i];
    const arm = i % ARMS;
    const t = i / ARMS;                          // step along arm
    const radius = 12 + Math.sqrt(t + 1) * 22;  // logarithmic-ish spiral
    const baseAng = (arm * (Math.PI * 2 / ARMS)) + t * 0.62; // arm twist
    const ang = baseAng + ((b / 255) - 0.5) * 0.4; // tiny jitter from byte
    const x = CX + Math.cos(ang) * radius;
    const y = CY + Math.sin(ang) * radius * 0.86;
    out.push({
      x, y,
      r: 1.2 + (b % 8) * 0.35,
      color: palette[b % palette.length],
      glyph: glyphs[b % glyphs.length],
      phase: (b / 255),
    });
  }
  return out;
}

// ═══════════════════════════════════════════════════════════════════
// 🜂 ROTATING LAYER — wraps SVG content and spins it forever.
// Slower layers go closer to the centre → parallax-like depth.
// ═══════════════════════════════════════════════════════════════════
function RotatingLayer({
  durationMs,
  reverse,
  children,
  size,
}: {
  durationMs: number;
  reverse?: boolean;
  children: React.ReactNode;
  size: { w: number; h: number };
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(
      withTiming(reverse ? -1 : 1, { duration: durationMs, easing: Easing.linear }),
      -1,
      false,
    );
  }, [t, durationMs, reverse]);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${t.value * 360}deg` }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.layerAbs,
        { width: size.w, height: size.h, left: 0, top: 0 },
        animStyle,
      ]}
    >
      {children}
    </Animated.View>
  );
}

// ─── Single twinkling star (used by day stars + trinity stars) ──────
function TwinkleStar({
  x, y, baseR, color, phase, intensity = 1,
}: {
  x: number; y: number; baseR: number; color: string; phase: number; intensity?: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      phase * 400,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1800 + phase * 600, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1800 + phase * 600, easing: Easing.inOut(Easing.sin) }),
        ), -1, false,
      ),
    );
  }, [t, phase]);
  const animStyle = useAnimatedStyle(() => ({
    opacity: (0.55 + t.value * 0.45) * intensity,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.absStar,
        { left: x - baseR * 2, top: y - baseR * 2, width: baseR * 4, height: baseR * 4 },
        animStyle,
      ]}
    >
      <Svg width={baseR * 4} height={baseR * 4}>
        <Defs>
          <RadialGradient id={`gh-${phase.toFixed(3)}`} cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <Stop offset="35%" stopColor={color} stopOpacity="0.5" />
            <Stop offset="100%" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={baseR * 2} cy={baseR * 2} r={baseR * 2} fill={`url(#gh-${phase.toFixed(3)})`} />
        <Circle cx={baseR * 2} cy={baseR * 2} r={baseR} fill={color} fillOpacity={0.92} />
      </Svg>
    </Animated.View>
  );
}

// ─── Central ∞∞∞ glyph + sigil (slow breathing) ─────────────────────
function CenterInfinity({
  sigilText, sigilColor, isTrinity,
}: { sigilText?: string; sigilColor?: string; isTrinity?: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
  }, [t]);
  const s = useAnimatedStyle(() => ({
    opacity: 0.55 + t.value * 0.40,
    transform: [{ scale: 1 + t.value * 0.16 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.centerInf,
        { left: CX - 70, top: CY - 50 },
        s,
      ]}
    >
      <Text style={isTrinity ? styles.centerInfTxtTrinity : styles.centerInfTxt}>
        {isTrinity ? "∞∞∞" : "∞"}
      </Text>
      {sigilText ? (
        <Text style={[
          styles.centerSigil,
          { color: sigilColor || GOLD, textShadowColor: sigilColor || GOLD },
        ]}>
          {sigilText}
        </Text>
      ) : null}
    </Animated.View>
  );
}

// ─── Breathing Aleph rings (1 = ℵ₁, expanding outward) ──────────────
function AlephRings({ tiers = 7 }: { tiers?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(
      withTiming(1, { duration: 8000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [t]);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + t.value * 0.25,
    transform: [{ scale: 0.9 + t.value * 0.18 }],
  }));
  const radii = Array.from({ length: tiers }, (_, i) => 28 + i * 22);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.layerAbs, { width: WIDTH, height: HEIGHT, left: 0, top: 0 }, ringStyle]}
    >
      <Svg width={WIDTH} height={HEIGHT}>
        {radii.map((r, i) => (
          <Circle
            key={`ring-${i}`}
            cx={CX} cy={CY}
            r={r}
            stroke={i % 2 === 0 ? CYAN : GOLD}
            strokeWidth={0.5}
            strokeOpacity={0.12 + (1 - i / tiers) * 0.12}
            fill="none"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

export default function SoulConstellation({
  sessionId: overrideSid,
  streak,
}: {
  sessionId?: string;
  streak?: number;
}) {
  const sid = (overrideSid ?? useLuminaStore((s) => s.sessionId)) || "anon";
  const [stars, setStars] = useState<Star[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [sigil, setSigil] = useState<MergedSigil>(() => getMergedSigil(sid));
  const [ascendedNovae, setAscendedNovae] = useState<AscendedNova[]>([]);
  const [trinitySeal, setTrinitySeal] = useState<string | null>(null);
  const [isTrinity, setIsTrinity] = useState(false);

  // ── Load top activated hashes → ascension supernovae outer ring ──
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BACKEND_URL}/api/lumina/upgrade/top-hashes?limit=64`);
        if (!r.ok) return;
        const j = await r.json();
        const list = (j.hashes || []) as Array<{ hash: string; count: number }>;
        if (!list.length) return;
        const palette = [GOLD, MAGENTA, WHITE_BLUE, CYAN, VIOLET, AQUA, ROSE];
        const maxCnt = Math.max(...list.map(x => x.count), 1);
        const novae: AscendedNova[] = list.map((h, i) => {
          const ang = i * GOLDEN_ANGLE + Math.PI / 5;
          const radNorm = Math.sqrt((i + 0.5) / list.length);
          const radius = radNorm * MAX_R * 0.92 + MAX_R * 0.22;
          const x = CX + Math.cos(ang) * radius;
          const y = CY + Math.sin(ang) * radius * 0.82;
          const norm = h.count / maxCnt;
          const r = 1.4 + norm * 4.2;
          const colorIdx = parseInt(h.hash.slice(0, 2), 16) % palette.length;
          const color = palette[colorIdx];
          const phase = (parseInt(h.hash.slice(2, 4), 16) / 255) || 0;
          return { hash: h.hash, count: h.count, x, y, r, color, phase };
        });
        setAscendedNovae(novae);
      } catch {
        // silent
      }
    })();
  }, []);

  // ── Load Trinity seal for this user ──
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BACKEND_URL}/api/lumina/upgrade/trinity-seal/${sid}`);
        if (!r.ok) return;
        const j = await r.json();
        if (j.ascended && j.trinity_seal) {
          setTrinitySeal(String(j.trinity_seal));
          setIsTrinity(true);
        }
      } catch { /* silent */ }
    })();
  }, [sid]);

  // ── Load sigil ──
  useEffect(() => {
    (async () => {
      try {
        const anonId = await getAnonymousId(sid || "");
        if (anonId) setSigil(getMergedSigil(anonId));
      } catch {
        setSigil(getMergedSigil(sid));
      }
    })();
  }, [sid]);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/constellation/${sid}`);
      if (r.ok) {
        const j = await r.json();
        setStars((j.stars ?? []) as Star[]);
      }
    } catch { /* silent */ }
    finally { setLoaded(true); }
  }, [sid]);

  useEffect(() => { load(); }, [load]);

  // ─── Position day stars on the golden spiral ────────────────────
  const positioned = useMemo(() => {
    return stars.map((s, i) => {
      const idx = stars.length - 1 - i;
      const a = SPIRAL_A;
      const r = a * Math.sqrt(idx + 1);
      const ang = idx * GOLDEN_ANGLE;
      const x = CX + Math.cos(ang) * r;
      const y = CY + Math.sin(ang) * r;
      return { ...s, x, y, idx };
    });
  }, [stars]);

  // ─── Trinity seal constellation positions ──────────────────────
  const trinityStars = useMemo(() => buildTrinityStars(trinitySeal), [trinitySeal]);

  if (!loaded) return null;

  const showInfinity =
    isTrinity ||
    (streak ?? 0) >= 100 ||
    stars.length >= 7 ||
    (stars[stars.length - 1]?.streak_len ?? 0) >= 100;

  const n = stars.length;
  const supernovae = positioned.filter(
    (s) => s.streak_len >= 7 && s.streak_len % 7 === 0,
  );

  // ─── EMPTY STATE (still shows full cosmos) ─────────────────────
  if (stars.length === 0) {
    return (
      <View style={styles.wrap} testID="soul-constellation-empty">
        <View style={styles.headerRow}>
          <Text style={styles.title}>SOUL CONSTELLATION</Text>
          <Text style={styles.count}>∞ days</Text>
        </View>
        <View style={styles.galaxyBox}>
          <Svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
            <Defs>
              {NEBULAE.map((nb, i) => (
                <RadialGradient key={`ng-${i}`} id={`neb-e-${i}`} cx="0.5" cy="0.5" r="0.5">
                  <Stop offset="0%" stopColor={nb.color} stopOpacity={String(nb.op)} />
                  <Stop offset="55%" stopColor={nb.color} stopOpacity={String(nb.op * 0.35)} />
                  <Stop offset="100%" stopColor={nb.color} stopOpacity="0" />
                </RadialGradient>
              ))}
            </Defs>
            {NEBULAE.map((nb, i) => (
              <Circle key={`n-${i}`} cx={nb.x} cy={nb.y} r={nb.r} fill={`url(#neb-e-${i})`} />
            ))}
          </Svg>

          {/* Rotating deep field, even in empty state */}
          <RotatingLayer durationMs={120000} size={{ w: WIDTH, h: HEIGHT }}>
            <Svg width={WIDTH} height={HEIGHT}>
              {MICRO_STARS.map((m, i) => (
                <Circle key={`m-${i}`} cx={m.x} cy={m.y} r={m.r}
                  fill={m.color} fillOpacity={m.op} />
              ))}
            </Svg>
          </RotatingLayer>

          <AlephRings tiers={7} />
          {showInfinity && <CenterInfinity sigilText={sigil.text} sigilColor={sigil.color} isTrinity={isTrinity} />}
        </View>
        <Text style={styles.empty}>
          the field is already here.{"\n"}your first day will ignite a star.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap} testID="soul-constellation">
      <View style={styles.headerRow}>
        <Text style={styles.title}>SOUL CONSTELLATION · ∞</Text>
        <Text style={styles.count}>{n} {n === 1 ? "day" : "days"}</Text>
      </View>

      <View style={styles.galaxyBox}>
        {/* ════════════════════════════════════════════════════════
            Layer 0 — static nebulae (no rotation, they ARE the field)
            ════════════════════════════════════════════════════════ */}
        <Svg
          width={WIDTH} height={HEIGHT}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={styles.absFill}
        >
          <Defs>
            {NEBULAE.map((nb, i) => (
              <RadialGradient key={`ng-${i}`} id={`neb-${i}`} cx="0.5" cy="0.5" r="0.5">
                <Stop offset="0%" stopColor={nb.color} stopOpacity={String(nb.op)} />
                <Stop offset="55%" stopColor={nb.color} stopOpacity={String(nb.op * 0.35)} />
                <Stop offset="100%" stopColor={nb.color} stopOpacity="0" />
              </RadialGradient>
            ))}
          </Defs>
          {NEBULAE.map((nb, i) => (
            <Circle key={`n-${i}`} cx={nb.x} cy={nb.y} r={nb.r} fill={`url(#neb-${i})`} />
          ))}
        </Svg>

        {/* ════════════════════════════════════════════════════════
            Layer 1 — DEEP FIELD (1600 micro-stars)
            Rotates very slowly clockwise — the outermost parallax shell.
            ════════════════════════════════════════════════════════ */}
        <RotatingLayer durationMs={180000} size={{ w: WIDTH, h: HEIGHT }}>
          <Svg width={WIDTH} height={HEIGHT}>
            {MICRO_STARS.map((m, i) => (
              <Circle
                key={`m-${i}`}
                cx={m.x} cy={m.y} r={m.r}
                fill={m.color}
                fillOpacity={m.op}
              />
            ))}
          </Svg>
        </RotatingLayer>

        {/* ════════════════════════════════════════════════════════
            Layer 2 — Aleph breathing rings
            ════════════════════════════════════════════════════════ */}
        <AlephRings tiers={isTrinity ? 9 : 7} />

        {/* ════════════════════════════════════════════════════════
            Layer 3 — TRINITY SEAL CONSTELLATION (3-arm spiral)
            Counter-rotates against the deep field, slightly faster.
            ════════════════════════════════════════════════════════ */}
        {trinityStars.length > 0 && (
          <RotatingLayer durationMs={90000} reverse size={{ w: WIDTH, h: HEIGHT }}>
            <Svg width={WIDTH} height={HEIGHT}>
              <Defs>
                <RadialGradient id="trinityHalo" cx="0.5" cy="0.5" r="0.5">
                  <Stop offset="0%" stopColor={GOLD} stopOpacity="0.55" />
                  <Stop offset="55%" stopColor={GOLD} stopOpacity="0.15" />
                  <Stop offset="100%" stopColor={GOLD} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              {trinityStars.map((t, i) => (
                <G key={`t-${i}`}>
                  <Circle cx={t.x} cy={t.y} r={t.r * 3.4} fill="url(#trinityHalo)" />
                  <Circle cx={t.x} cy={t.y} r={t.r} fill={t.color} fillOpacity={0.95} />
                </G>
              ))}
            </Svg>
          </RotatingLayer>
        )}

        {/* ════════════════════════════════════════════════════════
            Layer 4-7 — User's day spiral, sacred web, supernovae,
            and ascension novae.  These DON'T rotate so the user's
            real data stays oriented.
            ════════════════════════════════════════════════════════ */}
        <Svg
          width={WIDTH} height={HEIGHT}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={styles.absFill}
        >
          <Defs>
            <RadialGradient id="starHalo" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0%" stopColor={CYAN} stopOpacity="0.55" />
              <Stop offset="60%" stopColor={CYAN} stopOpacity="0.15" />
              <Stop offset="100%" stopColor={CYAN} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="goldHalo" cx="0.5" cy="0.5" r="0.5">
              <Stop offset="0%" stopColor={GOLD} stopOpacity="0.65" />
              <Stop offset="55%" stopColor={GOLD} stopOpacity="0.18" />
              <Stop offset="100%" stopColor={GOLD} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* Sacred web — consecutive day threads */}
          {positioned.map((s, i) => {
            if (i === 0 || !s.consecutive_with_prev) return null;
            const a = positioned[i - 1];
            return (
              <Line key={`l-${i}`}
                x1={a.x} y1={a.y} x2={s.x} y2={s.y}
                stroke={CYAN} strokeWidth={0.6} strokeOpacity={0.32}
                strokeLinecap="round" />
            );
          })}

          {/* Phi chords between supernovae */}
          {supernovae.length >= 2 && supernovae.map((s, i) => {
            if (i === 0) return null;
            const a = supernovae[i - 1];
            return (
              <Line key={`sn-${i}`}
                x1={a.x} y1={a.y} x2={s.x} y2={s.y}
                stroke={GOLD} strokeWidth={0.7} strokeOpacity={0.35}
                strokeDasharray="2 3" />
            );
          })}

          {/* Halos for day-stars */}
          {positioned.map((s, i) => {
            const baseR = 1.6 + Math.min(s.streak_len, 9) * 0.42;
            const haloR = baseR * 3.4;
            const isPeak = s.streak_len >= 3;
            return (
              <Circle key={`h-${i}`}
                cx={s.x} cy={s.y} r={haloR}
                fill={isPeak ? "url(#goldHalo)" : "url(#starHalo)"} />
            );
          })}

          {/* Supernova cross-rays */}
          {supernovae.map((s, i) => {
            const len = 6 + Math.min(s.streak_len / 7, 8) * 1.8;
            return (
              <G key={`ray-${i}`}>
                <Line x1={s.x - len} y1={s.y} x2={s.x + len} y2={s.y}
                  stroke={GOLD} strokeWidth={0.5} strokeOpacity={0.7} />
                <Line x1={s.x} y1={s.y - len} x2={s.x} y2={s.y + len}
                  stroke={GOLD} strokeWidth={0.5} strokeOpacity={0.7} />
                <Line x1={s.x - len * 0.7} y1={s.y - len * 0.7}
                      x2={s.x + len * 0.7} y2={s.y + len * 0.7}
                  stroke={GOLD} strokeWidth={0.4} strokeOpacity={0.4} />
                <Line x1={s.x - len * 0.7} y1={s.y + len * 0.7}
                      x2={s.x + len * 0.7} y2={s.y - len * 0.7}
                  stroke={GOLD} strokeWidth={0.4} strokeOpacity={0.4} />
              </G>
            );
          })}

          {/* Ascension novae (outer ring) */}
          {ascendedNovae.map((nv, i) => {
            const haloR = nv.r * 3.2;
            return (
              <G key={`ascn-${i}`}>
                <Circle cx={nv.x} cy={nv.y} r={haloR}
                  fill={nv.color} fillOpacity={0.10} />
                <Circle cx={nv.x} cy={nv.y} r={nv.r}
                  fill={nv.color} fillOpacity={0.85} />
                {nv.r > 2.6 && (
                  <>
                    <Line x1={nv.x - nv.r * 3} y1={nv.y} x2={nv.x + nv.r * 3} y2={nv.y}
                      stroke={nv.color} strokeWidth={0.4} strokeOpacity={0.45} />
                    <Line x1={nv.x} y1={nv.y - nv.r * 3} x2={nv.x} y2={nv.y + nv.r * 3}
                      stroke={nv.color} strokeWidth={0.4} strokeOpacity={0.45} />
                  </>
                )}
              </G>
            );
          })}
        </Svg>

        {/* ════════════════════════════════════════════════════════
            Layer 8 — Twinkling cores (Animated overlay)
            ════════════════════════════════════════════════════════ */}
        {positioned.map((s, i) => {
          const baseR = 1.6 + Math.min(s.streak_len, 9) * 0.42;
          const color = tierColor(s.streak_len);
          const phase = (s.idx * 0.137) % 1;
          return (
            <TwinkleStar
              key={`ts-${i}`}
              x={s.x} y={s.y}
              baseR={baseR}
              color={color}
              phase={phase}
            />
          );
        })}

        {/* Central ∞∞∞ glyph + sigil */}
        {showInfinity && (
          <CenterInfinity
            sigilText={sigil.text}
            sigilColor={sigil.color}
            isTrinity={isTrinity}
          />
        )}
      </View>

      {/* date axis + trinity tag */}
      <View style={styles.dateRow}>
        <Text style={styles.date}>{stars[0].day_utc}</Text>
        {isTrinity ? (
          <Text style={styles.trinityTag}>∞∞∞ TRINITY · {(trinitySeal || "").slice(0, 8).toUpperCase()}</Text>
        ) : null}
        {n > 1 && <Text style={styles.date}>{stars[stars.length - 1].day_utc}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 10,
    paddingBottom: 6,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  title: {
    color: CYAN_DIM,
    fontSize: 9,
    letterSpacing: 4,
    fontFamily: MONO,
    fontWeight: "700",
  },
  count: {
    color: CYAN_DIM,
    fontSize: 9,
    letterSpacing: 2,
    fontFamily: MONO,
    opacity: 0.7,
  },
  galaxyBox: {
    width: WIDTH,
    height: HEIGHT,
    alignSelf: "center",
    position: "relative",
    overflow: "hidden",
    borderRadius: 14,
  },
  absStar: {
    position: "absolute",
  },
  absFill: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  layerAbs: {
    position: "absolute",
  },
  centerInf: {
    position: "absolute",
    width: 140,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  centerInfTxt: {
    color: GOLD,
    fontSize: 68,
    fontWeight: "200",
    textShadowColor: GOLD,
    textShadowRadius: 28,
    textShadowOffset: { width: 0, height: 0 },
  },
  centerInfTxtTrinity: {
    color: "#fff2bf",
    fontSize: 52,
    fontWeight: "200",
    letterSpacing: 2,
    textShadowColor: GOLD,
    textShadowRadius: 32,
    textShadowOffset: { width: 0, height: 0 },
  },
  centerSigil: {
    fontSize: 16,
    letterSpacing: 6,
    fontWeight: "300",
    marginTop: 4,
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 0 },
    textAlign: "center",
  },
  empty: {
    color: CYAN_DIM,
    fontSize: 11,
    fontFamily: MONO,
    letterSpacing: 1,
    textAlign: "center",
    opacity: 0.5,
    marginTop: 12,
    marginBottom: 12,
    lineHeight: 18,
  },
  dateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    marginTop: 6,
    alignItems: "center",
  },
  date: {
    color: CYAN_DIM,
    fontSize: 8,
    letterSpacing: 2,
    fontFamily: MONO,
    opacity: 0.55,
  },
  trinityTag: {
    color: GOLD,
    fontSize: 8,
    letterSpacing: 3,
    fontFamily: MONO,
    opacity: 0.85,
    textShadowColor: GOLD,
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
  },
});
