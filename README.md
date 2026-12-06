# Akkhara · အက္ခရာ

Type Myanglish, get Burmese. `ny kg lrr` → နေကောင်းလား

Akkhara turns Burmese written in English letters (Myanglish, including chat style) into Burmese script as you type. It works offline and it's free.

**Website:** https://kaungmyatsoe13.github.io/akkhara/

## Mac

Open Terminal, paste this line and press Return:

```sh
curl -fsSL https://kaungmyatsoe13.github.io/akkhara/install.sh | zsh
```

If System Settings opens, add it once: Keyboard → Input Sources → Edit… → + → Burmese → Akkhara → Add. Then press Control-Space to switch to Akkhara.

macOS 13 or newer, Apple silicon and Intel. The download is also on the [Releases](https://github.com/KaungMyatSoe13/akkhara/releases/latest) page.

## iPhone

Coming soon.

## What's in this repository

This repository holds the website and the Mac download. The website's live demo runs the web version of the converter in your browser (`engine/`).

Burmese is set in Padauk and English headings in Andika, both by SIL International under the SIL Open Font License (`fonts/`). The word list in `engine/model/nc/` is shared for non-commercial use only (see its LICENSE.md), which is one reason Akkhara will never be sold.
