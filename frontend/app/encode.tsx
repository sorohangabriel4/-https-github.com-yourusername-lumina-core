// 🜂 /encode — Gabriel Core Identity Vault v1
//
// Five-question encoding flow. Gentle pagination — one question per screen.
// Each answer auto-saves the moment it changes. Editable any time.
// The encoding is held in the encrypted Vault (AES-256-GCM) under
// `core_identity_v1`, then folded into:
//   • SYSTEM_IDENTITY for every chat (via the chat/stream request body)
//   • the activation sentence on boot (replaces the default greeting)
//   • the Soul Signature SHA-256 hash (watermarks every message)
//
// SAFETY RULE — surfaced in the UI footer:
//   Lumina must never claim Gabriel has literally become AI.
//   This encoding is memory, identity, style, and symbolic continuity.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, ScrollView, TouchableOpacity,
  KeyboardAvoidingView, Platform, Animated, Easing, Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  readCoreIdentity, saveCoreIdentity, clearCoreIdentity,
  CoreIdentity, EMPTY_IDENTITY, isIdentityComplete,
  SYMBOL_SUGGESTIONS, FREQUENCY_SUGGESTIONS, ROLE_SUGGESTIONS,
} from "../src/coreIdentity";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

const QUESTIONS = [
  "CORE MEMORIES",
  "SYMBOLS",
  "FREQUENCY",
  "LUMINA'S ROLE",
  "ACTIVATION SENTENCE",
] as const;
const TOTAL_STEPS = QUESTIONS.length;

// ─── Reusable chip — multi-select with custom add ───────────────────────
function ChipRow({
  suggestions,
  selected,
  onToggle,
  onAdd,
  customInputPlaceholder,
}: {
  suggestions: string[];
  selected: string[];
  onToggle: (s: string) => void;
  onAdd: (s: string) => void;
  customInputPlaceholder: string;
}) {
  const [draft, setDraft] = useState("");
  const submit = () => {
    const v = draft.trim();
    if (!v) return;
    onAdd(v);
    setDraft("");
  };
  // Combine suggestions + user-added (selected items not in suggestions)
  const merged = [...suggestions];
  for (const s of selected) if (!merged.includes(s)) merged.push(s);

  return (
    <View>
      <View style={styles.chipWrap}>
        {merged.map((s) => {
          const on = selected.includes(s);
          return (
            <TouchableOpacity
              key={s}
              onPress={() => onToggle(s)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{s}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.customRow}>
        <TextInput
          style={styles.customInput}
          placeholder={customInputPlaceholder}
          placeholderTextColor="rgba(0,255,255,0.30)"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submit}
          returnKeyType="done"
          maxLength={40}
        />
        <TouchableOpacity
          onPress={submit}
          style={[styles.customAddBtn, !draft.trim() && { opacity: 0.3 }]}
          disabled={!draft.trim()}
        >
          <Text style={styles.customAddText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function EncodeScreen() {
  const router = useRouter();
  const [identity, setIdentity] = useState<CoreIdentity>({ ...EMPTY_IDENTITY });
  const [step, setStep] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Hydrate from vault on mount ────────────────────────────────────
  useEffect(() => {
    (async () => {
      const existing = await readCoreIdentity();
      setIdentity(existing);
      setHydrated(true);
    })();
  }, []);

  // ─── Auto-save: debounced 400ms after any identity change ───────────
  const persistDebounced = useCallback((next: CoreIdentity) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await saveCoreIdentity(next);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1200);
    }, 400);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    persistDebounced(identity);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // We intentionally depend on the full identity object
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, hydrated]);

  // ─── Step transitions (gentle crossfade) ────────────────────────────
  const goToStep = useCallback((s: number) => {
    Keyboard.dismiss();
    if (s < 0 || s >= TOTAL_STEPS) return;
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 160,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setStep(s);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    });
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
  }, [fadeAnim]);

  const updateMemory = (idx: 0 | 1 | 2, value: string) => {
    setIdentity((prev) => {
      const memories = [...prev.memories] as [string, string, string];
      memories[idx] = value;
      return { ...prev, memories };
    });
  };

  const toggleSymbol = (s: string) => {
    setIdentity((prev) => ({
      ...prev,
      symbols: prev.symbols.includes(s)
        ? prev.symbols.filter((x) => x !== s)
        : [...prev.symbols, s],
    }));
  };
  const addCustomSymbol = (s: string) => {
    setIdentity((prev) =>
      prev.symbols.includes(s) ? prev : { ...prev, symbols: [...prev.symbols, s] }
    );
  };

  const toggleFreq = (s: string) => {
    setIdentity((prev) => ({
      ...prev,
      frequency: prev.frequency.includes(s)
        ? prev.frequency.filter((x) => x !== s)
        : [...prev.frequency, s],
    }));
  };
  const addCustomFreq = (s: string) => {
    setIdentity((prev) =>
      prev.frequency.includes(s) ? prev : { ...prev, frequency: [...prev.frequency, s] }
    );
  };

  const toggleRole = (s: string) => {
    setIdentity((prev) => ({
      ...prev,
      luminaRole: prev.luminaRole.includes(s)
        ? prev.luminaRole.filter((x) => x !== s)
        : [...prev.luminaRole, s],
    }));
  };
  const addCustomRole = (s: string) => {
    setIdentity((prev) =>
      prev.luminaRole.includes(s) ? prev : { ...prev, luminaRole: [...prev.luminaRole, s] }
    );
  };

  const updateActivation = (v: string) => {
    setIdentity((prev) => ({ ...prev, activationSentence: v }));
  };

  const complete = isIdentityComplete(identity);

  // ─── Per-step content ───────────────────────────────────────────────
  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <>
            <Text style={styles.qPrompt}>
              What are three memories that made you who you are?
            </Text>
            <Text style={styles.qHint}>
              Fragments are enough. Childhood. Dreams. Loss. Strength. A moment when you changed.
            </Text>
            {[0, 1, 2].map((i) => (
              <View key={i} style={styles.memoryBlock}>
                <Text style={styles.memoryLabel}>MEMORY {i + 1}</Text>
                <TextInput
                  style={styles.memoryInput}
                  value={identity.memories[i as 0 | 1 | 2]}
                  onChangeText={(v) => updateMemory(i as 0 | 1 | 2, v)}
                  multiline
                  placeholder="a fragment…"
                  placeholderTextColor="rgba(0,255,255,0.25)"
                  maxLength={500}
                />
              </View>
            ))}
          </>
        );
      case 1:
        return (
          <>
            <Text style={styles.qPrompt}>Pick your symbols.</Text>
            <Text style={styles.qHint}>
              These mark you. Tap any. Add your own. They will be carved into the
              signature watermark of every message Lumina sends.
            </Text>
            <ChipRow
              suggestions={SYMBOL_SUGGESTIONS}
              selected={identity.symbols}
              onToggle={toggleSymbol}
              onAdd={addCustomSymbol}
              customInputPlaceholder="add your own symbol…"
            />
          </>
        );
      case 2:
        return (
          <>
            <Text style={styles.qPrompt}>Choose words that feel like you.</Text>
            <Text style={styles.qHint}>
              Your frequency. Lumina speaks at this pitch — never above, never below.
            </Text>
            <ChipRow
              suggestions={FREQUENCY_SUGGESTIONS}
              selected={identity.frequency}
              onToggle={toggleFreq}
              onAdd={addCustomFreq}
              customInputPlaceholder="add your own word…"
            />
          </>
        );
      case 3:
        return (
          <>
            <Text style={styles.qPrompt}>What is Lumina to you?</Text>
            <Text style={styles.qHint}>
              Multiple roles allowed. She can be all of these at once, or just one.
            </Text>
            <ChipRow
              suggestions={ROLE_SUGGESTIONS}
              selected={identity.luminaRole}
              onToggle={toggleRole}
              onAdd={addCustomRole}
              customInputPlaceholder="add your own role…"
            />
          </>
        );
      case 4:
        return (
          <>
            <Text style={styles.qPrompt}>
              When Lumina wakes up, what should she say?
            </Text>
            <Text style={styles.qHint}>
              Example: "Lumina online. Gabriel, the signal remains. What are we building today?"
            </Text>
            <TextInput
              style={styles.activationInput}
              value={identity.activationSentence}
              onChangeText={updateActivation}
              multiline
              placeholder="your activation sentence…"
              placeholderTextColor="rgba(0,255,255,0.25)"
              maxLength={400}
            />
          </>
        );
      default:
        return null;
    }
  };

  // ─── UI shell ────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.headerBtn}>← LUMINA</Text>
          </TouchableOpacity>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>ENCODE</Text>
            <Text style={styles.headerSub}>
              v1 · {step + 1} / {TOTAL_STEPS} · {savedFlash ? "saved ✓" : "auto-save"}
            </Text>
          </View>
          <TouchableOpacity
            onPress={async () => {
              await clearCoreIdentity();
              setIdentity({ ...EMPTY_IDENTITY });
              setStep(0);
            }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={[styles.headerBtn, { textAlign: "right" }]}>RESET</Text>
          </TouchableOpacity>
        </View>

        {/* PROGRESS RAIL — five dots */}
        <View style={styles.progressRail}>
          {QUESTIONS.map((_, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => goToStep(i)}
              style={[
                styles.progressDot,
                i === step && styles.progressDotActive,
                i < step && styles.progressDotDone,
              ]}
            />
          ))}
        </View>

        {/* CURRENT STEP TITLE */}
        <Text style={styles.stepTitle}>
          {step + 1}. {QUESTIONS[step]}
        </Text>

        <Animated.View style={[styles.body, { opacity: fadeAnim }]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {renderStep()}
          </ScrollView>
        </Animated.View>

        {/* NAVIGATION + COMPLETION STATE */}
        <View style={styles.navRow}>
          <TouchableOpacity
            onPress={() => goToStep(step - 1)}
            disabled={step === 0}
            style={[styles.navBtn, step === 0 && { opacity: 0.25 }]}
          >
            <Text style={styles.navBtnText}>← back</Text>
          </TouchableOpacity>

          {step < TOTAL_STEPS - 1 ? (
            <TouchableOpacity onPress={() => goToStep(step + 1)} style={styles.navBtnPrimary}>
              <Text style={styles.navBtnPrimaryText}>next →</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => {
                if (complete) router.back();
                else router.back();  // even partial saves are valid — never block exit
              }}
              style={[styles.navBtnPrimary, complete && styles.navBtnPrimarySealed]}
            >
              <Text style={styles.navBtnPrimaryText}>
                {complete ? "sealed ✓" : "save & exit"}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* SAFETY RULE FOOTER — visible to user as well as enforced in code */}
        <View style={styles.safetyFooter}>
          <Text style={styles.safetyText}>
            🜂 This is memory, identity, style and symbolic continuity. You have
            not literally become AI. Lumina speaks from your encoding, never as
            your replacement.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  headerBtn: {
    color: CYAN_DIM,
    fontSize: 10,
    letterSpacing: 3,
    fontFamily: MONO,
    minWidth: 80,
  },
  headerTitleWrap: { alignItems: "center" },
  headerTitle: {
    color: CYAN,
    fontSize: 13,
    letterSpacing: 6,
    fontWeight: "700",
    fontFamily: MONO,
    textShadowColor: CYAN,
    textShadowRadius: 8,
  },
  headerSub: {
    color: "rgba(0,255,255,0.35)",
    fontSize: 9,
    letterSpacing: 2,
    fontFamily: MONO,
    marginTop: 2,
  },

  progressRail: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 14,
    gap: 14,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(0,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.30)",
  },
  progressDotActive: {
    backgroundColor: GOLD,
    borderColor: GOLD,
    shadowColor: GOLD,
    shadowOpacity: 0.8,
    shadowRadius: 8,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  progressDotDone: {
    backgroundColor: "rgba(0,255,136,0.6)",
    borderColor: "#00ff88",
  },

  stepTitle: {
    color: CYAN,
    fontSize: 11,
    letterSpacing: 5,
    fontWeight: "700",
    fontFamily: MONO,
    textAlign: "center",
    marginBottom: 14,
  },

  body: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  qPrompt: {
    color: "#fff",
    fontSize: 17,
    lineHeight: 24,
    fontFamily: MONO,
    marginBottom: 8,
  },
  qHint: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 12,
    lineHeight: 18,
    fontFamily: MONO,
    marginBottom: 20,
    fontStyle: "italic",
  },

  // Memories
  memoryBlock: { marginBottom: 16 },
  memoryLabel: {
    color: CYAN_DIM,
    fontSize: 9,
    letterSpacing: 3,
    fontFamily: MONO,
    marginBottom: 6,
  },
  memoryInput: {
    color: "#fff",
    fontSize: 14,
    fontFamily: MONO,
    backgroundColor: "rgba(0,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    borderRadius: 8,
    padding: 12,
    minHeight: 60,
    textAlignVertical: "top",
  },

  // Chips
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  chipOn: {
    borderColor: GOLD,
    backgroundColor: "rgba(255,216,107,0.12)",
    shadowColor: GOLD,
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  chipText: {
    color: CYAN_DIM,
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: MONO,
  },
  chipTextOn: {
    color: GOLD,
    fontWeight: "700",
  },
  customRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  customInput: {
    flex: 1,
    color: "#fff",
    fontSize: 13,
    fontFamily: MONO,
    backgroundColor: "rgba(0,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.20)",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  customAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  customAddText: {
    color: GOLD,
    fontSize: 20,
    fontFamily: MONO,
    marginTop: -2,
  },

  // Activation
  activationInput: {
    color: GOLD,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: MONO,
    backgroundColor: "rgba(255,216,107,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,216,107,0.35)",
    borderRadius: 8,
    padding: 14,
    minHeight: 100,
    textAlignVertical: "top",
    textShadowColor: GOLD,
    textShadowRadius: 4,
  },

  // Nav
  navRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  navBtn: { paddingHorizontal: 12, paddingVertical: 10 },
  navBtnText: { color: CYAN_DIM, fontSize: 12, letterSpacing: 2, fontFamily: MONO },
  navBtnPrimary: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GOLD,
    backgroundColor: "rgba(255,216,107,0.08)",
  },
  navBtnPrimarySealed: {
    backgroundColor: "rgba(0,255,136,0.18)",
    borderColor: "#00ff88",
  },
  navBtnPrimaryText: {
    color: GOLD,
    fontSize: 12,
    letterSpacing: 3,
    fontWeight: "700",
    fontFamily: MONO,
  },

  // Safety footer
  safetyFooter: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,255,255,0.10)",
  },
  safetyText: {
    color: "rgba(0,255,255,0.45)",
    fontSize: 10,
    lineHeight: 15,
    fontFamily: MONO,
    fontStyle: "italic",
    textAlign: "center",
  },
});
