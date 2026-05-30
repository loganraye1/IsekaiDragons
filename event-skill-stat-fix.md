# Event/Skill Stat Display + Temporary-Stat Application Fix — Isekai Dragons

**Symptom:** a skill (or event) displays a stat change like `-HP`, but the dragon's max HP doesn't actually change. More broadly: event/skill stat deltas are shown but not correctly applied to the run's HP bar.

**Suspected root cause:** `run.maxHp` is a snapshot frozen at run start (`= startStats.health`), but `getRunEffectiveStats(state).health` includes things that change mid-run — per-level gains (`computeLevelGains`), `eventStatBoosts`, and active run cards. The HP bar reads the frozen `run.maxHp`, so any health modifier (positive shrine reward, negative skill tradeoff, or per-level HP) moves the *effective* stat but never the displayed ceiling. This is the reconcile step that `hp-reward-fix.md` originally specified but that got dropped when it folded into `applyMidRunReward`.

---

## Audit first, then report (no edits)

1. **HP model divergence.** Confirm: is `run.maxHp` set once at run start and never recomputed? Compare it against `getRunEffectiveStats(state).health`. Show concretely where they diverge — list every place that mutates run-scoped health:
   - `applyMidRunReward` writing `statBoost.health` to `eventStatBoosts`
   - `applyRunLevelXp` / level-up adding `computeLevelGains` HP
   - card selection (`selectLevelUpCard`?) adding a card with a `health` `statEffect`
   - any active-skill / class-skill health modifier

2. **Where the HP bar / ceiling is read.** Find every site that reads `run.maxHp` (combat start HP clamp in `createBattle`, the HP bar UI in AdventureScreen/BattleScreen, recovery-stop healing math, recap screen). These all currently read the stale snapshot.

3. **How skills/cards represent stat effects.** Find the data shape for the skill that shows `-hp` — is it a run card `statEffects`, an active skill, or a class skill? Confirm whether its health effect reaches `getRunEffectiveStats` at all (is it in `activeCards`/`eventStatBoosts`, or applied somewhere that the effective-stats function doesn't read?).

4. **Display layer.** Find where event choice cards and skill/card cards render their stat deltas (the `-HP` / `+ATK` text). Confirm what value they display vs. what actually gets applied — is the displayed number the source of truth, or decorative text that can drift from the real effect?

5. Report the divergence and the exact change points before editing.

---

## Fix (after report)

**Core fix — reconcile the HP bar to effective health.** Add a single helper, e.g. `reconcileRunHp(state)`, that:
- Computes `newMax = getRunEffectiveStats(state).health`
- Sets `run.maxHp = newMax`
- Adjusts current HP with this rule:
  `run.currentHp = Math.min(newMax, run.currentHp + Math.max(0, newMax - oldMax))`
  - On a **positive** delta (shrine +HP reward): heals by the gain (raises both ceiling and current).
  - On a **negative** delta (skill `-HP` tradeoff): clamps current down to the new lower ceiling, doesn't over-heal.

Call `reconcileRunHp` after every run-scoped health mutation found in the audit:
- in `applyMidRunReward` whenever a `statBoost.health` was applied
- after a card with a `health` effect is added to `activeCards`
- after a run level-up that grants `computeLevelGains` HP

**Design note on per-level HP:** decide whether leveling should *heal* (raise ceiling + current, like a shrine) or only raise the *ceiling* (current stays, extra HP is headroom). Per-level healing is more generous and may undercut the new HP-attrition tension from the combat-balance pass. Recommended: **level-up raises the ceiling only (no heal); explicit +HP event/shrine rewards heal.** If implementing that split, the reconcile rule for the level-up path should clamp/raise the ceiling without the `+Math.max(0, delta)` heal. Report which you implement.

**Display fix — show what's actually applied.** Make the event-choice and skill/card cards display the real delta that `reconcileRunHp` / `getRunEffectiveStats` will apply, so the shown `-HP` matches the actual ceiling drop. If the display text is hardcoded/decorative and can drift from the data, drive it from the same `statEffects` / `statBoost` source the application uses.

Keep this minimal — don't rework the whole stat pipeline. The goal is: **displayed stat delta == applied stat delta == visible change on the HP bar.**

---

## Verify
- A skill/card with `-HP` lowers the visible max HP ceiling, and clamps current HP if it was above the new max.
- A shrine/event `+HP` reward raises the ceiling AND heals (current goes up by the gain).
- Leveling up mid-run raises the HP ceiling (per the chosen heal/no-heal design).
- The number shown on the event/skill card matches the actual change on the HP bar.
- Combat start HP (`createBattle`) and the recap screen both reflect the reconciled max HP, not the stale snapshot.
- `npm run typecheck` clean.

## Flag (don't fix unless trivial)
If other stats (attack/defense/etc.) have the same display-vs-applied drift on event/skill cards, note it — but HP is the one with a visible bar, so it's the priority here.
