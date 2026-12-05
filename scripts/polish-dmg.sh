#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DMG_DIRS=(
  "$ROOT_DIR/src-tauri/target/universal-apple-darwin/release/bundle/dmg"
  "$ROOT_DIR/src-tauri/target/release/bundle/dmg"
)

if [[ $# -ge 1 ]]; then
  DMG="$1"
else
  DMG=""
  for dir in "${DMG_DIRS[@]}"; do
    [[ -d "$dir" ]] || continue
    candidate="$(find "$dir" -maxdepth 1 -name '*.dmg' -type f -print 2>/dev/null | sort | tail -1 || true)"
    if [[ -n "$candidate" ]]; then
      DMG="$candidate"
      break
    fi
  done
fi

if [[ -z "${DMG:-}" || ! -f "$DMG" ]]; then
  echo "DMG not found: ${DMG:-<empty>}" >&2
  exit 1
fi

VOLUME_NAME="IziMarket"
TARGET_VOLUME="/Volumes/$VOLUME_NAME"
MOUNT_DIR=""
WORK_DIR="$(mktemp -d /tmp/izimarket-dmg.XXXXXX)"
RW_DMG="$WORK_DIR/IziMarket-rw.dmg"
OUT_DMG="$WORK_DIR/IziMarket-out.dmg"
APPLESCRIPT_FILE="$WORK_DIR/finder.applescript"

cleanup() {
  if [[ -n "${MOUNT_DIR:-}" && -d "$MOUNT_DIR" ]]; then
    hdiutil detach "$MOUNT_DIR" -force >/dev/null 2>&1 || true
  fi
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

echo "Polishing $DMG"

# A previous copy of the image may still be open in Finder.
hdiutil detach "$TARGET_VOLUME" -force >/dev/null 2>&1 || true

echo "Converting to read-write..."
hdiutil convert "$DMG" -format UDRW -o "$RW_DMG" >/dev/null

echo "Mounting..."
ATTACH_INFO="$(hdiutil attach "$RW_DMG" -noverify -noautoopen)"
MOUNT_DIR="$(printf '%s\n' "$ATTACH_INFO" | awk '/\/Volumes\// {print $3; exit}')"
if [[ -z "$MOUNT_DIR" || ! -d "$MOUNT_DIR" ]]; then
  echo "Failed to mount read-write image" >&2
  exit 1
fi
VOLUME_NAME="$(basename "$MOUNT_DIR")"

echo "Refreshing the installer background..."
mkdir -p "$MOUNT_DIR/.background"
cp "$ROOT_DIR/src-tauri/assets/dmg-background.png" "$MOUNT_DIR/.background/dmg-background.png"

echo "Replacing the Applications symlink with a Finder alias..."
rm -f "$MOUNT_DIR/Applications"
sleep 1
osascript -e "tell application \"Finder\" to make new alias file at POSIX file \"$MOUNT_DIR\" to POSIX file \"/Applications\"" >/dev/null

ALIAS="$(find "$MOUNT_DIR" -maxdepth 1 -iname 'Applications*' -print -quit)"
if [[ -z "$ALIAS" || ! -e "$ALIAS" ]]; then
  echo "Failed to create the Applications alias" >&2
  exit 1
fi
if [[ "$(basename "$ALIAS")" != "Applications" ]]; then
  mv "$ALIAS" "$MOUNT_DIR/Applications"
  ALIAS="$MOUNT_DIR/Applications"
fi
if [[ "$(file -b "$ALIAS")" != "MacOS Alias file" ]]; then
  echo "Applications is not an alias: $(file -b "$ALIAS")" >&2
  exit 1
fi

echo "Applying the real Applications folder icon..."
swift "$ROOT_DIR/scripts/set-applications-icon.swift" "$ALIAS" "/Applications"

SetFile -a E "$MOUNT_DIR/IziMarket.app"

echo "Restoring Finder layout..."
cat > "$APPLESCRIPT_FILE" <<'APPLESCRIPT'
on run (volumeName)
	tell application "Finder"
		tell disk (volumeName as string)
			open
			set opts to the icon view options of container window
			tell opts
				set icon size to 128
				set text size to 12
				set arrangement to not arranged
			end tell
			set background picture of opts to file ".background:dmg-background.png"
			tell container window
				set current view to icon view
				set toolbar visible to false
				set statusbar visible to false
				set the bounds to {200, 200, 860, 600}
				set position of item "IziMarket.app" to {180, 200}
				set position of item "Applications" to {480, 200}
			end tell
			set extension hidden of item "IziMarket.app" to true
			delay 1
			close
		end tell
		delay 1
	end tell
end run
APPLESCRIPT

osascript "$APPLESCRIPT_FILE" "$VOLUME_NAME"

if [[ -f "$MOUNT_DIR/.VolumeIcon.icns" ]]; then
  SetFile -a C "$MOUNT_DIR"
fi

chmod -Rf go-w "$MOUNT_DIR" >/dev/null 2>&1 || true
rm -rf "$MOUNT_DIR/.fseventsd"
sync

echo "Unmounting..."
for _ in {1..10}; do
  if hdiutil detach "$MOUNT_DIR" -force >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if [[ -d "$MOUNT_DIR" ]]; then
  echo "Failed to unmount $MOUNT_DIR" >&2
  exit 1
fi

echo "Compressing..."
hdiutil convert "$RW_DMG" -format UDZO -imagekey zlib-level=9 -o "$OUT_DMG" >/dev/null

mv "$OUT_DMG" "$DMG"
echo "Done: $DMG"

# Polishing happens after Tauri's own DMG step, so the final image must be
# signed and notarized again when Developer ID credentials are available.
if [[ -n "${APPLE_SIGNING_IDENTITY:-}" ]]; then
  echo "Signing final DMG..."
  codesign --force --timestamp --sign "$APPLE_SIGNING_IDENTITY" "$DMG"
fi
if [[ -n "${APPLE_ID:-}" && -n "${APPLE_PASSWORD:-}" && -n "${APPLE_TEAM_ID:-}" ]]; then
  echo "Notarizing final DMG..."
  xcrun notarytool submit "$DMG" \
    --apple-id "$APPLE_ID" \
    --password "$APPLE_PASSWORD" \
    --team-id "$APPLE_TEAM_ID" \
    --wait
  xcrun stapler staple "$DMG"
  xcrun stapler validate "$DMG"
fi

ls -lh "$DMG"
