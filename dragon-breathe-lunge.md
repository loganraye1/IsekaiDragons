# Dragon Breathe-Lunge Animation — Commit to the Breath — Isekai Dragons

**Issue:** when the dragon fires its rage breath, the breath art now looks good, but the DRAGON sprite stays static/limp — it doesn't physically react, so the breath looks disconnected from the creature. **Fix: add a lunge/lean toward the enemy on the breath moment** so the dragon visibly commits to breathing (rears/leans into it), making the breath read as the dragon's action.

The dragon already faces the right way (toward the enemy) — this is about MOTION, not orientation.

**Reuse-first:** the codebase already has a `dragonLunge` animation used for regular attacks. Audit it first; reuse it tied to the breath moment if it fits, or build a dedicated breathe-lunge if a breath wants different body language than an attack jab.

---

## Stage 0 — Audit (no edits, report)
1. **Find the existing `dragonLunge`** in `BattleScreen.tsx`: how it's defined (Animated.Value, the translateX/scale it drives), what triggers it (`dragonAttackActive`?), its timing, and how `dragonSideMotion` applies it to the dragon side. Report the lunge's motion (e.g. "translateX +N toward enemy over Xms then back").
2. **Find the breath trigger:** `dragonBreathPulse` fires on `currentRageState.dragonBreath`. Report exactly when in the turn the breath fires relative to the lunge — does a breath turn ALSO trigger the attack lunge, or is a breath a separate moment with no body motion currently?
3. **Assess reuse vs new:**
   - Can the existing `dragonLunge` be triggered on the breath moment (when `dragonBreathPulse` fires), giving the dragon the same lean-toward-enemy it uses for attacks?
   - Or does a breath want DIFFERENT motion than an attack jab — e.g. a rear-back-then-thrust (pull back slightly as it "inhales," then lunge forward as the breath erupts), which reads more like breathing than a melee lunge?
   - Recommend: reuse the existing lunge (simplest, consistent) OR a dedicated breathe-lunge (better character, more work). Report the tradeoff.
4. Report the plan before editing.

## Stage 1 — Add the breathe-lunge
Based on the audit's recommendation:

**Option A — reuse existing lunge (if it fits):**
- Trigger `dragonLunge` (or fold into `dragonSideMotion`) on the breath moment so the dragon leans toward the enemy as `dragonBreathPulse` fires. Sync the lunge timing to the breath's ~700ms erupt-stretch (lunge forward as the breath erupts/extends, settle back as it fades).

**Option B — dedicated breathe-lunge (if a breath wants distinct motion):**
- Add a breathe-lunge driven by (or synced to) `dragonBreathPulse`: a slight rear-back at the very start (~first 10–15% — the "inhale"), then a forward lean/thrust toward the enemy as the breath erupts and stretches (the commitment), then settle back as the breath fades. Use translateX (toward enemy) and optionally a slight scale or rotate for weight. Keep it subtle — a lean, not a leap.
- Apply it to the dragon side's existing motion transform (compose with `dragonSideMotion` so it doesn't fight the existing lunge/recoil logic).

**Both:**
- Must compose cleanly with existing dragon-side transforms (attack lunge, recoil-on-hit) — don't double-apply or conflict. If a breath turn currently also counts as an attack, make sure we don't stack two lunges; the breath-lunge should be the motion for breath turns.
- `reducedMotion`: skip the breathe-lunge (no motion), exactly as breath art is already gated.
- Enemy breath: optionally mirror the same lean for the enemy when IT breathes (enemy leans toward the dragon). Apply if cheap and symmetric; report if it complicates.

## Verify
- When the dragon fires its breath, it visibly leans/lunges toward the enemy in sync with the breath erupting — the breath reads as the dragon's committed action, not fire appearing next to a static sprite.
- The motion settles back after the breath; no permanent position shift.
- Composes cleanly with existing attack-lunge and hit-recoil (no conflict, no double-lunge, no drift).
- reducedMotion: dragon stays still (no breathe-lunge), breath art also already skipped.
- Enemy breathe-lean works if included.
- `npm run typecheck` clean.

## Note
Reuse the existing lunge if it already reads well on the breath — cheapest path, consistent feel. Only build the dedicated rear-back-then-thrust if a breath genuinely wants different body language than an attack. Tune the lunge distance/timing from feel once on screen — subtle commitment beats a big leap. This is the last piece that makes the breath feel like the DRAGON'S action; after this, fire breath is fully done and the other 4 elements just need art.
