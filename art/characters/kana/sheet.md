# Kana (香奈): character sheet

**Version:** v0 (draft) · **Approved by M:** name only. Everything below is a proposal until M approves it.

## Who

- Name: 香奈 Kana, "Kana-chan". Sounds like 仮名 (kana, the scripts).
- Role in the app: the mascot. Star of the achievement and collection stickers.
- Personality in three words: cheerful, hard-working, a bit proud
- Age range / build: young woman, 20–25, university student, slim, average height

## Palette (locked)

Proposed values. Re-sample them from the approved turnaround and update. Prompts and checks use these exact values.

| Part | Hex | Notes |
|---|---|---|
| Skin (base) | #FBE6D8 |  |
| Skin (shadow) | #EDC3AE |  |
| Hair (base) | #2B3347 | Ink navy, reads black at a glance |
| Hair (shadow) | #1C2233 |  |
| Eyes | #C8873A | Warm amber |
| Outfit main | #3E5A7E | Indigo (echoes the app's --indigo) |
| Outfit accent | #D9584A | Hanko red sneakers (echoes the app's --hanko) |
| Cardigan | #F3EBDD | Warm cream |
| Hairpin | #1F3A4D + #E9E4D8 | Navy pin, cream 仮 (the app icon's colors) |
| Line | #2A2430 | Dark plum, not pure black |

## Proportions

| Measure | Value |
|---|---|
| Head-to-body ratio | 1:6.5 (full proportions, slightly stylized) |
| Eye height / head height | about 1/5 |
| Eye spacing | one eye width apart |
| Line weight at 512² | |

## Fixed traits (must appear in every image)

1. Shoulder-length ink-navy hair, straight, with side-swept bangs parted on **her left**
2. A hairpin that is a tiny copy of the app icon: a navy rounded square with a cream **仮**, on **her right** side, above the ear (see `icon-512.png`)
3. Amber eyes
4. Loose cream knit cardigan, worn open, over a plain white crew-neck top
5. Indigo high-waisted A-line midi skirt
6. Red canvas sneakers with white soles

## Never

Defaults. A scene slot can override any of these on purpose (for example a ponytail for a sports sticker); note the override in `log.md`.

- Glasses, earrings, other hair accessories
- Hair longer than the shoulders, ponytails, buns
- Any school uniform look (ribbon tie, sailor collar, pleated mini skirt), or a real school's crest
- A sexualized pose or outfit, or looking younger than her 20s

## Master prompt

Copied word for word every time. Only `{SCENE}` changes. Add the style suffix from `art/style.md` at the end.

```
Kana, an original anime woman in her early twenties, university student, slim, full-body proportions (1:6.5 head-to-body).
Shoulder-length straight ink-navy hair (#2B3347) with side-swept bangs parted on her left.
Amber eyes (#C8873A). Small hairpin on the right side of her head, above the ear: a navy (#1F3A4D) rounded square with a cream (#E9E4D8) kanji 仮, like a tiny app icon.
Casual university-student look: loose cream knit cardigan (#F3EBDD) worn open over a plain white crew-neck top, indigo high-waisted A-line midi skirt (#3E5A7E), red canvas sneakers (#D9584A) with white soles.
Dark plum line art (#2A2430), flat cel shading with one shadow tone per color.
{SCENE}
Match the attached reference images exactly, unless the scene above says otherwise.
```

Negative prompt (if the tool has one):

```
school uniform, ribbon tie, neck scarf, glasses, earrings, ponytail, long hair, extra accessories, gradients, realistic shading, 3D, text, background, border
```

## Turnaround prompt (makes ref/turnaround.png)

Attach `icon-512.png` so the pin matches. Paste the master prompt with this as `{SCENE}`:

```
Character turnaround sheet on a flat light gray background: four full-body views side by side at the same scale, front, three-quarter, side profile and back. Neutral standing pose, arms relaxed, calm smile. The same outfit and hair in every view. The hairpin is on her right side in every view where it's visible. No text, no labels.
```

Make several, pick the best, fix details by editing, and repeat until M approves it. That image becomes v1.

## References

| File | What | Sheet version |
|---|---|---|
| ref/turnaround.png | Front, ¾, side, back | |
| ref/expressions.png | 4–6 expressions | |
| ref/poses.png | Key poses | |

## Approval checklist

- [ ] Every fixed trait is there
- [ ] Nothing from the never lists (this sheet and `art/style.md`), except overrides the scene asked for and the log notes
- [ ] Colors match the palette next to the turnaround
- [ ] Proportions match the turnaround
- [ ] Hands, accessories and asymmetric details are correct (hair parting, which side a clip is on)
- [ ] Silhouette reads at small size

## Changelog

| Version | Date | Change |
|---|---|---|
| v0 | 2026-12-08 | Draft: name picked by M, rest proposed. M: pin is the app icon's 仮, no prop, never list is overridable |
| v0 | 2026-12-08 | M: age 20–25, university-student look (no uniform, no scarf) |
