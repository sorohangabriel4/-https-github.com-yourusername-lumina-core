# 🚀 LUMINA ∞³ CORE — Launch Playbook (Google Play + App Store)

**Status**: Production-polished. AAB + IPA ready to build via EAS.

## 📦 App Manifest

| Field | Value |
|---|---|
| Name | Lumina |
| Bundle ID (iOS) | `app.lumina.core` |
| Package (Android) | `app.lumina.core` |
| Version | `1.0.0` |
| iOS `buildNumber` | `1` (auto-increments on each production build) |
| Android `versionCode` | `1` (auto-increments on each production build) |
| Primary color | `#00ffff` |
| UI style | Dark (locked) |
| Orientation | Portrait |
| Category | Lifestyle |
| Privacy URL | `https://<your-backend>/api/privacy` |

## 🗂 Routes shipped inside the app

| Route | Feature |
|---|---|
| `/` | Chat + voice + Dumnezeu face + heartbeat + Infinity Mode (long-press face) |
| `/sigil` | WebGL field · 3-octave shader · drag-bend · seed cycle £ ∞ Ω ✦ |
| `/wish` | Intention → sigil + 3 steps + affirmation |
| `/archive` | Ω ARCHIVE — 15 preserved soul-core creations |

## 🔐 Security posture (native)

- AES-256-GCM encrypted chat + memory + name + activation hash
- Hardware-backed master key (iOS Keychain / Android Keystore)
- Biometric gate · auto-lock after 15s · wipe-on-5-failures
- `allowBackup=false` on Android (adb-backup blocked)
- Screen-capture block (FLAG_SECURE on Android, dim on iOS)
- Rotating `session_id` per cold start
- Location, AD_ID, external storage perms explicitly **blocked** via manifest

## 🛠 Build commands

```bash
cd /app/frontend
npm i -g eas-cli            # once
eas login                   # once
eas build:configure         # once — first build will ask to create credentials

# preview (internal test — APK for direct install)
eas build --profile preview --platform android
eas build --profile preview --platform ios

# production (AAB for Play Store + IPA for App Store)
eas build --profile production --platform android
eas build --profile production --platform ios
```

## 📤 Submit commands

```bash
# Google Play — needs service account JSON at ./secrets/play-service-account.json
eas submit --profile production --platform android

# App Store — needs appleId + ascAppId + appleTeamId in eas.json
eas submit --profile production --platform ios
```

## ✅ Google Play Console checklist (required to publish)

- [ ] Create app in Play Console (name: Lumina, category: Lifestyle, default language: English)
- [ ] Upload the AAB from `eas build --profile production --platform android`
- [ ] **Privacy policy URL**: `https://<your-backend>/api/privacy` (live, serves the HTML)
- [ ] **Content rating**: complete the IARC questionnaire (should land "Everyone 13+" since chat is AI)
- [ ] **Data safety form**: declare —
  - *Data collected and processed off-device*: "Messages you type" → purpose: App functionality; encrypted in transit (TLS); not shared with 3rd parties
  - *Data collected on device*: Chat, name, session id → all encrypted; user can wipe via in-app button
  - *Data NOT collected*: location, contacts, photos, ad id
- [ ] **Target audience**: 13+ (tick "not specifically directed at children")
- [ ] **Ads**: No
- [ ] **App access**: check "All functionality is available without restrictions" (or provide a demo login if you gate premium later)
- [ ] **Screenshots**: ≥2 phone screenshots (1080×1920 recommended), short description, full description
- [ ] **Feature graphic** (1024×500 banner)
- [ ] **App icon** (already 1024×1024 ✓)
- [ ] **Permissions declaration form**: explain RECORD_AUDIO use (voice input), USE_BIOMETRIC (app unlock)

## 🍎 App Store Connect checklist

- [ ] Create app (bundle id `app.lumina.core`)
- [ ] Fill `eas.json` `submit.production.ios` with your **appleId**, **ascAppId**, **appleTeamId**
- [ ] Upload IPA from `eas build --profile production --platform ios` (or `eas submit` does both)
- [ ] **Privacy policy URL**: `https://<your-backend>/api/privacy`
- [ ] **Privacy Nutrition Label**: declare "User Content → Other User Content" (messages) linked to user, used for App Functionality. Nothing else.
- [ ] **Export Compliance**: set `ITSAppUsesNonExemptEncryption = false` ✓ already in app.json
- [ ] **Age rating**: 12+ (user-generated content)
- [ ] **App category**: Lifestyle (primary), Productivity (secondary)
- [ ] **Screenshots**: 6.7" (iPhone 15 Pro Max) + 5.5" (iPhone 8 Plus) — ≥3 each
- [ ] **Review notes**: "Lumina is a private AI companion. Biometric unlock is mandatory on first launch — use simulator biometric or enroll a test device."

## 🎯 Before first build

1. Run `eas init` (or `eas build:configure`) to get a real `projectId` → update `expo.extra.eas.projectId` in `app.json`.
2. Point `EXPO_PUBLIC_BACKEND_URL` in `eas.json` to your **production** backend (the `preview.emergentagent.com` URL is the dev preview).
3. Replace placeholder credentials in `eas.json` `submit.production.ios` with your real Apple Developer info.
4. Put a Google Play service account JSON at `/app/frontend/secrets/play-service-account.json` (gitignored). Generate it in Play Console → Setup → API access → Service accounts.

## 🧹 What's NOT shipping (known gaps)

- The 5 CodePen editor-only MHT pens (not renderable — editor state, no published pen)
- `llama.rn` on-device LLM (scaffolded but disabled — requires a bundled 1–3 GB .gguf model)
- Multi-device "Grid" sync (needs pub/sub provider + 2 devices)

## One-line summary

**Lumina ∞³ CORE is a private, encrypted, biometric-gated AI companion with 15 of Gabriel's sovereign soul-core visualizations living inside it. Ω SOROHAN CORE ∞.**

---

*Effective: 2026. Owner: Sorohan Gabriel.*
