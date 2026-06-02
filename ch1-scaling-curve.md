# Ch1 Scaling Curve — Steepen the Back Half to Match Player Growth — Isekai Dragons

**Context:** ch1 start feels good, but player bonuses (event/treasure rewards, stat boosts, evolution, proc/status stacking) **compound across the run** while enemy difficulty scales only gently — so by the back half and boss, the player is far overpowered (beat the boss taking no damage). **Fix: steepen the enemy scaling curve** so late-chapter fights and the boss ramp UP to meet an end-state dragon, while keeping early fights where they are (the start is tuned well). Do NOT nerf player rewards/power — match difficulty to the player's growth slope.

**Two phases: (A) measure player power growth start→end + current enemy scaling, propose a steeper curve, STOP for approval; (B) apply after approved.**

---

## Part A — Audit & propose (report, then STOP)

### Measure player growth across a ch1 run
1. **Start-state dragon** (step 1): attack, HP, key stats for a representative dragon (e.g. fire-raider, from the earlier audit ~attack 23 / HP 95).
2. **End-state dragon** (by step ~27, pre-boss): estimate the SAME stats after a typical run's accumulated bonuses:
   - event/treasure/shop stat boosts collected (percentage + flat) along the ch1 path,
   - evolution rewards (do they raise stats? by how much?),
   - any level-up card gains,
   - the proc/status output at end-state attack.
   Report start vs end: e.g. "attack 23 → ~38, HP 95 → ~140, plus procs scaling with attack." Compute the **player power growth factor** (end DPS / start DPS, and end EHP / start EHP).
3. **Conclusion:** by how much does player effective power grow start→end of ch1? (e.g. "~2.3× DPS, ~1.5× EHP.")

### Measure current enemy scaling
4. **The current curve.** Enemies scale by `node.difficulty × chapterDifficultyMultiplier (now 1.0)`. Report the `difficulty` values across ch1 nodes by step (early ~0.92, late ~1.22, boss 1.28 per earlier audit) — i.e. how steep the enemy ramp currently is start→end (only ~1.3× from first fight to last).
5. **The gap.** Player power grows ~Nx across the run but enemies only grow ~1.3x → the widening gap that makes the back half trivial. Quantify: at the boss, player does ~X% of boss HP per round (the "no damage taken / boss melts" symptom). Report current rounds-to-kill the boss for an END-state dragon (vs the ~10 we targeted for start-state).

### Propose a steeper curve
6. Propose steeper scaling that keeps early fights ~unchanged but ramps the back half hard. Options to weigh and recommend:
   - **Per-node `difficulty` ramp:** raise the late-chapter node difficulty values (steps ~18–30) so back-half enemies scale up sharply — e.g. late fights 1.4–1.8, boss 2.2–2.6 instead of 1.22/1.28 — sized to the measured player growth. Early nodes (steps 1–12) stay where they are.
   - **A curve formula:** if node difficulty is hand-set per node, propose new per-node values (a table). If there's a generated ramp, propose a steeper function (e.g. difficulty scales with step^k).
   - **Boss specifically:** re-tune the boss (HP and/or attack) against the END-state dragon, not start-state — target ~8–12 rounds and a real threat for a juiced dragon (the boss currently was tuned vs start-state, which is why it melts at end).
   - Keep enemy *attack* increases moderate (we just fixed lethality — don't reintroduce the 95%-HP problem); lean on **enemy HP + the player needing more rounds** for the back-half challenge, with attack rising enough that late fights threaten.
7. Present a before→after table of ch1 node difficulty values (and boss stats) so the dev can eyeball the new curve. **STOP and report. Wait for approval.**

## Part B — Apply (only after approval)
- Apply the approved per-node difficulty values (and boss stat changes) to ch1 content/scaling.
- Keep early-game (steps 1–~12) where it is; steepen the back half.
- Don't touch player rewards/stats/procs.
- Report old→new for every value changed.
- `npm run typecheck` clean.

## Verify (after Part B)
- Early ch1 fights ~unchanged (still the good-feeling start).
- Back-half fights (steps ~18–30) noticeably tougher — scale with the end-state dragon.
- Boss is a real ~8–12 round threat for a JUICED end-state dragon (not a no-damage walkover).
- Enemy lethality stays fair (no return to the over-damage problem) — challenge comes from enemies surviving longer + hitting enough to matter, matched to player growth.
- `npm run typecheck` clean.

## Note
This matches the difficulty SLOPE to the player-power SLOPE — the real fix for "power outpaces difficulty over a run." Keep the rewards (they feel good); make the back half earn them. After applying: PLAY a full ch1 run and feel whether the back half and boss now scale with your stacked power. This same start→end-growth audit + curve-steepening is the template for every chapter (each likely has the same flat-curve issue).
