# Mascot art (Kana-chan on Home)

Kana-chan stands on the stats card on the Home screen, next to her daily tip.
Each tip names a pose, and the app loads `kana-<pose>.png` from this folder. A
pose with no file just shows the speech bubble on its own.

The same seven pictures are the **Kana-chan sticker set** (`K001`–`K007`,
Common, owned from the start). The app die-cuts them at runtime, so there's
no copy in `stickers/`.

## Spec (the same for every pose, so swapping poses never jumps)

- Transparent PNG, **800×1200** (2:3). No white die-cut edge.
- **Feet on y = 1160** (40 px up from the bottom). That line sits on the
  card's top edge.
- Centred left to right. Every pose uses **one shared scale**: the tallest
  pose fills 1096 px, so she's the same size in all of them.
- Turned slightly toward the viewer's left, where the speech bubble is.
- Shown about 107×160 px on a phone, so keep the silhouette clear and the
  gesture big.

The current files are placeholders, very close to final. They came from 2048²
renders on a chroma-green background: green keyed out, trimmed, then scaled
and placed on the canvas as above. Final art drops in under the same names;
if a final pose is taller than the tallest one now, re-scale all seven
together so she stays the same size.

## Poses

| File | Sticker | Pose | Used by tips about |
|---|---|---|---|
| `kana-wave.png` | K001 I'm Kana! | waving, mid-step | spacing, saying it aloud, coming back after a break |
| `kana-thumbs.png` | K002 Nice! | thumbs up, hand on hip | mistakes, guessing, encouragement |
| `kana-stopwatch.png` | K003 Five minutes | holding a stopwatch | "five minutes", not peeking too fast |
| `kana-pillow.png` | K004 Bedtime | hugging a pillow | reviewing before bed |
| `kana-book.png` | K005 Study time | reading a study book | quizzing, reviewing, kana and kanji facts |
| `kana-write.png` | K006 Taking notes | writing in a notebook | handwriting, drawing, script history |
| `kana-playful.png` | K007 Guess what? | playful, happy lean forward | fun facts and discoveries |

The tip-to-pose pairs are in `KANA_TIPS` and the sticker names in
`KANA_STICKERS`, both in `index.html`.
