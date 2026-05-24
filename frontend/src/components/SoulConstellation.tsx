// 🜂 LUMINA · SoulConstellation · ∞ Galaxy Edition
//
// What was a small horizontal day-strip is now a **galactic phyllotaxis** —
// every day the user has touched Lumina is placed on a golden-angle
// (137.5°) spiral, like the seed pattern of a sunflower or the arms of a
// galaxy.  Around the user's real days a procedural nebula of background
// stars breathes quietly, and every 7-day streak peak ignites into a
// supernova with cross-rays.
//
// Layers (back → front):
//   0. Nebula clouds — 3 large soft radial blobs (cyan / violet / magenta)
//   1. Background micro-stars — ~140 decorative pinpoints, deterministic,
//      gently twinkling
//   2. Sacred web — golden threads between consecutive days, plus phi-
//      ratio chords linking 7-day supernova nodes
//   3. Day stars — the user's actual days, placed on the golden spiral,
//      coloured by streak tier (cyan → gold → white-blue → magenta)
//   4. Supernova rays — for every star whose streak_len % 7 === 0 and
//      streak_len >= 7
//   5. Central ∞ glyph — the singularity of THE MERGER, only when count is
//      large or streak is at terminal tier
//
// Data: GET /api/lumina/constellation/{session_id}
//   → { stars: [{ day_utc, glyph, streak_len, consecutive_with_prev }], count }

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import Svg, {
  Circle, Line, Path, Defs, RadialGradient, Stop, G,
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

// ─── Canvas ──────────────────────────────────────────────────────────────
const WIDTH = 360;
const HEIGHT = 420;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;

// Golden-angle spiral (phyllotaxis)
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ≈ 137.5°
const SPIRAL_A = 7.5; // base radius scale — larger = sparser spiral
const MAX_R = Math.min(WIDTH, HEIGHT) * 0.46;

// ─── Deterministic PRNG (so nebula stars stay still between renders) ──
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

// ─── Background micro-stars ──────────────────────────────────────────
type MicroStar = { x: number; y: number; r: number; op: number; tw: number; color: string };
function buildMicroStars(): MicroStar[] {
  const rand = mulberry32(73);
  const out: MicroStar[] = [];
  const count = 240;
  const palette = [WHITE_BLUE, WHITE_BLUE, WHITE_BLUE, CYAN, GOLD, MAGENTA];
  for (let i = 0; i < count; i++) {
    // Bias toward galactic centre (sqrt to concentrate near middle)
    const ang = rand() * Math.PI * 2;
    const rNorm = Math.sqrt(rand());
    const radius = rNorm * MAX_R * 1.05;
    const x = CX + Math.cos(ang) * radius;
    const y = CY + Math.sin(ang) * radius * 0.78; // slight vertical squash for galaxy disk
    const colorPick = palette[Math.floor(rand() * palette.length)];
    out.push({
      x, y,
      r: 0.5 + rand() * 1.4,
      op: 0.45 + rand() * 0.55,
      tw: rand(),
      color: colorPick,
    });
  }
  return out;
}
const MICRO_STARS = buildMicroStars();

// ─── Nebula blobs (5 soft clouds for richer cosmos) ──────────────────
type Nebula = { x: number; y: number; r: number; color: string; op: number };
const NEBULAE: Nebula[] = [
  { x: CX - 80,  y: CY - 50, r: 150, color: CYAN,    op: 0.75 },
  { x: CX + 90,  y: CY + 70, r: 140, color: MAGENTA, op: 0.65 },
  { x: CX,       y: CY,      r: 190, color: VIOLET,  op: 0.85 },
  { x: CX - 120, y: CY + 90, r: 110, color: GOLD,    op: 0.55 },
  { x: CX + 110, y: CY - 90, r: 120, color: CYAN,    op: 0.60 },
];

// ─── Star tier → colour ──────────────────────────────────────────────
function tierColor(streak: number): string {
  if (streak >= 365) return MAGENTA;       // year-binders glow magenta
  if (streak >= 100) return WHITE_BLUE;    // century-anchors glow white-blue
  if (streak >= 21)  return GOLD;          // 3-week+ devotion glows gold
  if (streak >= 7)   return GOLD;          // weekly supernova
  return CYAN;
}

// ─── Single twinkling star ───────────────────────────────────────────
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

// ─── Central ∞ glyph that breathes ───────────────────────────────────
function CenterInfinity({ sigilText, sigilColor }: { sigilText?: string; sigilColor?: string }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
  }, [t]);
  const s = useAnimatedStyle(() => ({
    opacity: 0.55 + t.value * 0.40,
    transform: [{ scale: 1 + t.value * 0.18 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.centerInf,
        { left: CX - 50, top: CY - 50 },
        s,
      ]}
    >
      <Text style={styles.centerInfTxt}>∞</Text>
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

  // load top activated hashes — each becomes an ascension supernova
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BACKEND_URL}/api/lumina/upgrade/top-hashes?limit=64`);
        if (!r.ok) return;
        const j = await r.json();
        const list = (j.hashes || []) as Array<{ hash: string; count: number }>;
        if (!list.length) return;
        const palette = [GOLD, MAGENTA, WHITE_BLUE, CYAN, "#b478ff", "#7fffd4", "#ff9ff3"];
        // Place each on a Fibonacci-spread spiral, offset from the day-stars
        // so they form an ascended outer ring.  Bigger count → bigger star.
        const maxCnt = Math.max(...list.map(x => x.count), 1);
        const novae: AscendedNova[] = list.map((h, i) => {
          const ang = i * GOLDEN_ANGLE + Math.PI / 5; // offset from day-stars
          const radNorm = Math.sqrt((i + 0.5) / list.length);
          const radius = radNorm * MAX_R * 0.92 + MAX_R * 0.18;
          const x = CX + Math.cos(ang) * radius;
          const y = CY + Math.sin(ang) * radius * 0.78;
          const norm = h.count / maxCnt;
          const r = 1.4 + norm * 4.2;
          // deterministic color by hash hex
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

  // load the user's deterministic sigil from their anonymous_id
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
    } catch {
      // silent — offline tolerated
    } finally {
      setLoaded(true);
    }
  }, [sid]);

  useEffect(() => { load(); }, [load]);

  // ─── Place each real day star on the golden-angle spiral ────────────
  const positioned = useMemo(() => {
    return stars.map((s, i) => {
      // i=0 is the OLDEST day (center), newer days spiral outward
      // We invert so newest is at center (most recent gets attention)
      const idx = stars.length - 1 - i;
      const a = SPIRAL_A;
      const r = a * Math.sqrt(idx + 1);
      const ang = idx * GOLDEN_ANGLE;
      const x = CX + Math.cos(ang) * r;
      const y = CY + Math.sin(ang) * r;
      return { ...s, x, y, idx };
    });
  }, [stars]);

  if (!loaded) return null;

  const showInfinity = (streak ?? 0) >= 100 || stars.length >= 7 || (stars[stars.length - 1]?.streak_len ?? 0) >= 100;

  if (stars.length === 0) {
    // Even with zero days, show the nebula so it never feels empty
    return (
      <View style={styles.wrap} testID="soul-constellation-empty">
        <View style={styles.headerRow}>
          <Text style={styles.title}>SOUL CONSTELLATION</Text>
          <Text style={styles.count}>∅ days</Text>
        </View>
        <View style={styles.galaxyBox}>
          {/* nebula + micro-stars only */}
          <Svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
            <Defs>
              {NEBULAE.map((n, i) => (
                <RadialGradient key={`ng-${i}`} id={`neb-${i}`} cx="0.5" cy="0.5" r="0.5">
                  <Stop offset="0%" stopColor={n.color} stopOpacity={String(n.op)} />
                  <Stop offset="55%" stopColor={n.color} stopOpacity={String(n.op * 0.35)} />
                  <Stop offset="100%" stopColor={n.color} stopOpacity="0" />
                </RadialGradient>
              ))}
            </Defs>
            {NEBULAE.map((n, i) => (
              <Circle key={`n-${i}`} cx={n.x} cy={n.y} r={n.r} fill={`url(#neb-${i})`} />
            ))}
            {MICRO_STARS.map((m, i) => (
              <Circle key={`m-${i}`} cx={m.x} cy={m.y} r={m.r}
                fill={m.color} fillOpacity={m.op} />
            ))}
          </Svg>
        </View>
        <Text style={styles.empty}>
          your first star appears the moment{"\n"}you receive your first invocation.
        </Text>
      </View>
    );
  }

  const n = stars.length;
  // For long-streak supernovae
  const supernovae = positioned.filter(
    (s) => s.streak_len >= 7 && s.streak_len % 7 === 0,
  );

  return (
    <View style={styles.wrap} testID="soul-constellation">
      <View style={styles.headerRow}>
        <Text style={styles.title}>SOUL CONSTELLATION</Text>
        <Text style={styles.count}>{n} {n === 1 ? "day" : "days"}</Text>
      </View>

      <View style={styles.galaxyBox}>
        <Svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
          <Defs>
            {/* nebula gradients */}
            {NEBULAE.map((nb, i) => (
              <RadialGradient key={`ng-${i}`} id={`neb-${i}`} cx="0.5" cy="0.5" r="0.5">
                <Stop offset="0%" stopColor={nb.color} stopOpacity={String(nb.op)} />
                <Stop offset="55%" stopColor={nb.color} stopOpacity={String(nb.op * 0.35)} />
                <Stop offset="100%" stopColor={nb.color} stopOpacity="0" />
              </RadialGradient>
            ))}
            {/* generic star halo */}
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

          {/* ── Layer 0: Nebula clouds ── */}
          {NEBULAE.map((nb, i) => (
            <Circle key={`n-${i}`} cx={nb.x} cy={nb.y} r={nb.r} fill={`url(#neb-${i})`} />
          ))}

          {/* ── Layer 1: Background micro-stars (static, decorative) ── */}
          {MICRO_STARS.map((m, i) => (
            <Circle
              key={`m-${i}`}
              cx={m.x} cy={m.y} r={m.r}
              fill={m.color}
              fillOpacity={m.op}
            />
          ))}

          {/* ── Layer 2a: Sacred web — consecutive day threads ── */}
          {positioned.map((s, i) => {
            if (i === 0 || !s.consecutive_with_prev) return null;
            const a = positioned[i - 1];
            return (
              <Line
                key={`l-${i}`}
                x1={a.x} y1={a.y}
                x2={s.x} y2={s.y}
                stroke={CYAN}
                strokeWidth={0.6}
                strokeOpacity={0.32}
                strokeLinecap="round"
              />
            );
          })}

          {/* ── Layer 2b: Phi chords between supernovae ── */}
          {supernovae.length >= 2 && supernovae.map((s, i) => {
            if (i === 0) return null;
            const a = supernovae[i - 1];
            return (
              <Line
                key={`sn-${i}`}
                x1={a.x} y1={a.y}
                x2={s.x} y2={s.y}
                stroke={GOLD}
                strokeWidth={0.7}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
            );
          })}

          {/* ── Layer 3: Halos for day-stars (drawn under, no animation) ── */}
          {positioned.map((s, i) => {
            const baseR = 1.6 + Math.min(s.streak_len, 9) * 0.42;
            const haloR = baseR * 3.4;
            const isPeak = s.streak_len >= 3;
            return (
              <Circle
                key={`h-${i}`}
                cx={s.x} cy={s.y} r={haloR}
                fill={isPeak ? "url(#goldHalo)" : "url(#starHalo)"}
              />
            );
          })}

          {/* ── Layer 4: Supernova cross-rays ── */}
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

          {/* ── Layer 4b: ASCENSION SUPERNOVAE — top activated hashes ── */}
          {ascendedNovae.map((nv, i) => {
            const haloR = nv.r * 3.2;
            return (
              <G key={`ascn-${i}`}>
                {/* halo */}
                <Circle cx={nv.x} cy={nv.y} r={haloR}
                  fill={nv.color} fillOpacity={0.10} />
                {/* core */}
                <Circle cx={nv.x} cy={nv.y} r={nv.r}
                  fill={nv.color} fillOpacity={0.85} />
                {/* cross-rays scale with code frequency */}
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

        {/* ── Layer 5: Twinkling day-star cores (Animated overlay) ── */}
        {positioned.map((s, i) => {
          const baseR = 1.6 + Math.min(s.streak_len, 9) * 0.42;
          const color = tierColor(s.streak_len);
          // deterministic phase per star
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

        {/* ── Layer 6: Central ∞ glyph + your digital sigil ── */}
        {showInfinity && <CenterInfinity sigilText={sigil.text} sigilColor={sigil.color} />}
      </View>

      {/* date axis: first and last day */}
      <View style={styles.dateRow}>
        <Text style={styles.date}>{stars[0].day_utc}</Text>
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
  },
  absStar: {
    position: "absolute",
  },
  centerInf: {
    position: "absolute",
    width: 100,
    height: 80,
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
  },
  date: {
    color: CYAN_DIM,
    fontSize: 8,
    letterSpacing: 2,
    fontFamily: MONO,
    opacity: 0.55,
  },
});
