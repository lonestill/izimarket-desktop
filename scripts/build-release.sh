#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -z "${TAURI_SIGNING_PRIVATE_KEY:-}" && -n "${TAURI_SIGNING_PRIVATE_KEY_PATH:-}" ]]; then
  export TAURI_SIGNING_PRIVATE_KEY="$TAURI_SIGNING_PRIVATE_KEY_PATH"
fi
if [[ -z "${TAURI_SIGNING_PRIVATE_KEY_PASSWORD:-}" && -n "${TAURI_SIGNING_PRIVATE_KEY_PASSWORD_FILE:-}" ]]; then
  export TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$(cat "$TAURI_SIGNING_PRIVATE_KEY_PASSWORD_FILE")"
fi
if [[ -z "${TAURI_SIGNING_PRIVATE_KEY:-}" ]]; then
  echo "Set TAURI_SIGNING_PRIVATE_KEY or TAURI_SIGNING_PRIVATE_KEY_PATH before a release build." >&2
  echo "The updater private key must never be committed to the repository." >&2
  exit 1
fi

echo "Building universal release with updater artifacts..."
npx tauri build \
  --target universal-apple-darwin \
  --config '{"bundle":{"createUpdaterArtifacts":true}}'

if [[ "${CI:-}" == "true" ]]; then
  bash scripts/build-dmg-ci.sh
else
  bash scripts/polish-dmg.sh
fi

npm run updater:manifest
