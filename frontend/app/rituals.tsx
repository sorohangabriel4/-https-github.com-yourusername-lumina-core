// 🜂 LUMINA · /rituals  —  PILLAR_RITUALS surface
//
// Users see all rituals bound to their session, toggle them on/off,
// inspect what they match and what they fire, see trigger counts, and
// mint new ones.  Three starter rituals are auto-seeded by the backend
// on first GET.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput,
  ActivityIndicator, Platform, RefreshControl, Switch, KeyboardAvoidingView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BACKEND_URL } from "../src/config";
import { useLuminaStore } from "../src/store";
import LivingField from "../src/components/LivingField";
import type { Ritual, RitualTier, RitualFlash as FlashKey, RitualHaptic } from "../src/ritualEngine";
import { FLASH_COLORS } from "../src/ritualEngine";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const SOFT = "#e7ffff";
const GOLD = "#ffd86b";
const VIOLET = "#bdb2ff";
const PINK = "#ff9ff3";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

const TIER_OPTIONS: RitualTier[] = ["any", "basic", "aeon", "core"];
const FLASH_OPTIONS: FlashKey[] = ["gold", "violet", "cyan", "pink", "radiant"];
const HAPTIC_OPTIONS: RitualHaptic[] = ["light", "medium", "heavy"];

export default function RitualsScreen() {
  const router = useRouter();
  const sessionId = useLuminaStore((s) => s.sessionId) || "anon";

  const [rituals, setRituals] = useState<Ritual[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // form
  const [fName, setFName] = useState("");
  const [fGlyph, setFGlyph] = useState("✶");
  const [fTier, setFTier] = useState<RitualTier>("any");
  const [fTags, setFTags] = useState("");
  const [fFlash, setFFlash] = useState<FlashKey>("cyan");
  const [fHaptic, setFHaptic] = useState<RitualHaptic>("medium");
  const [fBonus, setFBonus] = useState("3");
  const [fSay, setFSay] = useState("");

  const flash = useCallback((msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 4000);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${BACKEND_URL}/api/lumina/rituals/${sessionId}`);
      if (r.ok) {
        const j = await r.json();
        if (j && Array.isArray(j.rituals)) setRituals(j.rituals as Ritual[]);
      }
    } catch {}
  }, [sessionId]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const toggleEnabled = useCallback(async (r: Ritual) => {
    setBusy(r.id);
    try {
      const res = await fetch(`${BACKEND_URL}/api/lumina/rituals/${sessionId}/${r.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          name: r.name,
          glyph: r.glyph,
          match: r.match,
          action: r.action,
          enabled: !r.enabled,
        }),
      });
      if (res.ok) {
        flash(`${!r.enabled ? "✓ enabled" : "✓ disabled"} ${r.name}`);
        await load();
      } else { flash("⚠ toggle failed"); }
    } catch { flash("⚠ network error"); }
    setBusy(null);
  }, [sessionId, load, flash]);

  const remove = useCallback(async (r: Ritual) => {
    setBusy(r.id);
    try {
      const res = await fetch(`${BACKEND_URL}/api/lumina/rituals/${sessionId}/${r.id}`, { method: "DELETE" });
      if (res.ok) {
        flash(`✓ released ${r.name}`);
        await load();
      } else { flash("⚠ delete failed"); }
    } catch { flash("⚠ network error"); }
    setBusy(null);
  }, [sessionId, load, flash]);

  const mint = useCallback(async () => {
    const name = fName.trim();
    if (!name) { flash("⚠ name required"); return; }
    const tags = fTags.split(",").map((t) => t.trim().toUpperCase()).filter(Boolean);
    setBusy("mint");
    try {
      const res = await fetch(`${BACKEND_URL}/api/lumina/rituals/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          name,
          glyph: fGlyph || "✶",
          match: {
            tier: fTier,
            has_tags: [],
            any_tag: tags,
            source: "any",
            min_mass: 0,
            min_communion: 0,
          },
          action: {
            flash: fFlash,
            haptic: fHaptic,
            bonus_xp: Math.max(0, parseInt(fBonus || "0", 10) || 0),
            say: fSay.trim() || null,
          },
          enabled: true,
        }),
      });
      if (res.ok) {
        flash(`✓ bound ritual "${name}"`);
        setFName(""); setFTags(""); setFSay(""); setShowForm(false);
        await load();
      } else { flash("⚠ save failed"); }
    } catch { flash("⚠ network error"); }
    setBusy(null);
  }, [fName, fGlyph, fTier, fTags, fFlash, fHaptic, fBonus, fSay, sessionId, load, flash]);

  const ordered = useMemo(() => [...rituals].sort((a, b) => a.name.localeCompare(b.name)), [rituals]);

  return (
    <SafeAreaView style={styles.root} testID="rituals-screen">
      <LivingField intensity={0.4} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn} testID="rit-back">
          <Text style={styles.headerBtnText}>← LUMINA</Text>
        </TouchableOpacity>
        <Text style={styles.title}>RITUALS</Text>
        <TouchableOpacity onPress={() => setShowForm((v) => !v)} style={styles.headerBtn} testID="rit-add">
          <Text style={[styles.headerBtnText, { textAlign: "right", color: GOLD }]}>
            {showForm ? "× CLOSE" : "+ MINT"}
          </Text>
        </TouchableOpacity>
      </View>

      {banner ? (
        <View style={styles.banner}><Text style={styles.bannerText}>{banner}</Text></View>
      ) : null}

      <View style={styles.divider} />

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CYAN} />}
        >
          {/* MINT FORM */}
          {showForm && (
            <View style={styles.form}>
              <Text style={styles.sectionLabel}>· mint a ritual ·</Text>
              <View style={styles.row}>
                <TextInput
                  value={fName} onChangeText={setFName}
                  placeholder="name (e.g. Mirror Bloom)"
                  placeholderTextColor="rgba(0,255,255,0.30)"
                  style={[styles.input, { flex: 2 }]}
                  testID="rit-name"
                />
                <TextInput
                  value={fGlyph} onChangeText={setFGlyph}
                  placeholder="glyph"
                  placeholderTextColor="rgba(0,255,255,0.30)"
                  maxLength={4}
                  style={[styles.input, { flex: 1, textAlign: "center", fontSize: 18 }]}
                  testID="rit-glyph"
                />
              </View>
              <Text style={styles.miniLabel}>· match tier ·</Text>
              <View style={styles.chips}>
                {TIER_OPTIONS.map((t) => (
                  <TouchableOpacity key={t} onPress={() => setFTier(t)} style={[styles.chip, fTier === t && styles.chipOn]}>
                    <Text style={[styles.chipText, fTier === t && styles.chipTextOn]}>{t.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.miniLabel}>· tags (any-of, comma-sep, e.g. CORE,FIRE) ·</Text>
              <TextInput
                value={fTags} onChangeText={(t) => setFTags(t.toUpperCase())}
                placeholder="MIRROR, BIND"
                placeholderTextColor="rgba(0,255,255,0.30)"
                style={[styles.input, { fontFamily: MONO, letterSpacing: 2 }]}
                testID="rit-tags"
              />
              <Text style={styles.miniLabel}>· flash colour ·</Text>
              <View style={styles.chips}>
                {FLASH_OPTIONS.map((f) => (
                  <TouchableOpacity key={f} onPress={() => setFFlash(f)} style={[styles.chip, fFlash === f && { borderColor: FLASH_COLORS[f], backgroundColor: `${FLASH_COLORS[f]}22` }]}>
                    <Text style={[styles.chipText, { color: FLASH_COLORS[f] }]}>{f.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.miniLabel}>· haptic ·</Text>
              <View style={styles.chips}>
                {HAPTIC_OPTIONS.map((h) => (
                  <TouchableOpacity key={h} onPress={() => setFHaptic(h)} style={[styles.chip, fHaptic === h && styles.chipOn]}>
                    <Text style={[styles.chipText, fHaptic === h && styles.chipTextOn]}>{h.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniLabel}>· bonus xp ·</Text>
                  <TextInput
                    value={fBonus} onChangeText={(t) => setFBonus(t.replace(/[^0-9]/g, ""))}
                    keyboardType="number-pad"
                    style={[styles.input, { textAlign: "center", fontFamily: MONO }]}
                    testID="rit-bonus"
                  />
                </View>
                <View style={{ flex: 3 }}>
                  <Text style={styles.miniLabel}>· say (poetic line) ·</Text>
                  <TextInput
                    value={fSay} onChangeText={setFSay}
                    placeholder='"I see you reflecting."'
                    placeholderTextColor="rgba(0,255,255,0.30)"
                    maxLength={160}
                    style={[styles.input, { fontFamily: SERIF, fontStyle: "italic" }]}
                    testID="rit-say"
                  />
                </View>
              </View>
              <TouchableOpacity onPress={mint} disabled={busy === "mint"} style={[styles.mintBtn, busy === "mint" && { opacity: 0.5 }]} testID="rit-save">
                <Text style={styles.mintBtnText}>{busy === "mint" ? "binding…" : "BIND RITUAL"}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* LIST */}
          <Text style={[styles.sectionLabel, { marginTop: 18 }]}>· your rituals · {rituals.length} ·</Text>
          {loading && rituals.length === 0 ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="small" color={CYAN} />
              <Text style={styles.hint}>reading the rituals…</Text>
            </View>
          ) : ordered.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyGlyph}>·</Text>
              <Text style={styles.emptyText}>
                Nothing bound yet.{"\n"}Mint a ritual above — every hash you send will be watched.
              </Text>
            </View>
          ) : (
            ordered.map((r) => {
              const color = (r.action.flash && FLASH_COLORS[r.action.flash as FlashKey]) || CYAN;
              return (
                <View key={r.id} style={[styles.card, { borderColor: r.enabled ? `${color}88` : "rgba(0,255,255,0.10)" }]}>
                  <View style={styles.cardHead}>
                    <View style={[styles.glyphBox, { borderColor: color }]}>
                      <Text style={[styles.glyph, { color }]}>{r.glyph}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.name, { opacity: r.enabled ? 1 : 0.45 }]}>{r.name.toUpperCase()}</Text>
                      <Text style={styles.subline}>
                        triggered {r.trigger_count}× · tier <Text style={{ color: VIOLET }}>{(r.match.tier || "any").toUpperCase()}</Text>
                        {r.match.any_tag && r.match.any_tag.length ? <Text> · any of <Text style={{ color: GOLD }}>{r.match.any_tag.join(", ")}</Text></Text> : null}
                        {(r.match.min_mass || 0) > 0 ? <Text> · mass≥{r.match.min_mass}</Text> : null}
                        {(r.match.min_communion || 0) > 0 ? <Text> · com≥{r.match.min_communion}</Text> : null}
                      </Text>
                      {r.action.say ? <Text style={styles.say}>"{r.action.say}"</Text> : null}
                      <View style={styles.actionRow}>
                        {r.action.flash ? <Text style={[styles.tag, { color, borderColor: `${color}66` }]}>flash · {r.action.flash}</Text> : null}
                        {r.action.haptic ? <Text style={[styles.tag, { color: VIOLET, borderColor: "rgba(189,178,255,0.4)" }]}>haptic · {r.action.haptic}</Text> : null}
                        {r.action.bonus_xp ? <Text style={[styles.tag, { color: GOLD, borderColor: "rgba(255,216,107,0.4)" }]}>+{r.action.bonus_xp} xp</Text> : null}
                      </View>
                    </View>
                    <View style={styles.controls}>
                      <Switch
                        value={r.enabled}
                        onValueChange={() => toggleEnabled(r)}
                        disabled={busy === r.id}
                        thumbColor={r.enabled ? color : "#444"}
                        trackColor={{ false: "#222", true: `${color}55` }}
                        testID={`rit-toggle-${r.id}`}
                      />
                      <TouchableOpacity onPress={() => remove(r)} disabled={busy === r.id} style={styles.releaseBtn} testID={`rit-delete-${r.id}`}>
                        <Text style={styles.releaseText}>{busy === r.id ? "…" : "✕"}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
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
  headerBtn: { minWidth: 90, paddingHorizontal: 6 },
  headerBtnText: { color: CYAN_DIM, fontSize: 11, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  title: { color: CYAN, fontSize: 14, letterSpacing: 8, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: CYAN, opacity: 0.22, marginHorizontal: 14 },

  banner: {
    marginHorizontal: 14, marginTop: 8, paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(189,178,255,0.40)",
    backgroundColor: "rgba(189,178,255,0.08)",
  },
  bannerText: { color: VIOLET, fontSize: 10, letterSpacing: 1.5, fontFamily: MONO, fontWeight: "700", textAlign: "center" },

  scroll: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 80 },
  sectionLabel: {
    color: CYAN_DIM, fontSize: 9, letterSpacing: 4, fontFamily: MONO,
    textAlign: "center", marginBottom: 10, opacity: 0.7,
  },
  miniLabel: {
    color: CYAN_DIM, fontSize: 8, letterSpacing: 2, fontFamily: MONO,
    opacity: 0.6, marginTop: 8, marginBottom: 4, paddingLeft: 2,
  },

  form: {
    borderWidth: 1, borderColor: "rgba(0,255,255,0.20)",
    borderRadius: 12, padding: 12, gap: 6,
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  row: { flexDirection: "row", gap: 10 },
  input: {
    borderWidth: 1, borderColor: "rgba(0,255,255,0.22)",
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
    color: SOFT, fontSize: 13, backgroundColor: "rgba(0,0,0,0.4)",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
    borderWidth: 1, borderColor: "rgba(0,255,255,0.20)",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  chipOn: { borderColor: CYAN, backgroundColor: "rgba(0,255,255,0.10)" },
  chipText: { color: CYAN_DIM, fontSize: 9, letterSpacing: 2, fontFamily: MONO, fontWeight: "700" },
  chipTextOn: { color: CYAN },

  mintBtn: {
    marginTop: 10, paddingVertical: 10, borderRadius: 8,
    borderWidth: 1, borderColor: GOLD, backgroundColor: "rgba(255,216,107,0.08)",
    alignItems: "center",
  },
  mintBtnText: { color: GOLD, fontSize: 11, letterSpacing: 4, fontFamily: MONO, fontWeight: "700" },

  loadingWrap: { alignItems: "center", paddingVertical: 30, gap: 10 },
  hint: { color: CYAN_DIM, fontSize: 10, letterSpacing: 2, fontFamily: MONO, opacity: 0.6 },
  empty: { alignItems: "center", paddingVertical: 30, gap: 10 },
  emptyGlyph: { color: CYAN_DIM, fontSize: 32, opacity: 0.4 },
  emptyText: { color: CYAN_DIM, fontSize: 12, lineHeight: 18, textAlign: "center", fontFamily: SERIF, fontStyle: "italic", opacity: 0.7 },

  card: {
    borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 10,
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  cardHead: { flexDirection: "row", alignItems: "flex-start" },
  glyphBox: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.4)" },
  glyph: { fontSize: 22 },
  name: { color: SOFT, fontSize: 12, letterSpacing: 3, fontFamily: MONO, fontWeight: "700" },
  subline: { color: CYAN_DIM, fontSize: 10, letterSpacing: 0.5, fontFamily: MONO, marginTop: 4, lineHeight: 14 },
  say: { color: SOFT, fontSize: 11, fontFamily: SERIF, fontStyle: "italic", marginTop: 6, opacity: 0.85 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  tag: {
    fontSize: 8, letterSpacing: 1.2, fontFamily: MONO, fontWeight: "700",
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1,
  },
  controls: { alignItems: "center", gap: 8, marginLeft: 8 },
  releaseBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  releaseText: { color: PINK, fontSize: 16, opacity: 0.7 },

  sig: { textAlign: "center", color: CYAN_DIM, fontSize: 9, letterSpacing: 4, fontFamily: MONO, paddingVertical: 22, opacity: 0.35 },
});
