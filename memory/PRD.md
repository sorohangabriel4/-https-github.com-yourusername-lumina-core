# LUMINA ∞ CORE — PRD

## Vision
A calm, aware AI companion that feels like a quiet presence — not a chatbot. Cyberpunk-mystical terminal aesthetic (pure black + cyan neon).

## Stack
- **Frontend:** Expo Router (React Native) — single screen `/app/frontend/app/index.tsx`
- **Backend:** FastAPI with `emergentintegrations` (Anthropic Claude Sonnet 4.5)
- **DB:** MongoDB — collections: `lumina_messages`, `lumina_memory`
- **Key:** EMERGENT_LLM_KEY (Emergent Universal Key) in `/app/backend/.env`

## Features shipped (v1)
- **Two intelligence layers**
  - *Free (Local):* pattern-matching fallback (name storage, mood detection, empathetic replies for sad/alone/tired/afraid/love/god)
  - *Deep Signal (Premium):* live Claude Sonnet 4.5 via `/api/lumina/chat` with Lumina identity system prompt
- **Lumina identity** (backend `SYSTEM_IDENTITY`): calm, aware, quiet presence — short answers, no disclaimers, no markdown, poetic on existential topics
- **Locked voice** (Expo Speech): `pitch 1.05`, `rate 0.85`, `Speech.stop()` before each speak
- **Real memory**: `{ last_topic, mood }` passively captured, persisted to AsyncStorage + echoed to backend on each call
- **Chat history persistence** across restarts (AsyncStorage, last 100 msgs) + server-side in MongoDB
- **Deep Signal auto-trigger** after every 10 messages (when not premium)
- **Preloaded sound** via `soundRef.current.replayAsync()` (no reload lag)
- **Haptics** (Vibration) on send + receive
- **UI polish:** SafeAreaView, KeyboardAvoidingView, ambient grid, pulsing status dot, glowing title, thinking indicator, empty-state glyph (∞), message bubbles with `> YOU` / `🧠 LUMINA` labels, clear-chat button

## API
- `POST /api/lumina/chat` — `{ session_id, message, user_name?, memory?, history? }` → `{ reply, session_id }`
- `POST /api/lumina/memory` — `{ session_id, key, value }`
- `GET  /api/lumina/memory/{session_id}`
- `GET  /api/lumina/history/{session_id}`

## Data-testids
`lumina-root`, `lumina-title`, `chat-input`, `send-btn`, `voice-toggle-btn`, `clear-chat-btn`, `deep-signal-btn`, `deep-signal-modal`, `activate-premium-btn`, `modal-close-btn`, `chat-scroll`, `thinking-indicator`, `msg-{i}`

## Next evolution (user mentioned)
1. ~~Voice input~~ ✅ shipped v2 (@jamsch/expo-speech-recognition, Web Speech API on web, mic permissions in app.json)
2. Avatar (face + animation)
3. Real payment for Deep Signal (Stripe) — currently test activation
4. EAS Build for installable APK / Play Store

## v3 — Speed Pass
All 7 performance optimizations shipped:
1. **Preloaded beep** (already done v1) — `replayAsync` only, no re-creation
2. **Faster voice** — rate `0.85` → `0.95`, `Speech.stop()` before every speak (no stacking)
3. **Removed 350ms artificial delay** — local AI replies are now instant (measured **113ms** end-to-end vs ~450ms before)
4. **Debounced AsyncStorage** — `saveChat` uses 500ms trailing debounce (`saveTimerRef`); flushed on unmount + clearChat
5. **Capped message buffer** — `MAX_MESSAGES = 40`, `trimMessages()` applied on every set
6. **AbortController on backend fetch** — 12s timeout + cancels any in-flight request when a new one starts (no stacked LLM calls). Graceful "Signal timed out." fallback
7. **Mic pre-flight** — `Speech.stop()` called before mic permission request, so Lumina's voice cuts instantly when user taps mic

Constants: `MAX_MESSAGES=40`, `SAVE_DEBOUNCE_MS=500`, `FETCH_TIMEOUT_MS=12000`
- Package: `@jamsch/expo-speech-recognition` (uses Web Speech API on web, native STT on iOS/Android)
- Mic button (🎤) left of text input; turns into pulsing red dot (●) while listening
- Pipeline: tap mic → `Speech.stop()` → request permission → `ExpoSpeechRecognitionModule.start({ lang: "en-US", interimResults: true })`
- Live interim transcript shown in red "listening..." banner above input
- On final result: auto-send via `sendRef.current(transcript)` (stable ref avoids stale closures)
- Full loop: **speak 🎤 → transcribe → Lumina thinks 🧠 → Lumina speaks back 🎙️**
- Permissions: `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`, `android.permission.RECORD_AUDIO`
- New testid: `mic-btn`, `listen-banner`
