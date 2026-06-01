# Proc Skill Catalog — 15 Skills by (Element, Role) — Isekai Dragons

**Goal:** author the full proc-skill catalog — 15 skills, one per (element, role) pair — and wire dragons/enemies to receive their signature proc based on element + role. Replaces the hardcoded `[SPARKS_PROC]` test assignment. The proc ENGINE is already built and proven; this is the CONTENT + ASSIGNMENT layer on top of it.

Sparks (the existing test skill) is kept as the Earth Raider entry. All other 14 are new data using the existing `ProcSkill` / `ProcTrigger` / `ProcEffect` types — NO engine changes needed.

---

## The 15 skills (approved design)
Each: trigger, chance, effect (secondaryAttack atkPct and/or applyStatus). Status damage uses `damageAtkPct` (ATK-scaled) where it's a DoT. `attackVerb` set for natural log lines. Numbers are first-draft, tune from play.

**FIRE (burn):**
- `fire-guardian` **Ember Bulwark** — onCounter, 0.60 → secondaryAttack 30% ATK, applyStatus burn (damageAtkPct 15, rounds 3). verb "sear".
- `fire-raider` **Cinder Flurry** — onHitLanded, 0.45 → secondaryAttack 35% ATK, applyStatus burn (damageAtkPct 15, rounds 3). verb "blaze".
- `fire-mystic` **Kindling Rhythm** — everyNRounds 3, 1.0 → secondaryAttack 50% ATK, applyStatus burn (damageAtkPct 15, rounds 4). verb "ignite".

**WATER (freeze, used sparingly):**
- `water-guardian` **Frost Ward** — onCounter, 0.40 → secondaryAttack 25% ATK, applyStatus freeze (rounds 1). verb "chill".
- `water-raider` **Riptide Strike** — onHitLanded, 0.50 → secondaryAttack 55% ATK (NO status — twist). verb "surge".
- `water-mystic` **Glacial Cadence** — everyNRounds 4, 1.0 → secondaryAttack 40% ATK, applyStatus freeze (rounds 1). verb "freeze".

**EARTH (poison):**
- `earth-guardian` **Thornskin** — onCounter, 0.70 → secondaryAttack 25% ATK, applyStatus poison (damageAtkPct 10, stacks 1, rounds 3). verb "rake".
- `earth-raider` **Sparks** — everyNRounds 2, 0.60 → secondaryAttack 45% ATK, applyStatus poison (damageAtkPct 10, stacks 1, rounds 3). verb "fly". *(KEEP existing SPARKS_PROC mechanics; just ensure id is `earth-raider` or alias — see note.)*
- `earth-mystic` **Spore Cycle** — onHitCount 3, 1.0 → applyStatus poison only (damageAtkPct 12, stacks 2, rounds 3), no secondaryAttack. verb n/a.

**LIGHT (blessing-self, with offensive twists):**
- `light-guardian` **Sanctuary** — atHpThreshold 40, 1.0 → applyStatus blessing-self (value -20 = take 20% less dmg, rounds 3). healPct hook (INERT). verb n/a.
- `light-raider` **Radiant Lance** — onHitLanded, 0.40 → secondaryAttack 60% ATK (NO status — twist). verb "pierce".
- `light-mystic` **Dawn Tempo** — everyNRounds 3, 1.0 → applyStatus blessing-self (value +20 = deal 20% more dmg, rounds 3), no secondaryAttack. verb n/a.

**DARK (curse):**
- `dark-guardian` **Dread Aura** — onCounter, 0.60 → applyStatus curse (value +20 = enemy takes 20% more, rounds 3), no secondaryAttack. verb n/a.
- `dark-raider` **Hex Fang** — onHitLanded, 0.45 → secondaryAttack 30% ATK, applyStatus curse (value +15, rounds 3). verb "rend".
- `dark-mystic` **Withering Cycle** — everyNRounds 3, 1.0 → applyStatus curse (value +30 = stronger, rounds 3), no secondaryAttack. verb n/a.

**Blessing sign reminder:** blessing value +N = blessed combatant deals more; −N = takes less. Sanctuary uses −20 (defensive), Dawn Tempo uses +20 (offensive). Confirm against `getBlessingDamage*Mult` semantics so the sign produces the intended effect.

---

## Audit first, then report
1. Confirm `ProcSkill`/`ProcTrigger`/`ProcEffect` support every skill above (onCounter, onHitCount, atHpThreshold, everyNRounds, onHitLanded triggers; secondaryAttack; applyStatus with damageAtkPct + value; attackVerb; healPct inert hook). If any field is missing (e.g. `attackVerb` only added for Sparks), report what to add.
2. Confirm the existing `SPARKS_PROC` and how to fold it into the catalog as `earth-raider` (rename id `sparks`→`earth-raider` OR keep `sparks` as the id with name "Sparks" — recommend keeping name "Sparks", id can be `earth-raider` for consistency; report).
3. Confirm how (element, role) is derived for a dragon: `state.dragon.element` (default "fire" if null) and the role from `state.dragon.path` → `dragonPathDefinitions[path].role` (null path → no role). For enemies: `encounter.element` and (do enemies have a role? if not, enemies use element-only). Report.
4. Report the plan before editing.

## Build
1. **Catalog:** define all 15 as `ProcSkill` constants (or a `Record<string, ProcSkill>` keyed by `${element}-${role}`). Reuse the existing Sparks definition for earth-raider. Add any missing type fields found in audit (e.g. generalize `attackVerb` to all skills if not already).
2. **Assignment helper — `getProcSkillsForDragon(dragon)`:**
   - element = `dragon.element ?? "fire"`; role = `dragon.path ? dragonPathDefinitions[dragon.path].role : null`.
   - if role: return `[catalog[`${element}-${role}`]]` (the one signature proc for that pair).
   - if no role (null path): **element-only fallback** — return the element's raider proc as a sensible default, OR no proc; recommend returning the raider proc so un-pathed dragons still get their element's signature. Report your choice.
   - returns `ProcSkill[]` (array, so we can add more per dragon later).
3. **Assignment helper — `getProcSkillsForEncounter(encounter)`:**
   - enemies key off `encounter.element`. If enemies have no role, give them the element's **mystic** proc (tempo-based, predictable) OR raider — recommend mystic so enemy procs are steady/telegraphed. Report choice. (Keeps enemy procs present and symmetric, not overwhelming.)
   - Optionally gate: only elite/boss encounters get procs, regular trash doesn't — RECOMMEND this so early fights stay clean. Report and implement if sensible (e.g. proc only if `node?.kind === "elite" || "boss"`), else all enemies proc.
4. **Wire into createBattle:** replace
   - `const playerProcSkills: ProcSkill[] = [SPARKS_PROC];` → `= getProcSkillsForDragon(state.dragon);`
   - `const enemyProcSkills: ProcSkill[] = [];` → `= getProcSkillsForEncounter(encounter);` (with the elite/boss gate if adopted)
5. Export the helpers alongside `getActiveDragonSkill`.

## Verify
- Each (element, role) dragon gets its correct signature proc; logs read naturally with the right verb.
- Sparks still works for earth-raider (unchanged mechanics).
- Light Sanctuary/Dawn Tempo apply blessing-self with correct sign (Sanctuary reduces damage taken, Dawn Tempo boosts damage dealt).
- Dark procs apply curse to the enemy.
- Water/Light raider procs do pure damage (no status).
- Enemy procs fire (symmetric) per their element; if gated to elite/boss, trash fights have no enemy procs.
- Null-path dragon gets the element fallback proc (no crash).
- Boss fights still winnable — report rough added DPS from procs.
- `npm run typecheck` clean.

## Flag (don't build)
- **"+" upgrade tier** per skill — NEXT pass (each skill's stronger variant).
- **Multiple procs per dragon / proc loadouts / swapping** — later; this gives one signature proc per dragon for now.
- After this: PLAY across a few elements — each dragon should now feel mechanically distinct via its proc. Tune chances/atkPct/values from feel before adding the "+" tier or more skills.
