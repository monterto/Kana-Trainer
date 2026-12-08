# Sticker art

Drop one transparent PNG per sticker in this folder, named `<id>.png`.
Square images work best (about 512×512, cutout with a transparent background,
so locked stickers can show the art as a silhouette).
Until a file exists the app shows a placeholder tile.

Names, rarity, unlock hints and flavor text live in `index.html`
(`ACHIEVEMENT_STICKERS` and `GACHA_STICKERS`). Flavor is empty until written.

## Achievement stickers

| id | Set | Name | Rarity |
|---|---|---|---|
| gen-first-steps | General | First steps | Common |
| gen-streak-3 | General | 3 days | Common |
| gen-streak-7 | General | 7 days | Uncommon |
| gen-streak-30 | General | 30 days | SSR |
| gen-perfect | General | Perfect | Uncommon |
| gen-comeback | General | Comeback | Rare |
| gen-reviews-100 | General | 100 reviews | Common |
| gen-reviews-1000 | General | 1000 reviews | Rare |
| hira-first-row | Hiragana | First row | Common |
| hira-10 | Hiragana | 10 learned | Uncommon |
| hira-25 | Hiragana | 25 learned | Rare |
| hira-all | Hiragana | All hiragana | SSR |
| hira-youon | Hiragana | Youon | Rare |
| kata-first-row | Katakana | First row | Common |
| kata-10 | Katakana | 10 learned | Uncommon |
| kata-25 | Katakana | 25 learned | Rare |
| kata-all | Katakana | All katakana | SSR |
| kata-youon | Katakana | Youon | Rare |
| kanji-first | Kanji | First kanji | Uncommon |
| kanji-10 | Kanji | 10 learned | Rare |
| kanji-25 | Kanji | 25 learned | Rare |
| kanji-all | Kanji | All kanji | Legendary |
| kanji-travel | Kanji | Travel kanji | SSR |

## Collection (gacha) stickers

`gacha-01` … `gacha-30`. Rarity by number: 01–16 Common, 17–24 Uncommon,
25–28 Rare, 29–30 SSR. Give each a `name` and `flavor` in `GACHA_STICKERS`
once its art exists (until then they show as `#1`, `#2`, …).
