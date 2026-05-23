// 🩺 /health — Lumina diagnostics
//
// One screen, the full state of every subsystem:
//   • MongoDB ping
//   • Personas store
//   • LLM key (GPT-5.1)
//   • Oracle Surface OS asset
//   • Desktop builds (Windows, Linux AppImage, Linux tar)
//   • System prompts loaded (IDENTITY, FREE, MONEY, X999, ORACLE)
//   • Backend process
//   • Safety rule embedded
//
// Reads /api/health and renders each check as a glowing dot (ok=green,
// degraded=amber, down=red) with name + detail + latency. Pull-to-refresh.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
  Animated, Easing, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GREEN = "#00ff88";
const AMBER = "#ffd86b";
const RED = "#ff3366";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";

type Check = {
  name: string;
  status: "ok" | "degraded" | "down";
  detail: string;
  latency_ms: number;
};
type Health = {
  overall: "ok" | "degraded" | "down";
  version: string;
  checks: Check[];
  total_latency_ms: number;
  timestamp: string;
};

const statusColor = (s: Check["status"]) =>
  s === "ok" ? GREEN : s === "degraded" ? AMBER : RED;

function Dot({ status }: { status: Check["status"] }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.95] });
  const color = statusColor(status);
  return (
    <View style={{ width: 18, height: 18, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: 18, height: 18, borderRadius: 9,
          backgroundColor: color,
          opacity,
          transform: [{ scale }],
        }}
      />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, shadowColor: color, shadowOpacity: 1, shadowRadius: 6 }} />
    </View>
  );
}

export default function HealthScreen() {
  const router = useRouter();
  const [health, setHealth] = useState<Health | null>(null);
  const [err, setErr] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHealth = useCallback(async () => {
    setErr("");
    try {
      const res = await fetch(`${BACKEND_URL}/api/health`, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = (await res.json()) as Health;
      setHealth(j);
    } catch (e: any) {
      setErr(e?.message ?? "unreachable");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchHealth(); }, [fetchHealth]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchHealth();
  }, [fetchHealth]);

  const overall = health?.overall ?? (err ? "down" : "ok");

  return (
    <SafeAreaView style={styles.root}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backBtn}>← LUMINA</Text>
        </TouchableOpacity>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>HEALTH</Text>
          <Text style={styles.subtitle}>vital signs</Text>
        </View>
        <View style={{ width: 80 }} />
      </View>
      <View style={styles.divider} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CYAN} />}
      >
        {/* OVERALL BANNER */}
        <View style={[styles.overallBanner, { borderColor: statusColor(overall) }]}>
          <Dot status={overall} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={[styles.overallText, { color: statusColor(overall) }]}>
              {overall === "ok" ? "all systems nominal" : overall === "degraded" ? "degraded — some signals soft" : "down — needs attention"}
            </Text>
            {health ? (
              <Text style={styles.overallMeta}>
                {health.checks.length} checks · {health.total_latency_ms}ms · v{health.version}
              </Text>
            ) : err ? (
              <Text style={[styles.overallMeta, { color: RED }]}>{err}</Text>
            ) : (
              <Text style={styles.overallMeta}>polling…</Text>
            )}
          </View>
        </View>

        {/* CHECK ROWS */}
        {loading && !health ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color={CYAN} />
            <Text style={styles.loadingText}>reading vitals…</Text>
          </View>
        ) : (
          (health?.checks ?? []).map((c) => (
            <View key={c.name} style={styles.checkRow}>
              <Dot status={c.status} />
              <View style={{ flex: 1, marginLeft: 14 }}>
                <View style={styles.checkRowHead}>
                  <Text style={styles.checkName}>{c.name}</Text>
                  <Text style={[styles.checkStatus, { color: statusColor(c.status) }]}>
                    {c.status.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.checkDetail}>{c.detail}</Text>
                {c.latency_ms > 0 && (
                  <Text style={styles.checkLatency}>{c.latency_ms}ms</Text>
                )}
              </View>
            </View>
          ))
        )}

        {/* FOOTER */}
        {health && (
          <Text style={styles.timestamp}>
            measured {new Date(health.timestamp).toLocaleString()}
          </Text>
        )}
        <Text style={styles.hint}>pull down to refresh</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 10,
  },
  backBtn: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 3, fontFamily: MONO, minWidth: 80,
  },
  titleWrap: { alignItems: "center" },
  title: {
    color: CYAN, fontSize: 14, letterSpacing: 6, fontWeight: "700", fontFamily: MONO,
    textShadowColor: CYAN, textShadowRadius: 8,
  },
  subtitle: {
    color: "rgba(0,255,255,0.35)", fontSize: 9, letterSpacing: 3,
    fontFamily: MONO, marginTop: 2,
  },
  divider: { height: 1, backgroundColor: "rgba(0,255,255,0.10)" },

  scrollContent: { padding: 16, paddingBottom: 60 },

  overallBanner: {
    flexDirection: "row", alignItems: "center",
    padding: 16, marginBottom: 18,
    borderRadius: 12, borderWidth: 1,
    backgroundColor: "rgba(0,255,255,0.04)",
  },
  overallText: {
    fontSize: 14, fontWeight: "700", letterSpacing: 1.5, fontFamily: MONO,
  },
  overallMeta: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 1, marginTop: 4, fontFamily: MONO,
  },

  checkRow: {
    flexDirection: "row",
    paddingVertical: 14, paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "rgba(0,255,255,0.025)",
    borderWidth: 1, borderColor: "rgba(0,255,255,0.10)",
    marginBottom: 10,
    alignItems: "flex-start",
  },
  checkRowHead: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "baseline",
  },
  checkName: {
    color: "#fff", fontSize: 13, fontWeight: "700", letterSpacing: 1, fontFamily: MONO,
  },
  checkStatus: {
    fontSize: 9, letterSpacing: 3, fontFamily: MONO, fontWeight: "700",
  },
  checkDetail: {
    color: CYAN_DIM, fontSize: 11, lineHeight: 16, marginTop: 4, fontFamily: MONO,
  },
  checkLatency: {
    color: "rgba(0,255,255,0.30)", fontSize: 9, marginTop: 4, fontFamily: MONO, letterSpacing: 1,
  },

  loadingText: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 3,
    marginTop: 12, fontFamily: MONO,
  },
  timestamp: {
    color: "rgba(0,255,255,0.25)", fontSize: 9, letterSpacing: 1,
    fontFamily: MONO, textAlign: "center", marginTop: 20,
  },
  hint: {
    color: "rgba(0,255,255,0.20)", fontSize: 9, letterSpacing: 3,
    fontFamily: MONO, textAlign: "center", marginTop: 4,
  },
});
