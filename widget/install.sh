#!/bin/bash
# Mawazo desktop widget: install or update it with one line in Terminal:
#
#   curl -fsSL https://adamradhia1.github.io/Mawazo/widget/install.sh | bash
#
# Add --choose to pick the folder it goes in (a folder named mawazo-widget is made in it),
# or --into "/some/folder". It downloads the widget, makes a "Mawazo Widget" app in Applications,
# and opens it. Every command it runs is shown with ▸ in front.
main() {
  set -u
  ZIP_URL="${MAWAZO_ZIP_URL:-https://github.com/AdamRadhia1/Mawazo/archive/refs/heads/main.zip}"
  NAME="Mawazo Widget"
  INTO=""; CHOOSE=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --into) INTO="${2:-}"; shift 2 ;;
      --into=*) INTO="${1#--into=}"; shift ;;
      --choose) CHOOSE=1; shift ;;
      *) shift ;;
    esac
  done
  bold() { printf '\033[1m%s\033[0m\n' "$1"; }
  run() { printf '\033[32m▸ %s\033[0m\n' "$*"; "$@"; }
  stop() { printf '\n\033[31m✗ %s\033[0m\n' "$1"; [ -n "${2:-}" ] && echo "  $2"; exit 1; }

  echo; bold "$NAME: install"; echo
  [ "$(uname)" = "Darwin" ] || stop "This isn't a Mac." "The widget runs on a Mac."
  command -v node >/dev/null 2>&1 || stop "Node.js isn't installed." "Install it from https://nodejs.org, then paste the line again."
  if [ -w /Applications ]; then APPS=/Applications; else APPS="$HOME/Applications"; fi

  if [ -n "$CHOOSE" ] && [ -z "$INTO" ]; then
    echo "  Choose the folder to put the widget in, in the window that opened."
    INTO="$(osascript -e 'tell application (path to frontmost application as text) to POSIX path of (choose folder with prompt "Where should the Mawazo widget go? A folder named mawazo-widget is made in it." default location (path to home folder))' 2>/dev/null)" \
      || stop "No folder was chosen." "Paste the line again to choose one, or leave out --choose."
    INTO="${INTO%/}"; echo "  $INTO"
  fi
  [ -n "$INTO" ] && { [ -d "$INTO" ] && [ -w "$INTO" ] || stop "$INTO isn't a folder you can write to."; }
  DEST="${INTO:-$HOME}/mawazo-widget"
  [ -z "$INTO" ] && [ -s "$HOME/.mawazo-widget-home" ] && DEST="$(cat "$HOME/.mawazo-widget-home")"

  bold "1. Downloading it"
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  run curl -fL --progress-bar -o "$TMP/w.zip" "$ZIP_URL" || stop "The download didn't finish." "Check the internet connection and paste the line again."
  run unzip -q "$TMP/w.zip" -d "$TMP/x" || stop "The download is damaged." "Paste the line again."
  SRC="$(find "$TMP/x" -mindepth 2 -maxdepth 2 -type d -name widget | head -1)"
  [ -n "$SRC" ] && [ -f "$SRC/Mawazo.command" ] || stop "The download doesn't contain the widget."
  echo

  bold "2. Putting it in $DEST"
  mkdir -p "$DEST" && run rsync -a --exclude node_modules --exclude install.sh "$SRC/" "$DEST/" || stop "It couldn't be put in $DEST."
  chmod +x "$DEST/Mawazo.command"; printf '%s\n' "$DEST" > "$HOME/.mawazo-widget-home"
  echo

  bold "3. Making the $NAME app"
  APP="$APPS/$NAME.app"; mkdir -p "$APPS"; rm -rf "$APP"
  # The app starts the widget directly, with no Terminal window. Only when it isn't set up yet
  # (first time) does it open Terminal, to show the setup.
  cat > "$TMP/app.applescript" <<APPLESCRIPT
set d to "$DEST"
set ok to true
try
  do shell script "test -d " & quoted form of (d & "/node_modules/electron/dist/Electron.app/Contents/Frameworks")
on error
  set ok to false
end try
if ok then
  do shell script "export PATH=/opt/homebrew/bin:/usr/local/bin:\$PATH; (curl -s -m 1 http://127.0.0.1:11434/api/tags >/dev/null 2>&1 || open -ga Ollama) ; cd " & quoted form of d & " && nohup node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . >/dev/null 2>&1 &"
else
  do shell script "open -a Terminal " & quoted form of (d & "/Mawazo.command")
end if
APPLESCRIPT
  run osacompile -o "$APP" "$TMP/app.applescript" \
    || stop "The app couldn't be made." "You can still start it: open $DEST and double-click Mawazo.command."
  codesign --force --sign - "$APP" >/dev/null 2>&1; touch "$APP"
  echo "  $APP"; echo

  bold "Installed. Starting the widget (the first start sets things up, a minute or two)."
  echo "  It needs Ollama running with a model: https://ollama.com, then: ollama pull llama3.2"
  echo "  Next time open \"$NAME\" like any other app. To update, paste the same line again."
  echo; open -R "$APP"; run open "$APP"
}
main "$@"
