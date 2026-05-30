# Energy System + Victory / Defeat Screen — Isekai Dragons

Adds an **energy gate** on runs and a proper **end-of-run screen** showing loot gained and energy spent/refunded.

**Economy (the clever part):** runs cost energy, but **winning refunds the full cost** and **dying refunds a share scaled by how far you got**. So energy is a *soft skill gate*, not a time gate — clearing runs is energy-neutral (play as long as you win); only losing throttles you, and deep losses barely cost anything.

---

## Energy economy
- New resource: `energy` (current) / `energyMax`. **Generous** defaults: start full, cap **25**, regen **+1 every ~6 min** (≈ one 5-cost run per 30 min). All tunable.
- **Time-based regen** like idle gold: store a `lastEnergyAt` timestamp; on load/tick, add regen up to the cap. Mirror the existing idle-gold/GPS timestamp pattern.
- **Run cost: 5 energy** to *start* a chapter run. Can't start if `energy < 5` — gated, with a regen countdown + refill options shown.
- **Victory: +5 energy** refunded on chapter complete (net zero — winning sustains play). Clamp to `energyMax`.
- **Defeat: scaling refund** by progress: `deathRefund = min(4, floor(5 * stepReached / maxSteps))`. (Step-2 death ≈ 0 back; mid-run ≈ 2; near-boss ≈ 4. Capped at 4 so victory is always strictly better.)
- **Refill:** gems (premium) + one free daily refill. (Exact gem cost / daily amount TBD — wire the hooks, leave values tunable.)
- **Dev toggle:** add an unlimited-energy / refill switch in DevTools so the gate doesn't block playtesting.

## Quick Clear (the energy sink)
- A **Quick Clear** action: spend **5 energy** to instantly clear your **highest cleared chapter** and collect its loot — no playthrough, no risk.
- Grants the **same gold/loot as a full manual clear** of that chapter (gold + treasure drops). It grants **persistent rewards only** — no run-level XP/leveling (no run actually happens).
- **No energy refund** — this is a genuine sink (unlike a manual run, which refunds on victory). Spend 5, get loot.
- **Does NOT increment `completedAdventureRuns`** — no evolution/stage progress. Evolution stays earned through real runs.
- Repeatable while energy ≥ 5. Unavailable if no chapter has been cleared yet.
- Gating it to the **highest cleared chapter** means clearing deeper upgrades the farm (better loot per quick-clear) — a pull toward manual progression.
- UI: a Quick Clear button (den/map) showing the target chapter, the 5-energy cost, and the expected loot; a short result summary of what dropped.

## Victory / Defeat screen
Shown at run end, **after the battle resolves** (respect the earlier lesson — don't render it over BattleScreen; show once back on the run/journey screen).

**Victory:**
- "Chapter Complete" + chapter name.
- **Loot gained this run:** gold, treasures (by name/icon), gems.
- **Run summary:** run level reached, fights won, steps cleared.
- **Energy:** +5 refunded (net 0).
- **Progress:** +1 chapter completion → progress toward next evolution (e.g. "11 / 50 → Young Dragon").
- Continue → den/map.

**Defeat:**
- "Defeated — fell at Stop X / N."
- **Loot kept:** what was earned before dying (persists per the reset).
- **Run summary:** run level reached, fights won.
- **Energy:** refunded +N of 5 (the scaling refund), shown clearly so the softening is visible.
- Retry / Continue → den/map. No chapter completion.

Drive the loot tally from a **per-run accumulator**. Audit whether `lastAdventureRewards` already tallies a run's rewards; if rewards only hit persistent totals, add a small per-run loot tally to populate the screen.

---

## Audit first, then report (no edits)
1. Any existing energy/stamina concept? (Likely none.)
2. How is idle regen implemented (gold/GPS timestamps)? Mirror it for energy.
3. Is there a per-run reward tally (`lastAdventureRewards`) to feed the loot summary, or do rewards only apply to persistent totals (needs a new per-run accumulator)?
4. Where do run start / victory (chapterFinalBoss complete) / defeat (run failed) happen, to hook cost + refunds?
5. Where should the end screen render — an overlay in `HatchlingJourneyStage` or a dedicated screen? How is the current run-end handled today?
6. How is a **full clear's loot** computed (boss rewards + treasure drops), so Quick Clear can grant an equivalent bundle? And where is the **highest cleared chapter** derivable (`adventureCompletions` / `completedAdventureRuns` / a max-chapter field)? Where should the Quick Clear button live?

Report findings + plan, then wait for go-ahead.

## Verify
- Starting a run costs 5; can't start under 5; energy regens over time to the cap.
- Win → +5 (net 0); victory screen shows loot, run summary, completion progress, energy.
- Die at stop X → defeat screen shows scaling refund (+N of 5) and loot kept.
- **Quick Clear** costs 5 (no refund), grants the highest cleared chapter's gold/loot, leaves `completedAdventureRuns` unchanged (no evolution progress), and is unavailable with no clear yet or under 5 energy.
- End screen appears **after** the battle, not over it.
- Dev toggle gives unlimited energy for testing.
- `npm run typecheck` clean.

---

## Build order / interaction note
- **Energy stays weightless until combat balance lands.** While fights are trivial you always win → always +5 → never gated. The "losing throttles you" design only matters once losing is real (the combat-balance pass). Expect that; it's not a bug.
- Build the **dev toggle first** within this work so the gate never blocks your own testing.
- Independent of the rage/evolution systems; can be built any time after the reset.
