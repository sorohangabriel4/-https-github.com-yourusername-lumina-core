# 📦 Lumina Ω — Build the APK

This is the exact sequence. Run from your local dev machine (not from the Emergent container). You need Node 20+ and an Expo account.

## One-time setup

```bash
# 1. Install the Expo CLI + EAS CLI globally
npm i -g expo eas-cli

# 2. From the /app/frontend directory of this repo
cd frontend
yarn install

# 3. Log into your Expo account
eas login

# 4. Bind this project to your EAS account (writes a projectId into app.json)
eas init
```

After `eas init`, open `app.json` and confirm `expo.extra.eas.projectId` is filled.

## Build a debug APK (for your own phone, no signing needed)

```bash
eas build -p android --profile preview
```

EAS compiles in the cloud (5–12 min). When it finishes, the terminal prints an APK URL — open it on your Android phone, tap, install. Done.

> If your phone refuses to install "for security reasons": Settings → Apps → Special access → Install unknown apps → allow Chrome/Files.

## Build a Play Store release

```bash
eas build -p android --profile production
```

This produces an `.aab` (Android App Bundle). Upload to Play Console. First time only: EAS will walk you through creating a keystore (just press enter through the defaults — EAS keeps it in your account).

## iOS notes

- You need an **Apple Developer account** ($99/yr).
- Simulator build for testing (free): `eas build -p ios --profile preview`
- Device build for TestFlight: `eas build -p ios --profile production` — EAS will ask for your Apple ID and create the signing certs for you.

## Permissions already configured in `app.json`

- 🎤 `RECORD_AUDIO` — mic for voice input
- 🔊 `MODIFY_AUDIO_SETTINGS` — low-latency audio routing
- 📳 `VIBRATE` — haptics
- 🌐 `INTERNET` — LLM calls
- iOS `NSMicrophoneUsageDescription` and `NSSpeechRecognitionUsageDescription` set

## The backend

The built APK will call whatever `EXPO_PUBLIC_BACKEND_URL` is baked in at build time. The existing `eas.json` already has this set for the current preview backend; update it to your production URL before shipping to Play Store:

```json
// eas.json → build.production.env
"EXPO_PUBLIC_BACKEND_URL": "https://your-prod-api.example.com"
```

If you deploy the backend to Railway/Fly/Render, put that URL there.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `eas init` errors about `projectId` | Delete the empty `"projectId": ""` from `app.json` first |
| Build fails "Gradle" Java errors | EAS uses Java 17 — no local action needed |
| APK installs but crashes on launch | Missing `EXPO_BACKEND_URL` at build time — rebuild with it set |
| "Package already exists" | Change `expo.android.package` in `app.json` to something unique |
| Mic doesn't work after install | Settings → Apps → Lumina → Permissions → allow Microphone |

## Version bumps

Every build, bump:
- `expo.version` (semver e.g. `1.0.1`)
- `expo.android.versionCode` (integer, +1 each Play Store upload)
- `expo.ios.buildNumber` (integer/string, +1 each TestFlight upload)

That's it. `eas build -p android --profile preview` and she lives on your phone.
