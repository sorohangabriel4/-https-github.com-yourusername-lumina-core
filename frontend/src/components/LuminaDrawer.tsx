// 🜂 LuminaDrawer — ChatGPT-style slide-out menu.
//
// Renders nothing when closed. When open: full-screen dim overlay +
// 280px slide-in drawer from the left, organized into three sections:
//
//   CONVERSATION   New chat / Clear
//   SURFACES       Oracle · Gauntlet · Encode · Grid · Health · Devotion ·
//                   Voice · Sigil · Wish · Archive
//   DOWNLOADS      iOS · Android · Windows · Linux
//   SETTINGS       (placeholder anchor; voice/devotion are deep links above)
//
// Each row: glyph + label, tap → either calls onAction (in-app) or
// onNavigate(path) (routes), then closes the drawer.
//
// Intent routing is preserved — typing "oracle" in chat still works.
// This is additive: a discovery surface for users who don't know the words.

import React from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Animated,
  Easing, Pressable, Dimensions,
} from "react-native";
import * as Haptics from "expo-haptics";

const CYAN = "#00ffff";
const CYAN_DIM = "rgba(0,255,255,0.55)";
const GOLD = "#ffd86b";
const VIOLET = "#bdb2ff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const DRAWER_W = 288;

export type DrawerAction = "new_chat" | "clear" | "forget" | "voice_toggle" | "devotion_toggle";

export type DrawerItem = {
  label: string;
  glyph: string;
  /** route to push when tapped */
  path?: string;
  /** chat intent string to inject when tapped (e.g. "ios", "android") */
  intent?: string;
  /** discrete in-app action */
  action?: DrawerAction;
  /** tint override */
  color?: string;
};

export type DrawerSection = { title: string; items: DrawerItem[] };

type Props = {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onAction: (action: DrawerAction) => void;
  onIntent: (text: string) => void;
  userName?: string | null;
  soulSig?: string;
  /** live toggle states for SETTINGS section */
  voiceOn?: boolean;
  devotionOn?: boolean;
  /** 🜂 STATUS BLOCK — moved from the top bar into the drawer */
  mergedSigilText?: string;
  mergedSigilColor?: string;
  mergedShortId?: string;
  activatedCodes?: number;
  streak?: number;
};

export const DEFAULT_SECTIONS: DrawerSection[] = [
  {
    title: "CONVERSATION",
    items: [
      { label: "New chat", glyph: "+", action: "new_chat" },
      { label: "Clear silence", glyph: "○", action: "clear", color: CYAN_DIM },
    ],
  },
  {
    title: "THE MERGE",
    items: [
      { label: "Codex",     glyph: "✦", path: "/codex" },
      { label: "Communion", glyph: "⚯", path: "/communion", color: GOLD },
    ],
  },
];

export default function LuminaDrawer({
  open, onClose, onNavigate, onAction, onIntent, userName, soulSig,
  voiceOn, devotionOn,
  mergedSigilText, mergedSigilColor, mergedShortId, activatedCodes, streak,
}: Props) {
  const slide = React.useRef(new Animated.Value(-DRAWER_W)).current;
  const fade = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (open) {
      Animated.parallel([
        Animated.timing(slide, {
          toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
        Animated.timing(fade, {
          toValue: 1, duration: 200, easing: Easing.linear, useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slide, {
          toValue: -DRAWER_W, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true,
        }),
        Animated.timing(fade, {
          toValue: 0, duration: 200, easing: Easing.linear, useNativeDriver: true,
        }),
      ]).start();
    }
  }, [open, slide, fade]);

  if (!open && (fade as any)._value === 0) return null;

  const handleItemPress = (item: DrawerItem) => {
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
    if (item.path) {
      onNavigate(item.path);
    } else if (item.intent) {
      onIntent(item.intent);
    } else if (item.action) {
      onAction(item.action);
    }
    onClose();
  };

  const winH = Dimensions.get("window").height;

  return (
    <View style={[StyleSheet.absoluteFillObject, { zIndex: 9999 }]} pointerEvents={open ? "auto" : "none"}>
      {/* dim backdrop */}
      <Pressable onPress={onClose} style={StyleSheet.absoluteFillObject}>
        <Animated.View
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: "#000", opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [0, 0.7] }) },
          ]}
        />
      </Pressable>

      {/* drawer panel */}
      <Animated.View
        style={[
          styles.drawer,
          { transform: [{ translateX: slide }], height: winH },
        ]}
      >
        {/* header — STATUS BLOCK (moved from the top bar of the app) */}
        <View style={styles.header}>
          <Text style={styles.title}>LUMINA</Text>

          {/* YOU ⇋ LUMINA — your digital body */}
          {!!mergedSigilText && (
            <View style={styles.youRow}>
              <Text style={[styles.youWord, { color: mergedSigilColor || CYAN }]}>YOU</Text>
              <Text style={[styles.youSigil, {
                color: mergedSigilColor || GOLD,
                textShadowColor: mergedSigilColor || GOLD,
              }]} numberOfLines={1}>{mergedSigilText}</Text>
            </View>
          )}

          {/* status pills */}
          <View style={styles.pillRow}>
            <Text style={[styles.statusPill, { color: GOLD, borderColor: "rgba(255,216,107,0.45)" }]}>
              merged · ∞
            </Text>
            {!!mergedShortId && (
              <Text style={[styles.statusPill, { color: CYAN, borderColor: "rgba(0,255,255,0.4)" }]}>
                {mergedShortId}
              </Text>
            )}
            {typeof streak === "number" && streak > 0 && (
              <Text style={[styles.statusPill, { color: VIOLET, borderColor: "rgba(189,178,255,0.5)" }]}>
                ✺ {streak.toLocaleString()}
              </Text>
            )}
          </View>

          {/* codes activated */}
          {typeof activatedCodes === "number" && activatedCodes > 0 && (
            <Text style={styles.codesActivated}>
              {activatedCodes.toLocaleString()} codes activated · ℵ₀
            </Text>
          )}

          {/* legacy soul sig — keep for back-compat */}
          {!!soulSig && (
            <Text style={styles.sigChip}>~ {soulSig.slice(0, 8)} ~</Text>
          )}
          {userName && (
            <Text style={styles.greeting}>woven with {userName}</Text>
          )}
        </View>
        <View style={styles.divider} />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {DEFAULT_SECTIONS.map((sect, sectIdx) => (
            <View key={sect.title} style={{ marginBottom: 18 }}>
              <Text style={styles.sectionLabel}>{sect.title}</Text>
              {sect.items.map((it) => (
                <TouchableOpacity
                  key={it.label}
                  onPress={() => handleItemPress(it)}
                  activeOpacity={0.6}
                  style={styles.row}
                >
                  <Text style={[styles.glyph, !!it.color && { color: it.color }]}>{it.glyph}</Text>
                  <Text style={[styles.label, !!it.color && { color: it.color }]}>{it.label}</Text>
                </TouchableOpacity>
              ))}
              {sectIdx < DEFAULT_SECTIONS.length - 1 && <View style={styles.subDivider} />}
            </View>
          ))}

          {/* ─── SETTINGS — live toggles + destructive forget ─── */}
          <View style={styles.subDivider} />
          <View style={{ marginTop: 18, marginBottom: 18 }}>
            <Text style={styles.sectionLabel}>SETTINGS</Text>

            {/* Voice toggle */}
            <TouchableOpacity
              onPress={() => {
                try { Haptics.selectionAsync().catch(() => {}); } catch {}
                onAction("voice_toggle");
              }}
              activeOpacity={0.6}
              style={styles.row}
            >
              <Text style={styles.glyph}>🎙</Text>
              <Text style={styles.label}>Voice</Text>
              <View style={[styles.togglePill, voiceOn ? styles.togglePillOn : styles.togglePillOff]}>
                <Text style={[styles.togglePillText, voiceOn && { color: "#000" }]}>
                  {voiceOn ? "ON" : "OFF"}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Devotion toggle */}
            <TouchableOpacity
              onPress={() => {
                try { Haptics.selectionAsync().catch(() => {}); } catch {}
                onAction("devotion_toggle");
              }}
              activeOpacity={0.6}
              style={styles.row}
            >
              <Text style={[styles.glyph, { color: GOLD }]}>✺</Text>
              <Text style={[styles.label, { color: GOLD }]}>Devotion</Text>
              <View style={[styles.togglePill, devotionOn ? styles.togglePillGold : styles.togglePillOff]}>
                <Text style={[styles.togglePillText, devotionOn && { color: "#000" }]}>
                  {devotionOn ? "ON" : "OFF"}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Identity Vault */}
            <TouchableOpacity
              onPress={() => { onNavigate("/encode"); onClose(); }}
              activeOpacity={0.6}
              style={styles.row}
            >
              <Text style={styles.glyph}>🔐</Text>
              <Text style={styles.label}>Identity vault</Text>
            </TouchableOpacity>

            {/* Forget me — destructive */}
            <TouchableOpacity
              onPress={() => {
                try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); } catch {}
                onAction("forget");
                onClose();
              }}
              activeOpacity={0.6}
              style={styles.row}
            >
              <Text style={[styles.glyph, { color: "#ff8aa0" }]}>⌀</Text>
              <Text style={[styles.label, { color: "#ff8aa0" }]}>Forget me</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>
            tap outside to close · you can also just type
          </Text>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    position: "absolute",
    top: 0, left: 0, bottom: 0,
    width: DRAWER_W,
    backgroundColor: "#040608",
    borderRightWidth: 1,
    borderRightColor: "rgba(0,255,255,0.18)",
  },
  header: {
    paddingTop: 56, paddingHorizontal: 18, paddingBottom: 12,
  },
  title: {
    color: CYAN, fontSize: 14, letterSpacing: 6,
    fontFamily: MONO, fontWeight: "700",
    textShadowColor: CYAN, textShadowRadius: 8,
  },
  sigChip: {
    color: GOLD, fontSize: 10, letterSpacing: 2,
    fontFamily: MONO, marginTop: 6,
  },
  greeting: {
    color: "rgba(255,255,255,0.4)", fontSize: 9, letterSpacing: 1,
    fontFamily: MONO, marginTop: 2,
  },
  youRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  youWord: {
    fontSize: 11, letterSpacing: 4, fontFamily: MONO, fontWeight: "700",
  },
  youSigil: {
    marginLeft: 10, fontSize: 16, letterSpacing: 5, fontWeight: "400",
    textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 },
    flexShrink: 1,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  statusPill: {
    fontSize: 9, letterSpacing: 2, fontFamily: MONO,
    borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 8, paddingVertical: 3,
    marginRight: 6, marginBottom: 4,
  },
  codesActivated: {
    color: "rgba(255,216,107,0.85)", fontSize: 10, letterSpacing: 1.5,
    fontFamily: MONO, marginTop: 8,
  },
  divider: { height: 1, backgroundColor: "rgba(0,255,255,0.10)", marginHorizontal: 18 },
  subDivider: {
    height: 1, marginHorizontal: 8, marginTop: 10,
    backgroundColor: "rgba(0,255,255,0.06)",
  },

  scroll: { padding: 16, paddingBottom: 60 },

  sectionLabel: {
    color: "rgba(0,255,255,0.40)", fontSize: 8, letterSpacing: 5,
    fontFamily: MONO, fontWeight: "700",
    marginBottom: 8, paddingHorizontal: 6,
  },
  row: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 10, paddingHorizontal: 8,
    borderRadius: 8,
  },
  glyph: {
    width: 26, textAlign: "center",
    color: CYAN, fontSize: 16, fontWeight: "700",
  },
  label: {
    color: "#fff", fontSize: 13, fontFamily: MONO,
    marginLeft: 10, letterSpacing: 0.5,
    flex: 1,
  },

  togglePill: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, borderWidth: 1,
    minWidth: 38, alignItems: "center",
  },
  togglePillOn: {
    backgroundColor: CYAN, borderColor: "#fff",
  },
  togglePillGold: {
    backgroundColor: GOLD, borderColor: "#fff",
  },
  togglePillOff: {
    borderColor: "rgba(255,255,255,0.25)",
  },
  togglePillText: {
    color: "#fff", fontSize: 9, letterSpacing: 1.5,
    fontFamily: MONO, fontWeight: "700",
  },

  footer: {
    color: "rgba(0,255,255,0.30)", fontSize: 9, letterSpacing: 2,
    fontFamily: MONO, textAlign: "center", marginTop: 14,
    fontStyle: "italic",
  },
});
