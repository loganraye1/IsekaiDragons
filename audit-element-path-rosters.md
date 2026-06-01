# AUDIT ONLY — Element + Path Rosters (for Proc Skill Assignment) — Isekai Dragons

**This is an audit. Make NO edits. Report only.** Purpose: the dev wants to assign "signature proc skills" to dragons by element or by path, with a few procs each. Before authoring any skills, we need the real rosters laid out to decide the mapping.

Report the following clearly:

## 1. Elements
- The full `DragonElement` type — every element value (fire, water, earth, light, dark, and any others like storm/gold/ancient).
- For each element: is it player-selectable, enemy-only, or both? How is a dragon's element determined?

## 2. Paths
- The full set of dragon paths (`dragonPathDefinitions` or equivalent). List each path's: id, name, element focus (if any), role/archetype (raider/guardian/etc.), and what it currently grants (stats, active skill, modifiers).
- How does a dragon get a path? Is it always set, or optional (can a dragon have no path)? (Earlier notes mention `state.dragon.path` can be null.)

## 3. Element ↔ Path relationship
- Are paths tied to specific elements (e.g. each path belongs to one element), or independent axes (any element can take any path)?
- Report the actual relationship so we know whether "signature procs" should key off element, path, or the combination.

## 4. Existing per-element/per-path combat hooks
- We already have `getBreathStatus(element)` mapping element → breath status (fire/burn, water/freeze, earth/poison, dark/curse, light/blessing-self). Report it for reference.
- The existing `activeSkill` system (`dragonSkillDrafts`, `getActiveDragonSkill`, path defaults) — what active skill does each path/element currently get? This is the closest existing "signature ability per dragon" system; report how it's keyed so proc skills can follow a consistent pattern.

## 5. Where a dragon's proc skills would be derived
- Currently `playerProcSkills` is hardcoded to `[SPARKS_PROC]` in `createBattle`, and `enemyProcSkills` is empty.
- Report the cleanest place to derive proc skills from the dragon's element/path (a helper like `getProcSkillsForDragon(state.dragon)` called where `playerProcSkills` is set; and `getProcSkillsForEncounter(encounter)` for enemies). Don't build it — just report where it'd hook in.

## Output
A clear summary: the element list, the path list, how they relate, and a recommendation on whether signature procs should key off element or path (or both). The dev will use this to decide the mapping before any skills are authored.
