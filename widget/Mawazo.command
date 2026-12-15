#!/bin/bash
# Starts the Mawazo desktop widget. The first time it also installs what it needs (a minute or two).
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  osascript -e 'display dialog "Mawazo needs Node.js. Install it from nodejs.org, then open Mawazo again." buttons {"OK"} default button 1 with title "Mawazo"' >/dev/null 2>&1
  echo "Install Node.js from https://nodejs.org, then open Mawazo again."; exit 1
fi
if [ ! -d node_modules/electron/dist/Electron.app/Contents/Frameworks ]; then
  echo "Setting up Mawazo (first time only)…"
  npm install --no-audit --no-fund || { echo "Setup didn't finish. Check the internet connection and open Mawazo again."; exit 1; }
  # npm can skip Electron's own install step, or leave its app half unpacked: unpack the downloaded copy ourselves
  E=node_modules/electron
  if [ ! -d $E/dist/Electron.app/Contents/Frameworks ]; then
    node $E/install.js >/dev/null 2>&1
    Z="$(find "$HOME/Library/Caches/electron" -name 'electron-v*-darwin-*.zip' 2>/dev/null | head -1)"
    [ -n "$Z" ] && rm -rf $E/dist && mkdir $E/dist && unzip -q -o "$Z" -d $E/dist
  fi
  printf 'Electron.app/Contents/MacOS/Electron' > $E/path.txt
fi
if ! command -v ollama >/dev/null 2>&1 && [ ! -d /Applications/Ollama.app ]; then
  echo "Mawazo answers with Ollama. Install it from https://ollama.com, then run: ollama pull llama3.2"
fi
# Make sure Ollama is running (it ships as an app that serves on this computer)
curl -s -m 1 http://127.0.0.1:11434/api/tags >/dev/null 2>&1 || open -ga Ollama 2>/dev/null

# Run in the background so this Terminal window can be closed
nohup node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . >/dev/null 2>&1 &
disown
echo "Mawazo is on your desktop. Say “hey Mawazo”, or click the orb to type."
sleep 2
# Close only THIS Terminal window (found by its tty), never other windows that have "Mawazo" in their names
TTY="$(tty 2>/dev/null)"
[ -n "$TTY" ] && osascript -e "tell application \"Terminal\" to close (every window whose tabs contains (tab whose tty is \"$TTY\"))" >/dev/null 2>&1
