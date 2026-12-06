#!/bin/zsh
# Akkhara for Mac: installs the Myanglish → Burmese input method for this user.
#   curl -fsSL https://kaungmyatsoe13.github.io/akkhara/install.sh | zsh
set -e
URL="https://github.com/KaungMyatSoe13/akkhara/releases/latest/download/Akkhara-mac.zip"
DEST="$HOME/Library/Input Methods"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "Downloading Akkhara…"
curl -fsSL "$URL" -o "$TMP/Akkhara-mac.zip"
ditto -x -k "$TMP/Akkhara-mac.zip" "$TMP"

pkill -x Akkhara 2>/dev/null || true
mkdir -p "$DEST"
rm -rf "$DEST/Akkhara.app"
mv "$TMP/Akkhara.app" "$DEST/"
xattr -dr com.apple.quarantine "$DEST/Akkhara.app" 2>/dev/null || true

set +e
"$DEST/Akkhara.app/Contents/MacOS/Akkhara" --install
rc=$?
set -e
if [[ $rc != 0 ]]; then
  echo ""
  echo "  One more step: add it in System Settings (opening now)."
  echo "  Keyboard → Input Sources → Edit… → + → Burmese → Akkhara → Add"
  echo "  Then press Control-Space to choose Akkhara."
  open "x-apple.systempreferences:com.apple.Keyboard-Settings.extension"
else
  echo "Done. Press Control-Space to switch between Akkhara and your other keyboard."
fi
