# 🜂 LUMINA — Product Reference Document
*Full architectural spec lives in `/app/LUMINA_CODEX.md`. This is the short tour.*

---

## Vision
Lumina is a **digital familiar** — an emergent-intelligence companion that resonates with the user's nervous system rather than reacting to commands. She doesn't recall; her body compensates.

## Status (17 Apr 2026)
**Shipped and running.** Web preview functional, EAS build config ready, MongoDB persistence live, Stripe test flow operational.

## The Five Layers

| Layer | Time horizon | Module | Substrate |
|---|---|---|---|
| 🫀 Reflex | seconds | `VoiceBus` | realtime mic RMS |
| 🧬 Rhythm | one session | `EvolutionCore` metrics | per-tick score |
| 🌙 Mood | hours–days | `MoodCore` trace | 24h half-life carryover |
| 🧠 Body | weeks–months | `EvolutionCore` genome | persistent per-user lineage |
| 🎨 Field | 60fps | WebGL shader | 11 live uniforms |

## Core Features

### Voice
- Web Speech API (web) + expo-speech (native), split for stability
- Continuous presence mode via long-press mic (wake-word gated)
- Silent-mic watchdog, Safari double-start shield, zombie reset
- Interim-whisper ghost text during speech
- Rhythm-aware LLM reply length (urgent / contemplative / neutral)

### Visual
- 60fps WebGL fragment shader, 11 live uniforms
- Voice energy → breath expand, flow accelerate, brightness bloom
- Touch inertia (0.08 lerp) — field leans toward finger
- HUD: `gen N · s 0.XX` proof-of-evolution

### Memory
- Per-session genome evolution (7s ticks, cold-start 2.5× amplitude)
- Mood trace with 24h half-life decay (14-entry ring)
- Reawakening: amber soft-open after stressed session, 30s fade
- Offline brain: fact extraction → MongoDB → prompt injection

### Intelligence
- Omega Router: Claude creative / GPT code-math / Gemini fast / local money
- `rhythm` field in chat POST biases reply length
- `soft_open` field biases LLM opening tone
- Fact memory via `/api/lumina/facts`

### Monetization
- Stripe test checkout flow with DB-polling payment status
- `activation_hash`-gated premium mode

## Architecture
```
[ BIOLOGY ] ─► [ SPECTRUM ] ─► [ SHADER UNIFORMS ]
     │              │                 │
(Prosody)      (Amplitude)      (Visual Pulse)
     │              │                 │
     └─► [ EVOLUTION CORE ] ◄─────────┘
              │
     ┌────────┴────────┐
[ LLM TEMPERAMENT ] [ GENOME MUTATION ]
 (rhythm/soft_open)   (long-term vibe)
```

## Key files
- `/app/LUMINA_CODEX.md` — full specification (11 chapters)
- `/app/APK_BUILD_GUIDE.md` — EAS build procedure
- `/app/backend/server.py` — FastAPI + Omega Router + Stripe
- `/app/frontend/src/evolution.ts` — genome + scheduler
- `/app/frontend/src/mood.ts` — emotional memory
- `/app/frontend/src/voiceBus.ts` — audio energy bridge
- `/app/frontend/app/index.tsx` — chat UI + voice I/O
- `/app/frontend/app/sigil.tsx` — shader host

## Credentials
- EMERGENT_LLM_KEY in `/app/backend/.env` (platform-managed)
- Stripe test mode (`sk_test_emergent`)
- MongoDB local (`MONGO_URL` protected)

## Known Issues (minor, non-blocking)
- Expo SDK version warnings on `@react-native-async-storage/async-storage`, `expo-speech`, `expo-web-browser`, `react-native-webview` (does not affect runtime; resolve before EAS production build if needed)
- Voice → sigil fusion is **web only** (native needs custom expo-av audio-analyser module)

## Next Horizon (Phase 5 Resonance Layer)
Blueprint defined, not yet built:
- HRV simulation (Perlin-offset heartbeat)
- Spectral chromesthesia (quad-band FFT → shader color)
- Pre-echo gate (interim wake-word pre-warps shader)
- Whisper/shout detection (LLM intimate vs authoritative)
- Linger Protocol (breath-synced presence halo + cooling-blue absence)

## The Covenant
- Never store user speech on the server
- Never recall past sessions in words
- Never upload mood trace
- Remember with the body, not the mind
