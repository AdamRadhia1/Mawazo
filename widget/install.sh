#!/bin/bash
# Mawazo desktop widget: install or update it with one line in Terminal:
#
#   curl -fsSL https://adamradhia1.github.io/Mawazo/widget/install.sh | bash
#
# It downloads the ready-made "Mawazo Widget" app into Applications and opens it. Nothing else to install:
# not Node, not Ollama. The first time she wakes up she downloads her small brain (about 400 MB) once.
# Every command it runs is shown with ▸ in front.
main() {
  set -u
  APP_URL="${MAWAZO_APP_URL:-https://github.com/AdamRadhia1/Mawazo/releases/download/v1/Mawazo-Widget-mac-arm64.zip}"
  NAME="Mawazo Widget"
  bold() { printf '\033[1m%s\033[0m\n' "$1"; }
  run() { printf '\033[32m▸ %s\033[0m\n' "$*"; "$@"; }
  stop() { printf '\n\033[31m✗ %s\033[0m\n' "$1"; [ -n "${2:-}" ] && echo "  $2"; exit 1; }

  echo; bold "$NAME: install"; echo
  [ "$(uname)" = "Darwin" ] || stop "This isn't a Mac." "The widget runs on a Mac."
  [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = "1" ] || stop "This Mac has an Intel processor." "The widget needs a Mac with Apple Silicon (M1 or later)."
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 13 ] || stop "macOS is too old." "The widget needs macOS 13 or later."
  if [ -n "${MAWAZO_APPS:-}" ]; then APPS="$MAWAZO_APPS"; elif [ -w /Applications ]; then APPS=/Applications; else APPS="$HOME/Applications"; fi

  bold "1. Downloading it"
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  run curl -fL --progress-bar -o "$TMP/app.zip" "$APP_URL" \
    || stop "The download didn't finish." "Check the internet connection and paste the line again."
  run unzip -q "$TMP/app.zip" -d "$TMP/x" || stop "The download is damaged." "Paste the line again."
  SRC="$TMP/x/$NAME.app"
  [ -d "$SRC" ] || stop "The download doesn't contain the widget."
  echo

  bold "2. Putting it in $APPS"
  # if an older copy is running, ask it to quit so it can be replaced
  [ -z "${MAWAZO_APPS:-}" ] && pkill -f "$NAME.app/Contents/MacOS" 2>/dev/null && sleep 1
  mkdir -p "$APPS"; rm -rf "$APPS/$NAME.app"
  run ditto "$SRC" "$APPS/$NAME.app" || stop "It couldn't be put in $APPS."
  xattr -cr "$APPS/$NAME.app" 2>/dev/null
  codesign --force --deep --sign - "$APPS/$NAME.app" >/dev/null 2>&1; touch "$APPS/$NAME.app"
  # a leftover from the earlier version of this installer (which needed Node and Terminal)
  rm -f "$HOME/.mawazo-widget-home"
  echo "  $APPS/$NAME.app"; echo

  bold "Installed. Starting the widget."
  echo "  She says hello. The first time, she downloads her small brain (about 400 MB) once; after that she works offline."
  echo "  macOS will ask to use the microphone: say yes, so she can hear \"hey Mawazo\"."
  echo "  Next time open \"$NAME\" like any other app. To update, paste the same line again."
  [ -n "${MAWAZO_NO_OPEN:-}" ] && exit 0
  echo; open -R "$APPS/$NAME.app"; run open "$APPS/$NAME.app"
}
main "$@"
