# Sticker art

Drop one transparent PNG per sticker in this folder, named by code: `A001.png`, `G001.png`….
Square images work best (1024×1024, cutout with a transparent background,
so locked stickers can show the art as a silhouette).
Until a file exists the app shows a placeholder tile.

The current files come from green-screen renders, keyed by distance to the
sampled background colour: background and green pockets between hair strands
go transparent, edge pixels are unmixed so no green fringe is left, and greens
inside the art (leaves in a print) stay solid. No border: the app draws the
die-cut edge.

Names, rarity, unlock hints and flavor text live in `index.html`
(`KANA_STICKERS`, `ACHIEVEMENT_STICKERS` and `GACHA_STICKERS`). Flavor is empty until written.

## Kana-chan set

Owned from the start. Their art is her Home pictures in `mascot/`, so they
need no file here.

| Code | Name | Rarity | Art |
|---|---|---|---|
| K001 | I'm Kana! | Common | `mascot/kana-wave.png` |
| K002 | Nice! | Common | `mascot/kana-thumbs.png` |
| K003 | Five minutes | Common | `mascot/kana-stopwatch.png` |
| K004 | Bedtime | Common | `mascot/kana-pillow.png` |
| K005 | Study time | Common | `mascot/kana-book.png` |
| K006 | Taking notes | Common | `mascot/kana-write.png` |
| K007 | Guess what? | Common | `mascot/kana-playful.png` |

## Achievement stickers

| Code | Set | Name | Rarity |
|---|---|---|---|
| A001 | General | First steps | Common |
| A002 | General | 3 days | Common |
| A003 | General | 7 days | Uncommon |
| A004 | General | 30 days | SSR |
| A005 | General | Perfect | Uncommon |
| A006 | General | Comeback | Rare |
| A007 | General | 100 reviews | Common |
| A008 | General | 1000 reviews | SSR |
| A009 | Hiragana | First row | Common |
| A010 | Hiragana | 10 learned | Uncommon |
| A011 | Hiragana | 25 learned | Rare |
| A012 | Hiragana | All hiragana | Legendary |
| A013 | Hiragana | Youon | Rare |
| A014 | Katakana | First row | Common |
| A015 | Katakana | 10 learned | Uncommon |
| A016 | Katakana | 25 learned | Rare |
| A017 | Katakana | All katakana | Legendary |
| A018 | Katakana | Youon | Rare |
| A019 | Kanji | First kanji | Uncommon |
| A020 | Kanji | 10 learned | Rare |
| A021 | Kanji | 25 learned | Rare |
| A022 | Kanji | All kanji | Legendary |
| A023 | Kanji | Travel kanji | SSR |
| A024 | General | 250 reviews | Uncommon |
| A025 | General | 500 reviews | Uncommon |
| A026 | General | 750 reviews | Rare |

New achievements get the next free code, so no file is ever renamed. The app
shows them in its own order (A024–A026 sit between 100 and 1000 reviews).

## Collection (gacha) stickers

`G001` … `G031`. Rarity by number: 001–016 Common, 017–024 Uncommon,
025–028 Rare, 029–030 SSR, 031 Legendary. Give each a `name` and `flavor` in `GACHA_STICKERS`
once its art exists (until then they show as `#1`, `#2`, …).
