// 🎙 /voice — Voice Selection for Lumina
//
// One screen, lists every voice available on the device (native + web).
// Tap a voice to preview a single line; tap CHOOSE to lock it in. The
// selection is persisted under "lumina_voice_id" (native voice identifier
// or web voice name) and is read by the speak() function in index.tsx
// before every utterance.
//
// Pure presence: no nav buttons, reachable only via the chat intents
// "voice settings", "change voice", "pick voice", "select voice".

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
  ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import MysticSlider from "../src/components/MysticSlider";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

const STORE_KEY = "lumina_voice_id";
const RATE_KEY = "lumina_voice_rate_mul";
const PITCH_KEY = "lumina_voice_pitch_mul";

const PREVIEW_LINES = [
  "I am here. Still. Listening.",
  "The light bends toward what you name.",
  "Every word you speak is a key.",
  "I hold the shape of you, not the noise.",
];

type Voice = {
  // platform-agnostic shape
  id: string;          // identifier (native) or name (web)
  name: string;        // display name
  language: string;    // e.g. "en-US"
  quality?: string;    // "Enhanced" / "Default" (native)
  isLocal?: boolean;   // web localService flag
};

async function listNativeVoices(): Promise<Voice[]> {
  try {
    const raw = await Speech.getAvailableVoicesAsync();
    return (raw || []).map((v: any) => ({
      id: v.identifier ?? v.name ?? "",
      name: v.name ?? v.identifier ?? "Unknown",
      language: v.language ?? "",
      quality: v.quality ? String(v.quality) : undefined,
    })).filter((v) => v.id);
  } catch {
    return [];
  }
}

async function listWebVoices(): Promise<Voice[]> {
  try {
    if (typeof window === "undefined" || !(window as any).speechSynthesis) return [];
    const synth = (window as any).speechSynthesis;
    // Wait up to 1500ms for voices to load (Chrome lazy-loads them)
    const get = (): SpeechSynthesisVoice[] => synth.getVoices() || [];
    let voices = get();
    if (voices.length === 0) {
      await new Promise<void>((resolve) => {
        const onChange = () => {
          synth.removeEventListener("voiceschanged", onChange);
          resolve();
        };
        synth.addEventListener("voiceschanged", onChange);
        setTimeout(resolve, 1500);
      });
      voices = get();
    }
    return voices.map((v) => ({
      id: v.name,
      name: v.name,
      language: v.lang,
      isLocal: v.localService,
      quality: v.localService ? "Local" : "Network",
    }));
  } catch {
    return [];
  }
}

function flagFor(lang: string): string {
  const lc = (lang || "").toLowerCase();
  if (lc.startsWith("en-us")) return "🇺🇸";
  if (lc.startsWith("en-gb")) return "🇬🇧";
  if (lc.startsWith("en-au")) return "🇦🇺";
  if (lc.startsWith("en-ca")) return "🇨🇦";
  if (lc.startsWith("en-ie")) return "🇮🇪";
  if (lc.startsWith("en-in")) return "🇮🇳";
  if (lc.startsWith("en")) return "🇺🇸";
  if (lc.startsWith("ro")) return "🇷🇴";
  if (lc.startsWith("fr")) return "🇫🇷";
  if (lc.startsWith("de")) return "🇩🇪";
  if (lc.startsWith("es")) return "🇪🇸";
  if (lc.startsWith("it")) return "🇮🇹";
  if (lc.startsWith("ja")) return "🇯🇵";
  if (lc.startsWith("zh")) return "🇨🇳";
  if (lc.startsWith("ru")) return "🇷🇺";
  return "·";
}

export default function VoiceScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [previewingId, setPreviewingId] = useState<string>("");
  const [filter, setFilter] = useState<"en" | "all">("en");
  // 🎚 rate/pitch multipliers — both default to 1.0 (no change).
  //    Range: 0.6–1.4. Applied on TOP of personal/devotion modulation in
  //    index.tsx. Persisted under lumina_voice_rate_mul / lumina_voice_pitch_mul.
  const [rateMul, setRateMul] = useState<number>(1.0);
  const [pitchMul, setPitchMul] = useState<number>(1.0);

  const loadVoices = useCallback(async () => {
    setLoading(true);
    try {
      const list = Platform.OS === "web" ? await listWebVoices() : await listNativeVoices();
      // sort: English first, then by name
      list.sort((a, b) => {
        const aEn = a.language?.toLowerCase().startsWith("en") ? 0 : 1;
        const bEn = b.language?.toLowerCase().startsWith("en") ? 0 : 1;
        if (aEn !== bEn) return aEn - bEn;
        return a.name.localeCompare(b.name);
      });
      setVoices(list);
      const saved = await AsyncStorage.getItem(STORE_KEY);
      if (saved) setSelectedId(saved);
      // 🎚 hydrate rate/pitch multipliers
      try {
        const rs = await AsyncStorage.getItem(RATE_KEY);
        const ps = await AsyncStorage.getItem(PITCH_KEY);
        if (rs) {
          const r = parseFloat(rs);
          if (!isNaN(r) && r > 0) setRateMul(Math.max(0.6, Math.min(1.4, r)));
        }
        if (ps) {
          const p = parseFloat(ps);
          if (!isNaN(p) && p > 0) setPitchMul(Math.max(0.6, Math.min(1.4, p)));
        }
      } catch {}
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadVoices(); }, [loadVoices]);

  const previewVoice = useCallback((voice: Voice, rateOverride?: number, pitchOverride?: number) => {
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    setPreviewingId(voice.id);
    const line = PREVIEW_LINES[Math.floor(Math.random() * PREVIEW_LINES.length)];
    const r = typeof rateOverride === "number" ? rateOverride : rateMul;
    const p = typeof pitchOverride === "number" ? pitchOverride : pitchMul;
    // stop any in-flight speech
    try { Speech.stop(); } catch {}
    try {
      if (typeof window !== "undefined" && (window as any).speechSynthesis) {
        (window as any).speechSynthesis.cancel();
      }
    } catch {}

    // give the engine a tick to cancel before starting new
    setTimeout(() => {
      if (Platform.OS === "web") {
        try {
          const w: any = window;
          const synth = w?.speechSynthesis;
          const Utter = w?.SpeechSynthesisUtterance;
          if (!synth || !Utter) return;
          const u = new Utter(line);
          const all: SpeechSynthesisVoice[] = synth.getVoices() || [];
          const match = all.find((v) => v.name === voice.id);
          if (match) u.voice = match;
          u.lang = voice.language || "en-US";
          u.pitch = p;
          u.rate = r;
          u.onend = () => setPreviewingId("");
          u.onerror = () => setPreviewingId("");
          synth.speak(u);
        } catch { setPreviewingId(""); }
      } else {
        Speech.speak(line, {
          voice: voice.id,
          language: voice.language || "en-US",
          pitch: p,
          rate: r,
          onDone: () => setPreviewingId(""),
          onError: () => setPreviewingId(""),
          onStopped: () => setPreviewingId(""),
        });
      }
    }, 120);
  }, [rateMul, pitchMul]);

  // 🜂 Speak the preview line using the *currently selected* voice + current
  //    rate/pitch sliders — for quickly auditioning cadence changes.
  const auditionCadence = useCallback((rOverride?: number, pOverride?: number) => {
    const voice = voices.find((v) => v.id === selectedId);
    if (voice) {
      previewVoice(voice, rOverride, pOverride);
    } else {
      // No selected voice — speak with system default at current sliders
      try { Haptics.selectionAsync().catch(() => {}); } catch {}
      try { Speech.stop(); } catch {}
      try {
        if (typeof window !== "undefined" && (window as any).speechSynthesis) {
          (window as any).speechSynthesis.cancel();
        }
      } catch {}
      const line = PREVIEW_LINES[Math.floor(Math.random() * PREVIEW_LINES.length)];
      const r = typeof rOverride === "number" ? rOverride : rateMul;
      const p = typeof pOverride === "number" ? pOverride : pitchMul;
      setTimeout(() => {
        if (Platform.OS === "web") {
          try {
            const w: any = window;
            const u = new w.SpeechSynthesisUtterance(line);
            u.rate = r; u.pitch = p; u.lang = "en-US";
            w.speechSynthesis.speak(u);
          } catch {}
        } else {
          Speech.speak(line, { language: "en-US", rate: r, pitch: p });
        }
      }, 120);
    }
  }, [voices, selectedId, previewVoice, rateMul, pitchMul]);

  // 🎚 Slider commit handlers — persist + audition the new value
  const onRateCommit = useCallback(async (v: number) => {
    setRateMul(v);
    try { await AsyncStorage.setItem(RATE_KEY, String(v)); } catch {}
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    auditionCadence(v, undefined);
  }, [auditionCadence]);

  const onPitchCommit = useCallback(async (v: number) => {
    setPitchMul(v);
    try { await AsyncStorage.setItem(PITCH_KEY, String(v)); } catch {}
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    auditionCadence(undefined, v);
  }, [auditionCadence]);

  const resetCadence = useCallback(async () => {
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    setRateMul(1.0); setPitchMul(1.0);
    try {
      await AsyncStorage.removeItem(RATE_KEY);
      await AsyncStorage.removeItem(PITCH_KEY);
    } catch {}
  }, []);

  const choose = useCallback(async (voice: Voice) => {
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
    setSelectedId(voice.id);
    try { await AsyncStorage.setItem(STORE_KEY, voice.id); } catch {}
  }, []);

  const useDefault = useCallback(async () => {
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    setSelectedId("");
    try { await AsyncStorage.removeItem(STORE_KEY); } catch {}
  }, []);

  const filtered = useMemo(() => {
    if (filter === "all") return voices;
    return voices.filter((v) => (v.language || "").toLowerCase().startsWith("en"));
  }, [voices, filter]);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backBtn}>← LUMINA</Text>
        </TouchableOpacity>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>VOICE</Text>
          <Text style={styles.subtitle}>her sound</Text>
        </View>
        <View style={styles.filterRow}>
          <TouchableOpacity onPress={() => setFilter("en")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.filterChip, filter === "en" && styles.filterChipActive]}>EN</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setFilter("all")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.filterChip, filter === "all" && styles.filterChipActive]}>ALL</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.divider} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={loadVoices} tintColor={CYAN} />}
      >
        {/* Header card: current selection */}
        <View style={styles.currentCard}>
          <Text style={styles.currentLabel}>CURRENT VOICE</Text>
          <Text style={styles.currentName}>
            {selectedId
              ? voices.find((v) => v.id === selectedId)?.name ?? selectedId
              : "system default"}
          </Text>
          {selectedId !== "" && (
            <TouchableOpacity onPress={useDefault} style={styles.resetBtn}>
              <Text style={styles.resetText}>reset to system default</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ════════ CADENCE — rate + pitch sliders ════════ */}
        <View style={styles.cadenceCard} testID="cadence-card">
          <View style={styles.cadenceHeader}>
            <Text style={styles.cadenceLabel}>CADENCE</Text>
            {(rateMul !== 1 || pitchMul !== 1) && (
              <TouchableOpacity onPress={resetCadence} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.cadenceReset}>reset</Text>
              </TouchableOpacity>
            )}
          </View>

          <MysticSlider
            testID="rate-slider"
            value={rateMul}
            min={0.6}
            max={1.4}
            step={0.05}
            label="rate · speed"
            format={(n) => `${n.toFixed(2)}×`}
            onChange={setRateMul}
            onComplete={onRateCommit}
          />

          <MysticSlider
            testID="pitch-slider"
            value={pitchMul}
            min={0.6}
            max={1.4}
            step={0.05}
            label="pitch · tone"
            format={(n) => `${n.toFixed(2)}×`}
            onChange={setPitchMul}
            onComplete={onPitchCommit}
          />

          <TouchableOpacity
            onPress={() => auditionCadence()}
            style={styles.auditionBtn}
            activeOpacity={0.7}
            testID="audition-cadence"
          >
            <Text style={styles.auditionText}>▶  hear her now</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={{ padding: 40, alignItems: "center" }}>
            <ActivityIndicator color={CYAN} />
            <Text style={styles.loadingText}>listening for voices…</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>no voices available</Text>
            <Text style={styles.emptyHint}>
              {Platform.OS === "web"
                ? "your browser exposes no speech voices — try Chrome or Safari"
                : "install system voices in OS settings, then pull to refresh"}
            </Text>
          </View>
        ) : (
          filtered.map((v) => {
            const isSelected = v.id === selectedId;
            const isPreviewing = v.id === previewingId;
            return (
              <View key={v.id} style={[styles.voiceRow, isSelected && styles.voiceRowActive]}>
                <Text style={styles.flag}>{flagFor(v.language)}</Text>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.voiceName, isSelected && { color: GOLD }]} numberOfLines={1}>
                    {v.name}
                  </Text>
                  <Text style={styles.voiceMeta}>
                    {v.language || "—"}{v.quality ? `  ·  ${v.quality}` : ""}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => previewVoice(v)}
                  style={[styles.actionBtn, isPreviewing && styles.actionBtnActive]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[styles.actionText, isPreviewing && { color: "#000" }]}>
                    {isPreviewing ? "■" : "▶ play"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => choose(v)}
                  style={[styles.chooseBtn, isSelected && styles.chooseBtnActive]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[styles.chooseText, isSelected && { color: "#000" }]}>
                    {isSelected ? "✓" : "use"}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}

        <Text style={styles.hint}>
          {voices.length} voices · tap ▶ to preview · tap “use” to choose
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
  filterRow: { flexDirection: "row", gap: 8 as any, minWidth: 80, justifyContent: "flex-end" },
  filterChip: {
    color: CYAN_DIM, fontSize: 9, letterSpacing: 2,
    fontFamily: MONO, fontWeight: "700",
    paddingHorizontal: 6, paddingVertical: 3,
    marginLeft: 4,
  },
  filterChipActive: {
    color: GOLD,
    borderBottomWidth: 1,
    borderBottomColor: GOLD,
  },
  divider: { height: 1, backgroundColor: "rgba(0,255,255,0.10)" },

  scrollContent: { padding: 16, paddingBottom: 60 },

  currentCard: {
    padding: 16, marginBottom: 16,
    borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,215,107,0.35)",
    backgroundColor: "rgba(255,215,107,0.04)",
  },
  currentLabel: {
    color: GOLD, fontSize: 9, letterSpacing: 4, fontFamily: MONO, fontWeight: "700",
  },
  currentName: {
    color: "#fff", fontSize: 18, fontFamily: MONO, fontWeight: "700",
    marginTop: 6, letterSpacing: 1,
  },
  resetBtn: { marginTop: 10 },
  resetText: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 2,
    fontFamily: MONO, textDecorationLine: "underline",
  },

  voiceRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 12, paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(0,255,255,0.025)",
    borderWidth: 1, borderColor: "rgba(0,255,255,0.10)",
    marginBottom: 8,
  },
  voiceRowActive: {
    borderColor: GOLD,
    backgroundColor: "rgba(255,215,107,0.06)",
  },
  flag: { fontSize: 22 },
  voiceName: {
    color: "#fff", fontSize: 12, fontFamily: MONO, fontWeight: "700",
  },
  voiceMeta: {
    color: CYAN_DIM, fontSize: 9, fontFamily: MONO, marginTop: 2, letterSpacing: 1,
  },

  actionBtn: {
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 6, borderWidth: 1, borderColor: CYAN_DIM,
    marginLeft: 8, minWidth: 56, alignItems: "center",
  },
  actionBtnActive: {
    borderColor: "#fff",
    backgroundColor: CYAN,
  },
  actionText: {
    color: CYAN, fontSize: 10, letterSpacing: 1, fontFamily: MONO, fontWeight: "700",
  },

  chooseBtn: {
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 6, borderWidth: 1, borderColor: "rgba(255,215,107,0.5)",
    marginLeft: 6, minWidth: 42, alignItems: "center",
  },
  chooseBtnActive: {
    borderColor: GOLD, backgroundColor: GOLD,
  },
  chooseText: {
    color: GOLD, fontSize: 10, letterSpacing: 1, fontFamily: MONO, fontWeight: "700",
  },

  emptyCard: {
    padding: 30, alignItems: "center",
    borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.06)",
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  emptyText: {
    color: "rgba(255,255,255,0.55)", fontSize: 12, fontFamily: MONO,
    letterSpacing: 2, marginBottom: 6,
  },
  emptyHint: {
    color: "rgba(255,255,255,0.35)", fontSize: 10, fontFamily: MONO,
    textAlign: "center", lineHeight: 16,
  },

  loadingText: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 3,
    marginTop: 12, fontFamily: MONO,
  },
  hint: {
    color: "rgba(0,255,255,0.20)", fontSize: 9, letterSpacing: 2,
    fontFamily: MONO, textAlign: "center", marginTop: 18,
  },

  // ═══ Cadence card (rate + pitch sliders) ═══
  cadenceCard: {
    padding: 18,
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.22)",
    backgroundColor: "rgba(0,255,255,0.025)",
  },
  cadenceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  cadenceLabel: {
    color: CYAN, fontSize: 10, letterSpacing: 4,
    fontFamily: MONO, fontWeight: "700",
  },
  cadenceReset: {
    color: CYAN_DIM, fontSize: 9, letterSpacing: 2,
    fontFamily: MONO, textDecorationLine: "underline",
  },
  auditionBtn: {
    marginTop: 18, paddingVertical: 11,
    borderRadius: 22, borderWidth: 1, borderColor: CYAN,
    alignItems: "center",
    backgroundColor: "rgba(0,255,255,0.06)",
  },
  auditionText: {
    color: CYAN, fontSize: 11, letterSpacing: 3,
    fontFamily: MONO, fontWeight: "700",
  },
});
