// 💠 /isa — Investment Tracker (Stocks & Shares ISA)
// Compound projection calculator. Encrypted local storage. Lumina aesthetic.
//
// Inputs (editable):
//   - current balance (£)
//   - monthly contribution (£)
//   - annual growth rate (%)
//   - horizon (years)
//
// Outputs:
//   - projected final pot
//   - total contributed vs gains
//   - CAGR-smooth projection chart (contributed line + projected line)
//   - year-by-year table

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ProjectionChart from "../src/components/ProjectionChart";
import { encryptString, decryptString } from "../src/secureVault";

const CYAN = "#00ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const STORE_KEY = "isa_tracker_v1";

// UK ISA annual limit for 2024/25 is £20,000 (for reference, not enforced)
const UK_ISA_ANNUAL_CAP = 20000;

type Params = {
  startBalance: number;
  monthly: number;
  growth: number; // % per year
  years: number;
};

type YearPoint = { year: number; contributed: number; value: number };

const DEFAULTS: Params = {
  startBalance: 0,
  monthly: 250,
  growth: 7,
  years: 20,
};

// Compound growth with monthly contributions (end-of-month compounding at monthly rate)
function project(p: Params): YearPoint[] {
  const months = Math.max(1, Math.round(p.years * 12));
  const r = p.growth / 100 / 12;
  let val = p.startBalance;
  let contributed = p.startBalance;
  const out: YearPoint[] = [{ year: 0, contributed, value: val }];
  for (let m = 1; m <= months; m++) {
    val = val * (1 + r) + p.monthly;
    contributed += p.monthly;
    if (m % 12 === 0) {
      out.push({
        year: m / 12,
        contributed: Math.round(contributed),
        value: Math.round(val),
      });
    }
  }
  return out;
}

const fmtMoney = (n: number) => {
  const neg = n < 0;
  const v = Math.abs(n);
  if (v >= 1_000_000) return `${neg ? "-" : ""}£${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1000) return `${neg ? "-" : ""}£${Math.round(v).toLocaleString("en-GB")}`;
  return `${neg ? "-" : ""}£${v.toFixed(0)}`;
};

export default function ISAScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [params, setParams] = useState<Params>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<keyof Params | null>(null);
  const [draft, setDraft] = useState("");

  // Load encrypted saved inputs
  useEffect(() => {
    (async () => {
      try {
        const blob = await AsyncStorage.getItem(STORE_KEY);
        if (blob) {
          const raw = await decryptString(blob);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
              setParams({ ...DEFAULTS, ...parsed });
            }
          }
        }
      } catch {}
      setLoaded(true);
    })();
  }, []);

  // Persist on change (encrypted)
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(async () => {
      try {
        const blob = await encryptString(JSON.stringify(params));
        await AsyncStorage.setItem(STORE_KEY, blob);
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [params, loaded]);

  const points = useMemo(() => project(params), [params]);
  const last = points[points.length - 1];
  const firstYear = points[0];
  const totalContributed = last ? last.contributed : 0;
  const projectedValue = last ? last.value : 0;
  const gains = projectedValue - totalContributed;
  const multiple =
    totalContributed > 0 ? projectedValue / totalContributed : 1;

  const annualContrib = params.monthly * 12;
  const isaCapPct = Math.min(100, (annualContrib / UK_ISA_ANNUAL_CAP) * 100);

  const beginEdit = (k: keyof Params) => {
    setEditing(k);
    setDraft(String(params[k]));
  };
  const commitEdit = useCallback(() => {
    if (!editing) return;
    const n = parseFloat(draft.replace(/[£,\s]/g, ""));
    if (!isNaN(n) && isFinite(n)) {
      let clamped = n;
      if (editing === "growth") clamped = Math.max(-50, Math.min(50, n));
      if (editing === "years") clamped = Math.max(1, Math.min(60, Math.round(n)));
      if (editing === "monthly") clamped = Math.max(0, n);
      if (editing === "startBalance") clamped = Math.max(0, n);
      setParams((p) => ({ ...p, [editing]: clamped }));
      try { Haptics.selectionAsync().catch(() => {}); } catch {}
    }
    setEditing(null);
    setDraft("");
    Keyboard.dismiss();
  }, [editing, draft]);

  const bump = (k: keyof Params, delta: number) => {
    setParams((p) => {
      let v = (p[k] as number) + delta;
      if (k === "growth") v = Math.max(-50, Math.min(50, +v.toFixed(1)));
      if (k === "years") v = Math.max(1, Math.min(60, Math.round(v)));
      if (k === "monthly" || k === "startBalance") v = Math.max(0, v);
      return { ...p, [k]: v };
    });
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
  };

  const resetDefaults = () => {
    setParams(DEFAULTS);
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); } catch {}
  };

  const chartW = Math.min(width - 32, 640);
  const chartH = 220;

  const renderField = (
    key: keyof Params,
    label: string,
    suffix: string,
    step: number,
    format: (n: number) => string
  ) => {
    const isEditing = editing === key;
    const v = params[key];
    return (
      <View style={styles.fieldRow} key={key}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={styles.fieldControls}>
          <TouchableOpacity
            onPress={() => bump(key, -step)}
            style={styles.stepBtn}
            testID={`isa-${key}-dec`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.stepBtnText}>−</Text>
          </TouchableOpacity>

          {isEditing ? (
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onBlur={commitEdit}
              onSubmitEditing={commitEdit}
              keyboardType="decimal-pad"
              style={styles.fieldInput}
              autoFocus
              selectTextOnFocus
              testID={`isa-${key}-input`}
            />
          ) : (
            <TouchableOpacity
              onPress={() => beginEdit(key)}
              style={styles.fieldValueWrap}
              testID={`isa-${key}-tap`}
            >
              <Text style={styles.fieldValue}>
                {format(v as number)}
                <Text style={styles.fieldSuffix}>{suffix}</Text>
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => bump(key, step)}
            style={styles.stepBtn}
            testID={`isa-${key}-inc`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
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
            testID="isa-back"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.backText}>← LUMINA</Text>
          </TouchableOpacity>
          <Text style={styles.title}>ISA</Text>
          <TouchableOpacity
            onPress={resetDefaults}
            style={styles.backBtn}
            testID="isa-reset"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={[styles.backText, { textAlign: "right" }]}>RESET</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.divider} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero: projected pot */}
          <View style={styles.heroBlock}>
            <Text style={styles.heroLabel}>PROJECTED POT · YEAR {params.years}</Text>
            <Text style={styles.heroValue} testID="isa-projected">
              {fmtMoney(projectedValue)}
            </Text>
            <View style={styles.heroSubRow}>
              <View style={styles.heroSubCol}>
                <Text style={styles.heroSubLabel}>CONTRIBUTED</Text>
                <Text style={styles.heroSubVal}>{fmtMoney(totalContributed)}</Text>
              </View>
              <View style={[styles.heroSubCol, { alignItems: "center" }]}>
                <Text style={styles.heroSubLabel}>GAINS</Text>
                <Text style={[styles.heroSubVal, { color: gains >= 0 ? CYAN : "#ff6680" }]}>
                  {fmtMoney(gains)}
                </Text>
              </View>
              <View style={[styles.heroSubCol, { alignItems: "flex-end" }]}>
                <Text style={styles.heroSubLabel}>MULTIPLE</Text>
                <Text style={styles.heroSubVal}>{multiple.toFixed(2)}×</Text>
              </View>
            </View>
          </View>

          {/* Chart */}
          <View style={styles.chartCard}>
            <ProjectionChart data={points} width={chartW} height={chartH} />
          </View>

          {/* ISA cap badge */}
          <View style={styles.capRow}>
            <Text style={styles.capLabel}>ANNUAL CONTRIB</Text>
            <Text style={styles.capValue}>
              {fmtMoney(annualContrib)} / {fmtMoney(UK_ISA_ANNUAL_CAP)}
            </Text>
          </View>
          <View style={styles.capBarTrack}>
            <View
              style={[
                styles.capBarFill,
                {
                  width: `${isaCapPct}%`,
                  backgroundColor: isaCapPct > 100 ? "#ff6680" : CYAN,
                },
              ]}
            />
          </View>
          <Text style={styles.capNote}>
            {annualContrib > UK_ISA_ANNUAL_CAP
              ? "⚠︎ over UK ISA cap (£20k/yr)"
              : "within UK ISA allowance"}
          </Text>

          {/* Editable inputs */}
          <View style={styles.inputsCard}>
            <Text style={styles.sectionLabel}>INPUTS</Text>
            {renderField("startBalance", "START BALANCE", "", 500, (n) => fmtMoney(n))}
            {renderField("monthly", "MONTHLY", "/mo", 50, (n) => fmtMoney(n))}
            {renderField("growth", "GROWTH", "%/yr", 0.5, (n) => n.toFixed(1))}
            {renderField("years", "HORIZON", "yrs", 1, (n) => Math.round(n).toString())}
          </View>

          {/* Year table */}
          <View style={styles.tableCard}>
            <Text style={styles.sectionLabel}>YEAR-BY-YEAR</Text>
            <View style={styles.tHeader}>
              <Text style={[styles.tCell, styles.tCellHead, { flex: 1 }]}>YR</Text>
              <Text style={[styles.tCell, styles.tCellHead, { flex: 3, textAlign: "right" }]}>PAID IN</Text>
              <Text style={[styles.tCell, styles.tCellHead, { flex: 3, textAlign: "right" }]}>VALUE</Text>
              <Text style={[styles.tCell, styles.tCellHead, { flex: 2, textAlign: "right" }]}>+</Text>
            </View>
            {points.slice(1).map((p) => {
              const g = p.value - p.contributed;
              return (
                <View style={styles.tRow} key={p.year}>
                  <Text style={[styles.tCell, { flex: 1 }]}>{p.year}</Text>
                  <Text style={[styles.tCell, { flex: 3, textAlign: "right" }]}>
                    {fmtMoney(p.contributed)}
                  </Text>
                  <Text
                    style={[styles.tCell, { flex: 3, textAlign: "right", color: CYAN }]}
                  >
                    {fmtMoney(p.value)}
                  </Text>
                  <Text
                    style={[
                      styles.tCell,
                      { flex: 2, textAlign: "right", color: g >= 0 ? "rgba(0,255,255,0.7)" : "#ff6680" },
                    ]}
                  >
                    {fmtMoney(g)}
                  </Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.disclaimer}>
            Projection uses compound monthly growth. Markets vary — this is a signal, not a guarantee.
          </Text>
          <Text style={styles.signature}>Ω SOROHAN CORE ∞</Text>
          <Text
            style={[
              styles.fallbackNote,
              firstYear ? { opacity: 0 } : { opacity: 1 },
            ]}
          >
            .
          </Text>
        </ScrollView>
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
    paddingVertical: 12,
  },
  backBtn: { minWidth: 88 },
  backText: {
    color: "rgba(0,255,255,0.65)",
    fontSize: 12,
    letterSpacing: 2,
    fontFamily: MONO,
  },
  title: {
    color: CYAN,
    fontSize: 16,
    letterSpacing: 6,
    fontFamily: MONO,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: CYAN,
    opacity: 0.2,
    marginHorizontal: 16,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 60 },

  heroBlock: {
    marginTop: 10,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    backgroundColor: "rgba(0,255,255,0.04)",
  },
  heroLabel: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 10,
    letterSpacing: 4,
    fontFamily: MONO,
  },
  heroValue: {
    color: CYAN,
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: 1,
    fontFamily: MONO,
    marginTop: 8,
    marginBottom: 14,
  },
  heroSubRow: { flexDirection: "row", justifyContent: "space-between" },
  heroSubCol: { flex: 1 },
  heroSubLabel: {
    color: "rgba(0,255,255,0.45)",
    fontSize: 9,
    letterSpacing: 2,
    fontFamily: MONO,
    marginBottom: 4,
  },
  heroSubVal: {
    color: "#e7ffff",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: MONO,
  },

  chartCard: {
    marginTop: 16,
    padding: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.18)",
    backgroundColor: "rgba(0,255,255,0.02)",
    alignItems: "center",
  },

  capRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
    paddingHorizontal: 4,
  },
  capLabel: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 10,
    letterSpacing: 3,
    fontFamily: MONO,
  },
  capValue: {
    color: "#e7ffff",
    fontSize: 11,
    fontFamily: MONO,
  },
  capBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(0,255,255,0.1)",
    marginTop: 8,
    overflow: "hidden",
  },
  capBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  capNote: {
    color: "rgba(0,255,255,0.45)",
    fontSize: 10,
    letterSpacing: 1,
    fontFamily: MONO,
    marginTop: 6,
  },

  inputsCard: {
    marginTop: 22,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.18)",
    backgroundColor: "rgba(0,255,255,0.03)",
  },
  sectionLabel: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 10,
    letterSpacing: 4,
    fontFamily: MONO,
    marginBottom: 12,
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.08)",
  },
  fieldLabel: {
    color: "rgba(0,255,255,0.75)",
    fontSize: 11,
    letterSpacing: 2,
    fontFamily: MONO,
    flex: 1,
  },
  fieldControls: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,255,255,0.05)",
  },
  stepBtnText: {
    color: CYAN,
    fontSize: 18,
    fontWeight: "600",
    marginTop: -2,
  },
  fieldValueWrap: {
    minWidth: 108,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(0,255,255,0.06)",
    alignItems: "center",
  },
  fieldValue: {
    color: CYAN,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: MONO,
  },
  fieldSuffix: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 10,
    fontWeight: "400",
  },
  fieldInput: {
    minWidth: 108,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: CYAN,
    backgroundColor: "rgba(0,255,255,0.08)",
    color: "#e7ffff",
    fontSize: 14,
    fontFamily: MONO,
    textAlign: "center",
  },

  tableCard: {
    marginTop: 22,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.15)",
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  tHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.2)",
    paddingBottom: 6,
    marginBottom: 4,
  },
  tRow: {
    flexDirection: "row",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.06)",
  },
  tCell: {
    color: "#e7ffff",
    fontSize: 12,
    fontFamily: MONO,
  },
  tCellHead: {
    color: "rgba(0,255,255,0.5)",
    fontSize: 9,
    letterSpacing: 2,
  },

  disclaimer: {
    color: "rgba(0,255,255,0.35)",
    fontSize: 10,
    marginTop: 24,
    textAlign: "center",
    fontFamily: MONO,
    fontStyle: "italic",
    paddingHorizontal: 20,
  },
  signature: {
    marginTop: 18,
    color: "rgba(0,255,255,0.3)",
    fontSize: 9,
    letterSpacing: 4,
    textAlign: "center",
    fontFamily: MONO,
  },
  fallbackNote: { color: "transparent", fontSize: 1 },
});
