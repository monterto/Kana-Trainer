# Character art workflow

How sticker and mascot art gets made so every image of a character looks like the same character.
Nothing in `art/` is loaded by the app. Finished sticker art goes in `stickers/<code>.png` (`A001`…, `G001`…).

## Layout

```
art/
  style.md                 Shared sticker style: canvas, outline, shading, border. Applies to every character.
  characters/
    _template/             Copy this to start a new character.
    <name>/
      sheet.md             The character's spec: palette, proportions, traits, master prompt. Versioned.
      log.md               One row per approved image: tool, model, seed, settings, prompt slot.
      ref/                 Reference images for the current sheet version (turnaround, expressions, poses).
      approved/            Every approved image. Only these may be used as new references.
```

## Rules

1. **The sheet is the source of truth.** Every image of a character starts from `sheet.md` plus the images in `ref/`. Never generate from text alone.
2. **Only the slots change.** The master prompt in the sheet is copied word for word. The outfit goes in `{OUTFIT}` (the default unless the sticker needs another); pose, expression and props go in `{SCENE}`. Identity (face, hair, signature accessory) is never in a slot.
3. **Always attach the reference images.** Use the tool's image or character reference feature with `ref/turnaround.png` (and an expression from `ref/` if it fits). A trained character model (LoRA) beats both if the tool supports it.
4. **Generate a batch, pick one, then edit.** Fix hands, accessories and small errors by inpainting instead of re-rolling, so the face stays put.
5. **Check before approving.** Put the image next to the turnaround and go through the sheet's checklist (locked identity, outfit, never list, palette). One miss means it isn't approved. The never lists are defaults: a scene may break one on purpose if the log says so.
6. **Approve and log.** Save to `approved/`, add a row to `log.md`, then export the transparent cutout to `stickers/<code>.png` (export steps in `style.md`). Chat-based tools often hide the seed; log the chat link and the exact reference files instead.
7. **Only approved images become references.** This stops the design drifting a little with every generation.
8. **Design changes bump the version.** Changing the design on purpose means a new sheet version (v1 → v2), new `ref/` images, and a line in the sheet's changelog saying what changed. Old approved images stay as they are.

## Starting a new character

1. Copy `characters/_template/` to `characters/<name>/`.
2. Fill in `sheet.md` (M decides the design).
3. Make the turnaround first: front, ¾, side and back on a flat neutral background. Iterate until M approves it. This is `ref/turnaround.png` and defines v1.
4. Make 4–6 expressions (`ref/expressions.png`) and a few key poses (`ref/poses.png`) from the turnaround, using the rules above.
5. Lock the hex codes by sampling them from the approved turnaround, then fill in the palette table.

## Handoff for an AI picking this up

Read `style.md`, then the character's `sheet.md`, `log.md` and the `ref/` images, in that order.
Ask M before changing anything in a sheet. New user-visible sticker names and flavor text still need M's approval like any other UI string.
