# Ch1 Enemy DAMAGE Tuning — Measure Then Cut (Keep HP Beef) — Isekai Dragons

**Context:** we beefed ch1 enemy HP (good — fights last longer) and raised `difficultyMultiplier` 0.78→1.0. But that multiplier ALSO scaled enemy ATTACK up ~1.28×, and now a single trash enemy nearly kills the player (~95% HP). **Target: a regular ch1 trash enemy should cost ~10–25% of the player's HP over a fight.** Keep the HP beef; reduce enemy DAMAGE only.

The previous audit measured player-damage-vs-enemy-HP. It did NOT measure enemy-damage-vs-player-HP — the axis that's now broken. **Measure that first, then cut to the target.** Do this in two parts in ONE pass: (A) audit/report enemy damage, (B) apply the reduction.

**Keep intact:** enemy HP values we just set (gleam-moth 95, dawn-sentinel 115, sunmane-lion 160, aurora-warden 420), player stats/damage, proc/status values.

---

## Part A — Audit enemy damage vs player HP (report before editing)
1. **Player effective HP, ch1 start.** For representative ch1 dragons (e.g. fire-raider ~95 HP, earth-raider ~109 HP per the prior audit), confirm starting HP.
2. **Enemy damage per round, current (post-beef).** For ch1 trash (gleam-moth, dawn-sentinel, sunmane-lion) at difficultyMultiplier 1.0, compute damage dealt to the player per round, including:
   - the enemy attack formula (enemy attack × ... − player defense × player mitigation/block), with current scaled attack values
   - **enemy rage breath** (scales off enemy attack — note how often it fires and its per-hit damage; this is likely a big chunk)
   - enemy crit if any
   - any enemy proc (only on elite/boss per the gating, so trash shouldn't proc — confirm)
3. **The gap.** Over a typical trash fight (now ~3–5 rounds since HP went up), what % of player HP does the enemy remove currently? Report the figure (the player says ~95%; confirm/quantify). Then: to hit the **10–25% target**, enemy damage needs to drop by roughly what factor?
4. **Which sub-source dominates** — is it the enemy's basic attack, or the rage breath? (If the breath is most of it, that's the lever.) Report the breakdown.

## Part B — Apply the reduction to hit ~10–25% HP cost
Based on the measured gap, reduce enemy DAMAGE (not HP). Choose the cleanest lever(s) and report which you used:
- **Option 1 — separate enemy attack from the HP beef:** lower the base `attack` on the ch1 encounters so that even at difficultyMultiplier 1.0, enemy damage lands in target. (Surgical; keeps HP where it is.)
- **Option 2 — a global enemy-damage scalar:** if there's an enemy-damage multiplier in the combat formula (analogous to `quickBattleDamageMultiplier` but for the enemy side), introduce/lower it for ch1. Report if such a knob exists or should be added.
- **Option 3 — reduce enemy rage breath in ch1:** if the breath is the dominant source, lower enemy `rageBreathMult` / `rageGainMultiplier` for ch1 enemies (the boss already has reduced values — 0.6/0.55 — as precedent) so enemies breathe less / weaker.
- **Likely best:** a combination — trim base enemy attack on the trash encounters AND ensure enemy breath isn't oversized. Target: trash fight removes ~10–25% of player HP across the fight; elite/boss may remove more (they SHOULD threaten — keep them meaningful but not lethal-in-one-fight).

Apply so that:
- Trash (gleam-moth, dawn-sentinel, sunmane-lion): ~10–25% of player HP per fight.
- Elite (sunmane step-15): more threatening, maybe ~25–40%.
- Boss (aurora-warden): a real threat over its long fight, but survivable with the player's kit — report its expected HP cost.

## Verify
- Recompute: trash enemy now removes ~10–25% of player HP over a fight (down from ~95%).
- Enemy HP unchanged (fights still last the beefed duration).
- Player stats/damage/procs unchanged.
- Elite/boss still threatening but not one-fight-lethal.
- `npm run typecheck` clean.
- Report old→new for every value changed (attack values, any breath mults, any new scalar) for the re-tuning log.

## Note
This decouples enemy DURABILITY (HP — kept high) from enemy LETHALITY (damage — cut to target). The difficultyMultiplier raised both together, which was too blunt. After this: PLAY ch1 — a trash fight should feel winnable with minor HP loss, elite/boss should feel earned. If still off, the dials are enemy attack + breath mults; tune from feel.
