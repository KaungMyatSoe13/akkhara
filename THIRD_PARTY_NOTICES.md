# Third-party notices

Akkhara's **code** is under the MIT License (`LICENSE`). Its **data and model files** are built from the
datasets below, so they carry those datasets' terms.

## What licence each part has

| Part | Licence |
|---|---|
| Code (Swift, Kotlin, Rust, Python, JavaScript, shell) | MIT (`LICENSE`) |
| Data and models built from the datasets below: `data/clean/`, `data/test/`, `engine/model/` (except `nc/`), `app/model/`, `site/engine/model/`, `ios/Keyboard/Model/`, and the copies inside the Mac, Windows and Android apps | **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/), because some sources are CC BY-SA. You may share and change them, also commercially, if you credit the sources and share your changes under the same licence. |
| `engine/model/nc/` (`words_nc.tbl` in the apps) | **CC BY-NC-SA 4.0**: not for commercial use. See `engine/model/nc/LICENSE.md`. Delete it to remove it. |
| Fonts: Padauk and Andika (SIL International) | SIL Open Font License 1.1 (`OFL.txt` next to each font) |

## Datasets used to build the data and models

| Dataset | Author / link | Licence | Used for |
|---|---|---|---|
| Myanglish corpus | DatarrX, https://huggingface.co/datasets/DatarrX/myX-myanmar-to-myanglish-corpus | CC BY-SA 4.0 | Burmese ↔ Myanglish spelling model (`data/clean/myanglish_*.csv`) |
| Burglish | scriptive, https://github.com/scriptive/burglish | MIT | Spelling rules and syllables (`data/clean/burglish_rules.json`) |
| Myanglish keyboard lexicons | Xeloraa, https://github.com/Xeloraa/myanglish-keyboard | MIT | Whole-word spellings (`data/clean/keyboard_words.csv`) |
| Myanglish keyboard dictionary | Xuf313, https://github.com/Xuf313/myanglish-keyboard | MIT | Chat spellings and test sentences |
| myanglish-bizbench | aungthuhein2005, https://github.com/aungthuhein2005/myanglish-bizbench | MIT | Tests only |
| mm-myanglish-translator-js | TheParadance, https://github.com/TheParadance/mm-myanglish-translator-js | ISC | Chat spellings (`data/clean/paradance_pairs.csv`) |
| Burmese loanwords | English Wiktionary contributors, https://en.wiktionary.org | CC BY-SA 4.0 | Whole-word list |
| myWord | Ye Kyaw Thu, https://github.com/ye-kyaw-thu/myWord | MIT | Word list and counts (only the `.txt` files) |
| myanmar-words | myanmartools, https://github.com/myanmartools/myanmar-words | MIT | Word list |
| Myanmar spoken corpus | freococo, https://huggingface.co/datasets/freococo/myanmar_spoken_corpus | CC BY 4.0 (page tag; the card text says "Universal Freedom License"; derived from FineWeb 2, ODC-By 1.0) | Syllable and word language models |
| myG2P ver2.0 | Ye Kyaw Thu et al., https://github.com/ye-kyaw-thu/myG2P | CC BY-NC-SA 4.0 | `engine/model/nc/` only |
| my-en-transliteration | PhuePwint, https://huggingface.co/datasets/PhuePwint/my-en-transliteration | CC BY-NC-SA 4.0 | `engine/model/nc/` only |

Datasets used only to measure accuracy on the developer's computer are listed in `data/DATASETS.md`; they are not
part of this repository or the apps.

## MIT and ISC notices

Akkhara includes no code from these projects, only data derived from them. Their notices, as the licences ask:

- Burglish: Copyright (c) 2017 scriptive. MIT License.
- myanglish-keyboard (Xeloraa): Copyright (c) 2026 Goara. MIT License.
- myanglish-keyboard (Xuf313): Copyright (c) 2026 myanglish-keyboard contributors. MIT License.
- myanglish-bizbench: Copyright (c) 2026 aungthuhein2005. MIT License.
- myWord: Copyright (c) 2021 Ye Kyaw Thu. MIT License.
- myanmar-words: Copyright (c) Myanmar Linguistics team. MIT License.
- mm-myanglish-translator-js: TheParadance. ISC License (stated in its package.json).

For each, permission is granted to use, copy, modify and distribute, provided the copyright notice and the
permission notice are kept; the software is provided "as is", without warranty of any kind. The full MIT text is
the one in `LICENSE` with the holder's name above; the ISC text is at https://opensource.org/license/isc-license-txt.

## Libraries in the apps

The Windows version uses Rust crates and the Android version uses Gradle/Android libraries. Each keeps its own
licence (MIT, Apache-2.0 or BSD); see `windows/Cargo.lock` and `android/` build files for the list.
