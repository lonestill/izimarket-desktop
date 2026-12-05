#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p 'require("./package.json").version')"
APP_PATH="${1:-$ROOT_DIR/src-tauri/target/universal-apple-darwin/release/bundle/macos/IziMarket.app}"
if [[ ! -d "$APP_PATH" ]]; then
  APP_PATH="$ROOT_DIR/src-tauri/target/release/bundle/macos/IziMarket.app"
fi
if [[ ! -d "$APP_PATH" ]]; then
  echo "Application bundle not found. Build it first." >&2
  exit 1
fi

TEMPLATE="$ROOT_DIR/src-tauri/assets/dmg-template.dmg"
if [[ ! -f "$TEMPLATE" ]]; then
  echo "DMG template not found: $TEMPLATE" >&2
  exit 1
fi

OUT_DIR="$ROOT_DIR/dist-release"
mkdir -p "$OUT_DIR"
OUT="$OUT_DIR/IziMarket_${VERSION}_universal.dmg"
WORK="$(mktemp -d /tmp/izimarket-dmg-ci.XXXXXX)"
RW="$WORK/IziMarket-rw.dmg"
MP="$WORK/mnt"
mkdir -p "$MP"

cleanup() {
  if [[ -d "$MP" ]]; then
    hdiutil detach "$MP" -force >/dev/null 2>&1 || true
  fi
  rm -rf "$WORK"
}
trap cleanup EXIT

# The volume name must be exactly IziMarket: the Finder background alias in the
# template points to /Volumes/IziMarket/.background/dmg-background.png.
for volume in /Volumes/IziMarket*; do
  [[ -e "$volume" ]] && hdiutil detach "$volume" -force >/dev/null 2>&1 || true
done

echo "Preparing DMG template..."
hdiutil convert "$TEMPLATE" -format UDRW -o "$RW" >/dev/null
hdiutil attach "$RW" -nobrowse -noautoopen -mountpoint "$MP" >/dev/null

echo "Replacing the application bundle..."
rm -rf "$MP/IziMarket.app"
ditto "$APP_PATH" "$MP/IziMarket.app"
SetFile -a E "$MP/IziMarket.app"

# The polished template already contains the Applications alias, background,
# .DS_Store layout and volume icon. Keep them untouched.
if [[ -f "$MP/.VolumeIcon.icns" ]]; then
  SetFile -a C "$MP"
fi

chmod -Rf go-w "$MP" >/dev/null 2>&1 || true
rm -rf "$MP/.fseventsd"
sync
hdiutil detach "$MP" -force >/dev/null
rmdir "$MP" 2>/dev/null || true

echo "Compressing DMG..."
rm -f "$OUT"
hdiutil convert "$RW" -format UDZO -imagekey zlib-level=9 -o "$OUT" >/dev/null

if [[ -n "${APPLE_SIGNING_IDENTITY:-}" ]]; then
  echo "Signing DMG with $APPLE_SIGNING_IDENTITY..."
  codesign --force --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$OUT"
fi

if [[ -n "${APPLE_ID:-}" && -n "${APPLE_PASSWORD:-}" && -n "${APPLE_TEAM_ID:-}" ]]; then
  echo "Notarizing final DMG..."
  xcrun notarytool submit "$OUT" \
    --apple-id "$APPLE_ID" \
    --password "$APPLE_PASSWORD" \
    --team-id "$APPLE_TEAM_ID" \
    --wait
  xcrun stapler staple "$OUT"
  xcrun stapler validate "$OUT"
else
  echo "Apple notarization credentials are not set; the DMG is unsigned for Gatekeeper." >&2
fi

echo "DMG: $OUT"
ls -lh "$OUT"
