# Combat Balance Pass — Damage Axis — Isekai Dragons

Post-reset, **enemies die almost instantly** — the dragon out-damages them, so fights end before the enemy acts and HP attrition never bites. Enemies were tuned for the old accumulated-level dragon; the new stat model never got reconciled. Tune this **data-first** — don't blind-crank numbers.

**Prime hypothesis — double-dipping damage:** meta now scales damage through *two* channels at once:
1. the **attack stat** (`getStartingStats` adds stage-tier + treasure stat bonus), and
2. the **damage multiplier** (`getBattleDamage` multiplies by `getDragonPower`, which itself scales with stage power tier + `treasurePower = getTreasureTotal * 35`).
So meta raises attack *and* the multiplier — compounding — while enemy HP didn't move.

---

## Audit first, then report (no edits)
Print real numbers for a **low-meta** dragon (hatchling stage, **no** gold upgrades, current treasure count):
1. Dragon at run level 1: `getRunEffectiveStats` (attack, health, defense), `getBattleDamage`, `getDragonPower`.
2. For 3 sample ch1 encounters — a normal (e.g. step 3), the elite (step 15), the boss (step 30): enemy `health`, `attack`, and resulting per-hit damage to the dragon.
3. **Rounds-to-kill both ways:** how many dragon hits to drop each enemy, and how many enemy hits to drop the dragon.
4. Trace `getBattleDamage` and confirm whether meta double-counts (attack stat **and** `getDragonPower` both rising with stage/treasure). Report the exact compounding.

Report the numbers + where the imbalance sits (dragon kills in ~1 round? enemy HP too low? multiplier inflated?). Then propose the fix and wait for go-ahead.

## Tuning targets (proposal — adjust to feel)
- A **normal ch1 fight** should take ~3–5 of the dragon's hits, so the enemy gets to act and chip HP — costing the dragon a meaningful slice (~10–20% on a low-meta dragon).
- **Elite** ~ tougher (survives longer, hits harder).
- **Boss** a real check.
- **Preserve the meta power fantasy:** a *low*-meta dragon should find normal fights non-trivial; a *well-progressed* dragon (stage/treasure/upgrades) should legitimately stomp early floors — that's intended, the challenge scales on deeper floors via per-chapter `difficultyMultiplier`.

## Fix approach (in priority order)
1. **If meta double-dips into damage:** decouple it — pick one channel. Cleanest is usually to stop `getDragonPower` (or the `getBattleDamage` multiplier) from compounding with the same stage/treasure that already raised the attack stat, so meta scales damage once, not twice.
2. **Then** tune enemy `health` (and the per-chapter `difficultyMultiplier` / `scaleAdventureNodeForDifficulty`) so normal fights hit the rounds-to-kill target.
3. Keep enemy *damage* roughly as-is this pass — once fights last longer the enemy will start landing hits; re-evaluate enemy damage/survivability **after** time-to-kill is fixed (likely a second pass).
4. Re-print the rounds-to-kill ratios after tuning to confirm.

## Verify
- Sample ch1 fights now take several rounds; the dragon takes real damage; HP visibly drops across a chapter.
- A low-meta, no-heal ch1 run is genuinely at risk without using shrines.
- A meta-progressed dragon still clears early fights comfortably (power fantasy intact).
- `npm run typecheck` clean.

> Balance is iterative — expect this to take 2–3 rounds of tune-and-playtest. This pass targets **time-to-kill** (the reported problem); enemy damage tuning likely follows once fights last long enough to feel it.
