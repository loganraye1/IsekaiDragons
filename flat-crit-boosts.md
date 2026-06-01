# Flat Point Boosts for Percentage-Stats — Isekai Dragons

**Bug:** the percentage-stat-boost system applies `% of startStats` to ALL stats — but **crit chance, crit damage, block, and dodge are ALREADY percentages.** So "+20% crit chance" computes as 20% × base crit (e.g. 20% of 8 = ~2 points), which is tiny and confusing. These stats should get **flat point increases**: "+5% crit chance" means **add 5 points** (8% → 13%), not "5% of your crit."

**Fix:** split rewards into two fields:
- `statBoostPct` — for MAGNITUDE stats (attack, health, defense, speed). Computed as `% of startStats` (the current behavior — keep it).
- `statBoostFlat` — for ALREADY-PERCENTAGE stats (critChance, critDamage, block, dodge). Added directly as flat points, NO startStats multiplication.

Two fields (not one with branching) because the field name then honestly states the behavior — `Pct` always multiplies base, `Flat` always adds points. No hidden per-stat rules to remember.

---

## Audit first, then report (no edits)
1. **Confirm which stats are percentages.** In `types.ts` `Stats`, confirm critChance, critDamage, block, dodge are point-based percentages (e.g. critChance 8 = 8%), while attack/health/defense/speed are magnitudes. Report the full stat list and which bucket each belongs in.
2. **Find current `statBoostPct` entries that contain crit/block/dodge.** In content.ts (events) and anywhere skills carry boosts, find every reward where `statBoostPct` includes critChance/critDamage/block/dodge — these are the misapplied ones (e.g. the `+20% crit`, `block: 28`, `dodge: 33/50` values from the last pass). List them; they need to move to `statBoostFlat` with sensible flat values.
3. **The application + display paths.** Confirm `applyMidRunReward` currently converts `statBoostPct` via `round(startStats[stat] * pct/100)` with the ±1 floor. Confirm `formatBoostPct` / `formatAdventureReward` render the chips. Report where `statBoostFlat` needs to hook into both.

## Fix

**types.ts:** add `statBoostFlat?: Partial<Stats>` to `AdventureReward` alongside `statBoostPct`.

**Application (`applyMidRunReward`):**
- `statBoostPct` → keep current behavior (`round(startStats[stat] * pct/100)`, ±1 floor) for magnitude stats.
- `statBoostFlat` → add the value directly to `eventStatBoosts[stat]` (no startStats math). `{ critChance: 5 }` adds 5 points.
- Both merge into `eventStatBoosts` the same way; reconcileRunHp still runs (flat won't touch health, but harmless).

**content.ts data migration:** move crit/block/dodge out of `statBoostPct` into `statBoostFlat` with proper flat values. Convert the inflated percentages from last pass to sane flat points:
- critChance: flat points like +3 to +8 (not 20-30)
- critDamage: flat points like +5 to +15
- block: flat points like +3 to +6
- dodge: flat points like +2 to +5
Use judgment for balance — small flat point adds. Report the before→after for each migrated entry. Magnitude stats (attack/health/defense/speed) STAY in `statBoostPct` unchanged.
- **Tradeoffs:** if a tradeoff mixed magnitude + percentage stats, split across both fields (e.g. `statBoostPct: { attack: 15, health: -5 }` stays; a crit tradeoff goes in `statBoostFlat`).

**Display:** add `statBoostFlat` to `formatAdventureReward` and a `formatBoostFlat` (or extend the formatter) so flat boosts render as `+5% crit chance`, `+6% block`, etc. (same `%` suffix since these stats ARE percentages — but the number is the actual point add). Both fields' chips show together when a reward has both.

## Verify
- A `statBoostFlat: { critChance: 5 }` reward raises crit chance by exactly 5 points (8% → 13%), confirmed in stats.
- A `statBoostPct: { attack: 13 }` reward still works as % of startStats (unchanged).
- Event chips read correctly: `+13% Atk` (magnitude, % of base) and `+5% crit chance` (flat point add) — both display, no confusion.
- No crit/block/dodge remains in any `statBoostPct` entry.
- A tradeoff with both magnitude and percent stats shows both correctly.
- `npm run typecheck` clean.

## Note
The distinction: `statBoostPct` = "this fraction MORE of your base stat" (attack/hp/def/spd). `statBoostFlat` = "add these points to an already-percentage stat" (crit/block/dodge). The field name tells the reader which math applies — no hidden rules.
