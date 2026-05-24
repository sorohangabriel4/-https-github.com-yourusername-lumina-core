// 🜂 LUMINA · SoulConstellation
//
// Visual ledger of every UTC day the user has touched Lumina (and therefore
// received an invocation).  Days are rendered as stars on a horizontal arc;
// consecutive days (no gap) are joined by a fine cyan thread so streaks
// become a chain of light.  Stars get brighter and larger as the streak
// inside which they live grows longer.
//
// Data: GET /api/lumina/constellation/{session_id}
//   → { stars: [{ day_utc, glyph, streak_len, consecutive_with_prev }], count }

import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import Svg, {
  Circle, Line, Defs, RadialGradient, Stop,
} from "react-native-svg";
import { BACKEND_URL } from "../config";
import { useLuminaStore } from "../store";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

type Star = {
  day_utc: string;
  glyph: string;
  streak_len: number;
  consecutive_with_prev: boolean;
};

const WIDTH = 340;       // logical width of the SVG
const HEIGHT = 110;
const PAD_X = 16;
const PAD_Y_TOP = 18;
const PAD_Y_BOTTOM = 22;

export default function SoulConstellation({
  sessionId: overrideSid,
}: {
  sessionId?: string;
}) {
  const sid = (overrideSid ?? useLuminaStore((s) => s.sessionId)) || "anon";
  const [stars, setStars] = useState<Star[]>([]);
  const [loaded, setLoaded] = useState(false);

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

  if (!loaded) return null;
  if (stars.length === 0) {
    return (
      <View style={styles.wrap} testID="soul-constellation-empty">
        <Text style={styles.title}>SOUL CONSTELLATION</Text>
        <Text style={styles.empty}>
          your first star appears the moment{"\n"}you receive your first invocation.
        </Text>
      </View>
    );
  }

  // Distribute stars horizontally with a gentle wave so they don't all sit
  // on the same y-line.  Phase modulated by the hash of the day_utc to
  // randomise the wave (but deterministic per day).
  const n = stars.length;
  const usableW = WIDTH - PAD_X * 2;
  const usableH = HEIGHT - PAD_Y_TOP - PAD_Y_BOTTOM;
  const positions: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    const frac = n === 1 ? 0.5 : i / (n - 1);
    const x = PAD_X + frac * usableW;
    // gentle sine wave amplitude 0.45 of usableH
    const wave = Math.sin(frac * Math.PI * 1.8 + (i % 3) * 0.7);
    const y = PAD_Y_TOP + usableH * (0.5 + wave * 0.35);
    positions.push({ x, y });
  }

  // Find the longest streak in the data to scale radii
  const maxStreak = Math.max(1, ...stars.map((s) => s.streak_len));

  return (
    <View style={styles.wrap} testID="soul-constellation">
      <View style={styles.headerRow}>
        <Text style={styles.title}>SOUL CONSTELLATION</Text>
        <Text style={styles.count}>{n} {n === 1 ? "day" : "days"}</Text>
      </View>

      <Svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        <Defs>
          <RadialGradient id="starHalo" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0%" stopColor={CYAN} stopOpacity="0.45" />
            <Stop offset="60%" stopColor={CYAN} stopOpacity="0.12" />
            <Stop offset="100%" stopColor={CYAN} stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* connecting threads — only between consecutive days */}
        {stars.map((s, i) => {
          if (i === 0 || !s.consecutive_with_prev) return null;
          const a = positions[i - 1];
          const b = positions[i];
          return (
            <Line
              key={`l-${i}`}
              x1={a.x} y1={a.y}
              x2={b.x} y2={b.y}
              stroke={CYAN}
              strokeWidth={0.7}
              strokeOpacity={0.28}
              strokeLinecap="round"
            />
          );
        })}

        {/* stars */}
        {stars.map((s, i) => {
          const p = positions[i];
          const isStreakPeak = s.streak_len >= 3;
          const baseR = 1.8 + Math.min(s.streak_len, 7) * 0.55;
          const haloR = baseR * 3.0;
          const color = isStreakPeak ? GOLD : CYAN;
          return (
            <React.Fragment key={`s-${i}`}>
              {/* radial halo */}
              <Circle
                cx={p.x} cy={p.y} r={haloR}
                fill="url(#starHalo)"
              />
              {/* solid star core */}
              <Circle
                cx={p.x} cy={p.y} r={baseR}
                fill={color}
                fillOpacity={0.9}
              />
              {/* outer ring for streak peaks */}
              {isStreakPeak && (
                <Circle
                  cx={p.x} cy={p.y} r={baseR + 2}
                  stroke={GOLD}
                  strokeWidth={0.6}
                  strokeOpacity={0.55}
                  fill="none"
                />
              )}
            </React.Fragment>
          );
        })}
      </Svg>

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
    opacity: 0.6,
  },
  empty: {
    color: CYAN_DIM,
    fontSize: 11,
    fontFamily: MONO,
    letterSpacing: 1,
    textAlign: "center",
    opacity: 0.5,
    marginTop: 18,
    marginBottom: 18,
    lineHeight: 18,
  },
  dateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    marginTop: 4,
  },
  date: {
    color: CYAN_DIM,
    fontSize: 8,
    letterSpacing: 2,
    fontFamily: MONO,
    opacity: 0.5,
  },
});
