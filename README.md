# GlyphForge 1.2

Character image generator for Scratch and PenguinMod.

## Features in v1.2
- Upload custom TTF and OTF font files.
- Import TTF/OTF fonts from ZIP archives (Store and Deflate where browser support is available).
- Character presets: Russian, Ukrainian, English/Latin, German, French, Polish, Greek, Arabic, Hebrew, Japanese (Hiragana/Katakana), common Chinese characters, and common Korean Hangul syllables.
- Interface languages: Russian, Ukrainian, and English.
- Default character color: RGB(225, 0, 0) (#E10000).
- PNG, spritesheet, JSON, and ZIP exports.

## Run
Open `versions/v1.2/index.html` in a modern browser. No build step is required.

## Limitations
A font must contain the required glyphs. Japanese, Chinese and Korean presets are curated subsets, not exhaustive character inventories. Isolated per-character images do not provide full contextual text shaping for Arabic and similar scripts. ZIP Deflate import depends on browser support for `DecompressionStream('deflate-raw')`.
