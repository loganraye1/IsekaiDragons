# HP Reward Application Fix — Isekai Dragons

**Bug:** HP-related event rewards don't visibly take effect. The likely cause is confusion between **max HP** (the permanent ceiling) and **current HP** (the heal against that ceiling) — a `statBoost.health` is being applied to one but not the other, so the change is invisible (e.g. raises current HP but not the cap, so the next heal erases it; or raises max HP but never tops up current, so the bar doesn't move).

This may also affect other persistent stats, so check the whole `statBoost` application path. Audit-first.

---

## Step 0 — Audit first, then report (no edits yet)

1. **Where rewards apply:** find the handler for `resolveAdventureChoice` (and any shared reward-application function) — where `reward.statBoost`, `gold`, `xp`, `evolution` get applied to the dragon/state.
2. **HP model:** find how the dragon's HP is stored — is there a separate `maxHealth`/`maxHp` and a current `health`/`hp`? Or is `health` the stat that defines max, with current HP tracked elsewhere (e.g. `autoBattle.enemyHp`-style for the player, or a battle-local value)?
3. **What statBoost.health currently does:** trace exactly what happens when a choice grants `statBoost: { health: 12 }`. Does it raise the max stat, the current value, both, or neither? Report the precise line.
4. **Other stats:** confirm the other `statBoost` keys (attack, defense, etc.) DO persist correctly, so we know whether this is HP-specific or a general statBoost bug.

Report findings + planned fix. Wait for go-ahead before editing.

## Fix — make HP rewards do the intended thing

Target behavior:
- A `statBoost.health` reward should raise **max HP permanently**, and also **heal the dragon by the same amount** so the gain is immediately visible on the bar (standard "+Max HP" feel).
- Make sure the raised max persists across battles/the run (not overwritten by a recalc that ignores the boost).
- If the design ever needs a pure heal (current HP only, no max change) or pure damage, keep those as distinct effects — but the event rewards above are intended as max-HP/stat gains, so they should be permanent stat increases.
- Apply the same correctness to negative values (if a future cost reduces `health`, it should lower max HP and clamp current HP to the new max).

Confirm the dragon's effective max HP is recomputed from base stats + accumulated boosts in one place, so boosts can't be silently dropped.

## Verify before done

- Take an event choice granting `statBoost: { health: N }` → max HP increases by N, current HP goes up by N immediately, and the higher max persists into the next fight and after a full heal.
- Other stat boosts (attack/defense/etc.) still apply correctly (no regression).
- The stat-indicator tag for an HP reward matches what actually happens.
- `npm run typecheck` clean.
