# Add Curse Status — Damage Modifier (Amplify/Weaken) — Isekai Dragons

**Goal:** add a fourth status, **curse**, to the existing status engine (burn/poison/freeze). Curse is a **damage modifier**, not a damage-over-time tick:
- **Positive value = amplify:** the cursed target **takes more damage** from all sources (offensive curse — curse the enemy so your hits land harder).
- **Negative value = weaken:** the cursed target **deals less damage** with its attacks (defensive curse — curse the enemy so their hits hurt less).

One `curse` status type with a signed magnitude (a percent). The applying skill chooses the sign/amount. No direct damage — curse only modifies the math of OTHER damage while active.

This differs structurally from burn/poison (which tick damage in `tickStatuses`) and freeze (which gates actions). Curse is **read at the damage-calculation points**, not ticked. It still lives in the status arrays and expires per round like the others.

---

## Audit first, then report (no edits)
1. **The status engine.** Re-read `StatusType`, `StatusEffect`, `applyStatus`, `tickStatuses` in game.ts/types.ts, and how `playerStatuses`/`enemyStatuses` are tracked in `createBattle`. Confirm the shape.
2. **The damage calculation points in the round loop.** Find where:
   - the PLAYER's damage to the enemy is computed (the `playerDamage = Math.max(4, Math.round(...))` block)
   - the ENEMY's counter damage to the player is computed
   - any secondary damage (active skill triggers, rage breath) — decide whether curse applies to those too (recommend: curse on "damage taken" applies to ALL damage the cursed target receives; curse on "damage dealt" applies to the cursed target's main attack). Report the exact spots.
3. **`StatusEffect` field reuse.** Curse needs a signed percent magnitude. The struct has `damage` (used by burn/poison as per-tick HP). Report whether to reuse a generic `magnitude`/`value` field or add a `value` field for curse's percent (recommend a clear field name; don't overload `damage` since curse deals none).
4. Report the plan before editing.

## Build
- **Types:** add `"curse"` to `StatusType`. Add a signed percent field to `StatusEffect` for curse's modifier (e.g. `value?: number` — positive amplifies damage taken, negative reduces damage dealt). Keep `damage` for burn/poison.
- **`applyStatus`:** curse refreshes duration on re-application (like burn). If two curses of differing sign hit the same target, latest wins or they sum — recommend **sum the values** (so stacking amplify gets stronger), report your choice.
- **`tickStatuses`:** curse does NOT deal damage and does NOT gate actions — it just decrements/expires like the others. It may push a log line on expiry ("Curse fades"). It does NOT tick HP.
- **Damage calculation hooks (the real work):**
  - **Amplify (positive value):** when computing damage DEALT TO a cursed target, multiply by `(1 + curseValue/100)`. E.g. a target with curse value +25 takes 25% more from every hit while cursed.
  - **Weaken (negative value):** when computing damage DEALT BY a cursed target, multiply by `(1 + curseValue/100)` where value is negative. E.g. a target with curse value -20 deals 20% less with its attacks.
  - Add a small helper, e.g. `getCurseDamageTakenMult(statuses)` and `getCurseDamageDealtMult(statuses)`, that scans a combatant's statuses for curse and returns the multiplier (1 if none). Apply at the damage-calc points.
- **statusLog:** curse already flows into statusLog via the existing snapshot (it's in the status array) — confirm the snapshot includes curse so the UI icon shows it. The status-icon UI should get a curse badge (purple/dark glyph); if the icon UI is already built, ensure curse renders; if not, note it for that pass.
- **No consumer yet (or one if trivial):** like poison/freeze, curse can ship with NO skill applying it yet (it's foundation for future curse skills). Do NOT invent a skill. If there's an obvious existing hook (e.g. a Dark-element rage breath applying a small amplify curse), it's OPTIONAL — only if clean and clearly flagged. Default: build curse inert, ready for future skills.

## Verify
- `curse` is a valid status; a cursed target with +value takes more damage, with -value deals less.
- Curse expires per round like other statuses; deals no direct damage.
- The damage multipliers apply at the correct calc points (taken vs dealt).
- Curse appears in statusLog (and gets an icon if the status-icon UI exists).
- Poison/freeze/burn unaffected by the change.
- `npm run typecheck` clean.

## Note
Curse is the first MODIFIER status (vs damage/action statuses). Building it now extends the engine to cover the third category, so future skills can amplify or weaken via curse. No skill applies it yet unless an obvious clean hook exists — foundation first.
