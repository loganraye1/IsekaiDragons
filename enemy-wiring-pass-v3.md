# Enemy Wiring Pass v3 — Isekai Dragons

**Supersedes the earlier `enemy-wiring-pass.md`.** Run this only after all 14 new sprites are generated, cut out, and placed in `assets/optimized/battle/`.

This wires the full v3 roster (19 encounters — 15 floor regulars + 3 shadow minions + 1 boss), **removes the 7 retired enemies**, sets 3-regulars-per-floor pools, adds a shared shadow-minion pool sprinkled across all floors, fixes the Demon Lord, and rethemes chapter titles. Reuse existing patterns — **do not hand-author nodes per chapter.**

---

## Step 0 — Audit first, then report (no edits yet)

Find and report:
1. Where enemy **encounters** are defined (content.ts) — file + shape of one definition.
2. Where **sprites** are registered / mapped to encounters.
3. The **difficulty / floor** definitions and `scaleAdventureNodeForDifficulty`.
4. The **current Demon Lord** definition (mis-wired as fire `ruin-knight`).
5. Where **chapter titles** are set.
6. Grep for every reference to the 7 retired IDs (below) so none are left dangling.

Report the plan + exact files to touch. Wait for go-ahead before editing.

---

## Final roster — 19 encounters

| Floor | Encounters (IDs) | Boss |
|---|---|---|
| Light | gleam-moth*, dawn-sentinel, sunmane-lion | — |
| Water | tidecaller-serpent, deepmaw-angler, coral-golem | — |
| Earth | crag-tortoise, quartz-stag, granite-brute | — |
| Fire | cinder-hound*, ashwing-phoenix, magma-colossus | — |
| Dark | void-wretch*, gloom-hound*, wraith-knight | shadow-demon-lord* |
| **Shadow (shared, all floors)** | shade-wisp, creeping-shade, hollow-shade | — |

`*` = kept sprite (already on disk). All others are new. Sprite files follow `{id}-cutout-fast.png`.
The 3 shadow minions are **dark element** and recur across every floor (see §4/§5). **Confirm all 19 filenames on disk before running; adjust if any differ.**

---

## 1. Remove the 7 retired enemies

Delete the encounter definitions **and** sprite registrations for: `slime`, `sky-manta`, `boar`, `ruin-knight`, `willow-wisp`, `sun-lancer`, `rift-chimera`.

- Do **not** delete the image files — leave them on disk (manual cleanup later).
- After removal, confirm no remaining code references those IDs (the Demon Lord's old `ruin-knight` link is repointed in step 5).

## 2. Add the 14 new encounter definitions

Mirror the existing definition shape. Scale stats to floor tier (Light early/gentle → Dark endgame). The two heavies (magma-colossus, coral-golem) and wraith-knight can carry higher HP/attack as mini-elites within their floors. The 3 shadow minions (shade-wisp, creeping-shade, hollow-shade) are **dark element**, low-tier "trash" stats, and rely on the existing per-chapter difficulty scaling so the same minion gets tougher the deeper it appears.

## 3. Register the 14 new sprites

Same mechanism the kept five use. No new loader.

## 4. Pools

On each floor's difficulty definition:
- `enemyPool: string[]` = the floor's 3 regular IDs (table above)
- `bossEncounterId: string` — Dark = `"shadow-demon-lord"`; other floors keep whatever boss handling they already have.

Add **one shared** shadow pool (not per-floor), e.g. a module constant:
- `shadowPool = ["shade-wisp", "creeping-shade", "hollow-shade"]`
- `SHADOW_EVERY = 4` (tunable — every 4th combat node becomes a shadow minion; raise to thin them out, lower to make them more frequent)

## 5. `scaleAdventureNodeForDifficulty`

- `kind === "boss"` nodes → use `bossEncounterId` (shadow rule never applies to bosses).
- **Shadow interleave:** on non-boss combat nodes, when `nodeIndex % SHADOW_EVERY === 0` **and the chapter is not ch1**, set `encounterId` from `shadowPool` (cycle by node index) and `element = "dark"`.
- Otherwise → `encounterId` cycles the floor's `enemyPool` by node index; `element` = floor element.
- **ch1 stays gentle** (tutorial, light only) — no shadow interleave, no ramp. First shadow minion appears on floor 2.

## 6. Demon Lord fix

Repoint the finale from `ruin-knight` / fire to `shadow-demon-lord` / dark, boss stats. Remove the old fire-knight hardcode so ch10 fights the real dark boss.

## 7. Chapter title retheme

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

ch1 keeps its stone→meadow reveal; ch10 is the Shadow of the First Demon Lord finale.

---

## Verify before done

- `npm run typecheck` clean.
- No dangling references to any of the 7 removed IDs.
- Each floor fights its own element and cycles through its 3 regulars across nodes.
- Shadow minions appear roughly every 4th node from floor 2 onward, always dark element, never on ch1, never replacing a boss.
- ch10 = Shadow of the First Demon Lord, dark, on the Dark-floor backdrop.
- ch1 still throws gentle light enemies only (tutorial intact, no shadows).
