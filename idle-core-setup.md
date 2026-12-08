# Idle Core Setup — Isekai Dragons

Goal: re-aim the game as an idle prestige game where the dragon auto-fights enemies and gold comes from each kill. Build on a fresh branch. Do NOT delete existing combat, route, or art code. Stop and report at each checkpoint.

## Design (locked)

- The dragon auto-attacks an enemy on screen. Each enemy kill gives Gold. There is NO gold per second; gold only comes from kills.
- Enemies get tougher and pay more as the stage number rises. A stage advances every 10 kills.
- Gold buys 3 upgrades: more damage per hit, faster attacks, more gold per kill.
- **Evolve** = prestige layer 1. Frequent: first Evolve in roughly 10-14 minutes.
- Evolve resets gold, upgrade levels, and stage to 1, grants a permanent currency, and advances the tier: Egg > Hatchling > Drake > Young Dragon > Dragon > Ancient.
- Evolve becomes available when total gold EARNED this run reaches the threshold (not current gold, since the player spends it).
- Permanent currency placeholder name: `soulfire` (rename later). Do not reuse "essence". It multiplies gold per kill.
- Warden's Vault floors act as the "worlds": each tier moves the dragon deeper (Light > Water > Earth > Fire > Dark). Floor only picks the enemy pool and background.
- Bloodline ascension (layer 2) is OUT OF SCOPE for this spec.
- No player input in combat. No defeat state. The dragon cannot lose.
- Offline earnings are computed by math, not by running the fight (see Stage 2). Cap 8 hours.

## Starting balance (from simulation; a perfect-buying player, so real play will be slower)

Put these in `idleConfig.ts`:

Dragon: base damage 1 per hit, base 1 attack per second.

| Upgrade | Effect per level | Base cost | Cost growth |
|---|---|---|---|
| Claws | +1 damage per hit | 10 | x1.15 |
| Quickening | +5% attack speed | 100 | x1.20 |
| Plunder | +10% gold per kill | 150 | x1.25 |

Enemies, where `s` is the stage number (starting at 1):
- HP = 5 x 1.10^(s-1)
- Gold per kill = 3 x 1.08^(s-1), then multiplied by Plunder and soulfire
- 10 kills per stage

Prestige:
- Evolve threshold (gold earned this run): 6000 at tier 0, x3 per tier.
- Soulfire: gold-per-kill multiplier doubles per Evolve.
- Simulated time per Evolve: about 13.6, 13.5, 13.6, 14.0, 14.8 minutes (stage reached about 34 to 43). Playtest decides the real numbers.
- Enemy growth, upgrade cost growth, and the Evolve threshold are separate dials. Change one without touching the others.

## Stage 0 — Audit (no changes)

1. Report `git status`, current branch, and last 5 commits.
2. List where Gold is currently stored, spent, and displayed (file paths + function names).
3. Report how state is persisted today (AsyncStorage, zustand, context, etc.).
4. Report the app's entry screen and navigation structure.
5. Report which existing combat pieces could be reused for an auto-fight loop (battle arena container, dragon and enemy sprites via getDragonArt, encounter definitions, fire breath, dragonLunge) and what each depends on (route nodes, HP, defeat logic).
6. Run typecheck and report the baseline error count.

**Checkpoint: stop and report.**

## Stage 1 — Branch

1. Commit or stash any pending work on `drake-production-integration`.
2. Tag it: `git tag archive/combat-roguelite`, then push the tag.
3. Create and switch to `idle-core`.

## Stage 2 — Pure state module (no UI)

Create `src/idle/idleState.ts` with plain TypeScript, no React:

- State: `gold`, `goldEarnedThisRun`, `soulfire`, `tier` (0-5), `stage`, `killsInStage`, `upgrades` (3 levels), `lastSeenAt` (ms).
- `damagePerHit`, `attacksPerSecond`, `goldMultiplier` derived from upgrades and soulfire.
- `enemyHp(stage)`, `goldPerKill(stage)` from the formulas above.
- `killTime(state)`: `ceil(enemyHp / damagePerHit) / attacksPerSecond` seconds.
- `onKill(state)`: add gold and goldEarnedThisRun, advance killsInStage and stage.
- `upgradeCost(id, level)`: `baseCost * growth ^ level`.
- `evolveThreshold(tier)` and `evolve(state)`: reset gold, upgrades, stage; add soulfire; tier + 1.
- `offlineEarnings(state, now)`: simulate kills analytically over `min(elapsed, 8h)`. Step stage by stage using `killTime` and `goldPerKill`, with no animation. Apply the same onKill rules so the result matches live play.
- Minimum visual kill time: if `killTime` drops under 0.4 seconds, the visual fight stays at 0.4 seconds per kill and pays out the extra kills' gold in a batch, so the math stays correct.

All numbers live in one `src/idle/idleConfig.ts`.

**Checkpoint: typecheck, then report. Also write a small script that runs the sim and prints minutes to first Evolve, so balance can be re-checked quickly.**

## Stage 3 — Tick loop + persistence

1. Add a hook `useIdleLoop` driven by elapsed time (not fixed increments) so backgrounding does not break it. It tracks a kill timer, calls `onKill` when it completes, and starts the next enemy.
2. Persist state on change (debounced) and on app background.
3. On launch and on foreground, apply `offlineEarnings`.

**Checkpoint: typecheck, then report.**

## Stage 4 — Minimal debug screen

Add `src/screens/IdleScreen.tsx`, text only, no art:

- Gold, current stage, kills in stage, enemy HP bar (a plain bar is fine), tier name, soulfire.
- 3 upgrade rows showing level and cost, each with one buy button, disabled if unaffordable.
- Buy-multiplier buttons: x1, x5, x10, Max. The selected one applies to all upgrade buttons. Cost shown is the total cost for that many levels (Max = as many as affordable). Add `bulkCost(id, level, n)` and `maxAffordable(id, level, gold)` to `idleState.ts` with the same growth formula.
- Kill progress row: 10 icons for the 10 kills in a stage, the last one marked as the stage's end. Plain text/emoji is fine for now.
- Evolve button, disabled until the threshold is met.

Mount it as the entry screen on `idle-core` only. Leave old screens in the repo, unmounted.

**Checkpoint: typecheck, then report. Logan will playtest a full first Evolve before anything else is added.**

## Stage 5 — Battle visuals (only after Logan's playtest approval)

Do not start this stage until Logan confirms the Stage 4 loop feels good.

1. Build `src/idle/IdleBattleView.tsx`: the dragon sprite (by tier, via getDragonArt/DragonImage) attacks the current enemy sprite from the floor's enemy pool. The attack animation timing follows `killTime`, the enemy HP bar follows the real enemy HP, and a kill triggers `onKill`, then the next enemy walks in.
2. Reuse existing assets only: fire breath, dragonLunge, enemy sprites. No new art in this stage.
3. A small gold readout on each kill is fine now, since kills are the real source of gold.
4. Evolve moment: a short flash/transition, then the new tier sprite.
5. Pause when the app is backgrounded; offline math covers the gap.

**Checkpoint: typecheck, then report.**

## Stage 6 — Real UI layout (only after Stage 5 is approved)

Reference: a screenshot Logan shared of an idle RPG. Use its layout structure only. Use our own dragon art, frames, and icons; do not copy its look, icons, or text.

Layout, top to bottom, portrait phone:

1. **Battle stage (about 45% of the screen):**
   - Enemy name and HP bar across the top.
   - Floor badges in the top corners: current Vault floor, and the next floor shown locked.
   - Kill progress row of 10 icons under the HP bar (the last is a boss marker on a floor's final stage).
   - Floating damage numbers over the fight. A gold number appears per kill.
   - The dragon and current enemy fill the scene, with the floor's background.
2. **Stat strip:** damage per hit, attacks per second, gold per kill. Beside it, the x1 / x5 / x10 / Max buy selector.
3. **Currency row:** gold and soulfire.
4. **Upgrade list:** one row per upgrade (Claws, Quickening, Plunder): icon, name, level, effect, and one cost button. When Evolve is available it appears as a highlighted row at the top of this list.
5. **Bottom tab bar:** Dragon, Companions, Relics, Stats, Settings. Only Dragon and Settings are functional; the others can be locked placeholders until they exist.

Rules for this stage:
- Reuse existing components and the existing dragonArt registry; list any new component created.
- Keep all game math in `src/idle/`; the screen only reads state and calls actions.
- Numbers above 1,000 use compact formatting (1.2K, 3.4M, then letter suffixes) through one shared `formatNumber` helper.

**Checkpoint: typecheck, then report.**

## Rules

- Audit before changing. Typecheck between stages.
- No new art, animations, or enemies in this spec; Stage 5 reuses existing assets.
- No blunt global multipliers. Damage, speed, gold per kill, enemy scaling, and thresholds are separate dials.
- Commit after each stage with a clear message.
