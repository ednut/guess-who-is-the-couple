#!/usr/bin/env bash
# Rebuild the manifest (so GitHub Pages has the latest couples) then commit & push.
set -e
cd "$(dirname "$0")"

echo "→ Rebuilding manifest.json from couple folders..."
python3 build_manifest.py

echo "→ Committing and pushing..."
git add -A
git commit -m "Update couples ($(date '+%Y-%m-%d %H:%M'))" || echo "  (nothing new to commit)"
git push

echo "✓ Done. Your GitHub Pages site will update in ~1 minute."
