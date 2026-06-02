# Ch1 Back-Half Overhaul — Rotation Fix + Steeper Curve + Real Threat — Isekai Dragons

**Context:** the scaling audit found THREE coupled problems making the ch1 back half trivial:
1. **Rotation bug:** fight enemies are picked via `(step−1) % 3` against `["gleam-moth","dawn-sentinel","sunmane-lion"]`, but fight steps only land on index 2 (and once 0) — so **dawn-sentinel NEVER spawns** and 9/10 fights are the same sunmane-lion.
2. **Flat curve:** enemies scale only ~1.33× across the chapter while the player grows ~2.26× DPS / ~2.5× EHP — the back half can't keep up.
3. **Toothless attack:** pool enemy base attacks are so low (5–6) that even scaled up they barely pierce end-state defense (~18), so back-half fights are HP-sponge slogs, not threats.

**Goal: fix all three so the back half has VARIETY, ESCALATION, and real THREAT — while keeping the early game (steps 1–12) exactly where it is (it feels good).** Player rewards/power stay untouched; we match difficulty to player growth and make late enemies actually dangerous.

**Two phases: (A) propose the combined layout (rotation + curve + attack), STOP for approval; (B) apply after approved.** The prior audit already measured player growth (2.26× DPS, ~2.5× EHP, defense ~18 end-state) and the current curve — build on those numbers.

---

## Part A — Propose (report, then STOP)

### 1. Rotation fix — make enemy variety actually happen
- The `(step−1) % 3` rotation never hits index 1. Propose a fix so all three pool enemies appear, AND so tougher enemies weight toward the back half. Options to weigh + recommend:
  - **Explicit per-node enemy assignment:** give each ch1 fight node an explicit enemy id (instead of modulo rotation), so we control exactly which enemy appears where — early = easy pool, back-half = tougher pool. (Most control; recommended.)
  - OR fix the modulo so all three rotate, AND ensure the pool ordering puts the toughest enemy in the back half.
- **Add a third distinct back-half enemy if the pool is too thin** — sunmane-lion repeated 9× is the core variety problem. Consider whether a new tougher ch1 enemy (or promoting dawn-sentinel into a real threat) is needed so the back half isn't the same creature. Report what enemies exist and propose the back-half roster.

### 2. Steeper difficulty curve (from the prior audit's proposal, refined)
- Keep early nodes (steps 1–12) at current difficulty. Ramp the back half. Prior audit proposed: F5→1.05, F6 elite→1.65, F7→1.65, F8→2.00, F9→2.50, F10→3.00, boss→2.40. Use these as the starting curve (tune in proposal).
- Present the before→after difficulty table.

### 3. Real threat — raise back-half enemy attack to pierce ~18 defense
- The key fix for "threaten, not just last longer." Back-half enemies need enough attack that, scaled by their node difficulty, they meaningfully pierce end-state defense (~18) and deal real damage per hit (target: a back-half enemy hits for ~8–15, not 3–4).
- Lever: raise the **base attack** of the enemy(ies) used in the back half — but ONLY the back-half enemies, so early fights stay gentle. This is why explicit per-node enemy assignment (item 1) helps: use a low-attack enemy early, a high-attack enemy late.
- **Compute and report** the expected per-hit damage on the end-state player (defense ~18, mitigation) for each back-half fight under the proposal, confirming it lands in the "threatening but not lethal" band (e.g. a single back-half fight costs ~15–30% of end-state HP; the boss more).
- Re-check the boss: prior audit proposed base attack 8→10 at difficulty 2.40 → ~6–8/hit, ~78 HP over 9 rounds vs end-state, survivable post-shrine. Keep/tune.

### 4. Guard against breaking the EARLY game
- Because early fights use low scaling, raising back-half enemy attack must NOT make early fights lethal. Confirm: if a back-half enemy with higher base attack ever appears early (it shouldn't, with explicit assignment), or if the early enemies are untouched, the early game stays at its current ~13–27% HP cost. Report the early-fight damage under the proposal to prove it's unchanged.

### 5. Present the full combined before→after
- A table of all ch1 fight nodes: step, which enemy (old rotation result → new assignment), difficulty (old → new), enemy base attack (old → new), expected rounds-to-kill at end-state DPS, expected per-hit damage to end-state player. So the dev sees variety + curve + threat together.
- **STOP and report. Wait for approval.**

## Part B — Apply (only after approval)
- Implement the rotation/assignment fix (explicit enemy ids per node, or corrected rotation + pool).
- Apply the new difficulty values and back-half enemy base-attack increases.
- Keep early game (steps 1–12) unchanged in feel.
- Don't touch player rewards/stats/procs.
- Report old→new for every value changed.
- `npm run typecheck` clean.

## Verify (after Part B)
- All three pool enemies appear in ch1 (dawn-sentinel no longer absent); back half has variety, not one repeated enemy.
- Difficulty ramps steeply in the back half (matches ~2.26× player growth); early game unchanged.
- Back-half enemies THREATEN: per-hit damage pierces end-state defense, a back-half fight costs ~15–30% of end-state HP (not 3–4 chip damage).
- Boss is an ~8–12 round real threat vs an end-state dragon, survivable with the pre-boss shrine.
- Early fights still ~13–27% HP cost (not made lethal by the attack changes).
- `npm run typecheck` clean.

## Note
This fixes the variety bug (rotation), the scaling gap (curve), and the threat gap (attack) together — they're one problem. After applying: PLAY a full ch1 run. The back half should feel like the difficulty is catching up to your stacked power — varied enemies, fights that take real rounds AND can hurt you, a boss that's a genuine fight. This combined audit (player-growth vs enemy variety/curve/threat) is the template for every chapter.
