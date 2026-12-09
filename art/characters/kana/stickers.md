# Kana: achievement sticker plan

The source of truth for what each sticker shows. One block per sticker: paste **Outfit** into `{OUTFIT}` and **Pose** into `{SCENE}` of the master prompt in `sheet.md`, then add the sticker suffix from `art/style.md`.

Outfits climb with rarity: everyday casual at Common, smart or themed at Uncommon, cultural and costume looks at Rare, formal and glamorous at SSR, and a one-off couture look at Legendary. All of it stays playful and safe for work. Every outfit keeps her 仮 hairpin, and most carry a touch of indigo or hanko red.

## File names

```
<sticker id>_d<design>_t<take>.png      e.g.  gen-perfect_d1_t03.png
```

- **Sticker id:** the heading of the block below (same id the app uses). Gacha stickers use `gacha-01` … `gacha-30`.
- **Design (`d1`, `d2`…):** which version of the block's outfit and pose. It changes only when the description changes.
- **Take (`t01`, `t02`…):** each generation or edit of that design, numbered in the order you make them. Two digits so they sort.

Takes you don't keep stay outside the repo. The approved take keeps its name in `approved/` and in `log.md`, and its cutout is exported as `stickers/<sticker id>.png` (no suffix, since that's the file the app loads).

## Changing a design

1. Edit the block's **Outfit** and/or **Pose**.
2. Bump the design number in its heading (`· d1` → `· d2`) and add a line under **Changes** saying what changed.
3. New takes use the new number (`…_d2_t01.png`). Old approved files keep their old name, so the log still matches.

Either edit this file on GitHub (pencil icon) or tell Claude in chat.

Optional **Note** lines hold overrides and tips for that sticker.

**Status** values: `planned` → `in progress` → `approved: <file name>`.

## Common: everyday casual

### gen-first-steps · d1
First steps · Common

- **Outfit:** Default outfit
- **Pose:** Taking a bright, eager step forward with one foot lifted, waving hello with her right hand, big open smile.
- **Status:** planned
- **Changes:** none yet

### gen-streak-3 · d1
3 days · Common

- **Outfit:** Oversized cream hoodie, light-wash jeans, red canvas sneakers
- **Pose:** Leaning toward the viewer holding up three fingers, proud toothy grin.
- **Status:** planned
- **Changes:** none yet

### gen-reviews-100 · d1
100 reviews · Common

- **Outfit:** Chunky indigo knit sweater, soft gray lounge pants, fluffy slippers
- **Pose:** Big stretch with both arms overhead, eyes closed, content smile, up on her toes.
- **Status:** planned
- **Changes:** none yet

### hira-first-row · d1
First row · Common

- **Outfit:** Denim overall dress over a red-and-white striped tee, white sneakers
- **Pose:** Little hop with one knee up and a fist pump, excited.
- **Status:** planned
- **Changes:** none yet

### kata-first-row · d1
First row · Common

- **Outfit:** Indigo track jacket with white stripes, black running shorts over leggings, sneakers
- **Pose:** Mid-jog, turning back to the viewer with a thumbs up and a wink.
- **Status:** planned
- **Changes:** none yet

## Uncommon: smart and themed

### gen-streak-7 · d1
7 days · Uncommon

- **Outfit:** Bright red raincoat, indigo rain boots, holding a clear umbrella
- **Pose:** Leaping over a puddle (no water drawn), umbrella held high, laughing.
- **Status:** planned
- **Changes:** none yet

### gen-perfect · d1
Perfect · Uncommon

- **Outfit:** Indigo gymnastics leotard with a short attached skirt and white trim
- **Pose:** Sticking a perfect landing, both arms raised in a V, chin up, beaming.
- **Status:** planned
- **Changes:** none yet

### hira-10 · d1
10 learned · Uncommon

- **Outfit:** White summer sundress with small red flowers, straw sun hat
- **Pose:** Twirling so the skirt flares, one hand holding the hat on.
- **Status:** planned
- **Changes:** none yet

### kata-10 · d1
10 learned · Uncommon

- **Outfit:** Denim jacket over a graphic tee, black skinny jeans, high-top sneakers
- **Pose:** Playful finger guns at the viewer, weight on one leg, cheeky grin.
- **Status:** planned
- **Changes:** none yet

### kanji-first · d1
First kanji · Uncommon

- **Outfit:** Fitted navy blazer over a cream turtleneck, tailored trousers, loafers
- **Pose:** Confident side stance, adjusting her hairpin with one hand, small smile.
- **Status:** planned
- **Changes:** none yet

## Rare: cultural and costume

### gen-comeback · d1
Comeback · Rare

- **Outfit:** Black leather biker jacket, white tee, dark jeans, ankle boots
- **Pose:** Striding toward the viewer, hair swept back by the wind, determined smirk.
- **Status:** planned
- **Changes:** none yet

### gen-reviews-1000 · d1
1000 reviews · Rare

- **Outfit:** Indigo graduation gown and mortarboard cap
- **Pose:** Mid-jump holding the cap high in one hand, shouting with joy.
- **Status:** planned
- **Changes:** none yet

### hira-25 · d1
25 learned · Rare

- **Outfit:** Indigo yukata with white morning-glory print, red obi, geta sandals, round paper fan
- **Pose:** Festival skip, fan raised beside her face, playful wink.
- **Status:** planned
- **Changes:** none yet

### hira-youon · d1
Youon · Rare

- **Outfit:** Barista outfit: white shirt, sleeves rolled, red apron
- **Pose:** Presenting a latte with heart foam art in both hands, warm smile.
- **Status:** planned
- **Changes:** none yet

### kata-25 · d1
25 learned · Rare

- **Outfit:** Retro pop-idol stage outfit: red and white with puffed sleeves and a flared skirt, white boots
- **Pose:** Dance pose with a handheld microphone, one leg kicked back, singing.
- **Status:** planned
- **Changes:** none yet

### kata-youon · d1
Youon · Rare

- **Outfit:** Rock look: cropped leather jacket, band tee, black leather pants, boots, red electric guitar
- **Pose:** Power stance mid-strum, head tossed back, grinning.
- **Status:** planned
- **Changes:** none yet

### kanji-10 · d1
10 learned · Rare

- **Outfit:** Taishō-era student: arrow-pattern (yagasuri) kimono, maroon hakama, a large ribbon at the back of her hair, lace-up boots
- **Pose:** Polite bow halfway up, peeking at the viewer with a proud smile.
- **Note:** The hair ribbon overrides the "no other hair accessories" default. Log it.
- **Status:** planned
- **Changes:** none yet

### kanji-25 · d1
25 learned · Rare

- **Outfit:** Kyūdō archery outfit: white top, indigo hakama, chest guard, holding a long bow
- **Pose:** Drawing the bow at full draw in profile, focused and calm (no arrow flying).
- **Status:** planned
- **Changes:** none yet

## SSR: formal and glamorous

### gen-streak-30 · d1
30 days · SSR

- **Outfit:** Knee-length sequined indigo cocktail dress, strappy red heels
- **Pose:** Mid-twirl, one heel kicked up behind her, laughing over her shoulder.
- **Status:** planned
- **Changes:** none yet

### hira-all · d1
All hiragana · SSR

- **Outfit:** Formal furisode kimono, cream with red and indigo cranes, gold obi
- **Pose:** Graceful turn with long sleeves flowing, looking back with a gentle smile.
- **Status:** planned
- **Changes:** none yet

### kata-all · d1
All katakana · SSR

- **Outfit:** Red-carpet look: sleek red satin evening gown with an off-shoulder neckline and a side slit, heels
- **Pose:** Over-the-shoulder glance on a confident walk, one hand on her hip.
- **Status:** planned
- **Changes:** none yet

### kanji-travel · d1
Travel kanji · SSR

- **Outfit:** Jet-set chic: camel trench coat, sunglasses pushed up on her head, ankle boots, rolling suitcase
- **Pose:** Striding forward pulling the suitcase, waving, big excited smile.
- **Note:** The sunglasses override the "no glasses" default. Log it.
- **Status:** planned
- **Changes:** none yet

## Legendary: couture

### kanji-all · d1
All kanji · Legendary

- **Outfit:** Couture kimono-inspired gown: deep indigo silk with gold embroidered kanji brush strokes, long flowing sleeves and a sweeping train, red obi sash
- **Pose:** Triumphant pose, one arm raised high, sleeves and train swept up in a dramatic arc.
- **Note:** Keep the gold as embroidery color, not a metallic shine. The app adds the Legendary gold effect.
- **Status:** planned
- **Changes:** none yet

# Collection (gacha) stickers

First batch of 11. The app's slots: `gacha-01`–`16` Common, `17`–`24` Uncommon, `25`–`28` Rare, `29`–`30` SSR. Unused slots stay as placeholders. Gacha has no Legendary tier yet, so `gacha-31` needs a small app change before it can drop. Names are proposals and need M's approval before they go in the app.

## Common: daily life

### gacha-01 · d1
Sleepy (proposed name) · Common

- **Outfit:** Indigo pajama set with a white cloud print, bare feet
- **Pose:** Mid-yawn, one arm stretched up, the other hugging a pillow, eyes half closed.
- **Status:** planned
- **Changes:** none yet

### gacha-02 · d1
Pancakes (proposed name) · Common

- **Outfit:** Red apron over a white tee and light jeans, slippers
- **Pose:** Flipping a pancake in a frying pan, pancake just above the pan and touching it, tongue out in concentration.
- **Status:** planned
- **Changes:** none yet

### gacha-03 · d1
Green thumb (proposed name) · Common

- **Outfit:** Denim overalls over a cream long-sleeve tee, straw sun hat, gardening gloves, rubber boots
- **Pose:** Carrying a potted plant in both arms, mid-step, proud smile.
- **Status:** planned
- **Changes:** none yet

### gacha-04 · d1
Skater (proposed name) · Common

- **Outfit:** Oversized gray hoodie, olive cargo pants, high-top sneakers
- **Pose:** Skateboard tucked under one arm, peace sign with the other hand, relaxed lean.
- **Status:** planned
- **Changes:** none yet

## Uncommon: seasonal and sporty

### gacha-17 · d1
Snow day (proposed name) · Uncommon

- **Outfit:** Red puffer coat, indigo knit beanie (hairpin still visible below it), mittens, snow boots
- **Pose:** Winding up to throw a snowball, one leg lifted, mischievous grin.
- **Note:** The beanie overrides the "no other hair accessories" default. Log it.
- **Status:** planned
- **Changes:** none yet

### gacha-18 · d1
Ace (proposed name) · Uncommon

- **Outfit:** White tennis dress with an indigo trim, white sneakers, wristband
- **Pose:** Mid-serve, racket swung high overhead, up on her toes, ball touching the racket strings.
- **Status:** planned
- **Changes:** none yet

## Rare: costumes

### gacha-25 · d1
Ninja (proposed name) · Rare

- **Outfit:** Playful indigo ninja costume with a red sash, arm wraps, split-toe tabi boots, face uncovered
- **Pose:** Mid-leap with knees tucked, one hand making a ninja hand sign, cheeky smile.
- **Status:** planned
- **Changes:** none yet

### gacha-26 · d1
Witch (proposed name) · Rare

- **Outfit:** Cute witch costume: indigo pointed hat, black dress, red-lined cape, striped stockings, boots
- **Pose:** Riding a broom side-saddle, one hand holding the hat brim, laughing.
- **Note:** The witch hat overrides the "no other hair accessories" default; keep the hairpin visible. Log it.
- **Status:** planned
- **Changes:** none yet

## SSR: showcase

### gacha-29 · d1
Beach day (proposed name) · SSR

- **Outfit:** Retro red-and-white one-piece swimsuit, sheer indigo sarong tied at the hip, sunglasses pushed up on her head, flip-flops
- **Pose:** Hopping on one foot holding an inflatable swim ring above her head, big laugh.
- **Note:** The sunglasses override the "no glasses" default. Log it.
- **Status:** planned
- **Changes:** none yet

### gacha-30 · d1
Magical (proposed name) · SSR

- **Outfit:** Magical-girl outfit: indigo and white with red ribbons, puffed sleeves, layered skirt, white gloves, boots
- **Pose:** Spinning into a pose with a star-tipped wand pointed at the viewer, one leg kicked up, winking.
- **Status:** planned
- **Changes:** none yet

## Legendary: needs an app change

### gacha-31 · d1
Champion (proposed name) · Legendary

- **Outfit:** Indigo and red racing driver suit, unzipped to the waist with the sleeves tied around it, white fitted top underneath, racing boots
- **Pose:** Standing on top of a plain winner's podium, holding a big trophy high overhead with one arm, champagne bottle in the other hand, shouting with joy.
- **Note:** The podium has no numbers or text, and the champagne isn't spraying, so she stays one connected shape. Keep the trophy's gold flat; the app adds the Legendary shine.
- **Status:** planned
- **Changes:** none yet
