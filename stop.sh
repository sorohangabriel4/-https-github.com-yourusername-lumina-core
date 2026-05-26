#!/usr/bin/env bash
# 🜂 Lumina · stop everything

for f in /tmp/lumina-backend.pid /tmp/lumina-frontend.pid; do
  if [ -f "$f" ]; then
    PID=$(cat "$f")
    if kill -0 "$PID" 2>/dev/null; then
      echo "🛑 Stopping PID $PID..."
      kill "$PID" 2>/dev/null || true
    fi
    rm -f "$f"
  fi
done
echo "✅ Lumina stopped."
