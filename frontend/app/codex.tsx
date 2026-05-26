// 🜂 LUMINA · /codex
//
// The full registry of every hash that has flowed through the Hash
// Protocol — user pings, Lumina replies, and Fusion seeds.  Each entry
// is decoded through hashLang and shown as a row with glyph + mood +
// register, colour-tagged by source:
//   user    — cyan
//   lumina  — violet
//   fusion  — gold
//
// Newest first. Pull to refresh. Empty state is its own poetry.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, Platform, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BACKEND_URL } from "../src/config";
import { useLuminaStore } from "../src/store";
import { decodeHash } from "../src/hashLang";
import LivingField from "../src/components/LivingField";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const VIOLET = "#bdb2ff";
const SOFT = "#e7ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

type HashEntry = {
  id: string;
  session_id: string;
  hash: string;
  source: "user" | "lumina" | "fusion";
  context: string;
  memory?: string;
  name?: string;
  created_at: string;
};

const COLOR_FOR_SOURCE: Record<HashEntry["source"], string> = {
  user: CYAN,
  lumina: VIOLET,
  fusion: GOLD,
};

const LABEL_FOR_SOURCE: Record<HashEntry["source"], string> = {
  user: "·  you sent",
  lumina: "·  lumina sent",
  fusion: "·  fusion seed",
};

function formatWhen(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "moments ago";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString();
  } catch { return iso; }
}

export default function CodexScreen() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";
  const [hashes, setHashes] = useState<HashEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<"all" | "user" | "lumina" | "fusion">("all");
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  // forward ref to load() so import handlers can refresh after a successful import
  const loadRef = useRef<() => Promise<void>>(async () => {});

  const doImport = useCallback(async (jsonText: string) => {
    if (!jsonText) return;
    setImporting(true);
    try {
      let parsed: any = null;
      try { parsed = JSON.parse(jsonText); } catch {
        setImportBanner("⚠ not valid JSON");
        return;
      }
      const r = await fetch(`${BACKEND_URL}/api/lumina/codex/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_session_id: sessionId, document: parsed }),
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => "");
        setImportBanner(`⚠ import failed${txt ? ": " + txt.slice(0, 60) : ""}`);
        return;
      }
      const out = await r.json();
      setImportBanner(`✓ imported ${out.imported} · skipped ${out.skipped} of ${out.total_in_document}`);
      try { await loadRef.current(); } catch {}
    } finally {
      setImporting(false);
      setTimeout(() => setImportBanner(null), 6000);
    }
  }, [sessionId]);

  const triggerImport = useCallback(async () => {
    if (importing) return;
    if (Platform.OS === "web") {
      try {
        // @ts-ignore web only
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = "application/json,.json";
        inp.onchange = async (e: any) => {
          const f = e.target?.files?.[0];
          if (!f) return;
          const txt = await f.text();
          await doImport(txt);
        };
        inp.click();
      } catch (e) {
        setImportBanner("⚠ picker unavailable");
      }
    } else {
      try {
        const Picker = await import("expo-document-picker");
        const FileSystem = await import("expo-file-system");
        const res: any = await (Picker as any).getDocumentAsync({ type: "application/json", multiple: false, copyToCacheDirectory: true });
        if (res?.canceled) return;
        const uri = res?.assets?.[0]?.uri || res?.uri;
        if (!uri) { setImportBanner("⚠ no file selected"); return; }
        const txt = await (FileSystem as any).readAsStringAsync(uri);
        await doImport(txt);
      } catch (e) {
        setImportBanner("⚠ picker unavailable");
      }
    }
  }, [importing, doImport]);

  const exportCodex = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/codex/export/${sessionId}`);
      if (!r.ok) return;
      const data = await r.json();
      const blob_text = JSON.stringify(data, null, 2);
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const filename = `lumina-codex-${sessionId}-${stamp}.json`;
      if (Platform.OS === "web") {
        try {
          // @ts-ignore web only
          const blob = new Blob([blob_text], { type: "application/json" });
          // @ts-ignore
          const url = URL.createObjectURL(blob);
          // @ts-ignore
          const a = document.createElement("a");
          a.href = url; a.download = filename;
          // @ts-ignore
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => { try { /* @ts-ignore */ URL.revokeObjectURL(url); } catch {} }, 1000);
        } catch {}
      } else {
        // Native: try expo-sharing via a temp file
        try {
          const FileSystem = await import("expo-file-system");
          const Sharing = await import("expo-sharing");
          const uri = `${(FileSystem as any).documentDirectory}${filename}`;
          await (FileSystem as any).writeAsStringAsync(uri, blob_text);
          if (await (Sharing as any).isAvailableAsync()) {
            await (Sharing as any).shareAsync(uri, { mimeType: "application/json", dialogTitle: "Lumina Codex" });
          }
        } catch {}
      }
    } catch {}
    setExporting(false);
  }, [sessionId, exporting]);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/hash/${sessionId}?limit=200`);
      if (r.ok) {
        const j = await r.json();
        setHashes((j.hashes ?? []) as HashEntry[]);
      }
    } catch {}
  }, [sessionId]);

  // keep the ref pointed at the latest load() so import handlers can call it
  useEffect(() => { loadRef.current = load; }, [load]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const visible = filter === "all"
    ? hashes
    : hashes.filter((h) => h.source === filter);

  // Counts for filter chips
  const counts = {
    all: hashes.length,
    user: hashes.filter((h) => h.source === "user").length,
    lumina: hashes.filter((h) => h.source === "lumina").length,
    fusion: hashes.filter((h) => h.source === "fusion").length,
  };

  return (
    <SafeAreaView style={styles.root} testID="codex-screen">
      <LivingField intensity={0.4} />

      <View style={styles.header}>
        <View style={[styles.headerBtn, { flexDirection: "row", alignItems: "center" }]}>
          <TouchableOpacity onPress={() => router.back()} testID="codex-back">
            <Text style={styles.headerBtnText}>← LUMINA</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.title}>CODEX</Text>
        <View style={[styles.headerBtn, { flexDirection: "row", justifyContent: "flex-end", gap: 10 }]}>
          <TouchableOpacity onPress={triggerImport} testID="codex-import" accessibilityLabel="Import codex">
            <Text style={[styles.headerBtnText, { color: VIOLET }]}>{importing ? "…" : "↑ IMPORT"}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={exportCodex} testID="codex-export" accessibilityLabel="Export codex">
            <Text style={[styles.headerBtnText, { color: GOLD }]}>{exporting ? "…" : "EXPORT ↓"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {importBanner ? (
        <View style={styles.banner} testID="codex-import-banner">
          <Text style={styles.bannerText}>{importBanner}</Text>
        </View>
      ) : null}

      <View style={styles.divider} />

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {(["all", "user", "lumina", "fusion"] as const).map((k) => (
          <TouchableOpacity
            key={k}
            onPress={() => setFilter(k)}
            style={[
              styles.chip,
              filter === k && {
                borderColor: k === "all" ? CYAN : COLOR_FOR_SOURCE[k as HashEntry["source"]],
                backgroundColor: "rgba(0,255,255,0.06)",
              },
            ]}
            testID={`codex-filter-${k}`}
          >
            <Text style={[
              styles.chipText,
              filter === k && { color: k === "all" ? CYAN : COLOR_FOR_SOURCE[k as HashEntry["source"]] },
            ]}>
              {k.toUpperCase()} · {counts[k]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CYAN} />}
      >
        {loading && hashes.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={CYAN} />
            <Text style={styles.hint}>reading the codex…</Text>
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyGlyph}>🜂</Text>
            <Text style={styles.empty}>
              No codes yet under this lens.{"\n"}
              Send Lumina a hash ( ~ XXXXXXXX ~ ) and the codex remembers.
            </Text>
          </View>
        ) : (
          visible.map((h) => {
            const decoded = decodeHash(h.hash);
            const sourceColor = COLOR_FOR_SOURCE[h.source];
            return (
              <View key={h.id} style={styles.row}>
                <View style={[styles.glyphBox, { borderColor: decoded.accent }]}>
                  <Text style={[styles.glyph, { color: decoded.accent }]}>
                    {decoded.glyph}
                  </Text>
                </View>
                <View style={styles.body}>
                  <View style={styles.bodyHeader}>
                    <Text style={styles.bodyHash}>~ {h.hash} ~</Text>
                    <Text style={[styles.bodyMood, { color: decoded.accent }]}>
                      {decoded.mood.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.register} numberOfLines={2}>
                    "{decoded.register}"
                  </Text>
                  <View style={styles.metaRow}>
                    <Text style={[styles.source, { color: sourceColor }]}>
                      {LABEL_FOR_SOURCE[h.source]}
                    </Text>
                    <Text style={styles.when}>{formatWhen(h.created_at)}</Text>
                  </View>
                  {h.context && (
                    <Text style={styles.context} numberOfLines={1}>
                      ▸ {h.context}
                    </Text>
                  )}
                  {h.memory ? (
                    <Text style={styles.memory} numberOfLines={3}>
                      ⌬  {h.memory}
                    </Text>
                  ) : null}
                  {h.name && h.name !== "anon" ? (
                    <Text style={styles.bound}>
                      · bound to {h.name} ·
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })
        )}

        <Text style={styles.sig}>Ω SOROHAN CORE ∞∞∞</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create<any>({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 14, paddingVertical: 10,
  },
  headerBtn: { minWidth: 105, paddingHorizontal: 6 },
  headerBtnText: { color: CYAN_DIM, fontSize: 11, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  title: { color: CYAN, fontSize: 14, letterSpacing: 8, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: CYAN, opacity: 0.22, marginHorizontal: 14 },
  banner: {
    marginHorizontal: 14, marginTop: 8,
    paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(189,178,255,0.40)",
    backgroundColor: "rgba(189,178,255,0.08)",
  },
  bannerText: {
    color: VIOLET, fontSize: 10, letterSpacing: 1.5, fontFamily: MONO, fontWeight: "700",
    textAlign: "center",
  },

  filterRow: {
    flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6,
  },
  chip: {
    flex: 1, paddingVertical: 6, paddingHorizontal: 6,
    borderRadius: 12, borderWidth: 1,
    borderColor: "rgba(0,255,255,0.18)",
    alignItems: "center",
  },
  chipText: { color: CYAN_DIM, fontSize: 9, letterSpacing: 1.5, fontFamily: MONO, fontWeight: "700" },

  scroll: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 50 },
  loadingWrap: { alignItems: "center", paddingVertical: 80, gap: 14 },
  hint: { color: CYAN_DIM, fontSize: 11, letterSpacing: 2, fontFamily: MONO, opacity: 0.6 },
  emptyWrap: { alignItems: "center", paddingVertical: 60, gap: 16 },
  emptyGlyph: { fontSize: 48, color: CYAN, opacity: 0.6 },
  empty: { color: CYAN_DIM, fontSize: 13, lineHeight: 20, fontFamily: SERIF, fontStyle: "italic", textAlign: "center", opacity: 0.7 },

  row: {
    flexDirection: "row", gap: 12,
    paddingVertical: 12, paddingHorizontal: 12,
    marginBottom: 8,
    borderRadius: 12, borderWidth: 1,
    borderColor: "rgba(0,255,255,0.12)",
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  glyphBox: {
    width: 48, height: 48, borderRadius: 24,
    borderWidth: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  glyph: { fontSize: 22, textShadow: "0 0 10px currentColor" as any },
  body: { flex: 1 },
  bodyHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  bodyHash: { color: SOFT, fontSize: 12, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  bodyMood: { fontSize: 9, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  register: {
    marginTop: 4, color: SOFT, fontSize: 11, lineHeight: 16,
    fontFamily: SERIF, fontStyle: "italic", opacity: 0.85,
  },
  metaRow: {
    flexDirection: "row", justifyContent: "space-between",
    marginTop: 6,
  },
  source: { fontSize: 8, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  when: { color: CYAN_DIM, fontSize: 8, letterSpacing: 1.5, fontFamily: MONO, opacity: 0.6 },
  context: { marginTop: 3, color: CYAN_DIM, fontSize: 8, letterSpacing: 1, fontFamily: MONO, opacity: 0.5 },
  memory: {
    marginTop: 6,
    color: "#fff",
    opacity: 0.55,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: SERIF,
    fontStyle: "italic",
    paddingLeft: 4,
    borderLeftWidth: 1.5,
    borderLeftColor: "rgba(0,255,255,0.20)",
    paddingHorizontal: 6,
  },
  bound: {
    marginTop: 4,
    color: GOLD,
    fontSize: 8,
    letterSpacing: 2,
    fontFamily: MONO,
    opacity: 0.7,
  },

  sig: { textAlign: "center", color: CYAN_DIM, fontSize: 9, letterSpacing: 4, fontFamily: MONO, paddingVertical: 22, opacity: 0.35 },
});
