# Run Reset Model — Run-Only Leveling — Isekai Dragons

The biggest structural change in the project. Convert adventures into a roguelike loop:

- **Every run starts at level 1** with a meta-boosted baseline, builds up in-run (levels, stats, skills, event boosts), and **all of that resets** when the run ends.
- **Persistent meta:** gold, treasures, gold-bought stat upgrades, and **chapter completions** (which drive evolution/stage). These never reset and feed the next run's starting strength.
- **Leveling is run-only.** The persistent/den dragon no longer levels; its idle power comes from its evolution **stage** + treasures + gold upgrades.
- **Evolution = stage**, gated by chapters completed — the 0–100 evolution bar is removed. Stage tiers boost the level-1 baseline; the richer evolution unlocks (permanent build skills, new run-draft skills) are designed in `evolution-system.md` and install as a phase after this one.

This is large and foundational. **Bank a clean checkpoint first.** It supersedes the separate temporary-buff reward fix (in-run boosts are automatically temporary once the whole run build resets).

---

## What the audit established (the gaps this closes)

| What | Current | Target |
|---|---|---|
| `dragon.level` / `dragon.xp` | persistent, baked by `levelUpDragon` | **run-local** (reuse `runLevel.level/xp`, already reset each run) |
| `dragon.stats` | flat accumulator mutated by level-ups | **computed meta base** (never mutated by leveling); run grows a local copy |
| Combat stats read | `getRunCardBoostedStats` = `dragon.stats` + cards | run: run-base + level gains + event boosts + cards · idle: computed meta base |
| `selectedActiveSkillId` | leaks across runs | **cleared at run start** |
| treasures → stats | multiplier-only | also feed the level-1 starting stats |
| stage → stats | none | stage tiers boost the level-1 starting stats (replaces the removed 0–100 evolution scalar) |
| stage gating | needs persistent `level >= 4/8` | **chapters-completed** (drake at 10, dragon at 50; level is gone from persistent dragon) |
| end-of-run banking | banks gold + xp(→level) + evolution | bank gold + treasures + a chapter completion (→ stage); **xp/level do NOT bank** |

---

## Step 0 — Audit-confirm, then report (no edits)
1. Confirm `runLevel = { xp, level, activeCards, pendingLevelUpCards }` already resets to level 1 / xp 0 each run (so we can host run leveling there).
2. Confirm everywhere combat reads stats: `getRunCardBoostedStats` (runs) and `getDragonPower`/`getBattleDamage` (idle + runs). List each read site that currently pulls `dragon.stats` or `dragon.level`.
3. Confirm `statUpgrades` current contribution to stats and `getTreasureTotal` / treasure multiplier sites.
4. Confirm `getNextStage` level gates, the `completedAdventureRuns` (cumulative completions) counter, and every place `dragon.level` is read for idle/den display or logic.
Report the plan + the full list of read sites to migrate, then wait for go-ahead.

---

## Part A — Computed meta base stats (idle power + run-1 baseline)
Add `getStartingStats(state): Stats` = the dragon's current meta power, computed (not accumulated):

```
base      = baseStats + elementStatBonus[element]          // existing hatch logic
upgrades  = statUpgradeStatBonus(state.statUpgrades)       // reuse existing gold-upgrade contribution
treasure  = treasureStatBonus(state.treasures)             // NEW (see below)
stage     = stageStatTier(state.dragon.stage)              // NEW — discrete per-stage tier (see evolution-system.md)
return addStats(base, upgrades, treasure, stage)
```

Proposed NEW formulas — **meta should be strongly felt at level 1** (tunable constants, lean generous):
- `treasureStatBonus`: let `t = getTreasureTotal(state)`; bonus ≈ `{ attack: 2*t, health: 12*t, defense: round(1*t), block: round(0.5*t) }`. (Keep the existing treasure *multipliers* too — this is an additional stat contribution.) Optionally map specific treasures to specific stats instead of a flat total.
- `stageStatTier`: discrete per-stage multiplier on base — Hatchling +0%, Drake ≈ +25%, Young Dragon ≈ +50%, Wyrm ≈ +80% (see `evolution-system.md` for the full per-stage design). This replaces the old continuous 0–100 evolution scalar.
- `statUpgradeStatBonus`: reuse the existing gold-upgrade contribution at full strength.

The intent: a meta-progressed dragon starts a run *noticeably* stronger than a fresh one — the level-1 baseline should feel earned, with in-run leveling adding on top. Tune upward if it feels weak in testing.

Use `getStartingStats` for the idle/den dragon's effective stats and as the run-start baseline.

> Balance/migration note: existing saves' `dragon.stats` currently include baked level-up gains that will no longer count for idle power. The dragon's idle power effectively rebaselines onto evolution/treasures/upgrades. Tune the formulas so a meta-progressed dragon still feels strong; consider recomputing `dragon.stats` from `getStartingStats` on load.

## Part B — Make leveling run-only
- In-run XP per fight drives `runLevel.level/xp` (already exists). On run level-up, apply the per-level stat gain (`{attack:3, health:12, defense:1, speed: every-other}`) to the **run-local stats** (Part C), not `dragon.stats`.
- `levelUpDragon` must stop writing permanent `level`/`xp`/`stats`. Keep its **evolution** banking (that's permanent) but route level/xp/stat growth to the run.
- At boss win, do NOT bank xp/level. Bank evolution + gold + treasures only.

## Part C — Run-local stats
- At run start, snapshot `runStartStats = getStartingStats(state)` onto the run (e.g. `adventureRun.startStats`), set `runLevel.level=1, xp=0`, and add a run-local event-boost accumulator (`adventureRun.eventStatBoosts: Partial<Stats>`).
- **Run effective stats** = `runStartStats` + per-level gains (from `runLevel.level`) + `eventStatBoosts` + `activeCards` effects. Compute in one place; route `getRunCardBoostedStats` (or its run path) to use this instead of `dragon.stats`.
- `maxHp` = run effective health; raise `maxHp` and `currentHp` together when health is gained (level-up or event); clamp `currentHp ≤ maxHp`.
- **HP persists across fights within a run — no auto-heal between fights.** Carry `currentHp` from one node to the next (a fight ending at 60% starts the next at 60%). The *only* recovery is from **skills/abilities** (lifesteal, heal-on-block, sustain breaths, Second Wind, etc.) and **events** (shrines/camps). No between-fight full-heal, no passive regen. When a level-up/event raises `maxHp`, bump `currentHp` by the same amount; otherwise leave it where the last fight ended.
  - *Balance flag:* with no auto-heal, events and sustain skills must supply enough recovery — especially **early** (hatchling, pre-class). The event pools (shrines/camps) should reliably offer healing so ch1 isn't a death spiral.

## Part D — Rewards split (folds in the dropped-reward fix)
In `resolveAdventureChoice` (and remove the over-broad `status === "active"` drop for these):
- **statBoost** → add to `adventureRun.eventStatBoosts` (run-local, temporary). For health, also bump run `maxHp`/`currentHp`.
- **gold** → `player.gold` immediately (permanent; survives even a failed run).
- **treasures** → `state.treasures` immediately (permanent).
- **xp** → `runLevel` xp (run-local; drives run leveling, never permanent).
- **evolution** reward type is **retired** — there's no evolution currency anymore. Completing a chapter (boss win) increments `completedAdventureRuns`, which is what advances stage. Any existing `evolution` reward on events/bosses should be repurposed (convert to `xp` or a run stat boost) — flag the list of nodes that use it.

## Part E — Run lifecycle
- **Start (`startAdventureRun`):** snapshot `runStartStats`; reset `runLevel` to level 1 / xp 0 / no cards; **clear `selectedActiveSkillId` and `lastSkillDraftOffer`**; reset `eventStatBoosts`; `maxHp/currentHp` from `runStartStats.health`.
- **End (win or fail):** discard run-local level/xp/stats/cards/skill/eventStatBoosts. Permanent gold/evolution/treasures already applied as earned, so a failed run still keeps what it banked.

## Part F — Stage gating on chapters completed
- Change `getNextStage` to gate on **cumulative chapter completions** (`completedAdventureRuns`, persistent), NOT level or evolution:
  - `drake` at **≥ 10** completions
  - `dragon` (young dragon) at **≥ 50** completions
  - `wyrm` — proposed **≥ 100** completions (flag for confirmation).
  - `egg → hatchling` stays as-is (hatch).
- Remove the `level >=` / `evolution >=` requirements from `getNextStage`.
- **The 0–100 `dragon.evolution` bar is removed** as a currency. Stage is the evolution track. Stage drives: the level-1 stat tier (Part A), and — in the follow-up `evolution-system.md` phase — a permanent build skill and expanded run-draft skill pool per stage.
- Remove/replace any other persistent `dragon.level` reads used for idle/den display with a meta-appropriate value (e.g. show stage or completion count, not a now-static level). Same for any `dragon.evolution` UI (replace with stage / progress-to-next-stage from completions).

---

## Verify before done
- Start a run → dragon is level 1 with stats = element base + stage tier + treasures + upgrades (not the old accumulated value).
- Win fights in-run → level/stats climb; pick run cards; an event `+attack` boosts damage **this run**.
- **HP carries between fights** — a fight ending at 60% HP starts the next at 60%; the dragon heals only from shrines/events or healing skills, never automatically after a fight.
- Finish or fail the run → start another → level back to 1, stats back to the meta baseline, no leftover skills/cards/boosts. Gold/evolution/treasures earned **persisted**.
- Buying a gold stat upgrade / gaining a treasure / raising evolution makes the **next run's level-1 dragon** measurably stronger.
- Stage advances on cumulative chapter completions (drake at 10, dragon at 50); the den dragon no longer shows a climbing level.
- Idle/den combat still works off the computed meta base.
- `npm run typecheck` clean.
