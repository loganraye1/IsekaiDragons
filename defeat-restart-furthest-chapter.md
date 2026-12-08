# Defeat Restart at Furthest Chapter Reached — Isekai Dragons

**Bug:** on defeat, the player restarts back at **chapter 1**. **Intended:** restart at the **start of the furthest chapter the player has REACHED** (reached, not necessarily cleared). Keep **permanent progression**; reset only **run-specific** state.

This is a progression/state-machine fix, separate from combat/art work. **Audit first** — the fix depends on how defeat currently resets state and whether "furthest chapter reached" is tracked.

---

## Stage 0 — Audit (no edits, report findings)
1. **The defeat → restart flow.** Find where a run defeat is handled (likely in the adventure-run reducer / `startAdventureRun` / the run-fail branch in `game.ts`). Report:
   - What state gets reset on defeat (run step, HP, run stats, eventStatBoosts, runLevel, selected difficulty/chapter, etc.).
   - Specifically WHY the player ends up at chapter 1 — what value determines the chapter/difficulty a new/restarted run begins at, and why it's defaulting to ch1 (e.g. `startAdventureRun` always uses `hatchlingTrail`, or the difficulty id resets to the first one).
2. **Chapter progression tracking.** Report what state tracks chapter progress:
   - `completedAdventureRuns`, `adventureCompletions` (per-difficulty), `currentArea`, the difficulty/chapter ids (`hatchlingTrail`, `drakeExpedition`, ... `ancientRift`) and their order.
   - Is there ANY existing "furthest chapter reached/unlocked" value? Or only "completed" counts? Report whether we can derive furthest-reached from existing state or need to ADD a field (e.g. `furthestChapterReached: AdventureDifficultyId`).
   - How does the player normally ADVANCE chapters (what sets the current chapter when progressing)? So restart-on-defeat can reuse that to set the chapter correctly.
3. **Run-specific vs permanent state inventory.** List which state is RUN-SPECIFIC (should reset on defeat: current run step, run HP, eventStatBoosts, runLevel, run gold/loot earned this run, active run cards/skills, etc.) vs PERMANENT (should persist: gold bank, gems, evolution/stage progress, completedAdventureRuns, unlocked chapters, dragon path/element, upgrades, achievements, etc.). Report the split clearly — the dev confirmed "lose run-specific, keep permanent."
4. Report the plan before editing.

## Stage 1 — Track furthest chapter reached (if not already derivable)
- If no existing state captures "furthest chapter reached," add a field (e.g. `furthestChapterReached: AdventureDifficultyId`, defaulting to `hatchlingTrail`), updated whenever the player ENTERS/reaches a new chapter (not only on completion — "reached" includes the chapter you died in).
- Ensure safe hydration/migration for existing saves (`?? "hatchlingTrail"` default), per the established save-migration pattern.
- Update it at the point the player advances into a chapter.
- **Checkpoint:** typecheck. Report.

## Stage 2 — Make defeat restart at the furthest chapter reached
- In the defeat/restart path, set the restarting run's chapter/difficulty to `furthestChapterReached` (the start of that chapter — step 1 of that difficulty), NOT the first chapter.
- Reset run-specific state per the audit's inventory (run step → start of that chapter, run HP → full for that chapter, clear eventStatBoosts / runLevel / run loot / run cards as appropriate).
- Preserve all permanent progression (gold, gems, stage/evolution, completions, upgrades, path/element, furthestChapterReached itself).
- Confirm the restarted run begins at step 1 of the correct chapter with appropriate starting HP/stats for that chapter.
- **Checkpoint:** typecheck.

## Verify
- Reach chapter N (e.g. get into ch2 or ch3), die → restart at the START of chapter N, not chapter 1.
- "Reached" counts the chapter you died in (furthest reached, even if not cleared).
- Permanent progression intact after defeat (gold, gems, stage, completions, upgrades, dragon identity).
- Run-specific gains from the failed run are gone (no keeping that run's event boosts / run level / run loot).
- Existing saves migrate safely (default furthest = ch1 if absent).
- A fresh player (never past ch1) still restarts at ch1 — no regression.
- `npm run typecheck` clean.

## Note
This makes defeat a fair checkpoint (retry the current chapter) instead of a full wipe to ch1, while keeping death meaningful (you lose the run's accumulated bonuses). Confirm the run-specific vs permanent split from the audit before applying — resetting too much wipes real progress; too little removes the cost of dying.
