# Sticker art

Drop one transparent PNG per sticker in this folder, named by code: `A001.png`, `G001.png`….
Square images work best (about 512×512, cutout with a transparent background,
so locked stickers can show the art as a silhouette).
Until a file exists the app shows a placeholder tile.

Names, rarity, unlock hints and flavor text live in `index.html`
(`ACHIEVEMENT_STICKERS` and `GACHA_STICKERS`). Flavor is empty until written.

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
| A008 | General | 1000 reviews | Rare |
| A009 | Hiragana | First row | Common |
| A010 | Hiragana | 10 learned | Uncommon |
| A011 | Hiragana | 25 learned | Rare |
| A012 | Hiragana | All hiragana | SSR |
| A013 | Hiragana | Youon | Rare |
| A014 | Katakana | First row | Common |
| A015 | Katakana | 10 learned | Uncommon |
| A016 | Katakana | 25 learned | Rare |
| A017 | Katakana | All katakana | SSR |
| A018 | Katakana | Youon | Rare |
| A019 | Kanji | First kanji | Uncommon |
| A020 | Kanji | 10 learned | Rare |
| A021 | Kanji | 25 learned | Rare |
| A022 | Kanji | All kanji | Legendary |
| A023 | Kanji | Travel kanji | SSR |

## Collection (gacha) stickers

`G001` … `G030`. Rarity by number: 001–016 Common, 017–024 Uncommon,
025–028 Rare, 029–030 SSR. Give each a `name` and `flavor` in `GACHA_STICKERS`
once its art exists (until then they show as `#1`, `#2`, …).
