// ₿ /crypto — Crypto Intelligence Investment
//
// A RISK-FIRST crypto allocation calculator for Lumina.
// - Position sizing before asset selection
// - Presets: Conservative (5% / 100 BTC), Balanced (10% / 70-30 BTC-ETH), Aggressive (20% / 60-30-10)
// - Stress tests: -50%, -80%, -100% crypto drawdowns applied to total portfolio
// - Side-by-side projection: ISA-only vs ISA + crypto sleeve
// - UK tax warning (crypto NOT inside ISA wrapper, £3k CGT allowance)
// - Encrypted local persistence via secureVault
//
// This is NOT financial advice. This is a thinking tool.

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
import Svg, { Defs, LinearGradient, Stop, Path, Line, G, Text as SvgText, Circle } from "react-native-svg";
import { encryptString, decryptString } from "../src/secureVault";

const CYAN = "#00ffff";
const AMBER = "#ffcc66";
const RED = "#ff6680";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const STORE_KEY = "crypto_intel_v1";

type Preset = "conservative" | "balanced" | "aggressive";

type Params = {
  netWorth: number;
  cryptoPct: number;        // 0..100 — % of net worth in crypto
  btcPct: number;           // 0..100 — % of crypto in BTC
  ethPct: number;           // 0..100 — % of crypto in ETH (rest = alts/stables)
  years: number;
  isaGrowth: number;        // expected %/yr for non-crypto ("the boring engine")
  cryptoGrowth: number;     // expected %/yr for crypto (optimistic)
};

const PRESETS: Record<Preset, { crypto: number; btc: number; eth: number; label: string; note: string }> = {
  conservative: { crypto: 5, btc: 100, eth: 0, label: "CONSERVATIVE", note: "5% crypto · 100% BTC · max sleep" },
  balanced:     { crypto: 10, btc: 70, eth: 30, label: "BALANCED",    note: "10% crypto · 70/30 BTC-ETH" },
  aggressive:   { crypto: 20, btc: 60, eth: 30, label: "AGGRESSIVE",  note: "20% crypto · BTC/ETH/alts, high vol" },
};

const DEFAULTS: Params = {
  netWorth: 20000,
  cryptoPct: 10,
  btcPct: 70,
  ethPct: 30,
  years: 10,
  isaGrowth: 7,
  cryptoGrowth: 20,
};

const fmtMoney = (n: number) => {
  const neg = n < 0;
  const v = Math.abs(n);
  if (v >= 1_000_000) return `${neg ? "-" : ""}£${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1000) return `${neg ? "-" : ""}£${Math.round(v).toLocaleString("en-GB")}`;
  return `${neg ? "-" : ""}£${v.toFixed(0)}`;
};

const pctOf = (n: number, total: number) => (total > 0 ? (n / total) * 100 : 0);

// Compound single lump sum at given annual rate over N years, annual steps
function compound(principal: number, annualPct: number, years: number): number[] {
  const r = annualPct / 100;
  const out: number[] = [principal];
  let v = principal;
  for (let y = 1; y <= years; y++) {
    v = v * (1 + r);
    out.push(v);
  }
  return out;
}

export default function CryptoScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const chartW = Math.min(width - 32, 640);
  const chartH = 210;

  const [params, setParams] = useState<Params>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<keyof Params | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const blob = await AsyncStorage.getItem(STORE_KEY);
        if (blob) {
          const raw = await decryptString(blob);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") setParams({ ...DEFAULTS, ...parsed });
          }
        }
      } catch {}
      setLoaded(true);
    })();
  }, []);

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

  // Derived allocations
  const cryptoSleeve = (params.netWorth * params.cryptoPct) / 100;
  const safeSleeve = params.netWorth - cryptoSleeve;
  const btcAmt = (cryptoSleeve * params.btcPct) / 100;
  const ethAmt = (cryptoSleeve * params.ethPct) / 100;
  const altAmt = Math.max(0, cryptoSleeve - btcAmt - ethAmt);

  // Projections (annual, lump-sum — this is a thinking tool, not a DCA engine)
  const isaOnly = useMemo(
    () => compound(params.netWorth, params.isaGrowth, params.years),
    [params.netWorth, params.isaGrowth, params.years]
  );
  const mixedSafe = useMemo(() => compound(safeSleeve, params.isaGrowth, params.years), [safeSleeve, params.isaGrowth, params.years]);
  const mixedCrypto = useMemo(
    () => compound(cryptoSleeve, params.cryptoGrowth, params.years),
    [cryptoSleeve, params.cryptoGrowth, params.years]
  );
  const mixedTotal = useMemo(() => mixedSafe.map((v, i) => v + mixedCrypto[i]), [mixedSafe, mixedCrypto]);

  // Stress tests — crypto crashes at year 1 and never recovers
  const stress = (dropPct: number) => {
    const cryptoSurvivor = cryptoSleeve * (1 - dropPct / 100);
    const survivorEnd = cryptoSurvivor * Math.pow(1 + params.isaGrowth / 100, params.years - 1);
    return mixedSafe[params.years] + survivorEnd;
  };
  const stress50 = stress(50);
  const stress80 = stress(80);
  const stress100 = stress(100); // total loss

  // Presets
  const applyPreset = (p: Preset) => {
    const cfg = PRESETS[p];
    setParams((prev) => ({ ...prev, cryptoPct: cfg.crypto, btcPct: cfg.btc, ethPct: cfg.eth }));
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
  };

  const beginEdit = (k: keyof Params) => {
    setEditing(k);
    setDraft(String(params[k]));
  };
  const commitEdit = useCallback(() => {
    if (!editing) return;
    const n = parseFloat(draft.replace(/[£%,\s]/g, ""));
    if (!isNaN(n) && isFinite(n)) {
      let clamped = n;
      if (editing === "netWorth") clamped = Math.max(0, n);
      if (editing === "cryptoPct" || editing === "btcPct" || editing === "ethPct") clamped = Math.max(0, Math.min(100, n));
      if (editing === "years") clamped = Math.max(1, Math.min(50, Math.round(n)));
      if (editing === "isaGrowth" || editing === "cryptoGrowth") clamped = Math.max(-50, Math.min(100, n));
      setParams((p) => {
        const next = { ...p, [editing]: clamped };
        // keep btc+eth<=100
        if (editing === "btcPct" && next.btcPct + next.ethPct > 100) next.ethPct = Math.max(0, 100 - next.btcPct);
        if (editing === "ethPct" && next.btcPct + next.ethPct > 100) next.btcPct = Math.max(0, 100 - next.ethPct);
        return next;
      });
      try { Haptics.selectionAsync().catch(() => {}); } catch {}
    }
    setEditing(null);
    setDraft("");
    Keyboard.dismiss();
  }, [editing, draft]);

  const bump = (k: keyof Params, delta: number) => {
    setParams((p) => {
      let v = (p[k] as number) + delta;
      if (k === "netWorth") v = Math.max(0, v);
      if (k === "cryptoPct" || k === "btcPct" || k === "ethPct") v = Math.max(0, Math.min(100, +v.toFixed(1)));
      if (k === "years") v = Math.max(1, Math.min(50, Math.round(v)));
      if (k === "isaGrowth" || k === "cryptoGrowth") v = Math.max(-50, Math.min(100, +v.toFixed(1)));
      const next = { ...p, [k]: v };
      if (k === "btcPct" && next.btcPct + next.ethPct > 100) next.ethPct = Math.max(0, 100 - next.btcPct);
      if (k === "ethPct" && next.btcPct + next.ethPct > 100) next.btcPct = Math.max(0, 100 - next.ethPct);
      return next;
    });
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
  };

  // Build comparison chart paths
  const chart = useMemo(() => {
    const pad = { top: 18, right: 14, bottom: 26, left: 46 };
    const W = chartW - pad.left - pad.right;
    const H = chartH - pad.top - pad.bottom;
    const maxV = Math.max(isaOnly[params.years], mixedTotal[params.years], 1);
    const xOf = (y: number) => pad.left + (y / params.years) * W;
    const yOf = (v: number) => pad.top + H - (v / maxV) * H;
    const buildPath = (arr: number[]) => {
      return arr
        .map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(2)},${yOf(v).toFixed(2)}`)
        .join(" ");
    };
    const isaPath = buildPath(isaOnly);
    const mixedPath = buildPath(mixedTotal);
    const mixedArea = mixedPath + ` L${xOf(params.years).toFixed(2)},${(pad.top + H).toFixed(2)} L${xOf(0).toFixed(2)},${(pad.top + H).toFixed(2)} Z`;
    const ticks: { y: number; label: string }[] = [];
    for (let i = 0; i <= 4; i++) {
      const v = (maxV / 4) * i;
      const lbl = v >= 1_000_000 ? `£${(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `£${(v / 1000).toFixed(0)}k` : `£${v.toFixed(0)}`;
      ticks.push({ y: yOf(v), label: lbl });
    }
    const xTicks = Array.from({ length: Math.min(6, params.years) + 1 }, (_, i) => {
      const y = Math.round((params.years / Math.min(6, params.years)) * i);
      return { x: xOf(y), label: `Y${y}` };
    });
    return { isaPath, mixedPath, mixedArea, ticks, xTicks, pad, W, H };
  }, [isaOnly, mixedTotal, params.years, chartW, chartH]);

  // UI helpers
  const StatBox = ({ label, value, color, big }: { label: string; value: string; color?: string; big?: boolean }) => (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, big && styles.statValueBig, color ? { color } : null]}>{value}</Text>
    </View>
  );

  const FieldRow = ({
    k,
    label,
    suffix,
    step,
    format,
  }: {
    k: keyof Params;
    label: string;
    suffix: string;
    step: number;
    format: (n: number) => string;
  }) => {
    const isEditing = editing === k;
    const v = params[k] as number;
    return (
      <View style={styles.fieldRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={styles.fieldControls}>
          <TouchableOpacity onPress={() => bump(k, -step)} style={styles.stepBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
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
            />
          ) : (
            <TouchableOpacity onPress={() => beginEdit(k)} style={styles.fieldValueWrap}>
              <Text style={styles.fieldValue}>
                {format(v)}
                <Text style={styles.fieldSuffix}>{suffix}</Text>
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => bump(k, step)} style={styles.stepBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const resetDefaults = () => {
    setParams(DEFAULTS);
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); } catch {}
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            testID="crypto-back"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.backText}>← LUMINA</Text>
          </TouchableOpacity>
          <Text style={styles.title}>CRYPTO · INTEL</Text>
          <TouchableOpacity onPress={resetDefaults} style={styles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={[styles.backText, { textAlign: "right" }]}>RESET</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.divider} />

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          {/* Warning banner */}
          <View style={styles.warnBox}>
            <Text style={styles.warnTitle}>⚠︎ THIS IS A THINKING TOOL</Text>
            <Text style={styles.warnBody}>
              Not financial advice. Crypto is high-volatility — you can lose 100%.
              In the UK, crypto sits OUTSIDE the ISA wrapper. Gains over the £3k CGT allowance are taxable.
            </Text>
          </View>

          {/* Presets */}
          <Text style={styles.sectionLabel}>RISK PROFILE</Text>
          <View style={styles.presetRow}>
            {(Object.keys(PRESETS) as Preset[]).map((p) => {
              const cfg = PRESETS[p];
              const active = params.cryptoPct === cfg.crypto && params.btcPct === cfg.btc && params.ethPct === cfg.eth;
              return (
                <TouchableOpacity
                  key={p}
                  onPress={() => applyPreset(p)}
                  style={[styles.presetBtn, active && styles.presetBtnActive]}
                  testID={`crypto-preset-${p}`}
                >
                  <Text style={[styles.presetLabel, active && { color: "#001a1a" }]}>{cfg.label}</Text>
                  <Text style={[styles.presetNote, active && { color: "rgba(0,0,0,0.7)" }]}>{cfg.note}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Hero allocation visualization */}
          <View style={styles.heroBlock}>
            <Text style={styles.heroLabel}>NET WORTH · ALLOCATION</Text>
            <Text style={styles.heroValue}>{fmtMoney(params.netWorth)}</Text>

            <View style={styles.allocBar}>
              <View style={[styles.allocSeg, { flex: Math.max(0.001, safeSleeve), backgroundColor: "rgba(0,255,255,0.6)" }]} />
              <View style={[styles.allocSeg, { flex: Math.max(0.001, btcAmt), backgroundColor: AMBER }]} />
              <View style={[styles.allocSeg, { flex: Math.max(0.001, ethAmt), backgroundColor: "#a88bff" }]} />
              <View style={[styles.allocSeg, { flex: Math.max(0.001, altAmt), backgroundColor: RED }]} />
            </View>

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "rgba(0,255,255,0.6)" }]} />
                <Text style={styles.legendText}>ISA/SAFE {fmtMoney(safeSleeve)}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: AMBER }]} />
                <Text style={styles.legendText}>BTC {fmtMoney(btcAmt)}</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#a88bff" }]} />
                <Text style={styles.legendText}>ETH {fmtMoney(ethAmt)}</Text>
              </View>
              {altAmt > 0 ? (
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: RED }]} />
                  <Text style={styles.legendText}>ALTS {fmtMoney(altAmt)}</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Comparison chart */}
          <Text style={styles.sectionLabel}>PROJECTION · {params.years}Y</Text>
          <View style={styles.chartCard}>
            <Svg width={chartW} height={chartH}>
              <Defs>
                <LinearGradient id="mixedGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={AMBER} stopOpacity={0.28} />
                  <Stop offset="1" stopColor={AMBER} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {chart.ticks.map((t, i) => (
                <G key={`t-${i}`}>
                  <Line x1={44} x2={chartW - 14} y1={t.y} y2={t.y} stroke={CYAN} strokeOpacity={0.08} strokeWidth={1} />
                  <SvgText x={40} y={t.y + 3} fill={CYAN} fillOpacity={0.45} fontSize={9} fontFamily={MONO as any} textAnchor="end">
                    {t.label}
                  </SvgText>
                </G>
              ))}
              {chart.xTicks.map((t, i) => (
                <SvgText
                  key={`x-${i}`}
                  x={t.x}
                  y={chartH - 8}
                  fill={CYAN}
                  fillOpacity={0.45}
                  fontSize={9}
                  fontFamily={MONO as any}
                  textAnchor="middle"
                >
                  {t.label}
                </SvgText>
              ))}
              <Path d={chart.mixedArea} fill="url(#mixedGrad)" />
              <Path d={chart.isaPath} stroke={CYAN} strokeWidth={2} strokeDasharray="4,4" fill="none" />
              <Path d={chart.mixedPath} stroke={AMBER} strokeWidth={2} fill="none" />
              <Circle cx={chart.pad.left + chart.W} cy={chart.pad.top + chart.H - (mixedTotal[params.years] / Math.max(isaOnly[params.years], mixedTotal[params.years])) * chart.H} r={3} fill={AMBER} />
            </Svg>

            <View style={styles.chartLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendLine, { borderTopColor: CYAN, borderStyle: "dashed" }]} />
                <Text style={styles.legendText}>ISA ONLY</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendLine, { borderTopColor: AMBER }]} />
                <Text style={styles.legendText}>ISA + CRYPTO</Text>
              </View>
            </View>

            <View style={styles.chartStats}>
              <StatBox label={`ISA ONLY @ Y${params.years}`} value={fmtMoney(isaOnly[params.years])} />
              <StatBox label={`+ CRYPTO @ Y${params.years}`} value={fmtMoney(mixedTotal[params.years])} color={AMBER} big />
              <StatBox
                label="EDGE"
                value={fmtMoney(mixedTotal[params.years] - isaOnly[params.years])}
                color={mixedTotal[params.years] >= isaOnly[params.years] ? CYAN : RED}
              />
            </View>
          </View>

          {/* Stress tests */}
          <Text style={styles.sectionLabel}>STRESS · CRYPTO CRASH</Text>
          <View style={styles.stressCard}>
            <Text style={styles.stressIntro}>
              If crypto drops hard in Year 1 and the survivor grows at the safe rate:
            </Text>
            <View style={styles.stressRow}>
              <Text style={styles.stressPct}>−50%</Text>
              <Text style={styles.stressLabel}>portfolio @ Y{params.years}</Text>
              <Text style={[styles.stressVal, { color: AMBER }]}>{fmtMoney(stress50)}</Text>
            </View>
            <View style={styles.stressRow}>
              <Text style={[styles.stressPct, { color: AMBER }]}>−80%</Text>
              <Text style={styles.stressLabel}>crypto winter</Text>
              <Text style={[styles.stressVal, { color: AMBER }]}>{fmtMoney(stress80)}</Text>
            </View>
            <View style={styles.stressRow}>
              <Text style={[styles.stressPct, { color: RED }]}>−100%</Text>
              <Text style={styles.stressLabel}>total loss</Text>
              <Text style={[styles.stressVal, { color: RED }]}>{fmtMoney(stress100)}</Text>
            </View>
            <Text style={styles.stressFoot}>
              vs. ISA-only: <Text style={{ color: CYAN }}>{fmtMoney(isaOnly[params.years])}</Text>
            </Text>
          </View>

          {/* Inputs */}
          <Text style={styles.sectionLabel}>INPUTS</Text>
          <View style={styles.inputsCard}>
            <FieldRow k="netWorth" label="NET WORTH" suffix="" step={1000} format={(n) => fmtMoney(n)} />
            <FieldRow k="cryptoPct" label="CRYPTO %" suffix="%" step={1} format={(n) => n.toFixed(1)} />
            <FieldRow k="btcPct" label="BTC SPLIT" suffix="%" step={5} format={(n) => n.toFixed(0)} />
            <FieldRow k="ethPct" label="ETH SPLIT" suffix="%" step={5} format={(n) => n.toFixed(0)} />
            <FieldRow k="years" label="HORIZON" suffix="yrs" step={1} format={(n) => Math.round(n).toString()} />
            <FieldRow k="isaGrowth" label="SAFE GROWTH" suffix="%/yr" step={0.5} format={(n) => n.toFixed(1)} />
            <FieldRow k="cryptoGrowth" label="CRYPTO CAGR" suffix="%/yr" step={1} format={(n) => n.toFixed(1)} />
            <Text style={styles.tip}>
              ℹ︎ BTC+ETH over 100% auto-trims. Remainder ({(100 - params.btcPct - params.ethPct).toFixed(0)}%) = alts/stables.
            </Text>
          </View>

          {/* The rules */}
          <Text style={styles.sectionLabel}>THE RULES</Text>
          <View style={styles.rulesCard}>
            <Text style={styles.ruleItem}>• Size the bet BEFORE picking the coin.</Text>
            <Text style={styles.ruleItem}>• DCA monthly, don't try to time entries.</Text>
            <Text style={styles.ruleItem}>• Self-custody anything you won't touch for 4+ years (hardware wallet).</Text>
            <Text style={styles.ruleItem}>• UK: crypto is OUTSIDE the ISA. Track every sale for CGT.</Text>
            <Text style={styles.ruleItem}>• Anyone promising &ldquo;guaranteed yield&rdquo; is lying.</Text>
            <Text style={styles.ruleItem}>• If it would ruin your life to lose it, it's too much.</Text>
          </View>

          <Text style={styles.disclaimer}>
            Projections are illustrative, not forecasts. Past returns ≠ future returns.
            Seek FCA-regulated advice for real capital.
          </Text>
          <Text style={styles.signature}>Ω SOROHAN CORE ∞</Text>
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
  backText: { color: "rgba(0,255,255,0.65)", fontSize: 12, letterSpacing: 2, fontFamily: MONO },
  title: { color: CYAN, fontSize: 14, letterSpacing: 4, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: CYAN, opacity: 0.2, marginHorizontal: 16 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 60 },

  warnBox: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,204,102,0.4)",
    backgroundColor: "rgba(255,204,102,0.06)",
    marginBottom: 20,
  },
  warnTitle: { color: AMBER, fontSize: 11, letterSpacing: 2, fontFamily: MONO, marginBottom: 6 },
  warnBody: { color: "#e7ffff", fontSize: 12, lineHeight: 17 },

  sectionLabel: {
    color: "rgba(0,255,255,0.55)",
    fontSize: 10,
    letterSpacing: 4,
    fontFamily: MONO,
    marginTop: 18,
    marginBottom: 10,
  },

  presetRow: { flexDirection: "row", gap: 8 },
  presetBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    backgroundColor: "rgba(0,255,255,0.03)",
    alignItems: "center",
  },
  presetBtnActive: { backgroundColor: CYAN, borderColor: CYAN },
  presetLabel: { color: CYAN, fontSize: 11, fontWeight: "700", letterSpacing: 2, fontFamily: MONO, marginBottom: 4 },
  presetNote: { color: "rgba(0,255,255,0.55)", fontSize: 9, fontFamily: MONO, textAlign: "center", lineHeight: 12 },

  heroBlock: {
    marginTop: 18,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    backgroundColor: "rgba(0,255,255,0.04)",
  },
  heroLabel: { color: "rgba(0,255,255,0.55)", fontSize: 10, letterSpacing: 4, fontFamily: MONO },
  heroValue: { color: CYAN, fontSize: 32, fontWeight: "700", fontFamily: MONO, marginTop: 6, marginBottom: 14 },
  allocBar: {
    flexDirection: "row",
    height: 14,
    borderRadius: 7,
    overflow: "hidden",
    backgroundColor: "rgba(0,255,255,0.08)",
    marginBottom: 12,
  },
  allocSeg: { height: "100%" },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: "rgba(0,255,255,0.75)", fontSize: 10, letterSpacing: 1, fontFamily: MONO },
  legendLine: { width: 14, height: 0, borderTopWidth: 2 },

  chartCard: {
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.18)",
    backgroundColor: "rgba(0,255,255,0.02)",
    alignItems: "center",
  },
  chartLegend: { flexDirection: "row", gap: 20, marginTop: 10 },
  chartStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 14,
    paddingHorizontal: 6,
  },
  statBox: { flex: 1 },
  statLabel: { color: "rgba(0,255,255,0.5)", fontSize: 8, letterSpacing: 2, fontFamily: MONO, marginBottom: 3 },
  statValue: { color: "#e7ffff", fontSize: 13, fontWeight: "600", fontFamily: MONO },
  statValueBig: { fontSize: 16 },

  stressCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,102,128,0.3)",
    backgroundColor: "rgba(255,102,128,0.04)",
  },
  stressIntro: { color: "rgba(0,255,255,0.75)", fontSize: 11, marginBottom: 12, fontFamily: MONO, lineHeight: 16 },
  stressRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.08)",
  },
  stressPct: { color: "rgba(0,255,255,0.9)", fontSize: 13, width: 60, fontWeight: "700", fontFamily: MONO },
  stressLabel: { flex: 1, color: "rgba(0,255,255,0.55)", fontSize: 11, fontFamily: MONO },
  stressVal: { color: "#e7ffff", fontSize: 13, fontWeight: "600", fontFamily: MONO },
  stressFoot: { marginTop: 12, color: "rgba(0,255,255,0.55)", fontSize: 11, fontFamily: MONO, textAlign: "center" },

  inputsCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.18)",
    backgroundColor: "rgba(0,255,255,0.03)",
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.08)",
  },
  fieldLabel: { color: "rgba(0,255,255,0.75)", fontSize: 11, letterSpacing: 2, fontFamily: MONO, flex: 1 },
  fieldControls: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,255,255,0.05)",
  },
  stepBtnText: { color: CYAN, fontSize: 16, fontWeight: "600", marginTop: -2 },
  fieldValueWrap: {
    minWidth: 96,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(0,255,255,0.06)",
    alignItems: "center",
  },
  fieldValue: { color: CYAN, fontSize: 13, fontWeight: "600", fontFamily: MONO },
  fieldSuffix: { color: "rgba(0,255,255,0.55)", fontSize: 10, fontWeight: "400" },
  fieldInput: {
    minWidth: 96,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: CYAN,
    backgroundColor: "rgba(0,255,255,0.08)",
    color: "#e7ffff",
    fontSize: 13,
    fontFamily: MONO,
    textAlign: "center",
  },
  tip: { color: "rgba(0,255,255,0.45)", fontSize: 10, marginTop: 10, fontStyle: "italic", lineHeight: 14 },

  rulesCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.15)",
    backgroundColor: "rgba(0,255,255,0.02)",
  },
  ruleItem: { color: "#e7ffff", fontSize: 12, lineHeight: 20, marginBottom: 4 },

  disclaimer: {
    color: "rgba(0,255,255,0.35)",
    fontSize: 10,
    marginTop: 24,
    textAlign: "center",
    fontFamily: MONO,
    fontStyle: "italic",
    paddingHorizontal: 16,
    lineHeight: 14,
  },
  signature: {
    marginTop: 18,
    color: "rgba(0,255,255,0.3)",
    fontSize: 9,
    letterSpacing: 4,
    textAlign: "center",
    fontFamily: MONO,
  },
});
