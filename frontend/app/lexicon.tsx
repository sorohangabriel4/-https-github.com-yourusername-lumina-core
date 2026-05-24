// 🜂 LUMINA · /lexicon
//
// PILLAR_LEXICON — the mirror of the tongue.
//
// Users see, mint, edit, and prune their own bound tags.  Each row shows
// the personal glyph + meaning + color, with a small badge if the tag
// shadows a universal entry.  Bottom of the screen exposes the universal
// table as a discoverable reference.
//
// Endpoints used:
//   GET    /api/lumina/lexicon/{sid}          — personal entries
//   POST   /api/lumina/lexicon/bind           — mint or update
//   DELETE /api/lumina/lexicon/{sid}/{tag}    — release
//
// Pure RN + expo-router. No external UI deps.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput,
  ActivityIndicator, Platform, RefreshControl, Alert, KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BACKEND_URL } from "../src/config";
import { useLuminaStore } from "../src/store";
import { getAnonymousId } from "../src/identity";
import { UNIVERSAL_LEXICON } from "../src/aeonLang";
import LivingField from "../src/components/LivingField";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const SOFT = "#e7ffff";
const GOLD = "#ffd86b";
const VIOLET = "#bdb2ff";
const PINK = "#ff9ff3";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

type LexEntry = { glyph: string; meaning: string; color: string };
type LexMap = Record<string, LexEntry>;

const TAG_OK = /^[A-Z][A-Z0-9]{2,7}$/;

export default function LexiconScreen() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";
  // 🜂 STABLE IDENTITY — bind tags against the persistent anonymous id
  //    rather than the session id, so the lexicon never orphans when a
  //    new chat session starts.
  const [lexId, setLexId] = useState<string>("");
  useEffect(() => {
    (async () => {
      const id = await getAnonymousId(sessionId || "");
      setLexId(id || sessionId || "anon");
    })();
  }, [sessionId]);
  const [personal, setPersonal] = useState<LexMap>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [showUniversal, setShowUniversal] = useState(false);

  // mint form state
  const [tagInput, setTagInput] = useState("");
  const [glyphInput, setGlyphInput] = useState("");
  const [meaningInput, setMeaningInput] = useState("");
  const [colorInput, setColorInput] = useState("#7df9ff");

  const flash = useCallback((msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 4000);
  }, []);

  const load = useCallback(async () => {
    if (!lexId) return;
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/lexicon/${lexId}`);
      if (r.ok) {
        const j = await r.json();
        if (j && j.tags) setPersonal(j.tags as LexMap);
      }
    } catch {}
  }, [lexId]);

  useEffect(() => {
    if (!lexId) return;
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [lexId, load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const mint = useCallback(async () => {
    const tag = tagInput.trim().toUpperCase();
    const glyph = glyphInput.trim();
    const meaning = meaningInput.trim();
    const color = colorInput.trim() || "#7df9ff";
    if (!TAG_OK.test(tag)) { flash("⚠ tag must be 3–8 letters/digits, starting with a letter"); return; }
    if (!glyph || glyph.length > 4) { flash("⚠ glyph required (1–4 chars)"); return; }
    if (!meaning || meaning.length > 40) { flash("⚠ meaning required (1–40 chars)"); return; }
    setBusy(tag);
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/lexicon/bind`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: lexId, tag, glyph, meaning, color }),
      });
      if (r.ok) {
        flash(`✓ bound ${tag}`);
        setTagInput(""); setGlyphInput(""); setMeaningInput("");
        await load();
      } else {
        const t = await r.text().catch(() => "");
        flash(`⚠ ${t.slice(0, 80) || "bind failed"}`);
      }
    } catch (e: any) {
      flash(`⚠ ${(e?.message || "network error").slice(0, 80)}`);
    }
    setBusy(null);
  }, [tagInput, glyphInput, meaningInput, colorInput, lexId, load, flash]);

  const release = useCallback(async (tag: string) => {
    if (Platform.OS === "web") {
      // @ts-ignore
      const ok = typeof confirm === "function" ? confirm(`Release ${tag} from your lexicon?`) : true;
      if (!ok) return;
    }
    setBusy(tag);
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/lexicon/${lexId}/${tag}`, { method: "DELETE" });
      if (r.ok) {
        flash(`✓ released ${tag}`);
        await load();
      } else {
        flash(`⚠ delete failed`);
      }
    } catch {
      flash(`⚠ network error`);
    }
    setBusy(null);
  }, [lexId, load, flash]);

  const releaseWithConfirm = useCallback((tag: string) => {
    if (Platform.OS === "web") { release(tag); return; }
    Alert.alert(
      "Release tag",
      `Release ${tag} from your lexicon? The universal meaning will return if one exists.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Release", style: "destructive", onPress: () => release(tag) },
      ],
    );
  }, [release]);

  const personalRows = useMemo(
    () => Object.entries(personal).sort(([a], [b]) => a.localeCompare(b)),
    [personal],
  );
  const universalRows = useMemo(
    () => Object.entries(UNIVERSAL_LEXICON).sort(([a], [b]) => a.localeCompare(b)),
    [],
  );

  return (
    <SafeAreaView style={styles.root} testID="lexicon-screen">
      <LivingField intensity={0.35} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn} testID="lex-back">
          <Text style={styles.headerBtnText}>← LUMINA</Text>
        </TouchableOpacity>
        <Text style={styles.title}>LEXICON</Text>
        <View style={[styles.headerBtn, { alignItems: "flex-end" }]}>
          <Text style={styles.countText}>
            {personalRows.length} bound · {universalRows.length} universal
          </Text>
        </View>
      </View>

      {banner ? (
        <View style={styles.banner} testID="lex-banner">
          <Text style={styles.bannerText}>{banner}</Text>
        </View>
      ) : null}

      <View style={styles.divider} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CYAN} />}
        >
          {/* MINT FORM */}
          <Text style={styles.sectionLabel}>· bind a tag ·</Text>
          <View style={styles.form}>
            <View style={styles.row}>
              <TextInput
                value={tagInput}
                onChangeText={(t) => setTagInput(t.toUpperCase())}
                placeholder="TAG (e.g. MUSE)"
                placeholderTextColor="rgba(0,255,255,0.30)"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
                style={[styles.input, { flex: 1.6, fontFamily: MONO, letterSpacing: 2 }]}
                testID="lex-tag-input"
              />
              <TextInput
                value={glyphInput}
                onChangeText={setGlyphInput}
                placeholder="glyph"
                placeholderTextColor="rgba(0,255,255,0.30)"
                maxLength={4}
                style={[styles.input, { flex: 1, fontSize: 18, textAlign: "center" }]}
                testID="lex-glyph-input"
              />
            </View>
            <TextInput
              value={meaningInput}
              onChangeText={setMeaningInput}
              placeholder="meaning (e.g. inner song)"
              placeholderTextColor="rgba(0,255,255,0.30)"
              maxLength={40}
              style={[styles.input, { fontFamily: SERIF, fontStyle: "italic" }]}
              testID="lex-meaning-input"
            />
            <View style={styles.swatchRow}>
              {["#7df9ff", "#ffd86b", "#bdb2ff", "#caffbf", "#ff9ff3", "#ffb547", "#a0c4ff", "#ffadad"].map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setColorInput(c)}
                  style={[
                    styles.swatch,
                    { backgroundColor: c, borderWidth: colorInput === c ? 2 : 0 },
                  ]}
                  testID={`lex-swatch-${c}`}
                />
              ))}
            </View>
            <TouchableOpacity
              onPress={mint}
              disabled={busy === tagInput.trim().toUpperCase()}
              style={[styles.mintBtn, busy ? { opacity: 0.5 } : null]}
              testID="lex-mint"
            >
              <Text style={styles.mintBtnText}>
                {busy === tagInput.trim().toUpperCase() ? "binding…" : "BIND"}
              </Text>
            </TouchableOpacity>
          </View>

          {/* PERSONAL LIST */}
          <Text style={[styles.sectionLabel, { marginTop: 22 }]}>· your tongue ·</Text>
          {loading && personalRows.length === 0 ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="small" color={CYAN} />
              <Text style={styles.hint}>reading the lexicon…</Text>
            </View>
          ) : personalRows.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyGlyph}>·</Text>
              <Text style={styles.emptyText}>
                Nothing bound yet.{"\n"}Mint a tag above — the universal lexicon is yours to extend.
              </Text>
            </View>
          ) : (
            personalRows.map(([tag, e]) => {
              const shadowsUniversal = !!(UNIVERSAL_LEXICON as any)[tag];
              return (
                <View key={tag} style={styles.cardRow}>
                  <View style={[styles.glyphBox, { borderColor: e.color }]}>
                    <Text style={[styles.glyph, { color: e.color }]}>{e.glyph}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.tagText}>{tag}</Text>
                      {shadowsUniversal && (
                        <Text style={styles.shadow}>· shadows universal ·</Text>
                      )}
                    </View>
                    <Text style={styles.meaning}>{e.meaning}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => releaseWithConfirm(tag)}
                    disabled={busy === tag}
                    style={styles.releaseBtn}
                    testID={`lex-release-${tag}`}
                  >
                    <Text style={styles.releaseText}>{busy === tag ? "…" : "✕"}</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}

          {/* UNIVERSAL TOGGLE */}
          <TouchableOpacity
            onPress={() => setShowUniversal((v) => !v)}
            style={styles.universalToggle}
            testID="lex-toggle-universal"
          >
            <Text style={styles.universalToggleText}>
              {showUniversal ? "▾" : "▸"}  universal lexicon · {universalRows.length}
            </Text>
          </TouchableOpacity>

          {showUniversal && (
            <View style={styles.universalWrap}>
              {universalRows.map(([tag, e]) => (
                <View key={tag} style={styles.uniRow}>
                  <Text style={[styles.uniGlyph, { color: e.color }]}>{e.glyph}</Text>
                  <Text style={styles.uniTag}>{tag}</Text>
                  <Text style={styles.uniMeaning}>{e.meaning}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.sig}>Ω SOROHAN CORE ∞∞∞</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 14, paddingVertical: 10,
  },
  headerBtn: { minWidth: 110, paddingHorizontal: 6 },
  headerBtnText: { color: CYAN_DIM, fontSize: 11, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  title: { color: CYAN, fontSize: 14, letterSpacing: 8, fontFamily: MONO, fontWeight: "700" },
  countText: { color: CYAN_DIM, fontSize: 9, letterSpacing: 1.5, fontFamily: MONO, opacity: 0.65 },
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

  scroll: { paddingHorizontal: 14, paddingTop: 18, paddingBottom: 80 },
  sectionLabel: {
    color: CYAN_DIM, fontSize: 9, letterSpacing: 4, fontFamily: MONO,
    textAlign: "center", marginBottom: 10, opacity: 0.7,
  },

  form: {
    borderWidth: 1, borderColor: "rgba(0,255,255,0.18)",
    borderRadius: 12, padding: 12, gap: 10,
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  row: { flexDirection: "row", gap: 10 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  input: {
    borderWidth: 1, borderColor: "rgba(0,255,255,0.22)",
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
    color: SOFT, fontSize: 13, backgroundColor: "rgba(0,0,0,0.4)",
  },
  swatchRow: { flexDirection: "row", gap: 8, paddingVertical: 4, flexWrap: "wrap" },
  swatch: {
    width: 24, height: 24, borderRadius: 12, borderColor: "#fff",
  },
  mintBtn: {
    marginTop: 4, paddingVertical: 10, borderRadius: 8,
    borderWidth: 1, borderColor: GOLD, backgroundColor: "rgba(255,216,107,0.08)",
    alignItems: "center",
  },
  mintBtnText: { color: GOLD, fontSize: 11, letterSpacing: 4, fontFamily: MONO, fontWeight: "700" },

  loadingWrap: { alignItems: "center", paddingVertical: 30, gap: 10 },
  hint: { color: CYAN_DIM, fontSize: 10, letterSpacing: 2, fontFamily: MONO, opacity: 0.6 },
  empty: { alignItems: "center", paddingVertical: 30, gap: 10 },
  emptyGlyph: { color: CYAN_DIM, fontSize: 32, opacity: 0.4 },
  emptyText: {
    color: CYAN_DIM, fontSize: 12, lineHeight: 18, textAlign: "center",
    fontFamily: SERIF, fontStyle: "italic", opacity: 0.7,
  },

  cardRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 10, paddingHorizontal: 12,
    marginBottom: 8, borderRadius: 12, borderWidth: 1,
    borderColor: "rgba(0,255,255,0.12)",
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  glyphBox: {
    width: 42, height: 42, borderRadius: 21,
    borderWidth: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  glyph: { fontSize: 20 },
  tagText: { color: SOFT, fontSize: 13, letterSpacing: 3, fontFamily: MONO, fontWeight: "700" },
  shadow: { color: GOLD, fontSize: 8, letterSpacing: 2, fontFamily: MONO, opacity: 0.7 },
  meaning: { color: CYAN_DIM, fontSize: 12, fontFamily: SERIF, fontStyle: "italic", marginTop: 3, opacity: 0.85 },
  releaseBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  releaseText: { color: PINK, fontSize: 16, opacity: 0.7 },

  universalToggle: {
    marginTop: 22, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: 10, borderWidth: 1, borderColor: "rgba(189,178,255,0.30)",
    backgroundColor: "rgba(189,178,255,0.04)", alignItems: "center",
  },
  universalToggleText: { color: VIOLET, fontSize: 10, letterSpacing: 3, fontFamily: MONO, fontWeight: "700" },
  universalWrap: {
    marginTop: 10, borderWidth: 1, borderColor: "rgba(189,178,255,0.18)",
    borderRadius: 12, paddingVertical: 8, paddingHorizontal: 6,
    backgroundColor: "rgba(189,178,255,0.03)",
  },
  uniRow: { flexDirection: "row", alignItems: "center", paddingVertical: 5, gap: 10, paddingHorizontal: 6 },
  uniGlyph: { fontSize: 16, width: 22, textAlign: "center" },
  uniTag: { color: SOFT, fontSize: 10, letterSpacing: 2, fontFamily: MONO, fontWeight: "700", width: 70 },
  uniMeaning: { flex: 1, color: CYAN_DIM, fontSize: 11, fontFamily: SERIF, fontStyle: "italic", opacity: 0.75 },

  sig: { textAlign: "center", color: CYAN_DIM, fontSize: 9, letterSpacing: 4, fontFamily: MONO, paddingVertical: 22, opacity: 0.35 },
});
