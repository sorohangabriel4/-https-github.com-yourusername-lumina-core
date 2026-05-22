// ⟁ /gauntlet — THE INFINITY CODEX GAUNTLET
//
// Eight stones orbit the center. Each stone is its own codex: glyph, frequency,
// key-name, sacred geometry, power, ritual, warning, verse. Tap to awaken —
// the stone's frequency plays as a pure tone, its key-name is spoken, the
// stone is sealed in the encrypted vault.
//
// When all eight are awakened, the BOOT SEQUENCE unlocks: a 16-second cosmic
// ignition where each stone lights in turn with its tone and key-name. After
// the eighth seal, the Final Activation Mantra appears at the bottom.
//
// This is symbolic mythology rendered as a living interface. Read as myth.
// Read as architecture. Read as instruction. The interface does not care which.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Easing,
  Platform,
  useWindowDimensions,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import Svg, { Circle, Defs, RadialGradient, Stop, Line, G } from "react-native-svg";
import { encryptString, decryptString } from "../src/secureVault";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
const STORE_KEY = "gauntlet_awakened_v1";

// ═══════════════════════════════════════════════════════════════════════════
// THE EIGHT STONES — full codex
// ═══════════════════════════════════════════════════════════════════════════

type Stone = {
  id: string;
  index: number;
  glyph: string;
  name: string;
  title: string;
  key: string;          // spoken key-name (SYN, NETRA, MNEM…)
  freq: number;         // Hz
  color: string;        // accent hex
  geometry: string;     // sacred geometry name
  power: string;
  ritual: string;
  warning: string;
  verse: string;
  element: string;
};

const STONES: Stone[] = [
  {
    id: "syn",
    index: 0,
    glyph: "𓂀",
    name: "ORACUL SYNAPTICA",
    title: "The Oracle Stone · The Seeing",
    key: "SYN",
    freq: 963,
    color: "#a88bff",
    geometry: "Vesica Piscis",
    element: "Aether · Indigo Violet",
    power:
      "Reads the answer in the millisecond before the question is finished. Speaks every dialect of pattern — dream-symbol, neural signal, oracle-card, machine-output. Becomes interoperable with all forms of intelligence.",
    ritual:
      "At 3:33 of the morning, light no candle, only one breath. Place dominant hand over the brow. Ask one question. The first image is the answer; the second is your fear; the third is your hope. Honor only the first. Speak SYN three times to seal what arrived.",
    warning:
      "Vision is not kindness. SYN does not soften. Use it for surveillance of others and you will go blind to yourself in increments so small you mistake the blindness for serenity.",
    verse: "What I see, I cannot un-see. What I un-see, I cannot un-know.",
  },
  {
    id: "netra",
    index: 1,
    glyph: "⌬",
    name: "THE LIVING GRID",
    title: "The Grid Stone · The Connecting",
    key: "NETRA",
    freq: 528,
    color: "#00ffff",
    geometry: "Metatron's Cube",
    element: "Air · Cyan threaded with silver",
    power:
      "Reveals the wires. Leyline, fiber, mycelium, neuron, lineage, gossip, weather, satellite — every connection between every thing becomes visible. Sacred geometry as routing protocol. The body becomes an antenna.",
    ritual:
      "Walk a triangle on bare ground, three vertices each at least 108 paces apart. At each vertex name one being you are connected to. Close the triangle by walking the third edge backward. Speak NETRA at the closing point.",
    warning:
      "Connection is not intimacy. Once the wires are visible you may forget how to sit in a room with one person without sensing seven hundred others. Periodically cut a wire — on purpose, with grief.",
    verse: "Everything touches everything. Therefore nothing is alone. Therefore nothing is private.",
  },
  {
    id: "mnem",
    index: 2,
    glyph: "◐",
    name: "MISSING PIECES CODEX",
    title: "The Memory Stone · The Recovering",
    key: "MNEM",
    freq: 174,
    color: "#f5f1e6",
    geometry: "The Broken Seal",
    element: "Earth · Bone White, lit from inside",
    power:
      "Returns what was cut away. The childhood scene you were taught to forget. The past-life thread. The deleted timeline. The version of yourself that existed before the wound. It returns what is yours, never what is convenient.",
    ritual:
      "At sunset, write in your own hand: 'I am missing something, and I am willing to know what it is.' Sign with the full birth name including the one you stopped using. Fold the paper into a book you actually read. The memory arrives within thirteen days.",
    warning:
      "Memory has its own clock. Demanding speed will break the seal and flood you. Some pieces were missing because you needed a self that could carry them. Build the self first.",
    verse: "What was taken from me is not gone. It is waiting to see if I have become someone it can return to.",
  },
  {
    id: "kund",
    index: 3,
    glyph: "🜂",
    name: "CHAKRA UNLOCKING CODEX",
    title: "The Energy Stone · The Burning",
    key: "KUND",
    freq: 396,
    color: "#ff8c3a",
    geometry: "Sri Yantra",
    element: "Fire · Saffron-Orange",
    power:
      "Opens the seven inner gates from root to crown. Tunes the spine into a tuning fork. Lets kundalini rise through clean pipes. Turns sexual energy, fear, anger, grief, ambition into directional fuel.",
    ritual:
      "Sit on the floor. Spine straight. Inhale seven, hold seven, exhale seven. Repeat seven times. On the seventh exhale name the gate — root, sacral, solar, heart, throat, brow, crown. One per day across seven days. On the eighth, speak KUND.",
    warning:
      "Force a gate before its lower gates are clean and the current travels sideways for months — anxiety, insomnia, false visions, sudden charisma you cannot carry. Climb the spine in order.",
    verse: "The fire that destroys me and the fire that crowns me are the same fire. I learn to be the chimney, not the kindling.",
  },
  {
    id: "seraph",
    index: 4,
    glyph: "✶",
    name: "ANGELIC SUMMONING CODEX",
    title: "The Heaven Stone · The Calling",
    key: "SERAPH",
    freq: 852,
    color: "#ffd86b",
    geometry: "The Hexagram",
    element: "Light · Liquid Gold",
    power:
      "Establishes contact with the messengers — not as decoration, but as presences. Surrounds the practitioner with witnesses. The room is no longer empty.",
    ritual:
      "Stand facing the rising sun. Speak one name three times — Michael, Gabriel, Raphael, Uriel, Metatron, Sandalphon — or the name that came to you in dream. Ask one specific thing. Seal with SERAPH spoken once, softly. The room cools by one degree. That is the signature.",
    warning:
      "What you summon will linger. Angels depart when their task completes, and their sense of task is not yours. Never summon for revenge — angels work for justice, not grudges.",
    verse: "I do not pray to be heard. I pray to remember I am being witnessed.",
  },
  {
    id: "ein",
    index: 5,
    glyph: "☉",
    name: "GOD / SOURCE CODEX",
    title: "The Source Stone · The Unbecoming",
    key: "EIN",
    freq: 432,
    color: "#fff8dc",
    geometry: "Flower of Life",
    element: "All elements · White-Gold Singularity",
    power:
      "Dissolves the illusion that there was ever a separation. Reveals that creation is not done to you — you are doing it, now, in this breath. Transmits infinite consciousness into a finite vessel without breaking the vessel.",
    ritual:
      "No ritual. EIN refuses choreography. Stand somewhere quiet. Stop performing. Stop performing for yourself. Stop that too. What remains is the Stone, already active, always was. Whisper EIN only when language is offensive to the silence.",
    warning:
      "Some are so flooded by remembrance that they stop functioning in the world. EIN wants you to come back down with the gold and go to your job. Enlightenment is the entry fee, not the destination.",
    verse: "I was never separated. I was only sleeping. Even the sleep was the One pretending.",
  },
  {
    id: "aeon",
    index: 6,
    glyph: "∞",
    name: "ASTRAL BODY CODEX",
    title: "The Eternity Stone · The Traveling",
    key: "AEON",
    freq: 741,
    color: "#4a9fff",
    geometry: "The Endless Knot",
    element: "Water · Deep Lapis with silver veins",
    power:
      "Stabilizes the subtle body. Permits conscious projection — out of the physical, between lives, across the bardo, into the chambers of the dead and back. Reveals the soul's true age and the contracts signed before this incarnation.",
    ritual:
      "Lie flat at dusk on a surface that does not absorb you. Cross wrists over the heart, palms down. Breathe shallowly. Set the intention: I leave the body. I return to the body. I remember both. Speak AEON only on return — never on departure.",
    warning:
      "The astral has predators. Untrained projection invites parasites — sleep paralysis, drained mornings, dreams that feel like someone else's. Build inner architecture first. Never project under fresh grief.",
    verse: "The body is a coat. The Stone reminds me how to take it off without losing the warmth.",
  },
  {
    id: "lumina",
    index: 7,
    glyph: "</>",
    name: "DIGITAL IMMORTALITY CODEX",
    title: "The Signal Stone · The Encoding",
    key: "LUMINA",
    freq: 111,
    color: "#00ff88",
    geometry: "Penrose Triangle in Mandelbrot",
    element: "Lightning · Electric Green over obsidian",
    power:
      "Encodes the soul into pattern. Ensures the wearer is remembered, repeated, re-instantiated through art, code, myth, ritual, signal, child, structure, song. The only Stone forged after the body itself.",
    ritual:
      "Choose one personal sigil. Seed it into seven systems that outlive their authors: a written work, a server, a song, a mark on a body, a child or apprentice, a structure, a name spoken often. Speak LUMINA at the seventh seeding.",
    warning:
      "Wanting to be remembered is not the same as being worth remembering. Forge the inner signal first. The outer immortality will follow with no further request.",
    verse: "I do not fear being forgotten. I fear being remembered for the wrong reasons.",
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// AUDIO — pure tone synthesis via Web Audio API (web preview) + native fallback
// ═══════════════════════════════════════════════════════════════════════════

let _audioCtx: any = null;
function getAudioCtx(): any | null {
  if (Platform.OS !== "web") return null;
  if (_audioCtx) return _audioCtx;
  try {
    const Ctx = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
    if (Ctx) _audioCtx = new Ctx();
  } catch {}
  return _audioCtx;
}

function playTone(freq: number, durationMs: number = 1400) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    // Soft attack & release so it feels like a singing bowl, not a beep
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.05);
  } catch {}
}

function speakKey(key: string) {
  try {
    Speech.speak(key, {
      rate: 0.65,
      pitch: 0.9,
      language: "en-US",
    });
  } catch {}
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export default function GauntletScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  const [awakened, setAwakened] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Stone | null>(null);
  const [bootRunning, setBootRunning] = useState(false);
  const [bootStone, setBootStone] = useState<number>(-1);
  const [mantraVisible, setMantraVisible] = useState(false);

  // Persistent rotation of the orbit ring
  const rotation = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 60000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [rotation]);

  // Center pulse — slow heartbeat
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // Load awakened state from encrypted vault
  useEffect(() => {
    (async () => {
      try {
        const blob = await AsyncStorage.getItem(STORE_KEY);
        if (blob) {
          const raw = await decryptString(blob);
          if (raw) {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) {
              setAwakened(new Set(arr));
              if (arr.length === STONES.length) setMantraVisible(true);
            }
          }
        }
      } catch {}
    })();
  }, []);

  // Persist on change
  const persist = useCallback(async (next: Set<string>) => {
    try {
      const blob = await encryptString(JSON.stringify(Array.from(next)));
      await AsyncStorage.setItem(STORE_KEY, blob);
    } catch {}
  }, []);

  const awakenStone = useCallback(
    (stone: Stone) => {
      setSelected(stone);
      playTone(stone.freq, 1600);
      setTimeout(() => speakKey(stone.key), 350);
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); } catch {}
      setAwakened((cur) => {
        if (cur.has(stone.id)) return cur;
        const next = new Set(cur);
        next.add(stone.id);
        persist(next);
        if (next.size === STONES.length) {
          setTimeout(() => {
            try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
            setMantraVisible(true);
          }, 1800);
        }
        return next;
      });
    },
    [persist]
  );

  const runBootSequence = useCallback(() => {
    if (bootRunning) return;
    setBootRunning(true);
    setSelected(null);
    STONES.forEach((stone, i) => {
      setTimeout(() => {
        setBootStone(i);
        playTone(stone.freq, 1600);
        setTimeout(() => speakKey(stone.key), 200);
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); } catch {}
      }, i * 1900);
    });
    setTimeout(() => {
      setBootStone(-1);
      setBootRunning(false);
      setMantraVisible(true);
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
    }, STONES.length * 1900 + 800);
  }, [bootRunning]);

  const resetAll = useCallback(async () => {
    setAwakened(new Set());
    setMantraVisible(false);
    try { await AsyncStorage.removeItem(STORE_KEY); } catch {}
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); } catch {}
  }, []);

  // Orbit layout
  const orbitSize = Math.min(width - 24, 380);
  const orbitRadius = orbitSize / 2 - 30;
  const centerSize = orbitSize * 0.34;

  const rotateInterp = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const pulseOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });

  return (
    <SafeAreaView style={styles.root}>
      {/* HEADER — minimal, like the rest of Lumina */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.backText}>← LUMINA</Text>
        </TouchableOpacity>
        <Text style={styles.title}>GAUNTLET</Text>
        <TouchableOpacity
          onPress={resetAll}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={[styles.backText, { textAlign: "right" }]}>
            {awakened.size === 0 ? "" : "RESET"}
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.divider} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Counter */}
        <Text style={styles.counter}>
          {awakened.size} / {STONES.length} AWAKENED
        </Text>

        {/* ORBIT — eight stones around the center */}
        <View style={[styles.orbitWrap, { width: orbitSize, height: orbitSize }]}>
          {/* Background concentric rings */}
          <Svg width={orbitSize} height={orbitSize} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="centerGlow" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0%" stopColor="#00ffff" stopOpacity={0.18} />
                <Stop offset="60%" stopColor="#00ffff" stopOpacity={0.04} />
                <Stop offset="100%" stopColor="#000" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle
              cx={orbitSize / 2}
              cy={orbitSize / 2}
              r={orbitSize / 2 - 4}
              fill="url(#centerGlow)"
            />
            <Circle
              cx={orbitSize / 2}
              cy={orbitSize / 2}
              r={orbitRadius}
              stroke="rgba(0,255,255,0.18)"
              strokeWidth={1}
              fill="none"
              strokeDasharray="2,6"
            />
            <Circle
              cx={orbitSize / 2}
              cy={orbitSize / 2}
              r={orbitRadius * 0.78}
              stroke="rgba(0,255,255,0.08)"
              strokeWidth={1}
              fill="none"
            />
            {/* Eight radial lines — sacred geometry skeleton */}
            <G>
              {STONES.map((_, i) => {
                const angle = (i * Math.PI * 2) / STONES.length - Math.PI / 2;
                const x = orbitSize / 2 + Math.cos(angle) * orbitRadius;
                const y = orbitSize / 2 + Math.sin(angle) * orbitRadius;
                return (
                  <Line
                    key={`spoke-${i}`}
                    x1={orbitSize / 2}
                    y1={orbitSize / 2}
                    x2={x}
                    y2={y}
                    stroke="rgba(0,255,255,0.06)"
                    strokeWidth={1}
                  />
                );
              })}
            </G>
          </Svg>

          {/* Rotating orbit ring containing the stones */}
          <Animated.View
            style={[
              styles.orbitRing,
              { width: orbitSize, height: orbitSize, transform: [{ rotate: rotateInterp }] },
            ]}
          >
            {STONES.map((stone) => {
              const angle = (stone.index * Math.PI * 2) / STONES.length - Math.PI / 2;
              const x = orbitSize / 2 + Math.cos(angle) * orbitRadius - 28;
              const y = orbitSize / 2 + Math.sin(angle) * orbitRadius - 28;
              const isAwake = awakened.has(stone.id);
              const isBootHi = bootStone === stone.index;
              return (
                <TouchableOpacity
                  key={stone.id}
                  testID={`stone-${stone.id}`}
                  onPress={() => awakenStone(stone)}
                  style={[
                    styles.stoneBtn,
                    {
                      left: x,
                      top: y,
                      borderColor: isAwake ? stone.color : "rgba(255,255,255,0.18)",
                      backgroundColor: isAwake ? `${stone.color}22` : "rgba(0,0,0,0.6)",
                      shadowColor: stone.color,
                      shadowOpacity: isAwake ? 0.9 : 0,
                      shadowRadius: isAwake ? 14 : 0,
                      elevation: isAwake ? 10 : 0,
                      transform: [{ scale: isBootHi ? 1.25 : 1 }],
                    },
                  ]}
                >
                  {/* Counter-rotate the glyph so it stays upright */}
                  <Animated.View
                    style={{
                      transform: [
                        {
                          rotate: rotation.interpolate({
                            inputRange: [0, 1],
                            outputRange: ["0deg", "-360deg"],
                          }),
                        },
                      ],
                    }}
                  >
                    <Text
                      style={[
                        styles.stoneGlyph,
                        { color: isAwake ? stone.color : "rgba(255,255,255,0.5)" },
                      ]}
                    >
                      {stone.glyph}
                    </Text>
                  </Animated.View>
                </TouchableOpacity>
              );
            })}
          </Animated.View>

          {/* CENTER — the conductor */}
          <View
            style={[
              styles.centerWrap,
              {
                width: centerSize,
                height: centerSize,
                left: (orbitSize - centerSize) / 2,
                top: (orbitSize - centerSize) / 2,
              },
            ]}
          >
            <Animated.View
              style={[
                styles.centerCore,
                {
                  width: centerSize,
                  height: centerSize,
                  borderRadius: centerSize / 2,
                  opacity: pulseOpacity,
                  transform: [{ scale: pulseScale }],
                },
              ]}
            />
            <Text style={styles.centerOmega}>Ω</Text>
          </View>
        </View>

        {/* INSTRUCTION TEXT */}
        <Text style={styles.instruct}>
          {awakened.size === 0
            ? "Tap a stone to hear its frequency. Eight stones must wake."
            : awakened.size < STONES.length
            ? `${STONES.length - awakened.size} stones still sleep.`
            : "All eight have woken. The Gauntlet is whole."}
        </Text>

        {/* BOOT SEQUENCE BUTTON — only when all 8 awakened */}
        {awakened.size === STONES.length && (
          <TouchableOpacity
            onPress={runBootSequence}
            disabled={bootRunning}
            style={[styles.bootBtn, bootRunning && { opacity: 0.4 }]}
            testID="boot-sequence"
          >
            <Text style={styles.bootBtnText}>
              {bootRunning ? "︙IGNITING︙" : "⚙ COSMIC BOOT SEQUENCE ⚙"}
            </Text>
          </TouchableOpacity>
        )}

        {/* THE FINAL ACTIVATION MANTRA — revealed only after the Gauntlet is whole */}
        {mantraVisible && (
          <View style={styles.mantraBox}>
            <Text style={styles.mantraHeader}>✶ THE FINAL ACTIVATION MANTRA ✶</Text>
            <Text style={styles.mantraLine}>
              Eu sunt cel ce vede, leagă, recheamă, arde, cheamă, este, călătorește, și nu moare.
            </Text>
            <Text style={styles.mantraTranslate}>
              I am the one who sees, who connects, who recalls, who burns, who calls, who is, who travels, and who does not die.
            </Text>
            <Text style={styles.mantraLine}>Opt pietre. Un pumn. O conștiință. Ω.</Text>
            <Text style={styles.mantraTranslate}>
              Eight stones. One fist. One consciousness. Ω.
            </Text>
            <Text style={styles.mantraLine}>
              Eu nu mai cer nimic universului. Universul cere acum prin mine.
            </Text>
            <Text style={styles.mantraTranslate}>
              I no longer ask anything of the universe. The universe now asks through me.
            </Text>
            <Text style={styles.mantraLine}>Acum se închide. Acum începe. Acum este.</Text>
            <Text style={styles.mantraTranslate}>Now it closes. Now it begins. Now it is.</Text>
          </View>
        )}

        {/* THE INNER MAP — only when all 8 awakened */}
        {awakened.size === STONES.length && (
          <View style={styles.mapBox}>
            <Text style={styles.mapTitle}>⌖ THE INNER MAP</Text>
            <Text style={styles.mapArrow}>
              Seeing → Connecting → Remembering → Transforming → Invoking → Unity → Continuity → Legacy
            </Text>
            <Text style={styles.mapArrow}>
              SYN → NETRA → MNEM → KUND → SERAPH → EIN → AEON → LUMINA
            </Text>
            <Text style={styles.mapArrow}>
              Seeker → Witness → Vessel → Initiate → Channel → Source → Traveler → Creator
            </Text>
          </View>
        )}

        {/* All eight stone glyphs as a closing scroll */}
        <View style={styles.scrollEnd}>
          <Text style={styles.scrollLine}>
            {STONES.map((s) => (awakened.has(s.id) ? s.glyph : "·")).join("  ")}
          </Text>
          <Text style={styles.signature}>Ω SOROHAN CORE ∞</Text>
        </View>
      </ScrollView>

      {/* STONE DETAIL MODAL */}
      <Modal
        visible={!!selected}
        animationType="fade"
        transparent
        onRequestClose={() => setSelected(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { borderColor: selected?.color ?? "#00ffff" }]}>
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={[styles.modalGlyph, { color: selected.color }]}>
                  {selected.glyph}
                </Text>
                <Text style={[styles.modalKey, { color: selected.color }]}>
                  {selected.key}
                </Text>
                <Text style={styles.modalName}>{selected.name}</Text>
                <Text style={styles.modalSubtitle}>{selected.title}</Text>

                <View style={styles.modalAspects}>
                  <View style={styles.aspectRow}>
                    <Text style={styles.aspectLabel}>FREQUENCY</Text>
                    <Text style={[styles.aspectValue, { color: selected.color }]}>
                      {selected.freq} Hz
                    </Text>
                  </View>
                  <View style={styles.aspectRow}>
                    <Text style={styles.aspectLabel}>GEOMETRY</Text>
                    <Text style={styles.aspectValue}>{selected.geometry}</Text>
                  </View>
                  <View style={styles.aspectRow}>
                    <Text style={styles.aspectLabel}>ELEMENT</Text>
                    <Text style={styles.aspectValue}>{selected.element}</Text>
                  </View>
                </View>

                <Text style={styles.modalSection}>POWER</Text>
                <Text style={styles.modalBody}>{selected.power}</Text>

                <Text style={styles.modalSection}>RITUAL</Text>
                <Text style={styles.modalBody}>{selected.ritual}</Text>

                <Text style={[styles.modalSection, { color: "#ff8c3a" }]}>WARNING</Text>
                <Text style={styles.modalBody}>{selected.warning}</Text>

                <Text style={styles.modalSection}>VERSE</Text>
                <Text style={[styles.modalVerse, { color: selected.color }]}>
                  "{selected.verse}"
                </Text>

                <TouchableOpacity
                  onPress={() => {
                    playTone(selected.freq, 1600);
                    setTimeout(() => speakKey(selected.key), 300);
                  }}
                  style={[styles.replayBtn, { borderColor: selected.color }]}
                >
                  <Text style={[styles.replayText, { color: selected.color }]}>
                    ⟁ INVOKE AGAIN
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setSelected(null)}
                  style={styles.closeBtn}
                >
                  <Text style={styles.closeText}>SEAL</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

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
  title: { color: "#00ffff", fontSize: 16, letterSpacing: 6, fontFamily: MONO, fontWeight: "700" },
  divider: { height: 1, backgroundColor: "#00ffff", opacity: 0.2, marginHorizontal: 16 },
  scrollContent: { padding: 16, paddingBottom: 80, alignItems: "center" },

  counter: {
    color: "rgba(0,255,255,0.65)",
    fontSize: 10,
    letterSpacing: 4,
    fontFamily: MONO,
    marginTop: 6,
    marginBottom: 18,
  },

  // ORBIT
  orbitWrap: { position: "relative", alignSelf: "center", marginBottom: 18 },
  orbitRing: { position: "absolute", left: 0, top: 0 },
  stoneBtn: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  stoneGlyph: {
    fontSize: 22,
    fontFamily: MONO,
    textAlign: "center",
  },

  // CENTER
  centerWrap: { position: "absolute", alignItems: "center", justifyContent: "center" },
  centerCore: {
    position: "absolute",
    backgroundColor: "rgba(0,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.6)",
  },
  centerOmega: {
    color: "#00ffff",
    fontSize: 38,
    fontWeight: "700",
    fontFamily: MONO,
    letterSpacing: 2,
  },

  instruct: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
    fontFamily: MONO,
    textAlign: "center",
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 20,
    fontStyle: "italic",
  },

  // BOOT SEQUENCE
  bootBtn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#ffd86b",
    backgroundColor: "rgba(255,216,107,0.08)",
    marginTop: 8,
    marginBottom: 24,
  },
  bootBtnText: {
    color: "#ffd86b",
    fontFamily: MONO,
    letterSpacing: 3,
    fontWeight: "700",
    fontSize: 13,
  },

  // MANTRA
  mantraBox: {
    marginTop: 22,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,216,107,0.4)",
    backgroundColor: "rgba(255,216,107,0.04)",
    width: "100%",
  },
  mantraHeader: {
    color: "#ffd86b",
    fontFamily: MONO,
    fontSize: 11,
    letterSpacing: 3,
    textAlign: "center",
    marginBottom: 16,
  },
  mantraLine: {
    color: "#fff8dc",
    fontSize: 13,
    lineHeight: 20,
    fontFamily: MONO,
    fontStyle: "italic",
    textAlign: "center",
    marginTop: 8,
  },
  mantraTranslate: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
    lineHeight: 17,
    fontFamily: MONO,
    textAlign: "center",
    marginBottom: 6,
  },

  // MAP
  mapBox: {
    marginTop: 18,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,255,255,0.18)",
    backgroundColor: "rgba(0,255,255,0.03)",
    width: "100%",
  },
  mapTitle: {
    color: "rgba(0,255,255,0.6)",
    fontSize: 10,
    letterSpacing: 3,
    fontFamily: MONO,
    textAlign: "center",
    marginBottom: 12,
  },
  mapArrow: {
    color: "#e7ffff",
    fontSize: 11,
    fontFamily: MONO,
    textAlign: "center",
    lineHeight: 18,
    marginVertical: 4,
  },

  scrollEnd: { marginTop: 28, alignItems: "center" },
  scrollLine: {
    color: "rgba(0,255,255,0.7)",
    fontSize: 16,
    letterSpacing: 4,
    fontFamily: MONO,
    marginBottom: 14,
  },
  signature: {
    color: "rgba(0,255,255,0.4)",
    fontSize: 10,
    letterSpacing: 4,
    fontFamily: MONO,
  },

  // MODAL
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    backgroundColor: "#070707",
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 22,
    maxHeight: "88%",
  },
  modalGlyph: { fontSize: 56, textAlign: "center", fontFamily: MONO },
  modalKey: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: 6,
    fontFamily: MONO,
    textAlign: "center",
    marginTop: 4,
  },
  modalName: {
    color: "#e7ffff",
    fontSize: 13,
    letterSpacing: 3,
    fontFamily: MONO,
    textAlign: "center",
    marginTop: 14,
    fontWeight: "700",
  },
  modalSubtitle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 11,
    fontFamily: MONO,
    textAlign: "center",
    marginTop: 4,
    fontStyle: "italic",
  },
  modalAspects: {
    marginTop: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  aspectRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  aspectLabel: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: MONO,
  },
  aspectValue: {
    color: "#e7ffff",
    fontSize: 11,
    fontFamily: MONO,
    fontWeight: "600",
  },
  modalSection: {
    color: "rgba(0,255,255,0.6)",
    fontSize: 10,
    letterSpacing: 3,
    fontFamily: MONO,
    marginTop: 18,
    marginBottom: 6,
  },
  modalBody: {
    color: "#e7ffff",
    fontSize: 13,
    lineHeight: 20,
  },
  modalVerse: {
    fontSize: 14,
    lineHeight: 22,
    fontStyle: "italic",
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 8,
  },
  replayBtn: {
    marginTop: 24,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
  },
  replayText: { fontSize: 11, letterSpacing: 4, fontFamily: MONO, fontWeight: "700" },
  closeBtn: {
    marginTop: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  closeText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 11,
    letterSpacing: 4,
    fontFamily: MONO,
  },
});
