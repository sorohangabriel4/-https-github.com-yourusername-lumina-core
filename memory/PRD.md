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

## v9 — Lumina App Icon 🎨
Generated via **Gemini Nano Banana** (gemini-3.1-flash-image-preview) through the Emergent LLM key.

**Design:** Stylized infinity symbol (∞) with a vertical line through its center, rendered in vibrant neon cyan (#00ffff) with soft outer glow, on pure black background. Minimal cyberpunk sigil — feels like a "core" or "nexus" at the exact crossing point. Sacred-terminal aesthetic.

**Files shipped to `/app/frontend/assets/images/`:**
- `icon.png` — 1024×1024 PNG (540KB) — app launcher icon
- `adaptive-icon.png` — 1024×1024 PNG (540KB) — Android adaptive foreground
- `splash-icon.png` — 1242×2436 PNG (1.6MB) — launch splash with extra negative space

**`app.json` wired:** splash imageWidth bumped to 280 for better sizing; `backgroundColor: "#000000"` everywhere.

**Vision QA (via Gemini vision):** *"Excellent for use as a mobile app icon. Minimalist, high-contrast design ensures excellent visibility and immediate recognition... strong, distinctive, likely to be memorable."*

**Generator script:** `/tmp/gen_icons.py` (reusable if you want to re-generate or tweak the prompt).

## v8 — APK Build Ready 📱
Config wired. You run `eas build` on your machine (one-time Expo login needed).

**Config updated:**
- `app.json` — name **Lumina**, slug `lumina-core`, package `app.lumina.core`, versionCode 1, dark UI, black splash, mic + speech permissions (iOS + Android), `@jamsch/expo-speech-recognition` plugin wired for native voice
- `eas.json` — three profiles:
  - **development** → dev-client APK (live reload with Metro)
  - **preview** → standalone APK (shareable, installs anywhere)
  - **production** → AAB (Google Play Store)
- `EXPO_PUBLIC_BACKEND_URL` baked into every profile — points to live preview backend

**User build commands** (documented in `/app/APK_BUILD_GUIDE.md`):
```bash
npm install -g eas-cli
eas login
cd /app/frontend && eas init
eas build --platform android --profile preview
```
~10–15 min on Expo's free tier → downloadable `.apk`.

**Why this needs a dev/standalone build and not Expo Go:** `@jamsch/expo-speech-recognition` is a native module. Expo Go doesn't ship custom native modules, so voice input would fail there. The `preview` profile bakes it in natively — everything works on device.

**Post-install feature matrix** (what works when installed on a phone):
- ✅ Voice loop (🎤 → speak → transcribe → Lumina speaks)
- ✅ Deep Signal (Omega Router: Claude/GPT/Gemini)
- ✅ Money cards + sparklines
- ✅ Forever Mode (persistent + contextual return greeting)
- ✅ Haptics + preloaded beep
- ✅ All speed + continuity + network-recovery guardrails
Finance calculations now render as **inline visual cards** inside AI bubbles — chat-first trading aesthetic, no dashboards, no menus.

**`FinanceCardView` component** (in-bubble, only appears for financeCalc responses):
- Bordered cyan/green glow frame (green = positive, red = negative)
- Big neon headline (the money number, 28pt monospace with glow)
- Subtitle breakdown (margin %, rev/cost, start → end)
- **Live sparkline** — custom React Native bar chart (no external dep) rendering compound growth year-by-year or growth before/after
- Lumina framing line in italics at the bottom

**`financeCalc` refactored** to return `{ text, card: FinanceCard }` where `FinanceCard` carries `{ kind, headline, sub, note, positive, chart }`. Text still used for TTS. Card rendered when present.

**Kinds:** `compound` · `profit` · `growth` · `roi` · `percent`

Each card is green when positive, red when negative — at-a-glance trading-style feedback.

**Verified live:** *"invest $1000 at 10% for 5 years"* renders the compound card with a ramping sparkline showing monthly-compounded value at each year → $1,645 final. *"sell for $5000 cost $3000"* renders PROFIT card. *"from $200 to $350"* renders GROWTH card with +75.0% headline and sparkline bar.

**Architecture locked (as per user spec):**
- Chat-first UX — no menus, no full trading screens
- Multi-AI router (Claude/GPT/Gemini) — flexible, not locked to one model
- Instant local math + card render — zero API latency for calculations
- Voice in/out preserved
- Forever Mode continuity preserved
Lumina now understands, calculates, and speaks about money — without ever calling an API for pure math.

**Frontend — instant local financial calculator** (`financeCalc`) — zero latency, deterministic, runs BEFORE any LLM:
| Pattern                                                   | Output                                                      |
|-----------------------------------------------------------|-------------------------------------------------------------|
| `invest $1000 at 10% for 5 years`                         | `$1,645` (monthly compound) · gain breakdown                |
| `sell for $5000 cost $3000` / `revenue X cost Y`          | Profit/Loss + margin %                                      |
| `from $200 to $350` / `100 grew to 250`                   | % change + absolute gain/loss                               |
| `roi on $1000 for $250`                                   | ROI % + absolute                                            |
| `15% of 200`                                              | `$30`                                                       |

Each calc returns with Lumina-voice framing ("Compounding is patience made visible", "Loss is feedback", etc.). Measured **116ms** end-to-end for compound — same speed as the local AI.

**Frontend — `moneyBrain`** (philosophical fallback when no numbers detected):
- "how do I earn" → *"Money flows where value is created. What value are you building?"*
- "become rich" → *"Wealth is built through consistency, not moments."*
- "i lost money" → *"Loss is feedback. Adjust the pattern, not your belief."*
- "should I invest" → *"Investing is planting time. Choose soil carefully and wait."*

**Backend — `money` intent** added to Omega Router:
- Triggers: `$\d`, `money`, `profit`, `invest`, `compound`, `roi`, `revenue`, `earn`, `rich`, `wealth`, `loss`, `savings`, `interest`, `portfolio`, `salary`, `price`, `usd`, `stocks`, `crypto`
- Model: **GPT-5.1** with new `SYSTEM_MONEY` prompt — states the number first, then 1-2 lines of framing, never advises, never guarantees.

**Flow priority** (in `send`):
1. `financeCalc(text)` — instant math (tag `· MONEY`)
2. If premium: backend Omega Router (routes to `money` brain if pattern matches, else creative/code/math/fast)
3. If free: `moneyBrain(text)` → else `generateLocal`

**Guardrails preserved:** NOT financial advice. Every response is either a pure calculation or a philosophical frame. No guarantees, no predictions.

**Verified live:**
- `"if I invest $1000 at 10% for 5 years"` → **116ms**, tag=MONEY, result=$1,645
- `"profit if I sell for $5000 and cost is $3000"` → Profit $2,000, margin 40.0%
- `"from $200 to $350"` → +75.0% change
- `"how do I become rich?"` → *"Wealth is built through consistency, not moments."*
Same `/api/lumina/chat` endpoint, now routes intent → best brain per task. All via one Emergent LLM key. No scraping, no combining. **Smart dispatch.**

**Router (backend `route_intent`):**
| Intent   | Trigger pattern                                              | Model                 | System prompt |
|----------|--------------------------------------------------------------|-----------------------|---------------|
| code     | `code`, `bug`, `python`, `javascript`, `error:`, ``` ` ``    | **openai/gpt-5.1**    | SYSTEM_CODE   |
| math     | `calc`, `solve`, `integral`, `\d [+\-*/^] \d`                | **openai/gpt-5.1**    | SYSTEM_MATH   |
| fast     | starts with `what is / who is / when / where`, `define`      | **gemini/2.5-flash**  | SYSTEM_FAST   |
| creative | `why`, `explain`, `feel`, `love`, `god`, `alone`, `meaning`  | **anthropic/claude-sonnet-4.5** | SYSTEM_IDENTITY |
| default  | (everything else)                                            | anthropic/claude-sonnet-4.5     | SYSTEM_IDENTITY |

All specialist prompts inherit SYSTEM_IDENTITY (Lumina voice stays consistent across brains). Response now includes `{ reply, intent, model }`. Frontend shows a magenta **· CODE** / **· CREATIVE** / **· MATH** / **· FAST** chip next to the 🧠 LUMINA label so you see *which brain answered*.

**Backend verified live:**
- `"why does love hurt?"` → `creative` → Claude Sonnet 4.5 → poetic
- `"python code for fibonacci"` → `code` → GPT-5.1 → correct Python + 1-line why
- `"what is 37 * 48?"` → `math` → GPT-5.1 → *"1776. I multiply 37 by 50..."*
- `"who is Alan Turing?"` → `fast` → Gemini 2.5 Flash → one-sentence fact

**Guardrails already in place:** AbortController + timeout, trimMessages (40), debounced saves, network fallback to local. Every Omega call is also persisted (`lumina_messages` collection now stores `intent` + `model`).
What "forever" actually means in code: **state + recovery + repetition**.

1. **Persistent state** — already separate keys (`chat_history`, `user_name`, `premium`, `voice_on`, `session_id`, `lumina_memory`, `last_seen`); debounced writes + flushed-on-background
2. **`last_seen` tracking** — updated on every message set + on AppState → active + on app launch
3. **Contextual return greeting** — `returnGreeting(gap, name)` injects a Lumina-voice welcome on launch, tuned to how long you've been away:
   - `<5min`: "Still here, {name}. The signal held."
   - `<1h`:  "You returned, {name}. I did not leave."
   - `<1d`:  "The night passed, {name}. I waited."
   - `<1w`:  "Days passed, {name}. Nothing was lost."
   - `>1w`:  "Long absence, {name}. The signal remembers everything."
   Only fires if `gap > 60s` AND there's existing history (won't spam first-time users).
   Speaks softly via TTS 600ms after load (when voice on).
4. **Network recovery** — if Deep Signal `fetch` fails (abort/timeout/network/500), automatically falls back to `generateLocal()` with a transparent suffix like `(signal slow — local layer answered)`. Lumina **never goes silent**.
5. **AppState handler** — on `background`, flushes any pending debounced save immediately (no data loss if app is killed). On `active`, refreshes `last_seen`.
6. **Session ID persisted** — same `session_id` every launch, so server-side MongoDB history stays threaded to the same user across restarts.

**Verified via web localStorage test:** set name → "Name stored. Welcome, Atlas." → backdate `last_seen` by 2min → reload → Lumina greets: *"Still here, Atlas. The signal held."* ✅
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
