# Kana Trainer: handoff notes

Read this first if you're picking up work on this repo, whether you're a person or an AI.
**Update this file in every PR** (at least the changelog and anything below that changed).

## What it is

A personal flashcard PWA for learning hiragana, katakana and a starter set of kanji with spaced repetition.
It has no build step and no dependencies, and works offline. See **Hosting** for how it gets published.

## Hosting

- Source lives in a private repo. The live site is served by GitHub Pages from the public repo `monterto/Kana-Trainer` (branch `main`, root) at https://monterto.github.io/Kana-Trainer/.
- `.github/workflows/deploy-public.yml` runs on every push to `main` (or by hand from the Actions tab). It copies only the app files (`index.html`, manifest, worker, icons, `fonts/`, `stickers/`) into one fresh commit and force-pushes it to the public repo. Notes, workflows and history never go there.
- It needs the secret `PUBLIC_SITE_TOKEN` in the source repo: a fine-grained token with **Contents: Read and write** on `monterto/Kana-Trainer` only. When it expires, deploys skip with a warning until it's replaced.
- Keeping the same URL keeps the same origin, so saved progress (localStorage) and the installed PWA carry over.
- **Add any new top-level app file to the copy step** in the workflow, or the live site won't get it.

## Working rules from the owner (M)

- **UI text stays short.** Avoid wordy, AI-sounding text. Every new or changed user-visible string needs M's approval before it ships, so propose the exact text first.
- **Merge after approval.** Once M approves a change in chat, open the PR, assign `monterto`, and merge it yourself. M doesn't review PRs manually.
- **Propose before building** anything that changes behavior or layout. A short list with the strings flagged works well. Mockups help with layout changes.
- One-handed, quick phone sessions are the main use case. Avoid extra taps.

## Files

| File | What |
|---|---|
| `index.html` | The whole app: CSS in `<style>`, all JS in one IIFE in `<script>` (~3.8k lines) |
| `service-worker.js` | Cache-first offline cache. **Bump `CACHE_NAME` on every deploy** |
| `manifest.webmanifest`, `icon-*.png` | PWA install metadata |
| `fonts/` | M PLUS 1p (OFL) for Japanese glyphs |
| `stickers/` | Sticker art (`<code>.png`, e.g. `A001.png`) and `README.md` listing every code |
| `art/` | Character design workflow: shared style sheet, per-character sheets, references and generation logs. Not loaded by the app |

## Versioning and updates

- `CACHE_NAME = 'kana-trainer-vX.YY'` in `service-worker.js`. Bump the minor number in every PR that changes app files. The current version is **v1.46**.
- The info sheet (ⓘ) shows the running version. The worker returns its `CACHE_NAME` in response to a `{type:'version'}` message.
- The install step uses `cache: 'reload'`, so GitHub Pages' 10-minute HTTP cache can't store stale files.
- `applyPendingUpdate()` reloads to a new version only outside a study session, so an update never kills a session in progress.

## Code map (index.html)

Search for these names. The sections are marked with `/* ---------- X ---------- */` comments.

- **Data:** `SCRIPT_DEFS` defines the scripts and their rows (`rows[].items = [kana, romaji, meaning?]`, `optional` for youon and travel kanji rows). `ALL_KANA_LIST` and `kanaListForScript()` read from it.
- **State:** `freshState()`, `migrateState(raw)` (shared by load and Import), `persistState()`, and localStorage key `kanaTrainerState`.
  - `settings` comes from `DEFAULT_SETTINGS`. Several settings are per script (`newPerDay`, `reviewCap`, `kanaInputMode`).
  - `cards["kana|direction"]` holds `{ kana, romaji, script, rowId, rowIndex, direction, phase, interval, ease, reps, lapses, dueDate, learnProgress, reviewsCount, correctCount, ... }`.
  - `rowOverrides[script][rowId]` is `'unlock'` or `'lock'` (early unlock or relock).
  - Also in state: `newIntroducedToday`, `lastActiveDate`, `totals`, `seenWelcome`, `studyDays`, and `stickers`.
  - **Any new state field needs a default in `freshState()` and a guard in `migrateState()`.**
- **Directions:**
  - `recognition`: the prompt is the romaji, and you answer by drawing (self-graded) or picking from a tap grid (`kanaInputMode`).
  - `production`: the prompt is the kana or kanji, and you type the reading (or the meaning, for kanji).
  - `directionMode` can limit cards to one direction.
- **SRS** (`graded()`):
  - Phases are `new`, `learning`, `review` and `relearning`.
  - A card graduates after `LEARN_STEPS_REQUIRED = 2` correct answers.
  - Cards count as mature at `MATURE_INTERVAL_DAYS = 21`.
  - Leeches (`isLeech`) are cards with 3 or more lapses that haven't recovered with 3 clean reps yet. They feed the "Trouble spots" drill.
- **Row unlocking:**
  - `naturallyUnlockedRowIds()`: the next row opens when every card in every earlier row has reached `review`.
  - `unlockedRowIndexes()` applies the overrides on top of that.
  - Tapping a locked row opens `openRowSheet()`, which offers Preview (`startRowPreview`, a throwaway session that saves nothing, `session.preview`) or Unlock early.
- **Sessions:**
  - The session builders are `buildSession()` (due cards plus new cards, capped by `reviewCap`), `buildFreeStudySession()` and `buildLeechSession()`.
  - `applySessionLimits()` adds retry limits, first-try tracking and the start-of-session snapshots used for rewards.
  - `renderCard()` draws each card. `renderSessionEnd()` draws the end screen.
- **Typed answers:**
  - `checkTypedAnswer()` uses `normalizeRomaji`, `altSpellings` and `acceptedMeanings`. Kana answers are strict. Kanji answers accept macrons, short vowels and meanings.
  - The Answer key's `acceptedForms()` runs candidates through the same check, so it never lists a spelling the check would reject.
  - After an answer, typed cards advance on their own (1.2 s if right, 3.5 s if wrong) with a countdown bar. "Count as right" regrades the card. The input keeps focus so the phone keyboard stays up.
  - On touch devices, `body.typing` plus `scrollCardToTop()` scroll the card above the keyboard without restyling it.
- **Screens and routes** (`setRoute(r)` / `render()`): `home`, `study`, `end`, `stats`, `reference` (the Answer key), `settings`, `stickers`. The ☰ menu lists Study, Answer key, Stats, Stickers and Settings.
- **Back navigation:**
  - Android's system back is handled in-app. While anything but the plain home screen is showing, one extra history entry is "armed" (`armBack`/`disarmBack`/`maybeDisarm`). The `popstate` handler closes the top sheet or menu, takes a session to its summary, or returns home.
  - At plain home, back leaves the app as normal. Opening a new sheet or menu must call `armBack()`, and closing one at home should call `maybeDisarm()`.
  - The header also has a ← button on Stats, Answer key, Settings and Stickers, for iOS, which has no system back.
- **Reload:** pull-to-refresh is off (`overscroll-behavior-y: none`). `setRoute` saves the route and `rememberSession()` saves the session kind in sessionStorage; `restoreRoute()` at init reopens that screen or restarts the same kind of session. A preview or a finished session goes Home.
- **Home:**
  - One card with three tiles (day streak, due, learned) over the last 7 days as full-width dots (`streakDays()`, `weekDotsHtml()`; consecutive study days are linked), Start, and Free study.
  - Row progress (`rowProgressHtml`) shows the started rows plus the next locked row with "N more to unlock". The rest sit behind "Show all rows".
- **End screen:** "Perfect" or a green score at 90% or above, milestone pills (`milestonesBetween`), the streak, "Unlocked", "Learned", "New sticker" and "+1 credit".

## Stickers (framework, art pending)

- **Sticker ids are codes** that double as art file names: `A001`…`A023` for achievements (in array order), `G001`… for gacha. `migrateState` renames the old ids (`gen-first-steps`, `gacha-01`…) in saved progress and imports.
- **Achievement stickers:** `ACHIEVEMENT_STICKERS`, 23 stickers in the General, Hiragana, Katakana and Kanji sets.
  - Rarity tiers: Common, Uncommon, Rare, SSR, Legendary. Hiragana and Katakana go C / U / R / SSR. Kanji goes U / R / R / Legendary, and Legendary is used only for All kanji.
  - The extra rows from Settings have their own stickers: Youon for Hiragana and Katakana (Rare) and Travel kanji (SSR). "All hiragana", "All katakana" and "All kanji" count base rows only.
  - Rarity looks (CSS `.r-<rarity>`): Common gray, Uncommon green, Rare blue with a glow, SSR holographic foil that follows the pointer or phone tilt (`--tx`/`--ty` on `<html>`; iOS asks for tilt permission on the first sticker tap) with a sweeping sheen, and Legendary metallic gold with a shimmer and sparkles in the unlock moment. Locked stickers keep only the border colour. `prefers-reduced-motion` turns the animations off.
  - Each has `{ id, set, name, rarity, hint, flavor, test(ctx) }`.
  - `awardAchievements()` checks them at the end of each real session (not previews).
- **Collection (gacha):** `GACHA_STICKERS`, 30 stickers (`G001`…`G030`): 16 Common, 8 Uncommon, 4 Rare, 2 SSR.
  - `grantScriptCredit(script)` gives credits on the first graded answer of the day in each script: `SCRIPT_CREDITS` = hiragana 1, katakana 2, kanji 3. They stack, so all three in a day is 6.
  - `grantDailyCredit()` adds 1 more on every 7th streak day. The streak counts any script.
  - `pullSticker()` costs `PULL_COST` (5) credits and picks a tier by weights 60/25/12/3 among tiers with stickers left. It never gives a duplicate.
- **Saved state:** `state.stickers = { earned: {id: timestamp}, credits, sessions, scriptDays: {script: date} }`.
- **Gallery:** ☰ → Stickers (`renderStickers`).
  - Locked stickers show the art as a silhouette with a lock, or a "?" tile when there's no art yet.
  - Tapping a sticker opens `openStickerSheet()`: name, rarity, "How to unlock", and flavor (shown only when filled in).
- **Adding art:** drop `stickers/<code>.png` (a transparent cutout, ~512²) and fill in `name` and `flavor` in the arrays. No other code change is needed.
- **Creator mode:** 7 quick taps on the version line in the info sheet. It shows every sticker and replays the unlock animation.
  - It's stored in the `kanaTrainerCreator` localStorage key, so it's never part of progress or Export.
- The mascot is an original anime-girl character. Her design and the art are still to come.
- **Making art:** follow `art/README.md`. Every image comes from the character's sheet, master prompt and reference images, and gets checked and logged before it lands in `stickers/`.

## Testing

There's no test suite. Changes are checked by driving the page headlessly with puppeteer-core plus Chrome:
- Load `file:///…/index.html`, seed `localStorage.kanaTrainerState`, reload, and click through.
- Use a 375×667 mobile viewport for phone layouts. A fake 300 px "keyboard" overlay helps check typing screens.
- The service worker needs http, so use `python3 -m http.server`.
- Check for page errors after every flow.

## Open items and deferred ideas

- **"Still being learned" quirk:** a short session where every answer is right can still end with cards not yet graduated, because new cards need two correct answers. M said to leave it for a later pass.
- **Audio:** removed in PR 5. Device TTS said "unknown" without a Japanese voice. Kokoro and Open JTalk ran single kana together. Whole-word kanji readings sounded fine. Single kana would need recorded clips.
- **Sticker art and flavor text:** these will be written from the art once it exists. The gacha sticker names are blank until then and show as `#N`.
- **Home ideas not picked yet:** a "Needs work" strip, a "Coming up" 7-day review forecast, and per-script progress.
- **Real-device checks:** the keyboard behavior (auto-advance keeping the keyboard up, scroll above the keyboard) was only tested in a phone-sized browser. It needs confirming on iOS.
- The multiple-choice (tap grid) cards still wait for Continue. Typed cards auto-advance. M may want the same for tap cards.

## Changelog

| PR | Version | Change |
|---|---|---|
| 1 | | Fix scheduling bugs, keep sessions short |
| 2 | | Precache fresh files so updates can't stick |
| 3 | | Study-loop audit fixes: no reload mid-session, End button, lenient kanji typing + override, progress counter, shortcuts, welcome card |
| 4 | | Draw mode: side-by-side reveal, thumb-zone Wrong/Right, trimmed UI text |
| 5 | | Remove draw-mode audio |
| 6 | | Info sheet (ⓘ), Settings split into Basic / Progress / Advanced with defaults |
| 7 | | Locked rows: Preview or Unlock early, relock; extra-rows info |
| 8 | | Answer key lists every accepted spelling |
| 9 | 1.29 | Answer key: kana chart, search, progress edges, Practice row |
| 10 | 1.30 | Typing cards fit above the keyboard (compact; replaced by 15) |
| 11 | 1.31 | Version number in the info sheet |
| 12 | 1.32 | "Answer by" → "Answer format": Drawing / Multiple choice |
| 13 | 1.33 | "Tap grid" setting → "Multiple choice" |
| 14 | 1.34 | Stats: one row per character, script groups, Needs work, sort |
| 15 | 1.35 | Typing cards keep the normal layout; page scrolls above the keyboard |
| 16 | 1.36 | Home: collapse locked rows, unlock hint, per-character counts, compact header and stats |
| 17 | 1.37 | Typed answers auto-advance with a prominent grade |
| 18 | 1.38 | Home: day streak and week dots |
| 19 | 1.39 | End screen: Perfect, milestones, streak, Unlocked, Learned |
| 20 | 1.40 | Sticker framework: achievements, gacha, gallery, creator mode |
| 21 | — | This handoff file (docs only, no cache bump) |
| 22 | 1.41 | Sticker rarity: per-set C/U/R/SSR ladder, kanji U/R/R/Legendary; stickers for the extra rows |
| 23 | 1.42 | Rarity colours and effects: Rare glow, SSR holo foil, Legendary gold shimmer and sparkles |
| 24 | 1.43 | Stickers in the ☰ menu; system back navigates in-app; header back arrow |
| 25 | 1.44 | Per-script daily credits (1/2/3), pull costs 5, rolling 7-day tracker, pull-to-refresh off, reload restores the screen or session |
| 26 | 1.45 | Home: stats and streak in one card, full-width 7-day dots |
| 28 | | Deploy to a public site repo so this source repo can go private |
| 27 | 1.46 | Character design workflow in `art/`; sticker ids become codes (A001…, G001…) with migration |
