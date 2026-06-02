# Apply Ch1 Enemy Beef — difficultyMultiplier 1.0 + HP Bumps — Isekai Dragons

**Context:** the audit confirmed ch1 enemies die too fast (fire-raider kills trash in ~1.7 rounds vs target 4–6) because the proc/status systems made the player much stronger while ch1's `difficultyMultiplier` sat at 0.78 — an obsolete pre-proc softener, the only chapter below 1.0. **Decision: beef enemies, keep player power.** Apply the two-knob fix from the audit, numbers as-is.

**Do NOT touch:** player damage, `quickBattleDamageMultiplier` (stays 0.9), proc chances, status values, or any other chapter's difficulty. This is ch1 enemy durability only.

---

## Changes

### 1. Ch1 difficultyMultiplier: 0.78 → 1.0
In `adventureDifficultyDefinitions`, the `hatchlingTrail` (chapter 1) entry: change `difficultyMultiplier` from `0.78` to `1.0`. (Brings ch1 in line with ch2's baseline; ×1.28 to all ch1 enemy scaled stats, including a small healthy defense bump.)

### 2. Ch1 encounter base HP bumps (content.ts)
Raise `stats.health` on the four ch1 encounters:
- `gleam-moth`: 48 → **95**
- `dawn-sentinel`: 60 → **115**
- `sunmane-lion`: 78 → **160**
- `aurora-warden` (ch1 boss): 150 → **420**

Leave their attack/defense/speed base values alone (the difficultyMultiplier change already nudges defense up via scaling). Only `health` changes.

## Audit before editing
- Confirm the exact location of `hatchlingTrail.difficultyMultiplier` and that 0.78 is the current value.
- Confirm the four encounter ids and their current `stats.health` values match the audit (gleam-moth 48, dawn-sentinel 60, sunmane-lion 78, aurora-warden 150). If any differ, report before changing — don't apply stale numbers.
- Verify no other chapter or system references these HP values in a way that breaks.

## Verify
- `hatchlingTrail.difficultyMultiplier === 1.0`.
- The four encounters have the new health values.
- Expected effective HP at ch1 (difficulty ≈1.0): gleam-moth ≈95, dawn-sentinel ≈115, sunmane-lion ≈160, elite (sunmane ×1.09) ≈175, boss ≈420.
- Expected fire-raider rounds-to-kill: trash ~2.5–4.5, elite ~5, boss ~10 at chapter start (faster end-of-ch1 with stat boosts) — in the target range.
- No other chapter's difficulty changed; player stats/damage untouched.
- `npm run typecheck` clean.

## Note (for later, don't act)
The audit showed ch2 is at difficultyMultiplier 1.0 and was likely also balanced pre-proc — so ch2 may feel fast too once ch1 is fixed. Don't touch ch2 now; play through the beefed ch1 first, then re-audit ch2 if it also melts. Quick reference of old→new for re-tuning:
- ch1 difficultyMultiplier: 0.78 → 1.0
- gleam-moth HP 48→95, dawn-sentinel 60→115, sunmane-lion 78→160, aurora-warden 150→420
