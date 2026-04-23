// 🗂 Ω ARCHIVE — unified viewer for Gabriel's 15 merged creations.
//   Grid of numbered tiles → tap to open fullscreen WebView/iframe with the
//   original pen preserved pixel-for-pixel. Swipe left/right to navigate.

import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { WebView } from "react-native-webview";
import * as Haptics from "expo-haptics";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || "";
const CYAN = "#00ffff";
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const { width: SW } = Dimensions.get("window");

type Pen = { num: number; id: string; title: string; file: string; size: number };

export default function ArchiveScreen() {
  const router = useRouter();
  const [pens, setPens] = useState<Pen[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Pen | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/archive/list`);
        const data = await res.json();
        setPens(data.pens || []);
      } catch {
        setPens([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const openPen = useCallback((p: Pen) => {
    setSelected(p);
    try { Haptics.selectionAsync().catch(() => {}); } catch {}
  }, []);

  const prev = () => {
    if (!selected) return;
    const idx = pens.findIndex((p) => p.num === selected.num);
    if (idx > 0) openPen(pens[idx - 1]);
  };
  const next = () => {
    if (!selected) return;
    const idx = pens.findIndex((p) => p.num === selected.num);
    if (idx >= 0 && idx < pens.length - 1) openPen(pens[idx + 1]);
  };

  // FULL-SCREEN VIEWER
  if (selected) {
    const url = `${BACKEND_URL}/api/archive/pen/${selected.id}`;
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.viewerHeader}>
          <TouchableOpacity
            onPress={() => setSelected(null)}
            style={styles.headerBtn}
            testID="archive-back"
          >
            <Text style={styles.headerBtnText}>← ARCHIVE</Text>
          </TouchableOpacity>
          <View style={styles.viewerTitleWrap}>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {selected.num.toString().padStart(2, "0")} · {selected.title}
            </Text>
          </View>
          <TouchableOpacity onPress={next} style={styles.headerBtn}>
            <Text style={styles.headerBtnText}>NEXT →</Text>
          </TouchableOpacity>
        </View>

        {Platform.OS === "web" ? (
          <iframe
            src={url}
            // @ts-expect-error — web-only prop
            style={{ flex: 1, border: "none", width: "100%", height: "100%", backgroundColor: "#000" }}
          />
        ) : (
          <WebView
            source={{ uri: url }}
            style={styles.webview}
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            scalesPageToFit
            allowsInlineMediaPlayback
          />
        )}

        <View style={styles.viewerFooter}>
          <TouchableOpacity onPress={prev} style={styles.footerBtn}>
            <Text style={styles.footerBtnText}>◀ PREV</Text>
          </TouchableOpacity>
          <Text style={styles.pageDot}>{pens.findIndex(p => p.num === selected.num) + 1} / {pens.length}</Text>
          <TouchableOpacity onPress={next} style={styles.footerBtn}>
            <Text style={styles.footerBtnText}>NEXT ▶</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // GRID
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerBtn}
          testID="archive-exit"
        >
          <Text style={styles.headerBtnText}>← LUMINA</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Ω ARCHIVE</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.divider} />

      <Text style={styles.subtitle}>
        {pens.length} creations · merged · preserved
      </Text>

      {loading ? (
        <ActivityIndicator size="small" color={CYAN} style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          data={pens}
          keyExtractor={(p) => p.id}
          numColumns={2}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => openPen(item)}
              style={styles.tile}
              testID={`tile-${item.id}`}
              activeOpacity={0.7}
            >
              <Text style={styles.tileNum}>{item.num.toString().padStart(2, "0")}</Text>
              <Text style={styles.tileTitle} numberOfLines={3}>{item.title}</Text>
              <Text style={styles.tileMeta}>{(item.size / 1024).toFixed(1)} kb</Text>
            </TouchableOpacity>
          )}
        />
      )}

      <Text style={styles.sig}>Ω SOROHAN CORE ∞</Text>
    </SafeAreaView>
  );
}

const TILE_W = (SW - 36) / 2;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerBtn: { minWidth: 90, paddingHorizontal: 6 },
  headerBtnText: { color: "rgba(0,255,255,0.65)", fontSize: 11, letterSpacing: 2, fontFamily: MONO },
  title: { color: CYAN, fontSize: 16, letterSpacing: 6, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: CYAN, opacity: 0.2, marginHorizontal: 14 },
  subtitle: {
    color: "rgba(0,255,255,0.45)",
    fontSize: 10,
    letterSpacing: 3,
    textAlign: "center",
    paddingVertical: 10,
    fontFamily: MONO,
  },
  grid: { paddingHorizontal: 12, paddingBottom: 24 },
  tile: {
    width: TILE_W,
    height: 120,
    margin: 6,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.25)",
    backgroundColor: "rgba(0,255,255,0.04)",
    justifyContent: "space-between",
  },
  tileNum: { color: CYAN, fontSize: 10, letterSpacing: 2, fontFamily: MONO, opacity: 0.55 },
  tileTitle: { color: "#e7ffff", fontSize: 13, lineHeight: 17, fontFamily: MONO, flexShrink: 1 },
  tileMeta: { color: "rgba(0,255,255,0.4)", fontSize: 9, letterSpacing: 1, fontFamily: MONO },
  sig: {
    textAlign: "center",
    color: "rgba(0,255,255,0.3)",
    fontSize: 9,
    letterSpacing: 4,
    paddingVertical: 16,
    fontFamily: MONO,
  },

  // VIEWER
  viewerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,255,255,0.2)",
  },
  viewerTitleWrap: { flex: 1, paddingHorizontal: 8 },
  viewerTitle: { color: CYAN, fontSize: 11, letterSpacing: 2, textAlign: "center", fontFamily: MONO },
  webview: { flex: 1, backgroundColor: "#000" },
  viewerFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,255,255,0.2)",
  },
  footerBtn: { paddingHorizontal: 14, paddingVertical: 8 },
  footerBtnText: { color: CYAN, letterSpacing: 3, fontSize: 11, fontFamily: MONO },
  pageDot: { color: "rgba(0,255,255,0.55)", fontSize: 10, letterSpacing: 2, fontFamily: MONO },
});
