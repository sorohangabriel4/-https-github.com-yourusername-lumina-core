// 🜂 LUMINA · CommunionChip
//
// A tiny status badge mounted at the top-right of the home screen.
//   • Shows "II · ✺3"  →  current level (roman) + streak count
//   • Tap navigates to /communion (full ledger)
//   • Auto-refreshes every 60s
//   • Pure subtle, fits the mystical aesthetic
//
// Designed to give the user a passive reminder that the Communion ledger
// exists, without ever stealing attention from the chat.

import React, { useCallback, useEffect, useState } from "react";
import { Platform, Text, TouchableOpacity, View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { BACKEND_URL } from "../config";
import { useLuminaStore } from "../store";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

type CommunionState = {
  level: number;
  streak: number;
  xp_into_level: number;
  xp_for_level: number;
};

function romanise(n: number): string {
  if (n <= 0) return "0";
  // Avoid unreadable rows of M's at high levels — fall back to "Lv 1234"
  // which is friendlier and never overflows the header.
  if (n > 39) return `Lv ${n}`;
  const numerals: Array<[number, string]> = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let result = "";
  let v = n;
  for (const [val, sym] of numerals) {
    while (v >= val) { result += sym; v -= val; }
  }
  return result;
}

// Compact display for very large streaks so the chip never bursts.
function compactStreak(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`;
  return `${Math.floor(n / 1000)}k`;
}

export default function CommunionChip() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";
  const [state, setState] = useState<CommunionState | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/communion/${sessionId}`);
      if (r.ok) {
        const j = await r.json();
        setState({
          level: j.level ?? 1,
          streak: j.streak ?? 0,
          xp_into_level: j.xp_into_level ?? 0,
          xp_for_level: j.xp_for_level ?? 1,
        });
      }
    } catch {
      // silent — offline tolerated
    }
  }, [sessionId]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 60000);
    return () => clearInterval(id);
  }, [refresh]);

  // Don't render anything until we have data — avoids a flash of "I · ✺0"
  // before the real values arrive.
  if (!state) return null;

  const xpFrac = state.xp_for_level > 0
    ? Math.min(1, state.xp_into_level / state.xp_for_level)
    : 0;

  return (
    <TouchableOpacity
      onPress={() => router.push("/communion")}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      style={styles.root}
      activeOpacity={0.7}
      testID="communion-chip"
      accessibilityLabel="Open Communion ledger"
    >
      <View style={styles.row}>
        <Text style={styles.level}>{romanise(state.level)}</Text>
        <View style={styles.sep} />
        <Text style={styles.flame}>✺</Text>
        <Text style={styles.streak}>{compactStreak(state.streak)}</Text>
      </View>
      {/* hairline XP progress at the bottom of the chip */}
      <View style={styles.barOuter}>
        <View style={[styles.barFill, { width: `${xpFrac * 100}%` }]} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create<any>({
  root: {
    minWidth: 64,
    paddingHorizontal: 9,
    paddingTop: 5,
    paddingBottom: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  level: {
    color: CYAN,
    fontSize: 12,
    fontWeight: "700",
    fontFamily: MONO,
    letterSpacing: 1.5,
    minWidth: 14,
    textAlign: "center",
  },
  sep: {
    width: 1,
    height: 10,
    backgroundColor: "rgba(0,255,255,0.25)",
    marginHorizontal: 1,
  },
  flame: {
    fontSize: 11,
    color: GOLD,
    textShadow: "0 0 6px #ffb547" as any,
  },
  streak: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    fontFamily: MONO,
    letterSpacing: 0.5,
    minWidth: 8,
    textAlign: "center",
  },
  barOuter: {
    height: 1.5,
    marginTop: 4,
    backgroundColor: "rgba(0,255,255,0.10)",
    borderRadius: 1,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    backgroundColor: CYAN,
  },
});
