# Proc/Trigger Engine — Foundation (Layer 2 of Skill System) — Isekai Dragons

**Goal:** build a general proc/trigger engine inside combat — the layer that fires skills on conditions, the substrate for the Capybara-style skill list. A proc skill = **trigger + chance + effect**. The engine evaluates triggers each round, rolls chances, and fires effects. Effects can be **secondary attacks** (daggers/bolts at X% ATK) and/or **status applications** (calling into the existing status engine). Side-agnostic (dragon and enemy both proc), like `tickRageAndCast` / `getBreathStatus`.

Prove it with **ONE skill**: a **poison dagger** — "every 2 rounds, 60% chance to throw a dagger dealing 45% ATK that applies poison." This single skill exercises the entire chain (trigger → chance → secondary attack → status). Do NOT author the full catalog this pass.

Build in **stages with a typecheck checkpoint between each.** Same discipline that made the status engine succeed.

---

## Stage 0 — Audit (no edits)
1. **The round loop, post-status-engine.** Re-read `createBattle`'s loop: the per-round structure, status tick points, the existing damage-calc points (player attack, enemy counter, breaths), where `tookHit` / hit landing is determined, where `playerStatuses`/`enemyStatuses` and the curse/blessing mults live. Report the evaluation points the proc engine needs:
   - **atBattleStart** — before round 1
   - **round top / everyNRounds** — start of each round
   - **onHitLanded** — right after a combatant's attack connects
   - **onCounter** — when a counter/dodge-counter fires
   - **onHitCount(n)** — when a combatant's cumulative hit count crosses n
   - **atHpThreshold(pct)** — when a combatant's HP first drops below pct
   Report exactly where in the loop each fires.
2. **Existing skill system.** There's already an `activeSkill` with `resolveActiveSkillTriggeredDamage` / dodge / block counters. Report how it works and whether the proc engine should (a) sit alongside it as a NEW system, or (b) eventually subsume it. **Recommendation: NEW system alongside, don't refactor the existing active-skill yet** — additive, lower risk. Report.
3. **Secondary attack damage path.** Secondary attacks deal `atkPct × attacker ATK` damage and must flow through the SAME curse/blessing mults and into the damage totals (`totalPlayerDamage` / `totalEnemyCounterDamage`) and the round log. Report how to route them through the existing damage application so they're consistent with breaths/attacks.
4. Report the full plan before editing.

## Stage 1 — Types + the proc-skill data model (no engine yet)
In types.ts, define the proc-skill shape. Tagged unions so the engine can evaluate exhaustively:
```ts
export type ProcTrigger =
  | { kind: "everyNRounds"; n: number }
  | { kind: "onHitLanded" }
  | { kind: "onCounter" }
  | { kind: "atBattleStart" }
  | { kind: "onHitCount"; n: number }
  | { kind: "atHpThreshold"; pct: number };

export type ProcEffect = {
  secondaryAttack?: { atkPct: number };           // mini-attack: atkPct × ATK to opponent
  applyStatus?: { type: StatusType; ... };         // calls status engine (poison/burn/freeze/curse/blessing); reuse StatusEffect-building params
  gainRage?: number;                               // hook (rage system exists)
  healPct?: number;                                // hook (heal — may be inert if no heal path yet)
  shieldPct?: number;                              // hook — INERT (no shield system yet), present for future
};

export type ProcSkill = {
  id: string;
  name: string;
  trigger: ProcTrigger;
  chance: number;        // 0..1 ; 1 = always
  effect: ProcEffect;
  // future: "+" upgrade tier reference, element/role focus, etc.
};
```
- Report which effects are LIVE now (secondaryAttack, applyStatus, gainRage, healPct if a heal path exists) vs INERT hooks (shieldPct, lifesteal, etc. — present in the type, no-op in the engine with a clear `// TODO: no shield system yet` comment).
- **Checkpoint:** typecheck. No behavior yet. STOP, report.

## Stage 2 — Combatant proc state + hit counter
- In `createBattle`, add side-agnostic local state: each combatant gets its list of `ProcSkill[]` (where do they come from? for THIS pass, a hardcoded test skill — see Stage 4; structurally it should read from the dragon's/enemy's skill loadout later). Add `let playerHitCount = 0; let enemyHitCount = 0;` incremented each time that combatant lands a hit. Track `atHpThreshold` "first crossed" flags so threshold procs fire once, not every round below.
- **Checkpoint:** typecheck. STOP, report.

## Stage 3 — The proc engine (general, all triggers, side-agnostic)
Build `tickProcs` (or a small set of evaluation calls) invoked at the points from the audit:
- A side-agnostic function that, given a combatant's proc skills, the current trigger moment, round number, hit count, hp%, rolls each matching skill's chance and fires its effect.
- **Trigger evaluation:** match each skill's trigger against the current moment (everyNRounds: `round % n === 0`; onHitLanded: called after a hit; atBattleStart: round 0 pre-loop; onHitCount: when counter crosses n; atHpThreshold: when hp% first drops below pct; onCounter: in the counter block).
- **Chance roll:** use the existing `rollCombatChance` (or equivalent) with the skill's `chance`.
- **Effect resolution (side-agnostic — attacker/target passed in):**
  - `secondaryAttack`: compute `atkPct × attackerATK`, run through curse/blessing mults (dealt by attacker, taken by target) like other damage, subtract from target HP, add to the attacker's damage total, push a log line ("Dagger strikes for N!").
  - `applyStatus`: build the StatusEffect and `applyStatus(targetStatuses, ...)` — reuse the status engine. (poison/burn/freeze/curse → opponent; blessing → self, mirror getBreathStatus's target logic.)
  - `gainRage`: add to the attacker's rage (clamp to cap).
  - `healPct`: heal attacker if a heal path exists; else inert + TODO.
  - `shieldPct` and any other not-yet-supported effect: INERT no-op with TODO comment.
- Wire `tickProcs` calls at each evaluation point for BOTH dragon and enemy (pass the right attacker/target statuses, hp, etc.).
- Secondary-attack damage and status from procs must surface in the round log AND not break the existing `statusLog`/`rageLog` snapshots.
- **Checkpoint:** typecheck. Engine built but with NO skills assigned to either combatant yet (empty proc lists) → inert. Confirm it compiles and runs a normal fight unchanged. STOP, report.

## Stage 4 — Wire ONE test skill end to end
- Give the dragon a single hardcoded proc skill for this pass (behind a clear constant or the dragon's loadout):
  **Poison Dagger:** `{ trigger: { kind: "everyNRounds", n: 2 }, chance: 0.6, effect: { secondaryAttack: { atkPct: 45 }, applyStatus: { type: "poison", ... } } }`
  → every 2 rounds, 60% chance to throw a dagger dealing 45% ATK that also poisons the enemy.
- (Optional, only if clean: give one enemy a simple proc skill to prove the symmetric path. Else note it works structurally.)
- **Checkpoint:** typecheck. Then report the expected behavior over a fight: roughly how often the dagger fires, its damage, poison stacking. Confirm boss still winnable.

## Verify
- The poison dagger fires ~every 2 rounds at 60% chance, deals ~45% ATK, applies poison (☠ badge appears on enemy, stacks over the fight).
- Secondary-attack damage runs through curse/blessing mults and shows in the log + damage totals.
- The engine handles all six trigger types structurally (even though only everyNRounds is exercised by the test skill).
- Hit counter increments; atHpThreshold fires once not repeatedly.
- Enemy side can proc (symmetric) — proven or structurally confirmed.
- Inert effect hooks (shield etc.) present but no-op, clearly marked.
- Existing active-skill system, breaths, statuses, rage all still work unchanged.
- `npm run typecheck` clean at every checkpoint.

## Flag (don't build this pass)
- **Full skill catalog + "+" upgrade tier** — NEXT pass, authored onto this engine.
- **Shield / lifesteal / sword chi / light spears** — these are FURTHER substrates; leave as inert hooks, build when their turn comes.
- **Skill acquisition/UI** (how players get/choose proc skills) — later; this pass hardcodes one test skill.
- After this lands: PLAY a fight, watch the poison dagger fire and stack, confirm it feels good before authoring the catalog.
