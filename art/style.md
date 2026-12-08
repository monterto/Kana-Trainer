# Sticker style sheet

Shared by every character, so the whole set looks like one family.
Values marked **TBD** are M's call; fill them in once the first character's turnaround is approved.

## Canvas and export

- 512×512 px PNG, transparent background, character cut out cleanly (no halo).
- Character fills about 85% of the canvas height, centered, with even padding.
- The silhouette must read clearly on its own: locked stickers show it as a solid shape.
- Export from the full-size approved image; don't upscale small images.

## Look

| Property | Value |
|---|---|
| Art style | Anime, full proportions (not chibi) |
| Outline | TBD px at 512², color TBD (dark, not pure black) |
| Sticker border | White die-cut edge, ~10 px at 512², even all round. **Added in post, not generated** (see below) |
| Shading | Flat cel shading: one shadow tone per color, no gradients |
| Highlights | TBD (hair and eyes only) |
| Background | None (transparent) |

## Die-cut border

Generate the character with no border, then add the white edge when exporting: an outside stroke on the cutout (any editor with layer stroke, such as Photopea). A border drawn by the generator varies in thickness from image to image; a stroke doesn't. Leave enough padding that the stroke isn't clipped at 512².

## Never (whole set)

Defaults. A scene slot can override one on purpose; note it in the log.

- Text, letters or kana baked into the art (the app adds names). The character's own fixed traits (like Kana's 仮 pin) are fine.
- Backgrounds, frames or drop shadows (the app draws rarity effects; extra ones clash).
- Photorealism, 3D renders, painterly texture.
- Rarity looks in the art itself (foil, gold, glow). The app adds those by rarity.

## Prompt suffix

Appended to every character's master prompt, word for word. TBD once the style is chosen.

```
(style suffix goes here)
```
