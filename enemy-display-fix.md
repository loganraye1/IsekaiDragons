# Enemy Display Fix — Isekai Dragons

After the v3 enemy wiring, two bugs:
1. **Some enemies' sprites don't match their names** (label says one enemy, image is another / a default).
2. **The enemy shown in the adventure node preview differs from the one fought in combat.**

Both come from the enemy being resolved in more than one place, plus sprites being matched by name keyword instead of by ID. Reuse existing patterns; keep changes minimal.

---

## Step 0 — Audit first, then report (no edits yet)

1. **Preview source:** find how the adventure node preview decides which enemy to show. Does it read the raw `node.encounterId`, recompute the pool, or call `scaleAdventureNodeForDifficulty`? Report the file/function.
2. **Combat source:** confirm combat path — `createBattle` (game.ts ~3118) does `encounters.find(e => e.id === node.encounterId)` *after* `scaleAdventureNodeForDifficulty` sets `encounterId`. Confirm where/when that runs and what node index it cycles on.
3. **Sprite resolution:** `getAutoBattleEnemyImageKey` (BattleScreen.tsx ~12–36) keyword-matches the enemy **name** to an image key. List which of the 19 current encounter names do NOT map to a dedicated key (those are the mismatches falling back to a default).

Report findings + the planned fix. Wait for go-ahead before editing.

---

## Fix 1 — Resolve the sprite by encounterId, not by name keyword

Every encounter now has its own sprite file `{id}-cutout-fast.png`, so the mapping is 1:1.

- Key `enemyImages` by **encounterId** and resolve the battle sprite as `enemyImages[encounter.id]` (or a direct `encounterId → imageKey` map).
- Replace the keyword logic in `getAutoBattleEnemyImageKey` with this ID lookup. Keep a single safe fallback image for an unknown ID, but it should never be hit for the 19 known IDs.
- Make sure all 19 IDs are covered, including the shadow minions: `shade-wisp`, `creeping-shade`, `hollow-shade`.

This guarantees the on-screen sprite always matches the enemy's name/ID.

## Fix 2 — One resolved enemy per node (preview == combat)

The preview and combat currently resolve the enemy from different places. Make the resolved `encounterId` a single source of truth:

- Compute the final `encounterId` (floor `enemyPool` cycle + the shadow-minion interleave) **once** — at run/route generation, or the first time the node is scaled — and **write it back onto the node** so `node.encounterId` is authoritative.
- Both the adventure preview and `createBattle` then read the same `node.encounterId`.
- Remove or stop reading the stale hardcoded `encounterId` strings on `adventureNodes` (those were the old preview source). The pool logic supersedes them.
- Ensure the node index used for the cycle is identical in both paths — using the persisted value avoids any recomputation drift between render and combat.

---

## Verify before done

- For several nodes across floors 2–9: the enemy **name AND sprite** in the adventure preview is identical to what appears in combat.
- Every enemy's sprite matches its name — spot-check one per floor plus all 3 shadow minions; no default/fallback images.
- Shadow minions show their own sprite and dark element in both preview and combat.
- ch10 boss still correct; ch1 still gentle/light-only.
- `npm run typecheck` clean.
