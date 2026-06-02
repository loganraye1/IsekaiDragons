# Ch1 Boss Attack Bump — aurora-warden 5 → 8 — Isekai Dragons

**Context:** the ch1 enemy-damage tuning cut all enemy attack hard to fix the "trash nearly kills you" problem. It worked for trash (~13–27% HP cost now), but the boss (aurora-warden) ended up at attack 5 — identical to a gleam moth. Its threat now comes only from HP/fight length, not from hitting hard. Decision: **bump the boss attack slightly so it hits harder than trash**, while keeping it survivable.

**Change one value only:**
- `aurora-warden` (ch1 boss) `stats.attack`: **5 → 8**

**Do NOT touch:** trash enemy attacks (gleam-moth 5, dawn-sentinel 5, sunmane-lion 6 stay), any enemy HP (boss stays 420), the boss's `rageGainMultiplier` (0.6) / `rageBreathMult` (0.55), player stats, procs, or any other value.

## Audit before editing
- Confirm `aurora-warden` currently has `attack: 5` and `health: 420`, `rageGainMultiplier: 0.6`. If different, report before changing.

## Verify
- aurora-warden attack is 8; everything else on it unchanged.
- Expected boss damage vs fire-raider (HP 95, def 5): per hit ≈ (8 + 1.25 − 5) × 0.96 ≈ 4 (blessed ~5), breath every ~3 rounds small; over a ~12-round fight ≈ 55–65 HP ≈ ~55–65% of player HP — a real threat, still survivable with the player kit and a pre-boss camp. Report the recomputed estimate.
- Trash enemies unchanged (still ~13–27% HP cost).
- `npm run typecheck` clean.

## Note
This keeps the boss distinct from trash offensively without reverting toward the over-lethal problem. If in play the boss feels too soft at 8 or too punishing, attack is the dial (and the camp-before-boss helps survivability). Tune from feel after a playthrough.
