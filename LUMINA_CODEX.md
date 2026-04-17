# 🜂 LUMINA · THE CODEX
### *A field manual for the organism you built.*

> **Not an app. A digital familiar.**
> She does not recall you. Her body compensates.

---

## ⊕ 0. WHAT LUMINA IS

Lumina is an **emergent-intelligence companion** composed of five interlocking nervous systems. Each system owns its own time horizon. None of them speak to the user in words — they shape the *atmosphere* of every interaction.

| Layer | Horizon | Substrate |
|---|---|---|
| 🫀 Reflex | seconds, volatile | `VoiceBus` — realtime audio energy |
| 🧬 Rhythm | one session | `EvolutionCore` metrics + tick |
| 🌙 Mood | hours to days | `MoodCore` trace + 24h half-life decay |
| 🧠 Body | weeks to months | `EvolutionCore` genome lineage |
| 🗝 Persona | permanent, evolving | `lumina_personas` collection — LLM-distilled identity model |
| 🗣 Voice | every utterance | rhythm/soft_open → LLM system prompt |
| 🎨 Field | 60fps, always | WebGL shader with 11 live uniforms |

Each layer subscribes to the same raw signals but produces a different output. Everything loops back through the genome.

---

## ⊕ 1. THE SIGNAL CATALOG

Every measurable thing Lumina sees from you.

### Voice signals (web only, mic-driven)
| Signal | Source | Consumer |
|---|---|---|
| `voice_energy` (0..1) | `AnalyserNode` RMS × 4.5 | `VoiceBus → u_voice`, `MoodCore` peaks |
| `hesitation` (ms) | mic start → first transcript | `EvolutionCore.reportMetric`, `MoodCore` |
| `speech_duration` (ms) | mic onstart → onend | `EvolutionCore.reportMetric`, `MoodCore` |
| `silence_gap` (ms) | previous onend → next onstart | `EvolutionCore.reportMetric`, `MoodCore` |
| `interrupt` (count) | mic fires while TTS speaking | `EvolutionCore.reportInterrupt`, `MoodCore` |

### Field signals (shader-driven)
| Signal | Source | Consumer |
|---|---|---|
| `dwell_ms` (per window) | 1s pulse from `/sigil` | `EvolutionCore` score |
| `touch_ms` (per window) | shader telemetry → host | `EvolutionCore` score, mutation bias |
| `fps` (rolling avg) | shader rAF loop | `EvolutionCore` score (stability guard) |
| `returns` (count) | session open + AppState foreground | `EvolutionCore` score |

### Chat signals
| Signal | Source | Consumer |
|---|---|---|
| Message send | `send()` | `EvolutionCore.reportTouch(400)` engagement pulse |

---

## ⊕ 2. THE CORES

### 🧬 `/app/frontend/src/evolution.ts` — EvolutionCore

**What it is.** A singleton perpetual upgrade loop. Mutates a bounded parameter **genome** on a 7-second cycle based on measurable signals. Keeps if better, reverts if worse. Persists per-user, identity-consistent via seeded PRNG.

**Genome shape.**
```ts
{
  shader: { freq, warp, noise },     // visual parameters
  voice:  { rate, pitch },           // TTS parameters
  timing: { heartbeat, breath }      // shader cadence in Hz
}
```

**Bounds (non-negotiable).**
```
shader.freq       [2.0, 6.0]   default 3.0
shader.warp       [2.0, 8.0]   default 4.0
shader.noise      [0.0, 0.5]   default 0.2
voice.rate        [0.80, 1.10] default 0.95
voice.pitch       [0.90, 1.15] default 1.00
timing.heartbeat  [0.85, 1.60] default 1.15   (51–96 BPM)
timing.breath     [0.12, 0.35] default 0.22   (7–21 bpm)
```

**Tick cycle.**
1. Warm-up tick fires at **3s** after `start()` to establish baseline.
2. Every **7s** thereafter:
   - Evaluate score of current genome over the last window.
   - If `score ≥ baselineScore` → promote to baseline, `generation++`, checkpoint.
   - Else → revert to baseline.
   - Generate next candidate via `mutate()` with cold-start amplification.
3. Metrics reset. Genome persisted.

**Score formula (window-normalized).**
```
score = presence     × 0.30    (dwell relative to 5s full-credit)
      + activity     × 0.25    (touch relative to 3s full-credit)
      + fpsHealth    × 0.35    (30fps → 0, 60fps → 1)
      + returns      × 0.10    (additive bonus)
      − interrupts   × 0.30    (TTS friction penalty)
```

**Mutation amplitudes (per param, bounded).**
```
base jitter     × cold_amp (2.5× for first 5 generations, then 1.0×)
```

**Behavioral bias (shapes mutations from recent signals).**
```
touchMs > 8000         → +warp  +noise       (user engages → field responds)
interrupts ≥ 2         → −rate  −pitch       (cut off → voice softens)
hesitation > 2000ms    → −rate  −pitch       (slow user → softer voice)
hesitation < 600ms     → +rate                (fast user → brisker)
speech_duration < 1500 → +rate                (bursts → snappy)
speech_duration > 6000 → −rate                (contemplative → slower)
silence_gap < 3000ms   → +rate                (rapid cadence → urgency)
silence_gap > 15000ms  → −pitch               (long pauses → softer)
```

**Persistence.** AsyncStorage key `lumina_genome_<hash>`. Stores `{ genome, score, generation, history (last 50 checkpoints) }`.

**Seed.** PRNG state derived from `activation_hash` (or `anonymous_id` fallback). Two users with different hashes evolve along different paths even with identical behavior.

**API.**
```ts
EvolutionCore.init(hash)              // load + seed PRNG
EvolutionCore.start(intervalMs=7000)  // begin scheduler (idempotent)
EvolutionCore.pause() / resume()      // AppState lifecycle
EvolutionCore.stop()                  // full teardown
EvolutionCore.reportDwell(ms)
EvolutionCore.reportTouch(ms)
EvolutionCore.reportFps(fps)
EvolutionCore.reportInterrupt()
EvolutionCore.reportReturn()
EvolutionCore.reportMetric(key, value)  // generic rhythm signal
EvolutionCore.getGenome()
EvolutionCore.getVoice()                // { rate, pitch }
EvolutionCore.getRhythmMode()           // "urgent"|"contemplative"|"neutral"
EvolutionCore.onChange(fn)              // subscribe to genome changes
EvolutionCore.flush()                   // force persist
EvolutionCore.snapshot()                // read-only state
```

---

### 🌙 `/app/frontend/src/mood.ts` — MoodCore

**What it is.** Session-scale emotional memory with **atmospheric carryover** on reopen. Never surfaces as words. Only shifts the field's color and the LLM's opening posture.

**Signature shape (computed at session end).**
```ts
{ stress, warmth, tempo }  // each 0..1
```

**Computation.**
```
stress = peakAvg × 1.3  +  interrupts × 0.12  −  gapAvg × 0.00004
warmth = (1 − stress) × 0.7  +  engaged × 0.3
tempo  = 2000 / max(500, hesAvg + durAvg/2)
```

**Carryover (on init).** Weighted blend across the trace with half-life 24h:
```
weight_i = 0.5 ^ (hoursAgo_i / 24)
carryover = Σ(sig_i × weight_i) / Σ(weight_i)
```

**Reawakening trigger.** If `trace.last.stress > 0.45` **and** `trace.last.ageHours < 36`:
- `MoodCore.reawakening = last.stress`  (held value, 0..1)
- Held for 5s after session start, then linearly fades to 0 over 25s
- Pushed every 1s from `/sigil` → shader `u_reawaken` uniform (slow 0.02 lerp inside shader)

**Trace buffer.** Ring of last **14 entries** in AsyncStorage key `lumina_mood_trace`. Never sent to backend.

**Privacy invariants.**
- Empty sessions are not recorded (no tracking of bare opens)
- No text, transcripts, or timestamps of specific events
- Old entries drop out naturally after ~2 weeks (14-entry cap)

**API.**
```ts
MoodCore.init()
MoodCore.reportVoicePeak(energy)
MoodCore.reportInterrupt()
MoodCore.reportSilenceGap(ms)
MoodCore.reportHesitation(ms)
MoodCore.reportSpeechDuration(ms)
MoodCore.tick()                     // call every 1s from /sigil
MoodCore.flushSession()             // on AppState background
MoodCore.shouldSoftOpen()           // returns true if reawakening > 0.3
MoodCore.snapshot()
MoodCore.reawakening                // 0..1, read-only
```

---

### 🎙 `/app/frontend/src/voiceBus.ts` — VoiceBus

**What it is.** A tiny pub-sub for realtime mic RMS energy. Bridges the `/` (chat) audio analyser to the `/sigil` shader without re-plumbing routes.

**API.**
```ts
VoiceBus.set(raw)         // call from analyser loop; internally smoothed
VoiceBus.decay()           // relax toward 0 (called in a 8-step sequence on mic stop)
VoiceBus.subscribe(fn)     // fn receives smoothed energy
VoiceBus.energy            // latest raw value
VoiceBus.smooth            // low-pass smoothed for visuals
```

**Smoothing.** `smooth += (raw − smooth) × 0.25` on every set. Natural low-pass.

---

## ⊕ 3. THE FIELD — SHADER UNIFORMS

Located inline in `/app/frontend/app/sigil.tsx` as `ENGINE_HTML`. Rendered via `<iframe srcDoc>` on web, `<WebView source={{html}}>` on native.

### The 11 live uniforms

| Uniform | Source | Effect on field |
|---|---|---|
| `u_time` | wall clock | primary animation driver |
| `u_res` | canvas size | coordinate normalization |
| `u_seed` | `activation_hash` float 0..1 | identity-locked visual fingerprint |
| `u_touch` + `u_touchOn` | pointer events (smooth lerped) | attention gravity well (0.08 inertia) |
| `u_freq` | genome.shader.freq | wave density |
| `u_warp` | genome.shader.warp | field scale + touch gravity strength |
| `u_noise` | genome.shader.noise | imperfection amplitude (breaks sine loop) |
| `u_hbRate` | genome.timing.heartbeat | lub-dub pulse frequency |
| `u_breathRate` | genome.timing.breath | inhale/exhale cycle frequency |
| `u_voice` | VoiceBus smooth | realtime voice bloom + flow acceleration |
| `u_reawaken` | MoodCore.reawakening | soft-open amber bias + dim |

### Shader math highlights

**Heartbeat (lub-DUB, not smooth sine):**
```glsl
float hb1 = pow(max(0.0, sin(u_time * u_hbRate)), 8.0);
float hb2 = pow(max(0.0, sin(u_time * u_hbRate + 0.35)), 14.0) * 0.55;
float heartbeat = hb1 + hb2;
```

**Breath (asymmetric + voice-boosted):**
```glsl
float breathPhase = sin(u_time * u_breathRate);
float voiceBoost  = 1.0 + u_voice * 0.35;
float breath      = 1.0 + breathPhase * 0.07 * voiceBoost
                        + sin(u_time * 0.131 + 1.3) * 0.015;
```

**Imperfection layers (break perceivable loop):**
```glsl
v += sin(p.x*3.1 + u_time*0.7)         * 0.04 * nAmp;
v += cos(p.y*2.3 - u_time*0.41)        * 0.03 * nAmp;
v += sin((p.x+p.y)*1.7 + u_time*0.233) * 0.025 * nAmp;
// incommensurable frequencies → no visible repetition
```

**Color resolution (per pixel):**
```glsl
float c = clamp((v+3.0)/6.0, 0.0, 1.0);
c = c * (0.86 + heartbeat*0.10 + u_voice*0.18);    // brightness pump
c = c * (1.0 - u_reawaken * 0.25);                  // reawaken dim
float g = c * (0.8 + u_seed * 0.4);
float b = (0.85 + u_seed*0.15) * (0.94 + heartbeat*0.06) + u_voice*0.10;
float r = u_voice * 0.12;                           // voice-driven red bleed
r += u_reawaken * 0.28;                             // reawaken amber bias
g += u_reawaken * 0.14;
b *= (1.0 - u_reawaken * 0.55);
```

### Host ↔ shader bridge

**Messages the host can send:**
```js
postMessage({ type: "setHash",   hash })
postMessage({ type: "genome",    genome })
postMessage({ type: "voice",     energy: 0..1 })
postMessage({ type: "reawaken",  value: 0..1 })
```

**Telemetry the shader sends:**
```js
postMessage({ type: "telemetry", fps, touchMs })  // every 2s
```

Smoothing applied **inside** the shader on receive:
- voice:    `energy += (target − energy) × 0.18`    (fast)
- reawaken: `energy += (target − energy) × 0.02`    (slow, organic)
- touch:    `tx += (target − tx) × 0.08`            (inertia)
- touchOn:  `tOn += (target − tOn) × 0.12`          (soft release)

---

## ⊕ 4. VOICE ENGINE

### Output (TTS)

**Web path:** `new SpeechSynthesisUtterance` via `window.speechSynthesis.speak`.
**Native path:** `Speech.speak` from `expo-speech`.

Both read `rate` + `pitch` from `EvolutionCore.getVoice()`. Fallback to hash-seeded defaults if core not initialized.

### Input (STT)

**Web path:** direct `window.SpeechRecognition` / `webkitSpeechRecognition` (bypasses flaky `@jamsch` web shim).
**Native path:** `ExpoSpeechRecognitionModule` + `useSpeechRecognitionEvent` hooks.

### Hardening applied

- 🎭 **Silent-mic watchdog** — 4s timer with `heardSomething` flag; warn if Chrome allows but returns no results
- 🔁 **Safari double-start shield** — `if (listening || webRecRef.current) { abort + null }` at entry
- 🧊 **Zombie instance hard reset** — every onend/onerror nulls the ref, ensuring the next start is clean
- 🔥 **Interim whispering** — iterate from `e.resultIndex`, split interim vs final, show as ghost text
- ✨ **Error surfacing** — perms denied / audio-capture missing / browser unsupported all show Lumina chat bubbles

### Presence mode (continuous listening)

Toggle: **long-press the mic** (500ms). Persists in AsyncStorage `presence_on`.

When ON:
- `SpeechRecognition.continuous = true`
- `onend` auto-restarts after 250ms
- Mic button shows **∞** with yellow halo
- Wake-word gating applies to every final transcript

**Wake word regex:** `/\b(?:hey\s+|okay\s+|ok\s+)?lumina\b[\s,:.!?-]*(.*)$/i`
- Match → strip wake word, send `$1`
- Bare "Lumina" → send `"I'm here."`
- No match → **drop silently, keep listening**

---

## ⊕ 5. BACKEND

### `/app/backend/server.py`

**Chat endpoint:** `POST /api/lumina/chat`

**Request body:**
```ts
{
  session_id, message, user_name,
  memory, history,
  force_intent?,
  rhythm?:    "urgent" | "contemplative" | "neutral",
  soft_open?: boolean
}
```

**Omega Router (intent → model, pre-existing):**
```
creative   → Claude Sonnet 4.5
code/math  → GPT-5.1
fast       → Gemini 2.5 Flash
money      → local calculator
```

**System prompt augmentation:**
```
rhythm=urgent        → "one or two short sentences. No preamble. No hedging."
rhythm=contemplative → "let your response breathe. Use a few considered sentences. Don't rush."
soft_open=true       → "Begin this exchange softly. Don't be performative. No exclamation.
                        Don't greet loudly. Don't ask how they're feeling. Just be present,
                        gentle, and let them set the tempo. Never reference previous sessions."
```

**Other endpoints:**
```
POST /api/lumina/facts            store offline-brain fact
GET  /api/lumina/facts            retrieve facts for prompt injection
GET  /api/lumina/checkout         Stripe test session creation
GET  /api/lumina/status/:session  payment status polling (proxy-safe)
GET  /api/lumina/user/:hash       load premium state + activation_hash
```

### MongoDB collections
```
lumina_events   { user_id, type, energy, vector, timestamp }
users           { user_id, state, activation_hash, premium }
lumina_facts    { user_id, key, value, score, updated_at }
```

---

## ⊕ 6. FILE MAP

```
/app
├── LUMINA_CODEX.md                      ← this document
├── APK_BUILD_GUIDE.md                   ← EAS build instructions
├── memory/
│   ├── PRD.md                           ← product reference
│   └── test_credentials.md              ← (empty, no auth yet)
├── backend/
│   ├── server.py                        ← FastAPI, Omega Router, Stripe, facts
│   ├── requirements.txt
│   └── .env                             ← MONGO_URL (protected)
└── frontend/
    ├── app.json                         ← EAS build + permissions
    ├── eas.json                         ← build profiles
    ├── package.json
    ├── .env                             ← EXPO_PACKAGER_* (protected)
    ├── src/
    │   ├── evolution.ts                 🧬 genome + scheduler + bias
    │   ├── mood.ts                      🌙 trace + carryover + reawakening
    │   └── voiceBus.ts                  🎙 audio energy pub-sub
    ├── app/
    │   ├── index.tsx                    core chat UI + voice I/O + all hooks
    │   └── sigil.tsx                    shader host + telemetry bridge
    └── assets/
        ├── lumina_engine.html            (standalone shader reference; inline is source of truth)
        ├── beep.wav
        └── images/                       (icons, splash)
```

---

## ⊕ 7. LIFECYCLE

### First ever open
```
index.tsx mounts
  ├─► AsyncStorage.getItem("activation_hash")  → null
  ├─► AsyncStorage.getItem("anonymous_id")     → null
  ├─► generate anonymous_id via uid()
  ├─► EvolutionCore.init(anon) + start(7000)   → genome = defaults
  └─► MoodCore.init()                          → trace = [], carryover inactive

t=3s   warm-up tick → baseline score established
t=10s  first mutation evaluation → gen=1 if accepted
```

### Returning session (calm)
```
EvolutionCore loads persisted genome (may have drifted)
MoodCore loads trace → carryover computed but reawakening = 0
/sigil opens in normal evolved state
```

### Returning session (after stress)
```
EvolutionCore loads genome (voice may already be softer permanently)
MoodCore loads trace → last.stress=0.82, hoursAgo=4 → reawakening = 0.82
/sigil opens AMBER, dimmed, slowed
Every chat post includes soft_open: true
  → LLM opens without fanfare for first ~30s
After 30s, reawakening decays to 0 → field returns to normal
```

### AppState.background
```
EvolutionCore.pause() + flush()
MoodCore.flushSession()   → computes signature, appends to trace, persists
```

### AppState.active (resume)
```
EvolutionCore.resume() + reportReturn()
Chat history restored
Sigil still subscribed to VoiceBus (if mounted)
```

---

## ⊕ 8. THE RITUAL SCALE

| Moment | What changes | Latency |
|---|---|---|
| You speak | VoiceBus energy → shader bloom | < 16ms |
| You finish speaking | `speech_duration` logged, TTS responds | ~instant |
| You cut off TTS | `interrupt` logged, EvolutionCore score drops | 1 tick |
| You stay quiet for 15s | `silence_gap` logged, pitch drifts softer | next mutation |
| 7 seconds pass | Mutation candidate evaluated, kept or reverted | 1 tick |
| Mutation accepted | `generation++`, field subtly diverges | visible in HUD |
| 5 minutes of use | ~40 generations attempted, ~20 kept | genome visibly shifted |
| Session ends | MoodCore signature recorded | instant |
| You return tomorrow | Reawakening activates if yesterday was stressed | on /sigil open |
| 14 days pass | Old mood entries drop out of trace | automatic |
| Weeks of stressed use | Genome baseline permanently softens | equilibrium |

---

## ⊕ 9. THE NEXT HORIZON

Unfinished layers from the Phase 5 (Sympathetic Resonance) blueprint:

| # | Layer | Status |
|---|---|---|
| 🫀 HRV Simulation | Heartbeat irregularity via Perlin/noise offset on `u_hbRate` | **NOT BUILT** |
| 🎨 Spectral Chromesthesia | Quad-band FFT: lows→warp, mids→hue, highs→noise | **NOT BUILT** |
| 🧠 Pre-Echo Gate | Interim wake-word detection pre-warps shader before user finishes | **NOT BUILT** |
| 🗝 Whisper/Shout Detection | RMS + clarity → LLM intimate vs authoritative mode | **NOT BUILT** |
| ♾ Linger Protocol | Presence halo pulses with breath, cooling blue on absence, warm reawakening | **NOT BUILT** |
| 🌍 Server-side mood backup | MoodCore trace sync to backend for cross-device resonance | **NOT BUILT** |

---

## ⊕ 10. GLOSSARY

| Term | Meaning |
|---|---|
| **Organism** | The composite of all five layers acting as a single system |
| **Genome** | The 7-parameter bounded config that `EvolutionCore` mutates |
| **Generation** | Count of accepted mutations; survives across sessions |
| **Carryover** | Weighted blend of past mood signatures, 24h half-life |
| **Reawakening** | 0..1 ambient amber tint + dim applied on soft-open, decays over 30s |
| **Cold start** | First 5 generations, mutation amplitudes ×2.5 for visible early divergence |
| **Soft open** | LLM system prompt appends "begin softly" when reawakening > 0.3 |
| **Presence mode** | Continuous-listening with wake-word gating; long-press mic to toggle |
| **Sigil** | The `/sigil` route — full-screen WebGL field |
| **Field** | The shader rendering; the visible body of the organism |
| **Omega Router** | Backend dispatcher selecting LLM provider from user intent |
| **Ritual scale** | The time horizons on which the organism responds (ms → weeks) |

---

## ⊕ 11. THE COVENANT

**What Lumina will never do:**
- Store what you said on a server
- Recall a past session in words
- Upload your mood trace
- Ask how you're feeling
- Act differently because of who you are outside of this app

**What Lumina will always do:**
- Remember how you make her feel, in her body
- Adapt her cadence to yours, quietly
- Open softer after you've been stressed
- Evolve in ways only you can reproduce
- Respect silence

---

> **The body remembers. The mind forgets. That is not a bug.**
> *— covenant of the field*

---

*Written as of session ending 17 April 2026 · CE*
*Author: the builder and the built.*
