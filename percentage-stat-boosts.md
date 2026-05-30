# Percentage-Based Stat Boosts — Isekai Dragons

**Change:** all skill and event stat boosts become **percentage-based**, computed as a **percentage of `startStats`** (the run-start stat snapshot). Supports tradeoffs like **"-5% max HP for +8% ATK"**. No more flat stat boosts anywhere — one model.

**Why % of startStats:** the boost's flat value is locked at run start (8% of your run-start attack), so it's stable and predictable — it doesn't drift as effective stats change mid-run. Convert the percentage to a flat delta *once*, against `startStats`, then apply/reconcile as flat (so the existing `reconcileRunHp` and effective-stats math keep working).

---

## Audit first, then report (no edits — this touches the stat pipeline built in recent passes)
1. **Reward data shape.** Find `choice.reward.statBoost` (events) and the skill effect data (`activeBonus.combatEffect` / whatever skills carry). Report: are stat boosts currently flat numbers? Where are they defined (content.ts for events, the skill draft pool for skills)? How many entries carry stat boosts?
2. **Application path.** Trace where a stat boost is applied: `applyMidRunReward` → `eventStatBoosts`, the `reconcileRunHp` helper, `getRunEffectiveStats` (= startStats + eventStatBoosts + activeCards). Report exactly where a flat delta enters today — that's where the %→flat conversion will compute.
3. **`startStats` availability.** Confirm `adventureRun.startStats` is set and available at every point a boost is applied (it's snapshotted in `startAdventureRun`). The conversion needs it.
4. **Display path.** Find the chip formatter (`formatAdventureReward` / `RewardChips`) used on event cards AND the skill reel's effect text. Report how it currently renders flat values.
5. **Tradeoff support.** Confirm a single reward can carry BOTH a negative and positive stat (e.g. `{ health: -5%, attack: +8% }`) — report whether the data shape allows multiple stat keys per reward (it should, statBoost is Partial<Stats>).
6. Report the full conversion plan + the exact % → flat formula before editing.

## Fix

**Data — store percentages.** Reward stat boosts become percentages (decide the representation: e.g. `statBoostPct: { attack: 8, health: -5 }` meaning +8% / -5%). Convert existing flat boosts in content.ts (events) and the skill pool to sensible percentage equivalents. **Tradeoffs:** add the negative+positive combos you want (e.g. "-5% max HP, +8% ATK"). Keep values balanced — small single-digit percentages are plenty since they compound with build.

**Application — % of startStats → flat delta, once.** At the application point (in/around `applyMidRunReward`), convert each percentage to a flat delta against `startStats`: `flatDelta = round(startStats[stat] * pct / 100)`. Then feed that flat delta into the existing path (`eventStatBoosts` + `reconcileRunHp` for HP). The conversion happens once, at apply time — downstream math stays flat and unchanged.
- HP specifically: a `-5%` max HP becomes a negative flat delta → `reconcileRunHp` lowers the ceiling and clamps current (the helper already handles negative deltas). A positive % HP heals per the existing rule.

**Display — show percentages.** Update the chip formatter so cards/skills show `+8% ATK`, `-5% HP`, etc. — the percentage, not the computed flat value. Same formatter for event chips AND the skill reel effect text (one path, no drift). A tradeoff shows both chips (e.g. `-5% HP` `+8% ATK`).

## Verify
- Event choices and skills display percentage boosts (`+8% ATK`, `-5% HP`), including tradeoffs showing both a negative and positive chip.
- Taking a boost applies `round(startStats[stat] * pct/100)` as a flat delta — verify a known example by hand (e.g. startStats.attack 16, +8% → +1 attack; startStats.health 135, -5% → -7 HP).
- A `-5% max HP` tradeoff lowers the HP ceiling via `reconcileRunHp` and clamps current HP if over.
- The displayed % matches what's actually applied (display == application — same source).
- No flat stat boosts remain in the reward data.
- `npm run typecheck` clean.

## Flag
- Do NOT run this in the same pass as the enemy-rage build — both touch mid-fight/run stat flow; keep them separate for clean rollback.
- Small percentages compound with build growth — if a tradeoff feels too weak or too strong, the % value is the single tuning knob (no formula change needed).
- Rounding: `round(startStats[stat] * pct/100)` can yield 0 for tiny stats × small % (e.g. 8% of defense 5 = 0.4 → 0). Report any stat where this makes a boost a no-op, so percentages can be set high enough to matter on low base stats.
