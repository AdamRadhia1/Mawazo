#!/bin/bash
# Builds "Mawazo Widget.app" (Electron + the widget + its dependencies) and zips it for download.
# Needs Node only here, on the maker's Mac. The people who install it need nothing.
set -e
cd "$(dirname "$0")"
# build outside iCloud-synced folders (Desktop, Documents): their file metadata stops macOS from signing the app
OUT="${1:-$HOME/Library/Caches/mawazo-build}"
APP="$OUT/Mawazo Widget.app"
rm -rf "$OUT"; mkdir -p "$OUT"
cp -R node_modules/electron/dist/Electron.app "$APP"
R="$APP/Contents/Resources"
rm -rf "$R/default_app.asar"
mkdir -p "$R/app"
cp main.js preload.js brain.js ideas.js package.json "$R/app/"
cp -R renderer "$R/app/renderer"
rm -f "$R/app/renderer/assets/greeting.m4a"; rm -rf "$R/app/renderer/assets/voice"; find "$R/app" -name .DS_Store -delete
# production dependencies only
( cd "$R/app" && npm install --omit=dev --omit=optional --no-audit --no-fund --ignore-scripts >/dev/null 2>&1 \
  && npm install --omit=dev --no-audit --no-fund --ignore-scripts @node-llama-cpp/mac-arm64-metal >/dev/null 2>&1 || true )
# keep only the Apple Silicon Mac builds of the native parts
find "$R/app/node_modules/onnxruntime-node/bin" -mindepth 2 -maxdepth 2 -type d ! -name 'darwin' -exec rm -rf {} + 2>/dev/null || true
find "$R/app/node_modules/onnxruntime-node/bin" -path '*darwin/x64' -exec rm -rf {} + 2>/dev/null || true
rm -rf "$R/app/node_modules/onnxruntime-web" "$R/app/node_modules/.cache"
# Info.plist: name, no Dock icon, microphone explanation
P="$APP/Contents/Info.plist"
pb() { /usr/libexec/PlistBuddy -c "Add :$1 $2 $3" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Set :$1 $3" "$P"; }
pb CFBundleName string "Mawazo Widget"
pb CFBundleDisplayName string "Mawazo Widget"
pb CFBundleIdentifier string com.mawazo.widget
pb LSUIElement bool true
pb NSMicrophoneUsageDescription string 'Mawazo listens for "hey Mawazo" and your questions. Everything is heard and understood on this Mac.'
if [ -f assets-build/applet.icns ]; then cp assets-build/applet.icns "$R/electron.icns"; fi
xattr -cr "$APP"
codesign --force --deep --sign - "$APP"
( cd "$OUT" && ditto -c -k --keepParent "Mawazo Widget.app" Mawazo-Widget-mac-arm64.zip )
du -sh "$APP" "$OUT/Mawazo-Widget-mac-arm64.zip"
