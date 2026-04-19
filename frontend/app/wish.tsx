// 🔮 /wish — intention to sigil + action steps + affirmation
//   Self-contained screen. Back arrow to return to Lumina main.

import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import Sigil from "../src/components/Sigil";
import Heartbeat from "../src/components/Heartbeat";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || "";
const CYAN = "#00ffff";

type WishResult = {
  sigil_seed: string;
  action_steps: string[];
  affirmation: string;
  source: "lumina" | "fallback";
};

export default function WishScreen() {
  const router = useRouter();
  const [intention, setIntention] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WishResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async () => {
    const t = intention.trim();
    if (!t || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    try {
      const sid = (await AsyncStorage.getItem("session_id")) || "anon";
      const res = await fetch(`${BACKEND_URL}/api/lumina/wish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sid, intention: t }),
      });
      if (!res.ok) throw new Error(`wish ${res.status}`);
      const data = (await res.json()) as WishResult;
      setResult(data);
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
    } catch (e: any) {
      setError("Signal lost. Try again.");
    } finally {
      setLoading(false);
    }
  }, [intention, loading]);

  const reset = () => {
    setResult(null);
    setIntention("");
    setError(null);
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            testID="wish-back"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.backText}>← LUMINA</Text>
          </TouchableOpacity>
          <Text style={styles.title}>WISH</Text>
          <View style={styles.backBtn} />
        </View>

        <View style={styles.divider} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {!result ? (
            <View style={styles.inputBlock}>
              <View style={styles.sigilIntroWrap}>
                <Heartbeat size={150} bpm={72} color={CYAN} active />
                <Sigil seed="lumina wish intention" size={118} color={CYAN} />
              </View>
              <Text style={styles.prompt}>
                Name what you want.
              </Text>
              <Text style={styles.subprompt}>
                One clear line. No hedging.
              </Text>
              <TextInput
                style={styles.input}
                value={intention}
                onChangeText={setIntention}
                placeholder="i want to..."
                placeholderTextColor="#006666"
                multiline
                editable={!loading}
                testID="wish-input"
              />
              <TouchableOpacity
                onPress={submit}
                disabled={loading || intention.trim().length === 0}
                style={[
                  styles.submitBtn,
                  (loading || intention.trim().length === 0) && styles.submitBtnDisabled,
                ]}
                testID="wish-submit"
              >
                {loading ? (
                  <ActivityIndicator size="small" color={CYAN} />
                ) : (
                  <Text style={styles.submitText}>SEAL IT</Text>
                )}
              </TouchableOpacity>
              {error ? <Text style={styles.error}>{error}</Text> : null}
            </View>
          ) : (
            <View style={styles.resultBlock}>
              {/* The generated sigil */}
              <View style={styles.sigilWrap}>
                <Heartbeat size={260} bpm={72} color={CYAN} active />
                <Sigil seed={result.sigil_seed} size={220} color={CYAN} />
              </View>
              <Text style={styles.seedLabel}>{result.sigil_seed}</Text>

              {/* Action steps */}
              <Text style={styles.sectionLabel}>NEXT 7 DAYS</Text>
              {result.action_steps.map((s, i) => (
                <View key={i} style={styles.stepRow}>
                  <Text style={styles.stepNum}>{(i + 1).toString().padStart(2, "0")}</Text>
                  <Text style={styles.stepText}>{s}</Text>
                </View>
              ))}

              {/* Affirmation */}
              <Text style={styles.sectionLabel}>AFFIRMATION</Text>
              <View style={styles.affirmationBox}>
                <Text style={styles.affirmationText}>“{result.affirmation}”</Text>
              </View>

              {/* Footer */}
              {result.source === "fallback" ? (
                <Text style={styles.fallbackNote}>
                  (offline path — cloud was quiet)
                </Text>
              ) : null}
              <TouchableOpacity onPress={reset} style={styles.againBtn} testID="wish-again">
                <Text style={styles.againText}>ANOTHER WISH</Text>
              </TouchableOpacity>
              <Text style={styles.signature}>Ω SOROHAN CORE ∞</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: { minWidth: 88 },
  backText: { color: "rgba(0,255,255,0.65)", fontSize: 12, letterSpacing: 2, fontFamily: MONO },
  title: { color: CYAN, fontSize: 16, letterSpacing: 6, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: CYAN, opacity: 0.2, marginHorizontal: 16 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 60 },

  inputBlock: { alignItems: "center", marginTop: 24 },
  sigilIntroWrap: {
    width: 180,
    height: 180,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  prompt: { color: CYAN, fontSize: 18, letterSpacing: 1.5, fontFamily: MONO, marginTop: 12, textAlign: "center" },
  subprompt: { color: "rgba(0,255,255,0.5)", fontSize: 11, letterSpacing: 1.5, marginTop: 6, fontFamily: MONO, textAlign: "center" },
  input: {
    width: "100%",
    minHeight: 110,
    marginTop: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.28)",
    backgroundColor: "rgba(0,255,255,0.04)",
    color: "#e7ffff",
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: "top",
    fontFamily: MONO,
  },
  submitBtn: {
    marginTop: 18,
    paddingHorizontal: 34,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: CYAN,
    backgroundColor: "rgba(0,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 160,
  },
  submitBtnDisabled: { opacity: 0.4 },
  submitText: { color: CYAN, letterSpacing: 5, fontWeight: "700", fontFamily: MONO },
  error: { color: "#ff6680", marginTop: 14, fontSize: 12, letterSpacing: 2, fontFamily: MONO },

  resultBlock: { alignItems: "center", marginTop: 10 },
  sigilWrap: {
    width: 280,
    height: 280,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  seedLabel: {
    color: "rgba(0,255,255,0.7)",
    fontSize: 11,
    letterSpacing: 3,
    textTransform: "uppercase",
    fontFamily: MONO,
    marginBottom: 24,
    textAlign: "center",
  },
  sectionLabel: {
    alignSelf: "flex-start",
    color: "rgba(0,255,255,0.55)",
    fontSize: 10,
    letterSpacing: 4,
    marginTop: 22,
    marginBottom: 10,
    fontFamily: MONO,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "100%",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.12)",
  },
  stepNum: {
    color: CYAN,
    fontSize: 12,
    letterSpacing: 1,
    width: 38,
    fontFamily: MONO,
  },
  stepText: {
    flex: 1,
    color: "#e7ffff",
    fontSize: 14,
    lineHeight: 20,
  },
  affirmationBox: {
    width: "100%",
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.28)",
    backgroundColor: "rgba(0,255,255,0.05)",
  },
  affirmationText: {
    color: "#e7ffff",
    fontSize: 16,
    lineHeight: 24,
    fontStyle: "italic",
    textAlign: "center",
  },
  fallbackNote: {
    color: "rgba(0,255,255,0.35)",
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 20,
    fontFamily: MONO,
  },
  againBtn: {
    marginTop: 28,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.35)",
  },
  againText: { color: CYAN, letterSpacing: 4, fontFamily: MONO, fontSize: 11 },
  signature: {
    marginTop: 24,
    color: "rgba(0,255,255,0.3)",
    fontSize: 9,
    letterSpacing: 4,
    fontFamily: MONO,
  },
});
