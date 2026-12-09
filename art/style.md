# Sticker style sheet

Shared by every character, so the whole set looks like one family.
Values marked **TBD** are M's call; fill them in once the first character's turnaround is approved.

## Canvas and export

- 512×512 px PNG, transparent background, character cut out cleanly (no halo, no leftover green fringe).
- Character fills about 85% of the canvas height, centered, with at least 32 px of empty padding on every side so a die-cut edge drawn around her is never clipped.
- No border in the file. The die-cut edge is drawn around the cutout (see below).
- The silhouette must read clearly on its own: locked stickers show it as a solid shape.
- Export from the full-size approved image; don't upscale small images.

## Look

| Property | Value |
|---|---|
| Art style | Anime, full proportions (not chibi) |
| Outline | TBD px at 512², color TBD (dark, not pure black) |
| Sticker border | White die-cut edge, ~10 px at 512², even all round. **Never generated** (see below) |
| Shading | Flat cel shading: one shadow tone per color, no gradients |
| Highlights | TBD (hair and eyes only) |
| Background | None (transparent) |

## Die-cut border

The edge follows the cutout's outline, so it's the same on every sticker, and the app can draw it (and later effects on it, like a peel or shine) from the transparent PNG. Until the app does, add it in export as an outside stroke (Photopea: layer style > stroke, outside, white). A border drawn by the generator varies from image to image, so it's never in the prompt.

What the art needs for a clean die-cut:
- **One connected silhouette.** No floating bits (sparkles, hearts, loose strands, separate props) that would get their own little island of border.
- **No ground shadow or floor.** It would become part of the outline.
- **Clear edges.** Crisp outer line, no motion blur, glow or soft fade at the edge.
- Small gaps (between an arm and the body) are fine; the edge fills them.

## Never (whole set)

Defaults. A scene slot can override one on purpose; note it in the log.

- Text, letters or kana baked into the art (the app adds names). A character's locked identity (like Kana's 仮 pin) is fine.
- Backgrounds, frames or drop shadows (the app draws rarity effects; extra ones clash).
- Photorealism, 3D renders, painterly texture.
- Rarity looks in the art itself (foil, gold, glow). The app adds those by rarity.

## Prompt suffix

Appended to every sticker prompt, after `{SCENE}`, word for word. Not used for the turnaround (that stays on flat gray).

```
Sticker artwork: one character only, full body, centered, isolated on a flat solid chroma-green background (#00B140) with no gradient, no floor and no ground shadow. Leave a wide empty margin of green around her; nothing touches the image edges. Everything is one connected shape: no floating objects, effects or particles. Crisp clean outer outline. No border, no white outline, no text.
```

Green because none of the default colors use it, so the background removes cleanly. If a scene puts green on her (a leaf, a green outfit), use flat magenta (#FF00FF) instead and say so in the log.

## Export steps

1. Remove the green (Photopea magic wand with anti-alias, or a background remover), check the edge at 200% for green fringe.
2. Trim, then place on a 512×512 transparent canvas at about 85% height with ≥32 px padding.
3. Save `stickers/<code>.png`.
