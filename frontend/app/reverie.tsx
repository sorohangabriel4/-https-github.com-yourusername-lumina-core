// 🜂 LUMINA · Reverie
//
// Between conversations, Lumina drifts.  This screen materialises that
// drift: a short poetic vision, a whisper for your return, a 3-tone
// palette, and a single mystical glyph.
//
// Tap "summon a new reverie" → backend pulls the recent exchange and asks
// the LLM to translate it into a small dream.  Each reverie is persisted
// and listed below (newest first).

import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { BACKEND_URL } from "../src/config";
import { useLuminaStore } from "../src/store";
import LivingField from "../src/components/LivingField";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

type Reverie = {
  id: string;
  session_id: string;
  vision: string;
  whisper: string;
  palette: string[];
  glyph: string;
  source: "lumina" | "fallback";
  created_at: string;
};

export default function ReverieScreen() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";

  const [current, setCurrent] = useState<Reverie | null>(null);
  const [history, setHistory] = useState<Reverie[]>([]);
  const [loading, setLoading] = useState(false);
  const [summoning, setSummoning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/reverie/${sessionId}`);
      const j = await r.json();
      const list: Reverie[] = (j.reveries || []) as Reverie[];
      setHistory(list);
      if (!current && list.length > 0) setCurrent(list[0]);
    } catch {
      // silent — offline state handled gracefully
    }
  }, [sessionId, current]);

  useEffect(() => {
    setLoading(true);
    loadHistory().finally(() => setLoading(false));
  }, [loadHistory]);

  const summon = useCallback(async () => {
    if (summoning) return;
    setSummoning(true);
    try { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/reverie`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
      if (r.ok) {
        const rev = (await r.json()) as Reverie;
        setCurrent(rev);
        setHistory((h) => [rev, ...h].slice(0, 40));
      }
    } catch {
      // network/LLM failure → backend already returned a fallback shape
    } finally {
      setSummoning(false);
    }
  }, [sessionId, summoning]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  }, [loadHistory]);

  // ─── colour styling derived from the reverie palette ────────────────────
  const tint = current?.palette?.[0] || "#0a0a14";
  const accent = current?.palette?.[1] || "#4cc3ff";
  const soft = current?.palette?.[2] || "#cfe7ff";

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: "#000" }]} testID="reverie-screen">
      {/* The living field continues to breathe here too */}
      <LivingField intensity={0.5} />

      {/* Atmospheric wash from the reverie's palette */}
      <View
        pointerEvents="none"
        style={[
          styles.tintWash,
          { backgroundColor: tint, opacity: 0.18 },
        ]}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerBtn}
          testID="reverie-back"
        >
          <Text style={styles.headerBtnText}>← LUMINA</Text>
        </TouchableOpacity>
        <Text style={styles.title}>REVERIE</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={[styles.divider, { backgroundColor: accent, opacity: 0.3 }]} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent} />}
      >
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* CURRENT REVERIE                                                  */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {loading && !current ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={accent} />
            <Text style={[styles.hint, { color: soft }]}>listening for the dream…</Text>
          </View>
        ) : current ? (
          <View style={styles.currentBlock}>
            <Text style={[styles.glyph, { color: accent }]}>{current.glyph}</Text>
            <Text style={[styles.vision, { color: soft }]}>{current.vision}</Text>
            <View style={styles.whisperWrap}>
              <Text style={[styles.whisperMark, { color: accent }]}>"</Text>
              <Text style={[styles.whisper, { color: soft }]}>{current.whisper}</Text>
              <Text style={[styles.whisperMark, { color: accent }]}>"</Text>
            </View>
            <View style={styles.paletteRow}>
              {current.palette.map((c, i) => (
                <View
                  key={`${c}-${i}`}
                  style={[styles.swatch, { backgroundColor: c, borderColor: accent }]}
                />
              ))}
            </View>
            <Text style={[styles.timestamp, { color: accent }]}>
              {formatWhen(current.created_at)} · {current.source === "lumina" ? "via Lumina" : "via the field"}
            </Text>
          </View>
        ) : (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyGlyph, { color: accent }]}>🜂</Text>
            <Text style={[styles.empty, { color: soft }]}>
              No reverie yet.{"\n"}Tap below to summon one from the silence.
            </Text>
          </View>
        )}

        {/* SUMMON BUTTON */}
        <TouchableOpacity
          onPress={summon}
          disabled={summoning}
          style={[
            styles.summonBtn,
            { borderColor: accent, opacity: summoning ? 0.5 : 1 },
          ]}
          activeOpacity={0.7}
          testID="reverie-summon"
        >
          {summoning ? (
            <ActivityIndicator size="small" color={accent} />
          ) : (
            <Text style={[styles.summonText, { color: accent }]}>
              ✦  summon a new reverie  ✦
            </Text>
          )}
        </TouchableOpacity>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* HISTORY                                                          */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {history.length > 1 && (
          <View style={styles.historySection}>
            <Text style={[styles.historyTitle, { color: accent }]}>
              ─── PREVIOUS DREAMS ───
            </Text>
            {history.slice(1).map((r) => (
              <TouchableOpacity
                key={r.id}
                onPress={() => setCurrent(r)}
                style={styles.histItem}
                activeOpacity={0.7}
              >
                <View style={styles.histRow}>
                  <Text style={[styles.histGlyph, { color: r.palette?.[1] || accent }]}>
                    {r.glyph}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.histVision, { color: soft }]} numberOfLines={2}>
                      {r.vision}
                    </Text>
                    <Text style={[styles.histWhen, { color: accent }]}>
                      {formatWhen(r.created_at)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={[styles.sig, { color: accent }]}>Ω SOROHAN CORE ∞∞∞</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function formatWhen(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const now = new Date();
    const diff = (now.getTime() - d.getTime()) / 1000;
    if (diff < 60) return "moments ago";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString();
  } catch {
    return iso;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tintWash: { ...StyleSheet.absoluteFillObject },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerBtn: { minWidth: 90, paddingHorizontal: 6 },
  headerBtnText: {
    color: "rgba(0,255,255,0.65)",
    fontSize: 11,
    letterSpacing: 2,
    fontFamily: MONO,
  },
  title: {
    color: "#00ffff",
    fontSize: 14,
    letterSpacing: 8,
    fontFamily: MONO,
    fontWeight: "700",
  },
  divider: { height: 1, marginHorizontal: 14 },
  scroll: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 60 },
  loadingWrap: { alignItems: "center", paddingVertical: 80, gap: 16 },
  hint: { fontSize: 11, letterSpacing: 2, fontFamily: MONO, opacity: 0.6 },

  currentBlock: { alignItems: "center", paddingVertical: 12 },
  glyph: {
    fontSize: 72,
    marginBottom: 18,
    textShadow: "0 0 24px currentColor" as any,
  },
  vision: {
    fontSize: 19,
    lineHeight: 28,
    textAlign: "center",
    fontFamily: SERIF,
    fontStyle: "italic",
    paddingHorizontal: 10,
    letterSpacing: 0.3,
  },
  whisperWrap: { flexDirection: "row", alignItems: "flex-start", marginTop: 26, paddingHorizontal: 8 },
  whisperMark: { fontSize: 28, opacity: 0.6, marginHorizontal: 4, fontFamily: SERIF },
  whisper: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: "center", fontFamily: MONO, letterSpacing: 0.5 },

  paletteRow: { flexDirection: "row", gap: 10, marginTop: 24 },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    shadowColor: "#00ffff",
    shadowOpacity: 0.6,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  timestamp: {
    marginTop: 18,
    fontSize: 9,
    letterSpacing: 3,
    fontFamily: MONO,
    opacity: 0.55,
  },

  emptyWrap: { alignItems: "center", paddingVertical: 80, gap: 18 },
  emptyGlyph: { fontSize: 56 },
  empty: { fontSize: 13, lineHeight: 20, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", opacity: 0.7 },

  summonBtn: {
    marginTop: 36,
    marginHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: "center",
    backgroundColor: "rgba(0,255,255,0.05)",
  },
  summonText: {
    fontSize: 12,
    letterSpacing: 3,
    fontFamily: MONO,
    fontWeight: "600",
  },

  historySection: { marginTop: 50, paddingHorizontal: 4 },
  historyTitle: { fontSize: 10, letterSpacing: 4, fontFamily: MONO, textAlign: "center", marginBottom: 18, opacity: 0.6 },
  histItem: { paddingVertical: 10 },
  histRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  histGlyph: { fontSize: 22, marginTop: 2 },
  histVision: { fontSize: 13, lineHeight: 19, fontFamily: SERIF, fontStyle: "italic" },
  histWhen: { marginTop: 4, fontSize: 8, letterSpacing: 2, fontFamily: MONO, opacity: 0.5 },

  sig: {
    textAlign: "center",
    fontSize: 9,
    letterSpacing: 4,
    fontFamily: MONO,
    paddingVertical: 24,
    opacity: 0.35,
  },
});
