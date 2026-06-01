# Status Effect Engine — Foundation (Burn / Poison / Freeze) — Isekai Dragons

**Goal:** build a general status-effect engine inside combat that supports **burn, poison, and freeze**, ticking per round, applied to either combatant, surfaced into the round log so the replay shows them. Then wire ONE consumer: the **existing rage breath** optionally applies **burn**. Do NOT author any new skills this pass — this is pure foundation + one proof-of-use.

This is the substrate for the larger skill system (poison daggers, fire strikes, icy spikes, etc. will all apply statuses later). Build it general and clean; it'll have many consumers.

Build in **stages with a typecheck checkpoint between each** — do not write it all at once.

---

## Stage 0 — Audit (no edits)
1. **The combat loop.** In `createBattle` (game.ts): confirm the round loop structure, where per-round damage is applied to each side, and where `tickRageAndCast` is called (the rage system is the model — statuses tick similarly). Report the exact points in the round where a status tick should happen (recommend: start of each combatant's round, before they act).
2. **Combatant state in the loop.** Currently `playerHp`, `enemyHp`, local `rage`/`enemyRage` are tracked as locals in `createBattle`. Statuses need similar per-combatant tracking (a list of active statuses per side). Report how to add this cleanly (local arrays, like rage is local).
3. **The round log + replay.** Confirm `rounds: string[]` log and how `BattleScreen` replays it (and the `rageLog` structured data added for rage bars). Statuses need log lines ("Burn deals 8!", "Frozen — skips turn") AND likely structured data if the UI should show status icons. Report whether to mirror the `rageLog` pattern for a `statusLog`.
4. **Freeze interaction with the turn structure.** Freeze = skip/slow a turn. Confirm how a combatant's action is structured so "skip this combatant's attack this round" can be implemented cleanly. Report.
5. **Rage breath = first consumer.** Find where `tickRageAndCast` returns its breath result and where the breath damage is applied. That's where "Fire breath also applies burn" hooks in. Report.

Report the full plan before editing.

## Stage 1 — The status engine (no consumers yet)
Define a status model and the per-round tick:
- **Status types:** `burn` (damage over time), `poison` (DoT, **stacks** — multiple applications add up), `freeze` (skip/slow the afflicted's next action).
- **Status instance shape:** e.g. `{ type, magnitude, roundsRemaining, stacks? }`. Burn/poison carry a per-tick damage (recommend scaling off the *applier's* ATK, like rage breath does — pass it in at apply time so the status carries a flat per-tick number). Freeze carries duration.
- **Per-combatant tracking:** local arrays in `createBattle` (`playerStatuses`, `enemyStatuses`), like rage is local. Per-fight only, no persistence.
- **Tick logic (run each round, at the point identified in audit):**
  - Burn: deal its damage to the afflicted, decrement rounds, expire at 0.
  - Poison: deal damage scaled by stacks, decrement, expire.
  - Freeze: if active, the afflicted skips/slows their action this round; decrement.
  - Each tick that does something pushes a log line.
- **An `applyStatus(statuses, newStatus)` helper:** adds a status to a combatant's list (poison stacks; burn/freeze refresh or stack per design — recommend burn refreshes duration, poison stacks, freeze refreshes).
- Surface statuses into the round log (and a `statusLog` structured array mirroring `rageLog` if the UI will show them — build the data even if the icons come later).
- **Checkpoint:** typecheck. Report: with no consumer yet, confirm the engine compiles and the tick is wired but inert (nothing applies statuses yet). STOP and report.

## Stage 2 — Wire rage breath to apply burn
- When the dragon's rage breath fires (in/after `tickRageAndCast`), in addition to its current bonus damage, **apply a `burn` status to the enemy** (a few rounds of ATK-scaled DoT). This proves the engine against a real, existing mechanic.
- Burn damage ticks each subsequent round via the Stage 1 tick, logged so the replay shows it.
- Keep the breath's existing direct damage too — burn is *additional*.
- (Enemy rage breath could apply burn to the player symmetrically — do it if clean, else note for later.)
- **Checkpoint:** typecheck. Report burn's effect on a boss fight: rage breath fires ~7×, each applying burn — what's the added DoT over the fight? Confirm it's meaningful but not boss-trivializing. STOP and report.

## Verify
- Burn/poison/freeze exist as a working status engine, ticking per round, logged.
- Rage breath applies burn to the enemy; burn DoT shows in the round log and damages over subsequent rounds.
- Poison (stacks) and freeze (skip turn) are implemented in the engine even though no skill uses them yet — confirm they're functional via the structure (they'll get consumers in later skill passes).
- Per-fight only (statuses reset each `createBattle`, like rage).
- Boss still winnable with burn added.
- `npm run typecheck` clean at each checkpoint.

## Flag (don't build)
- **No new skills this pass** — poison daggers, fire strikes, icy spikes etc. are LATER passes that will apply these statuses via a proc engine (not yet built).
- **Status UI icons** — surfacing statuses visually on the combatants (like the rage bars) is a follow-up; this pass builds the data/log, not necessarily the icons. Note where icons would read from (the `statusLog`).
- **Proc engine** (every-N-rounds, on-hit, hit-counters) is the NEXT foundation pass after this — statuses first, procs second, then skills that combine them.
