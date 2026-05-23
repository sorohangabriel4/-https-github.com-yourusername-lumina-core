// 🩺 /health — Lumina diagnostics
//
// One glanceable screen, the full state of every subsystem.
//
// SERVER side (GET /api/health):
//   • MongoDB ping
//   • Personas store
//   • LLM key (GPT-5.1)
//   • Oracle Surface OS asset
//   • Desktop builds (Windows zip, Linux AppImage, Linux tar)
//   • System prompts loaded
//   • Backend process
//   • Safety rule embedded
//   • Persistent memory (facts + messages counts)
//   • LLM live ping → only when DEEP toggle is on
//
// CLIENT side (computed in-app):
//   • Soul Signature live hash + identity bundle (name, days known, exchanges, stones)
//   • Online / Offline detection
//   • Service Worker (PWA) registration
//   • AsyncStorage read/write probe
//   • Build mode (web / native, dev / prod)
//   • Backend URL resolution
//
// Pure presence, no navigation buttons. Pull down to refresh. Hit DEEP to ping
// the LLM. Tap any row to copy its detail.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
  Animated, Easing, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import readSoulSignature, { SoulSignature, formatSig } from "../src/soulSignature";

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

function Dot({ status, big = false }: { status: Check["status"]; big?: boolean }) {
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
  const size = big ? 22 : 18;
  const inner = big ? 10 : 8;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: size, height: size, borderRadius: size / 2,
          backgroundColor: color,
          opacity,
          transform: [{ scale }],
        }}
      />
      <View style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: color, shadowColor: color, shadowOpacity: 1, shadowRadius: 6 }} />
    </View>
  );
}

// ─── client-side probes ─────────────────────────────────────────────────────

async function probeClient(): Promise<Check[]> {
  const out: Check[] = [];
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

  // 1) Online / offline
  let online = true;
  try {
    if (typeof navigator !== "undefined" && "onLine" in navigator) {
      online = !!navigator.onLine;
    }
  } catch {}
  out.push({
    name: "Network",
    status: online ? "ok" : "down",
    detail: online ? "online" : "offline — local brain takes over",
    latency_ms: 0,
  });

  // 2) Backend URL resolution
  out.push({
    name: "Backend URL",
    status: BACKEND_URL ? "ok" : "degraded",
    detail: BACKEND_URL || "EXPO_PUBLIC_BACKEND_URL not set — relative paths only",
    latency_ms: 0,
  });

  // 3) AsyncStorage probe
  const t0 = now();
  try {
    const k = "__lumina_health_probe__";
    const v = `ok-${Date.now()}`;
    await AsyncStorage.setItem(k, v);
    const got = await AsyncStorage.getItem(k);
    await AsyncStorage.removeItem(k);
    out.push({
      name: "AsyncStorage",
      status: got === v ? "ok" : "degraded",
      detail: got === v ? "read/write round-trip verified" : `mismatch (${got})`,
      latency_ms: Math.round(now() - t0),
    });
  } catch (e: any) {
    out.push({
      name: "AsyncStorage",
      status: "down",
      detail: String(e?.message ?? e).slice(0, 100),
      latency_ms: Math.round(now() - t0),
    });
  }

  // 4) Service Worker (PWA)
  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const reg = await (navigator as any).serviceWorker.getRegistration();
      out.push({
        name: "Service Worker (PWA)",
        status: reg ? "ok" : "degraded",
        detail: reg ? `active scope: ${reg.scope}` : "not registered — first install pending",
        latency_ms: 0,
      });
    } else {
      out.push({
        name: "Service Worker (PWA)",
        status: "ok",
        detail: `native runtime — SW not applicable (${Platform.OS})`,
        latency_ms: 0,
      });
    }
  } catch (e: any) {
    out.push({
      name: "Service Worker (PWA)",
      status: "degraded",
      detail: String(e?.message ?? e).slice(0, 100),
      latency_ms: 0,
    });
  }

  // 5) Build mode
  out.push({
    name: "Build mode",
    status: "ok",
    detail: `${Platform.OS} · ${__DEV__ ? "dev" : "prod"} · ${typeof window !== "undefined" ? "web/PWA" : "native"}`,
    latency_ms: 0,
  });

  return out;
}

export default function HealthScreen() {
  const router = useRouter();
  const [health, setHealth] = useState<Health | null>(null);
  const [clientChecks, setClientChecks] = useState<Check[]>([]);
  const [sig, setSig] = useState<SoulSignature | null>(null);
  const [err, setErr] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deep, setDeep] = useState(false);
  const [pingingLLM, setPingingLLM] = useState(false);

  const fetchAll = useCallback(async (useDeep: boolean) => {
    setErr("");
    if (useDeep) setPingingLLM(true);
    try {
      const url = `${BACKEND_URL}/api/health${useDeep ? "?deep=1" : ""}`;
      const [res, client, soul] = await Promise.all([
        fetch(url, { cache: "no-store" }),
        probeClient(),
        readSoulSignature().catch(() => null),
      ]);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const j = (await res.json()) as Health;
      setHealth(j);
      setClientChecks(client);
      setSig(soul);
    } catch (e: any) {
      setErr(e?.message ?? "unreachable");
      // still try to populate client-side
      try { setClientChecks(await probeClient()); } catch {}
      try { setSig(await readSoulSignature()); } catch {}
    } finally {
      setLoading(false);
      setRefreshing(false);
      setPingingLLM(false);
    }
  }, []);

  useEffect(() => { fetchAll(false); }, [fetchAll]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAll(deep);
  }, [fetchAll, deep]);

  const toggleDeep = useCallback(() => {
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    const next = !deep;
    setDeep(next);
    fetchAll(next);
  }, [deep, fetchAll]);

  const merged: Check[] = [...(health?.checks ?? []), ...clientChecks];
  const overall: Check["status"] = (() => {
    if (err) return "down";
    if (merged.some((c) => c.status === "down")) return "down";
    if (merged.some((c) => c.status === "degraded")) return "degraded";
    return "ok";
  })();

  const okCount = merged.filter((c) => c.status === "ok").length;

  // soul signature formatted for the banner
  const sigLines = sig ? formatSig(sig) : null;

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
        <TouchableOpacity
          onPress={toggleDeep}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={[styles.deepBtn, deep && styles.deepBtnActive]}
        >
          <Text style={[styles.deepBtnText, deep && styles.deepBtnTextActive]}>
            {pingingLLM ? "…" : deep ? "● DEEP" : "○ DEEP"}
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.divider} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CYAN} />}
      >
        {/* OVERALL BANNER */}
        <View style={[styles.overallBanner, { borderColor: statusColor(overall) }]}>
          <Dot status={overall} big />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={[styles.overallText, { color: statusColor(overall) }]}>
              {overall === "ok" ? "all systems nominal" : overall === "degraded" ? "degraded — some signals soft" : "down — needs attention"}
            </Text>
            {health ? (
              <Text style={styles.overallMeta}>
                {okCount}/{merged.length} ok · {health.total_latency_ms}ms · v{health.version}{deep ? " · deep" : ""}
              </Text>
            ) : err ? (
              <Text style={[styles.overallMeta, { color: RED }]}>{err}</Text>
            ) : (
              <Text style={styles.overallMeta}>polling…</Text>
            )}
          </View>
        </View>

        {/* SOUL SIGNATURE banner */}
        {sigLines && (
          <View style={styles.soulBanner}>
            <Text style={styles.soulLabel}>SOUL SIGNATURE</Text>
            <Text style={styles.soulHash}>~ {sig?.signatureHash} ~</Text>
            <View style={styles.soulRow}>
              <Text style={styles.soulLine}>{sigLines.identityLine}</Text>
              <Text style={styles.soulLine}>{sigLines.exchangeLine}</Text>
            </View>
            <View style={styles.soulRow}>
              <Text style={styles.soulLine}>{sigLines.bondLine}</Text>
              <Text style={styles.soulLine}>{sigLines.stonesLine}</Text>
            </View>
          </View>
        )}

        {/* SERVER section header */}
        <Text style={styles.sectionLabel}>SERVER</Text>

        {/* CHECK ROWS — server */}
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

        {/* CLIENT section header */}
        {clientChecks.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { marginTop: 18 }]}>CLIENT</Text>
            {clientChecks.map((c) => (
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
            ))}
          </>
        )}

        {/* FOOTER */}
        {health && (
          <Text style={styles.timestamp}>
            measured {new Date(health.timestamp).toLocaleString()}
          </Text>
        )}
        <Text style={styles.hint}>
          pull down to refresh · tap DEEP to ping the LLM
        </Text>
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
  deepBtn: {
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 6, borderWidth: 1, borderColor: "rgba(0,255,255,0.25)",
    minWidth: 80, alignItems: "center",
  },
  deepBtnActive: {
    borderColor: CYAN,
    backgroundColor: "rgba(0,255,255,0.08)",
  },
  deepBtnText: {
    color: CYAN_DIM, fontSize: 9, letterSpacing: 2, fontFamily: MONO, fontWeight: "700",
  },
  deepBtnTextActive: {
    color: CYAN,
  },

  divider: { height: 1, backgroundColor: "rgba(0,255,255,0.10)" },

  scrollContent: { padding: 16, paddingBottom: 60 },

  overallBanner: {
    flexDirection: "row", alignItems: "center",
    padding: 16, marginBottom: 14,
    borderRadius: 12, borderWidth: 1,
    backgroundColor: "rgba(0,255,255,0.04)",
  },
  overallText: {
    fontSize: 14, fontWeight: "700", letterSpacing: 1.5, fontFamily: MONO,
  },
  overallMeta: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 1, marginTop: 4, fontFamily: MONO,
  },

  soulBanner: {
    padding: 14, marginBottom: 18,
    borderRadius: 10, borderWidth: 1, borderColor: "rgba(255,215,107,0.35)",
    backgroundColor: "rgba(255,215,107,0.04)",
  },
  soulLabel: {
    color: AMBER, fontSize: 9, letterSpacing: 4, fontFamily: MONO, fontWeight: "700",
  },
  soulHash: {
    color: "#fff", fontSize: 16, letterSpacing: 3, fontFamily: MONO, fontWeight: "700",
    marginTop: 4, marginBottom: 10,
    textShadowColor: AMBER, textShadowRadius: 6,
  },
  soulRow: {
    flexDirection: "row", justifyContent: "space-between",
    marginTop: 2,
  },
  soulLine: {
    color: "rgba(255,215,107,0.75)", fontSize: 10, letterSpacing: 1, fontFamily: MONO,
  },

  sectionLabel: {
    color: "rgba(0,255,255,0.40)", fontSize: 9, letterSpacing: 5,
    fontFamily: MONO, fontWeight: "700",
    marginBottom: 8, marginTop: 4,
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
