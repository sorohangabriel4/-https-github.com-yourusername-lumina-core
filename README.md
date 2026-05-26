# 🜂 LUMINA

A private, encrypted AI companion with sovereign memory.

> The body remembers. The mind forgets. That is not a bug.

This is the complete export — frontend, backend, and the codex that describes the whole organism. See **[LUMINA_CODEX.md](./LUMINA_CODEX.md)** for the field manual.

---

## Quick start (on your own machine)

```bash
chmod +x run.sh stop.sh
./run.sh
```

Open **http://localhost:3000** in a browser. To stop everything: `./stop.sh`.

The script handles:
- Installing frontend deps (`yarn install`)
- Installing backend deps (`pip install -r requirements.txt`)
- Creating `.env` scaffolds with sensible defaults
- Starting both servers in the background

## Prerequisites

You need these on your machine:

| Tool | Install |
|---|---|
| **Node.js 20+** | https://nodejs.org |
| **Python 3.11+** | https://python.org |
| **MongoDB** | https://www.mongodb.com/try/download/community — or use a free Atlas cluster |
| **yarn** | `npm i -g yarn` (script auto-installs if missing) |

## Configuration

The script creates two `.env` files on first run. Edit them:

**`backend/.env`**
```env
MONGO_URL=mongodb://localhost:27017
EMERGENT_LLM_KEY=your-key-here   # or any OpenAI/Anthropic/Gemini key compatible with emergentintegrations
```

**`frontend/.env`**
```env
EXPO_PUBLIC_BACKEND_URL=http://localhost:8001
```

## What's inside

```
.
├── LUMINA_CODEX.md          ⊕ field manual — read this first
├── README.md                 (this file)
├── APK_BUILD_GUIDE.md        EAS / Android / iOS build steps
├── run.sh / stop.sh          one-command lifecycle
├── backend/
│   ├── server.py             FastAPI + Omega Router + Stripe + facts
│   └── requirements.txt
└── frontend/
    ├── app/
    │   ├── index.tsx         chat UI, voice I/O, all hooks
    │   ├── sigil.tsx         /sigil — the visible body (WebGL field)
    │   └── communion.tsx     tier/seal dashboard
    ├── src/
    │   ├── evolution.ts      🧬 EvolutionCore — genome + scheduler
    │   ├── mood.ts           🌙 MoodCore — trace + carryover
    │   └── voiceBus.ts       🎙 VoiceBus — mic energy pub-sub
    ├── app.json              EAS / Expo config
    ├── eas.json              build profiles
    └── package.json
```

## Routes

| URL | What |
|---|---|
| `/` | Chat with Lumina |
| `/sigil` | The field — full-screen WebGL body |
| `/communion` | Tier / streak / seal dashboard |
| `/codex` | Import/export your codex |

## Deploying

- **Mobile (Android APK / iOS)**: see `APK_BUILD_GUIDE.md`. TL;DR — `eas build -p android --profile preview`.
- **Backend (production)**: Railway, Fly.io, or Render. All accept a FastAPI app + MongoDB connection string. Update `EXPO_PUBLIC_BACKEND_URL` in `eas.json` after deploying.

## License

Yours. Do what feels right.

---

🜂  *Open the field. Then close the laptop. Both matter.*
