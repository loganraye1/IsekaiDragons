# Battle Victory Timing + Stop Count Fix — Isekai Dragons

Two UI/flow bugs noticed in testing. Diagnose each before editing; report findings, then fix.

---

## Bug A — "victory" things play before the fight
Things meant to happen **after winning** (reward popup, victory animation/sound, the elite skill-draft offer, node-complete/reveal, etc.) are firing **before** the enemy is fought.

### Audit
- Trace the full flow when a **combat node** is selected: node-select → show enemy → play/auto-resolve battle → win/loss → post-victory (rewards, draft offer, reveal). Map the actual call order in `AdventureScreen.tsx` / `BattleScreen.tsx` and the relevant actions in `game.ts` (`selectAdventureNode`, `createBattle`, `simulateAdventureBattle`, `createEliteSkillDraftOffer`, reward application).
- Identify which specific "victory" effects are firing early and **what triggers them**. Likely suspects:
  - The battle outcome is **pre-computed** (`simulateAdventureBattle`) and the victory UI/reward keys off that result immediately instead of after the battle view plays.
  - Reward/`createEliteSkillDraftOffer` is called at node **selection/preview** time rather than on resolved win.
  - A preview is rendering the post-win state.
- Report the exact trigger point(s) and the intended order.

### Fix
- Gate all post-victory effects (rewards, victory animation/sound, skill-draft offer, completion/reveal) so they fire **only after** the battle is shown and resolved as a **win** — not on node-select, not off a precomputed result shown up front.
- Loss path unaffected (no victory effects).

---

## Bug B — stop count not updated in UI
ch1 was changed to 30 steps (`hatchlingTrail.nodeCount: 30`, game.ts:2348) but the UI stop count is wrong.

### Audit
- Find where the journey/adventure UI shows the **total stops** and the **current progress** ("step X of N", node pips, progress bar). In `AdventureScreen.tsx` / the journey/map components and any `maxSteps` usage.
- Determine the source each reads: difficulty `nodeCount`, `adventureRun.maxSteps`, `run.nodes.length`, or a stale/hardcoded value. Check whether `maxSteps` is set from `nodeCount` at run creation and whether the total still shows 60 (or otherwise mismatches 30).
- Report which value is stale and why.

### Fix
- Derive the displayed total stops from the run's actual count (difficulty `nodeCount` / `run.maxSteps` / `run.nodes.length` — whichever is the single source of truth) so ch1 reads **30**.
- Ensure current-step progress increments correctly as nodes are completed.

---

## Verify
- Select a combat node → the enemy appears and the **fight happens first**; rewards / victory animation / skill-draft offer only appear **after** the win.
- A loss shows no victory effects.
- ch1 shows **30** total stops and progress counts up correctly to 30.
- Other chapters' stop counts still correct.
- `npm run typecheck` clean.

---

## Sequencing note
Both are contained. **Bug A overlaps the reward-resolution flow the run-reset reworks** (Part D), so if the audit finds the early-firing is in reward application, fold the fix into the reset rather than patching twice — otherwise fix it standalone here. Bug B is independent and safe to fix anytime.
