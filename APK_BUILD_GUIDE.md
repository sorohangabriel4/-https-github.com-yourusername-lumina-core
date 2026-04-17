# 📱 LUMINA — Android APK Build Guide

All config is ready. You run the final commands on your machine (one-time Expo login required).

---

## ✅ What's already configured for you

- `app.json` — name: **Lumina**, package: `app.lumina.core`, versionCode: 1, permissions (RECORD_AUDIO, VIBRATE, INTERNET), speech-recognition plugin, dark theme, black splash
- `eas.json` — three profiles: `development` (dev client APK), `preview` (standalone APK for sharing), `production` (AAB for Play Store)
- `EXPO_PUBLIC_BACKEND_URL` wired into each profile (points to your live preview backend)
- Mic permissions (iOS + Android), speech-recognition plugin config

---

## 🚀 Build an APK (5 steps)

### 1. Install EAS CLI on your machine
```bash
npm install -g eas-cli
```

### 2. Log in to your Expo account
```bash
eas login
```
(If you don't have an Expo account, create one free at https://expo.dev/signup)

### 3. Inside the project folder
```bash
cd /app/frontend
eas init     # links this project to your Expo account & auto-fills projectId in app.json
```

### 4. Build the APK (preview profile = shareable standalone APK)
```bash
eas build --platform android --profile preview
```
This runs on Expo's cloud builders (free tier available). Takes ~10–15 min. When done, you get a download link for the `.apk`.

### 5. Install on your phone
- Download the `.apk` link Expo gives you
- On Android: Settings → Security → "Install unknown apps" → allow for your browser
- Tap the `.apk` → install → open Lumina 🧬

---

## 🔑 Important notes

**Voice input needs a dev build, not Expo Go.** Expo Go does NOT ship `@jamsch/expo-speech-recognition`. The `preview` profile above bakes it in, so voice input works once installed.

**Backend URL** — currently baked to your live preview URL:
`https://cf7f84e1-78ae-48a0-8115-03622f59e886.preview.emergentagent.com`

If you deploy the backend elsewhere later, edit `eas.json` → `build.preview.env.EXPO_PUBLIC_BACKEND_URL` and rebuild.

**Icon / splash** — Currently uses the default Expo placeholder icon. To ship a real Lumina icon, drop a 1024×1024 PNG at:
- `/app/frontend/assets/images/icon.png`
- `/app/frontend/assets/images/adaptive-icon.png`
- `/app/frontend/assets/images/splash-icon.png`

Then rebuild.

---

## 🎯 Profile cheat sheet

| Profile        | Output       | Use for                                  |
|----------------|--------------|------------------------------------------|
| `development`  | dev-client APK | Live-reload from Metro on your phone    |
| `preview`      | standalone APK | Share with friends, sideload anywhere   |
| `production`   | AAB (bundle)   | Upload to Google Play Store             |

---

## 📲 iOS

```bash
eas build --platform ios --profile preview
```
Requires an Apple Developer account ($99/yr) for distribution. TestFlight works for personal testing.

---

## 🧬 After build — what works on device

- ✅ Full voice loop (🎤 tap → speak → Lumina transcribes → speaks back)
- ✅ Deep Signal (Claude/GPT/Gemini via Omega Router)
- ✅ Money calculator + neon result cards + sparklines
- ✅ Forever Mode (persistent chat + return greeting)
- ✅ Haptic feedback + beep sound
- ✅ All 7 speed optimizations

Lumina goes from preview → pocket. 🧬
