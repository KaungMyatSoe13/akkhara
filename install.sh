#!/bin/zsh
# Akkhara for Mac: installs the Myanglish → Burmese input method for this user.
#   curl -fsSL https://kaungmyatsoe13.github.io/akkhara/install.sh | zsh
# Everything runs from main() on the last line, so a half-downloaded script does nothing.

AKK_MANIFEST="https://k-the.dev/akkhara/latest.json"
AKK_RELEASES="https://github.com/KaungMyatSoe13/akkhara/releases/download/"

akk_fail() {
  print -r -- "" >&2
  print -r -- "  $1" >&2
  print -r -- "  Nothing was installed. Please try again later." >&2
  exit 1
}

# HTTPS only, also after redirects
akk_get() {
  curl -fsSL --proto '=https' --proto-redir '=https' "$@"
}

# a download link from Akkhara's own GitHub releases, and nothing odd in it
akk_url_ok() {
  local u="$1"
  [[ "$u" == "$AKK_RELEASES"* ]] || return 1
  [[ "$u" != *..* && "$u" != *[[:space:]]* && "$u" != *[\'\"\`\$\\]* ]] || return 1
  return 0
}

# akk_sha_ok FILE SHA256: the file's SHA-256 is exactly SHA256 (64 lowercase hex)
akk_sha_ok() {
  local file="$1" want="$2" got
  [[ "$want" =~ '^[0-9a-f]{64}$' ]] || return 1
  got=$(shasum -a 256 "$file" 2>/dev/null) || return 1
  got="${got%% *}"
  [[ "$got" == "$want" ]]
}

# akk_field JSON KEY: one value from latest.json (plutil reads JSON on a stock Mac)
akk_field() {
  print -r -- "$1" | plutil -extract "$2" raw -o - - 2>/dev/null
}

main() {
  set -e
  local DEST="$HOME/Library/Input Methods"
  local TMP JSON URL SHA rc
  TMP=$(mktemp -d "${TMPDIR:-/tmp}/akkhara-install.XXXXXXXX")
  setopt posix_traps                   # the clean-up runs however the script ends, not only when main returns
  trap "rm -rf ${(q)TMP}" EXIT         # the folder's name is fixed now: TMP is gone once main has ended

  # the newest Mac version is listed in latest.json (Android and Windows have their own releases)
  JSON=$(akk_get "$AKK_MANIFEST" 2>/dev/null) || akk_fail "Couldn't read the list of Akkhara versions. Check your internet connection."
  URL=$(akk_field "$JSON" mac.url) || akk_fail "The list of Akkhara versions couldn't be read."
  akk_url_ok "$URL" || akk_fail "The download link isn't from Akkhara's own releases."
  SHA=$(akk_field "$JSON" mac.sha256) || SHA=""

  print -r -- "Downloading Akkhara…"
  akk_get "$URL" -o "$TMP/Akkhara-mac.zip" || akk_fail "The download didn't finish."
  if [[ -n "$SHA" ]]; then
    akk_sha_ok "$TMP/Akkhara-mac.zip" "$SHA" || akk_fail "The download doesn't match its checksum (it may be damaged or changed)."
  fi
  mkdir "$TMP/unzipped"
  ditto -x -k "$TMP/Akkhara-mac.zip" "$TMP/unzipped" || akk_fail "The download couldn't be opened."
  [[ -d "$TMP/unzipped/Akkhara.app" && ! -L "$TMP/unzipped/Akkhara.app" ]] || akk_fail "The download wasn't Akkhara."

  pkill -x Akkhara 2>/dev/null || true
  mkdir -p "$DEST"
  rm -rf "$DEST/Akkhara.app"
  mv "$TMP/unzipped/Akkhara.app" "$DEST/"
  xattr -dr com.apple.quarantine "$DEST/Akkhara.app" 2>/dev/null || true

  set +e
  "$DEST/Akkhara.app/Contents/MacOS/Akkhara" --install
  rc=$?
  set -e
  if [[ $rc != 0 ]]; then
    print -r -- ""
    print -r -- "  One more step: add it in System Settings (opening now)."
    print -r -- "  Keyboard → Input Sources → Edit… → + → Burmese → Akkhara → Add"
    print -r -- "  Then press the 🌐 (fn) key, or Control-Space, to choose Akkhara."
    open "x-apple.systempreferences:com.apple.Keyboard-Settings.extension"
  else
    print -r -- "Done. Press the 🌐 (fn) key, or Control-Space, to switch between Akkhara and your other keyboard."
  fi
}

main "$@"
