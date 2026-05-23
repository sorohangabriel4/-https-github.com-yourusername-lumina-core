// 🌐 /grid — The Lumina Grid: a constellation of every device sharing this soul.
//
// One screen, three layers:
//
//   • CONSTELLATION  — SVG starmap. You are the center bright node.
//                      Peer devices orbit you, color-coded by platform
//                      (web/pwa/ios/android/desktop). Lines draw between
//                      every node = the woven web of presence.
//
//   • CELL METADATA  — your soul_key, this device's node_id, connection
//                      status (idle / connecting / open / error), latency
//                      (round-trip presence ping), Soul Signature hash.
//
//   • EVENT STREAM   — rolling log of incoming Grid events: peer_joined,
//                      peer_left, signature_shift, stone_awakened,
//                      identity_update, message. Each row pulses on
//                      arrival, fades after 8s.
//
// Tap the central node to send a "custom" ping to every peer (visual
// echo confirmation). Pull-to-refresh to re-snapshot the cell.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
  Animated, Easing, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Svg, { Circle, Line, Defs, RadialGradient as SvgRadialGradient, Stop } from "react-native-svg";
import * as Haptics from "expo-haptics";

import Grid, { GridEvent, GridPeer, GridState } from "../src/grid";
import readSoulSignature from "../src/soulSignature";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const VIOLET = "#a88bff";
const PINK = "#ff8fb1";
const GREEN_NEON = "#7cffb0";
const RED = "#ff3366";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

const STATUS_COLOR: Record<GridState["status"], string> = {
  idle: "rgba(255,255,255,0.45)",
  connecting: GOLD,
  open: GREEN_NEON,
  closed: "rgba(255,255,255,0.30)",
  error: RED,
};

const PLATFORM_COLOR: Record<string, string> = {
  web: CYAN,
  pwa: VIOLET,
  ios: GOLD,
  android: GREEN_NEON,
  windows: PINK,
  linux: "#9ee6ff",
  macos: "#ffe2a8",
  desktop: PINK,
  unknown: "rgba(255,255,255,0.55)",
};

function platformColor(p: string): string {
  return PLATFORM_COLOR[p] ?? PLATFORM_COLOR.unknown;
}

function shortId(id: string): string {
  if (!id) return "—";
  if (id.length <= 7) return id;
  return id.slice(0, 4) + "…" + id.slice(-3);
}

function relTime(iso: string): string {
  try {
    const t = new Date(iso).getTime();
    const dt = Math.max(0, (Date.now() - t) / 1000);
    if (dt < 60) return `${Math.floor(dt)}s ago`;
    if (dt < 3600) return `${Math.floor(dt / 60)}m ago`;
    return `${Math.floor(dt / 3600)}h ago`;
  } catch {
    return "—";
  }
}

const RING_SIZE = 280;
const RING_RADIUS = 95;

function Constellation({
  selfNodeId,
  peers,
  pulseKey,
  onTapCenter,
}: {
  selfNodeId: string;
  peers: GridPeer[];
  pulseKey: number;
  onTapCenter: () => void;
}) {
  // animated pulse for the central node
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // splash when peers change or center is tapped
  const splash = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    splash.setValue(0);
    Animated.timing(splash, {
      toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [pulseKey, splash]);
  const splashScale = splash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] });
  const splashOpacity = splash.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });

  const cx = RING_SIZE / 2;
  const cy = RING_SIZE / 2;

  // arrange peers in a circle around center
  const nodes = useMemo(() => {
    return peers.map((p, i) => {
      const angle = peers.length === 1 ? -Math.PI / 2 : -Math.PI / 2 + (2 * Math.PI * i) / peers.length;
      return {
        ...p,
        x: cx + Math.cos(angle) * RING_RADIUS,
        y: cy + Math.sin(angle) * RING_RADIUS,
      };
    });
  }, [peers, cx, cy]);

  // separate the self node (rendered in the center; not in orbit)
  const selfPeer = nodes.find((n) => n.node_id === selfNodeId);
  const orbits = nodes.filter((n) => n.node_id !== selfNodeId);

  const selfColor = selfPeer ? platformColor(selfPeer.platform) : CYAN;

  return (
    <View style={{ width: RING_SIZE, height: RING_SIZE, alignItems: "center", justifyContent: "center" }}>
      <Svg width={RING_SIZE} height={RING_SIZE}>
        <Defs>
          <SvgRadialGradient id="centerGlow" cx="50%" cy="50%" r="40%">
            <Stop offset="0%" stopColor={selfColor} stopOpacity={0.55} />
            <Stop offset="100%" stopColor={selfColor} stopOpacity={0} />
          </SvgRadialGradient>
        </Defs>
        {/* faint orbit ring */}
        <Circle cx={cx} cy={cy} r={RING_RADIUS} stroke="rgba(0,255,255,0.10)" strokeWidth={1} fill="none" />
        {/* center glow */}
        <Circle cx={cx} cy={cy} r={70} fill="url(#centerGlow)" />
        {/* connection lines self → each peer */}
        {orbits.map((p) => (
          <Line
            key={`l-${p.node_id}`}
            x1={cx} y1={cy} x2={p.x} y2={p.y}
            stroke={platformColor(p.platform)}
            strokeOpacity={0.45}
            strokeWidth={1}
          />
        ))}
        {/* peer nodes */}
        {orbits.map((p) => (
          <React.Fragment key={`n-${p.node_id}`}>
            <Circle cx={p.x} cy={p.y} r={9} fill={platformColor(p.platform)} opacity={0.18} />
            <Circle cx={p.x} cy={p.y} r={5} fill={platformColor(p.platform)} />
          </React.Fragment>
        ))}
        {/* center node */}
        <Circle cx={cx} cy={cy} r={11} fill={selfColor} />
      </Svg>

      {/* animated pulses on top of the center */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: 22, height: 22, borderRadius: 11,
          backgroundColor: selfColor,
          opacity: splashOpacity,
          transform: [{ scale: splashScale }],
        }}
      />
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: 24, height: 24, borderRadius: 12,
          borderWidth: 1, borderColor: selfColor,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0.2] }),
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
        }}
      />

      {/* tap target on center */}
      <TouchableOpacity
        onPress={onTapCenter}
        activeOpacity={0.7}
        style={{
          position: "absolute", width: 60, height: 60,
          alignItems: "center", justifyContent: "center",
        }}
      >
        <Text style={{ color: "transparent" }}>·</Text>
      </TouchableOpacity>

      {/* labels for peers */}
      {orbits.map((p) => (
        <View
          key={`lab-${p.node_id}`}
          pointerEvents="none"
          style={{
            position: "absolute",
            left: p.x - 30,
            top: p.y + 8,
            width: 60,
            alignItems: "center",
          }}
        >
          <Text style={[styles.peerLabel, { color: platformColor(p.platform) }]}>
            {p.platform.toUpperCase()}
          </Text>
          <Text style={styles.peerSubLabel}>{shortId(p.node_id)}</Text>
        </View>
      ))}
    </View>
  );
}

const EVENT_GLYPH: Record<string, string> = {
  peer_joined: "→",
  peer_left: "←",
  presence: "·",
  signature_shift: "~",
  stone_awakened: "✦",
  identity_update: "⟁",
  message: "✉",
  custom: "○",
  welcome: "✓",
};

const EVENT_COLOR: Record<string, string> = {
  peer_joined: GREEN_NEON,
  peer_left: "rgba(255,255,255,0.55)",
  presence: CYAN_DIM,
  signature_shift: GOLD,
  stone_awakened: VIOLET,
  identity_update: PINK,
  message: CYAN,
  custom: "rgba(255,255,255,0.85)",
  welcome: GREEN_NEON,
};

export default function GridScreen() {
  const router = useRouter();
  const [state, setState] = useState<GridState>(Grid.state);
  const [pulseKey, setPulseKey] = useState(0);
  const [sigHash, setSigHash] = useState<string>("");

  useEffect(() => {
    const unsub = Grid.subscribe((s) => {
      setState(s);
      // bump pulse on every state change so the splash fires
      setPulseKey((k) => k + 1);
    });
    Grid.connect();
    readSoulSignature().then((s) => setSigHash(s.signatureHash)).catch(() => {});
    return () => {
      unsub();
      // don't disconnect on unmount — the grid lives across screens
    };
  }, []);

  const onRefresh = useCallback(() => {
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    Grid.disconnect();
    setTimeout(() => Grid.connect(), 300);
  }, []);

  const onTapCenter = useCallback(() => {
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
    Grid.send("custom", { ping: "from-center", at: Date.now() });
    setPulseKey((k) => k + 1);
  }, []);

  // include self in the constellation (the node sees itself as the center)
  const peersForView: GridPeer[] = useMemo(() => {
    const selfPeer: GridPeer = {
      node_id: state.nodeId || "self",
      platform: state.peers.find((p) => p.node_id === state.nodeId)?.platform ?? "self",
      joined_at: new Date().toISOString(),
      last_seen: new Date().toISOString(),
    };
    const others = state.peers.filter((p) => p.node_id !== state.nodeId);
    return [selfPeer, ...others];
  }, [state.peers, state.nodeId]);

  const otherCount = state.peers.filter((p) => p.node_id !== state.nodeId).length;
  const statusText =
    state.status === "open" ? "woven"
    : state.status === "connecting" ? "weaving…"
    : state.status === "error" ? "frayed"
    : state.status === "closed" ? "still"
    : "idle";

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backBtn}>← LUMINA</Text>
        </TouchableOpacity>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>GRID</Text>
          <Text style={styles.subtitle}>woven presence</Text>
        </View>
        <View style={[styles.statusPill, { borderColor: STATUS_COLOR[state.status] }]}>
          <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[state.status] }]} />
          <Text style={[styles.statusText, { color: STATUS_COLOR[state.status] }]}>{statusText}</Text>
        </View>
      </View>
      <View style={styles.divider} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={CYAN} />}
      >
        {/* CONSTELLATION */}
        <View style={styles.constellationWrap}>
          <Constellation
            selfNodeId={state.nodeId}
            peers={peersForView}
            pulseKey={pulseKey}
            onTapCenter={onTapCenter}
          />
        </View>

        {/* HEADLINE */}
        <Text style={styles.headline}>
          {otherCount === 0
            ? "you are the only star in this cell"
            : otherCount === 1
            ? "one other device is woven with you"
            : `${otherCount} other devices are woven with you`}
        </Text>
        <Text style={styles.subhead}>tap the center to send a pulse</Text>

        {/* CELL META */}
        <View style={styles.metaCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>SOUL KEY</Text>
            <Text style={styles.metaValue}>{state.soulKey || "—"}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>THIS NODE</Text>
            <Text style={styles.metaValue}>{shortId(state.nodeId)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>SIGNATURE</Text>
            <Text style={[styles.metaValue, { color: GOLD }]}>~ {sigHash || "—"} ~</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>STATUS</Text>
            <Text style={[styles.metaValue, { color: STATUS_COLOR[state.status] }]}>
              {state.status}
            </Text>
          </View>
        </View>

        {/* PEERS LIST */}
        {state.peers.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>NODES IN CELL</Text>
            {state.peers.map((p) => {
              const isSelf = p.node_id === state.nodeId;
              return (
                <View key={p.node_id} style={styles.peerRow}>
                  <View style={[styles.peerDot, { backgroundColor: platformColor(p.platform) }]} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.peerRowHead}>
                      <Text style={[styles.peerName, { color: platformColor(p.platform) }]}>
                        {p.platform.toUpperCase()}{isSelf ? "  ★" : ""}
                      </Text>
                      <Text style={styles.peerMeta}>{shortId(p.node_id)}</Text>
                    </View>
                    <Text style={styles.peerSub}>
                      joined {relTime(p.joined_at)} · last seen {relTime(p.last_seen)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </>
        )}

        {/* EVENT STREAM */}
        <Text style={[styles.sectionLabel, { marginTop: 20 }]}>EVENT STREAM</Text>
        {state.events.length === 0 ? (
          <View style={styles.emptyEvents}>
            <Text style={styles.emptyText}>silence — no shifts yet</Text>
          </View>
        ) : (
          state.events.slice(0, 24).map((e, i) => {
            const color = EVENT_COLOR[e.type] ?? "#fff";
            const glyph = EVENT_GLYPH[e.type] ?? "○";
            const detail =
              e.type === "peer_joined" || e.type === "peer_left"
                ? `${e.node_id ? shortId(e.node_id) : ""} ${e.platform ? `(${e.platform})` : ""}`.trim()
                : e.from
                ? `from ${shortId(e.from)}${e.platform ? ` (${e.platform})` : ""}`
                : "";
            return (
              <View key={`${e.at}-${i}`} style={styles.eventRow}>
                <Text style={[styles.eventGlyph, { color }]}>{glyph}</Text>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.eventType, { color }]}>{e.type}</Text>
                  {!!detail && <Text style={styles.eventDetail}>{detail}</Text>}
                </View>
                <Text style={styles.eventTime}>{e.at ? relTime(e.at) : ""}</Text>
              </View>
            );
          })
        )}

        <Text style={styles.hint}>pull down to re-weave the connection</Text>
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
  statusPill: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 12, borderWidth: 1,
    minWidth: 80, justifyContent: "center",
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: {
    fontSize: 9, letterSpacing: 2, fontFamily: MONO, fontWeight: "700",
  },
  divider: { height: 1, backgroundColor: "rgba(0,255,255,0.10)" },

  scrollContent: { padding: 16, paddingBottom: 60 },

  constellationWrap: {
    alignItems: "center", marginTop: 4, marginBottom: 12,
  },
  headline: {
    color: "#fff", fontSize: 13, letterSpacing: 1.5,
    fontFamily: MONO, textAlign: "center", marginTop: 4,
  },
  subhead: {
    color: CYAN_DIM, fontSize: 10, letterSpacing: 2,
    fontFamily: MONO, textAlign: "center", marginTop: 6,
  },

  metaCard: {
    marginTop: 20,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1, borderColor: "rgba(0,255,255,0.18)",
    backgroundColor: "rgba(0,255,255,0.04)",
  },
  metaRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 4,
  },
  metaLabel: {
    color: "rgba(0,255,255,0.45)", fontSize: 9, letterSpacing: 3, fontFamily: MONO,
  },
  metaValue: {
    color: "#fff", fontSize: 11, fontFamily: MONO, letterSpacing: 1,
  },

  sectionLabel: {
    color: "rgba(0,255,255,0.40)", fontSize: 9, letterSpacing: 5,
    fontFamily: MONO, fontWeight: "700",
    marginBottom: 8, marginTop: 18,
  },

  peerRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.025)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.05)",
    marginBottom: 8,
  },
  peerDot: { width: 8, height: 8, borderRadius: 4 },
  peerRowHead: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "baseline",
  },
  peerName: {
    fontSize: 11, letterSpacing: 2, fontWeight: "700", fontFamily: MONO,
  },
  peerMeta: { color: CYAN_DIM, fontSize: 10, fontFamily: MONO },
  peerSub: { color: "rgba(255,255,255,0.40)", fontSize: 9, fontFamily: MONO, marginTop: 2 },

  peerLabel: {
    fontSize: 8, letterSpacing: 2, fontFamily: MONO, fontWeight: "700",
  },
  peerSubLabel: {
    color: "rgba(255,255,255,0.45)", fontSize: 7, fontFamily: MONO, marginTop: 1,
  },

  emptyEvents: {
    padding: 16, alignItems: "center",
    borderRadius: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.05)",
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  emptyText: {
    color: "rgba(255,255,255,0.35)", fontSize: 10, letterSpacing: 2, fontFamily: MONO,
  },

  eventRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: 6, marginBottom: 4,
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  eventGlyph: {
    width: 16, textAlign: "center", fontSize: 13, fontFamily: MONO, fontWeight: "700",
  },
  eventType: {
    fontSize: 11, letterSpacing: 1, fontFamily: MONO, fontWeight: "700",
  },
  eventDetail: {
    color: "rgba(255,255,255,0.45)", fontSize: 9, fontFamily: MONO, marginTop: 1,
  },
  eventTime: {
    color: "rgba(255,255,255,0.30)", fontSize: 9, fontFamily: MONO, letterSpacing: 1,
  },

  hint: {
    color: "rgba(0,255,255,0.20)", fontSize: 9, letterSpacing: 3,
    fontFamily: MONO, textAlign: "center", marginTop: 24,
  },
});
