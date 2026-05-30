# Enemy Wiring Pass — Isekai Dragons

All five new enemy sprites are cut out and placed. This pass wires them into battle, fills the empty Dark floor, fixes the mis-wired Demon Lord, and rethemes chapter titles to the descent order. Reuse existing patterns — **do not hand-author nodes per chapter.**

---

## Step 0 — Audit first, then report (no edits yet)

Before changing anything, find and report:

1. Where enemy **encounters** are defined (the existing entries, e.g. Ruin Knight / Willow Wisp) — file + shape of one definition.
2. Where **sprites** are registered / mapped to encounters (how `ruin-knight-cutout-fast.png` gets referenced).
3. The **difficulty / floor** definitions and the `scaleAdventureNodeForDifficulty` function.
4. The **current Demon Lord** definition (it's mis-wired as a fire knight).
5. Where **chapter titles** are set.

Report the plan and the exact files you'll touch. Wait for go-ahead before editing.

---

## Assets (already in `assets/optimized/battle/`)

| Encounter | Sprite file | Floor / role |
|---|---|---|
| gleam-moth | gleam-moth-cutout-fast.png | Light — variety |
| cinder-hound | cinder-hound-cutout-fast.png | Fire — variety |
| void-wretch | void-wretch-cutout-fast.png | Dark — regular |
| gloom-hound | gloom-hound-cutout-fast.png | Dark — regular |
| shadow-demon-lord | shadow-demon-lord-cutout-fast.png | Dark — boss (ch10) |

> ⚠️ Confirm these filenames against what's actually on disk and adjust if they differ.

---

## 1. Encounter definitions

Add five encounters mirroring the existing definitions' exact shape. Scale stats to each one's floor tier (Light is early/gentle, Dark is endgame). Mark `shadow-demon-lord` as a boss-type encounter.

## 2. Sprite registration

Register each new sprite the same way `ruin-knight-cutout-fast.png` is registered. No new loading mechanism — match the existing one.

## 3. Per-floor pools (data-model addition)

Add two fields to each floor's difficulty definition, same pattern as the existing scene override:

- `enemyPool: string[]` — encounterIds for that floor's element
- `bossEncounterId: string`

Pools:

- **Light:** existing light enemy + `gleam-moth`
- **Fire:** existing fire enemy + `cinder-hound`
- **Dark:** `void-wretch`, `gloom-hound`; `bossEncounterId: "shadow-demon-lord"`
- **Water / Earth:** leave their existing stocked pools unchanged

## 4. `scaleAdventureNodeForDifficulty`

Mirror how it already overrides scene/title:

- Normal nodes → set `encounterId` by cycling the floor's `enemyPool` by node index, and set `element` to the floor's element.
- `kind === "boss"` nodes → use `bossEncounterId`.
- **ch1 stays gentle** (weak light enemies) as the tutorial — don't ramp it.

## 5. Demon Lord fix

Repoint the finale boss from the fire-knight wiring to `shadow-demon-lord`: dark element, new sprite, boss stats. Remove the old fire-knight hardcode so ch10 fights the real dark boss.

## 6. Chapter title retheme

Retheme chapter titles to the floor descent order (Light → Water → Earth → Fire → Dark, two chapters per floor):

| Ch | Floor | Title |
|----|-------|-------|
| 1 | Light | Warden's Gate |
| 2 | Light | Sunbeam Spires |
| 3 | Water | Tideglass Hollow |
| 4 | Water | Drowned Galleries |
| 5 | Earth | Stoneback |
| 6 | Earth | Crystal Crag |
| 7 | Fire | Ember Depths |
| 8 | Fire | Ashfall Forge |
| 9 | Dark | Shadow Vale |
| 10 | Dark | The Moonless Throne |

Set titles exactly as written. ch1 keeps its stone→meadow reveal; ch10 is the Shadow of the First Demon Lord finale.

---

## Verify before done

- `npm run typecheck` clean.
- Each floor now fights its own element (spot-check one node per floor).
- ch10 = Shadow of the First Demon Lord, dark element, on the Dark-floor backdrop.
- ch1 still throws gentle light enemies (tutorial intact).
