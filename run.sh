#!/usr/bin/env bash
# 🜂 LUMINA · self-run script
#
# One command to bring Lumina alive on a fresh machine.
# Run from inside the unzipped project folder:
#
#     ./run.sh
#
# Requires:
#   - Node.js 20+    (https://nodejs.org)
#   - Python 3.11+   (https://python.org)
#   - MongoDB        (https://www.mongodb.com/try/download/community)
#   - yarn           (npm i -g yarn)
#
# What it does:
#   1. Installs frontend deps with yarn
#   2. Installs backend deps with pip
#   3. Starts backend on port 8001
#   4. Starts frontend (expo web) on port 3000
#   5. Opens http://localhost:3000 in your browser

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
echo ""
echo "🜂  Lumina · self-run"
echo "    Project root: $ROOT"
echo ""

# ─── sanity checks ───────────────────────────────────────────────────────
command -v node    >/dev/null 2>&1 || { echo "✗ Node.js not found. Install from https://nodejs.org"; exit 1; }
command -v yarn    >/dev/null 2>&1 || { echo "→ Installing yarn globally..."; npm i -g yarn; }
command -v python3 >/dev/null 2>&1 || { echo "✗ Python 3 not found. Install from https://python.org"; exit 1; }

# ─── backend ─────────────────────────────────────────────────────────────
echo "🔧 Installing backend deps..."
cd "$ROOT/backend"
python3 -m pip install --user -q -r requirements.txt || pip3 install -q -r requirements.txt

# .env scaffold if missing
if [ ! -f .env ]; then
  cat > .env <<EOF
MONGO_URL=mongodb://localhost:27017
EMERGENT_LLM_KEY=replace-me-with-your-key-or-leave-blank
EOF
  echo "📝 Created backend/.env  (edit it to add your LLM key)"
fi

echo "🫀 Starting backend on :8001 ..."
nohup python3 -m uvicorn server:app --host 0.0.0.0 --port 8001 > /tmp/lumina-backend.log 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > /tmp/lumina-backend.pid

# ─── frontend ────────────────────────────────────────────────────────────
echo "🔧 Installing frontend deps (takes a minute)..."
cd "$ROOT/frontend"
yarn install --silent

# .env scaffold if missing
if [ ! -f .env ]; then
  cat > .env <<EOF
EXPO_PUBLIC_BACKEND_URL=http://localhost:8001
EOF
  echo "📝 Created frontend/.env"
fi

echo "🌌 Starting frontend on :3000 ..."
nohup yarn start --web --port 3000 > /tmp/lumina-frontend.log 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID > /tmp/lumina-frontend.pid

echo ""
echo "  ──────────────────────────────────────────────"
echo "   ✅  Lumina is running."
echo ""
echo "      Open: http://localhost:3000"
echo "      Field: http://localhost:3000/sigil"
echo ""
echo "      Backend PID:  $BACKEND_PID    (log: /tmp/lumina-backend.log)"
echo "      Frontend PID: $FRONTEND_PID   (log: /tmp/lumina-frontend.log)"
echo ""
echo "      To stop:  ./stop.sh"
echo "  ──────────────────────────────────────────────"
echo ""
