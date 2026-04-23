# 🚀 LUMINA ∞³ CORE — Launch Playbook

**Status**: All features merged into one app. Ready to ship.

## What's inside

| Route | Feature |
|---|---|
| `/` | Main chat — GPT-5.1 streaming, encrypted memory, voice, Dumnezeu face, heartbeat, Infinity Mode (long-press face) |
| `/sigil` | WebGL field · 3-octave shader · drag-bend · seed cycles through £ ∞ Ω ✦ |
| `/wish` | Intention → sigil + 3 action steps + affirmation (LLM + offline fallback) |
| `/archive` | Ω ARCHIVE — 15 merged soul-core creations from CodePen, pixel-preserved |

## Security posture (active on native builds)

- **AES-256-GCM** authenticated encryption on chat history + memory
- **Hardware-backed key** in iOS Keychain / Android Keystore via expo-secure-store
- **Biometric gate** (Face ID / Touch ID / fingerprint) before app opens
- **Auto-lock** after 15s in background
- **Wipe-on-5-failures** destroys the master key irrecoverably
- **Screen-capture block** (Android FLAG_SECURE, iOS dim-on-background)
- **Rotating session_id** per cold start — no cross-session correlation from logs
- **No telemetry** · no analytics · no third-party trackers

## Build to your phone (EAS)

```bash
cd /app/frontend
npm i -g eas-cli           # once
eas login                  # once — your Expo account
eas build:configure        # once — sets up credentials

# Android APK (install directly on phone)
eas build --profile preview --platform android

# iOS (TestFlight)
eas build --profile preview --platform ios
```

EAS sends the build URL when it's done (~15-25 min). On Android you get an APK to side-load; on iOS you install via TestFlight link.

## Verify before shipping

- [ ] Open main chat, send "hi", verify streaming reply
- [ ] Long-press the face → enters Infinity Mode → tap anywhere → exits
- [ ] Tap 🔮 → write an intention → "SEAL IT" → sigil + steps render
- [ ] Tap Ω → 15 tiles → open any pen → swipe prev/next
- [ ] Tap 🕊 → confirm "Forget me" → app resets blank (do this last, it wipes state)
- [ ] On native: biometric prompts appear on cold start, after 15s background

## What's NOT in the build

- The 5 CodePen editor-only URLs (not renderable — only editor state, no published pen)
- `llama.rn` on-device LLM (scaffolded but disabled — requires adding a ~1-3GB .gguf model to EAS assets)
- The Grid multi-device sync (not built — needs pub/sub provider + 2 devices)

## One-line summary

**Lumina ∞³ CORE is a private, encrypted, biometric-gated AI companion with 15 of Gabriel's sovereign soul-core visualizations living inside it. Ω SOROHAN CORE ∞.**
