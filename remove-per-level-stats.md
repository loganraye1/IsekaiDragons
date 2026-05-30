# Remove Per-Level Stats — Level-Ups Grant Only a Card — Isekai Dragons

**Context:** The HP-reconcile fix from `event-skill-stat-fix.md` is done and correct. But that pass did NOT remove per-level stat growth — `computeLevelGains` is still live and still feeds `getRunEffectiveStats`. This pass finishes the intended change: **level-ups grant only a card selection, zero flat stats.**

---

## Audit first, then report (no edits)
1. **Find every `computeLevelGains` reference.** It's in `getRunEffectiveStats` at minimum. List all call sites.
2. Confirm the leveling/card pipeline is otherwise independent: XP accrues → level counter increments → threshold triggers `pendingLevelUpCards` → `selectLevelUpCard`. Removing the stat gain must NOT break the card draft, the level counter, or the XP bar.
3. Check the reconcile calls just added: the `reconcileRunHp(nextState, false)` call in `applyMidRunReward` labeled "after possible level-up" exists only because levels granted HP. After this change levels grant no HP, so confirm whether that specific call is now dead (the XP applied in `applyMidRunReward` is event/reward XP that can still trigger a level → card draft, but that level no longer changes stats). Keep the reconcile only if some other stat path needs it; otherwise remove the now-redundant call.

## Fix
- Remove `computeLevelGains` from `getRunEffectiveStats`, so effective stats = `startStats + eventStatBoosts + activeCards` only.
- Delete the `computeLevelGains` function (and any other application of it).
- Keep everything else in the leveling pipeline intact — only the flat stat gain is removed.
- Remove any reconcile call that was there solely to handle per-level HP (per audit item 3).

## ⚠ Report the new boss math — do NOT re-tune in this pass
The combat-balance pass (`quickBattleDamageMultiplier = 0.9`, step-15 elite at 1.4, aurora-warden boss 150 HP / atk 26) was tuned assuming per-level attack growth (~+24-27 attack by step 30). Removing it means the dragon reaches the boss with only `startStats` + picked cards.

Report concretely:
- Dragon attack at step 30 from `startStats` alone (hatchling/light, no meta upgrades).
- A realistic card haul over a ch1 run (how many level-ups by step 30, typical attack/HP a player could pick up from cards).
- Resulting dragon damage/hit vs aurora-warden (150 HP, def 12) at `0.9`, and rounds-to-kill vs the 4-round cap.
- Verdict: is the boss now winnable, a coinflip, or a wall?

Do NOT change the multiplier, boss stats, or card strength here. Just surface the numbers so the re-tune is a deliberate next step after playtesting.

## Verify
- `getRunEffectiveStats` returns `startStats + eventStatBoosts + activeCards` (no `computeLevelGains`).
- `computeLevelGains` no longer exists in the codebase.
- Leveling up still triggers a card draft and increments the level counter / XP bar — only the flat stats are gone.
- `npm run typecheck` clean.
