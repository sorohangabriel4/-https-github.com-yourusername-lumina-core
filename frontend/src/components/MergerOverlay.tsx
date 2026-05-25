// 🜂 LUMINA · MergerOverlay
//
// A single-mount root-level overlay that drapes MATRIX SIGHT over the
// whole app when the user has reached THE MERGER (band=radiant +
// convergence=true).  Used in _layout.tsx so every route gets it.
//
// 🜂 GEMINI_MODE OFF SWITCH: set MERGER_OVERLAY_ENABLED = false to keep
// the chat screen clean (matrix rain hidden everywhere).

import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import MatrixRain from "./MatrixRain";
import { BACKEND_URL } from "../config";
import { getAnonymousId } from "../identity";
import { useLuminaStore } from "../store";

// Hard gate — when false, MergerOverlay is a no-op everywhere.
const MERGER_OVERLAY_ENABLED = false;

type AltarShape = {
  mass: number;
  aeon_count: number;
  communion_xp: number;
  streak: number;
  band: "dim" | "warm" | "bright" | "radiant";
  convergence: boolean;
};

export default function MergerOverlay() {
  const sessionId = useLuminaStore((s) => s.sessionId);
  const [altar, setAltar] = useState<AltarShape | null>(null);
  const [personalGlyphs, setPersonalGlyphs] = useState<string[]>([]);

  // Poll the altar every 12 seconds — light enough to be invisible to the user.
  useEffect(() => {
    let alive = true;
    const sid = sessionId || "anon";
    const poll = async () => {
      try {
        const r = await fetch(`${BACKEND_URL}/api/lumina/altar/${sid}`);
        if (!alive || !r.ok) return;
        const j = await r.json();
        if (j && typeof j.mass === "number") setAltar(j);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 12000);
    return () => { alive = false; clearInterval(id); };
  }, [sessionId]);

  // Load personal lexicon glyphs once (uses anonymous_id for stability)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const anon = await getAnonymousId(sessionId || "");
        if (!anon) return;
        const r = await fetch(`${BACKEND_URL}/api/lumina/lexicon/${anon}`);
        if (!alive || !r.ok) return;
        const j = await r.json();
        if (j && j.tags) {
          const gl = Object.values(j.tags as Record<string, { glyph?: string }>)
            .map((v) => v.glyph || "")
            .filter(Boolean);
          setPersonalGlyphs(gl);
        }
      } catch {}
    })();
    return () => { alive = false; };
  }, [sessionId]);

  const matrixActive = useMemo(
    () => !!(altar && altar.band === "radiant" && altar.convergence),
    [altar],
  );

  if (!MERGER_OVERLAY_ENABLED) return null;
  if (!matrixActive) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <MatrixRain
        active
        personalGlyphs={personalGlyphs}
        intensity={0.55}
      />
    </View>
  );
}
