# Rename Poison Dagger → Sparks + Per-Skill Log Verb — Isekai Dragons

**Two changes:**
1. Rename the test proc skill from "Poison Dagger" (`poison-dagger`) to **"Sparks"** (`sparks`) — both id and display name.
2. Fix the combat log so the attack line reads naturally. Currently `tickProcs` hardcodes `${skill.name} strikes for ${final}!` for ALL proc skills — so "Sparks" would read "Sparks strikes for 12!" (awkward). Instead, give each proc skill an optional **log verb** so the line reads correctly per skill ("Sparks fly for 12!", a future dagger "strikes", a bolt "crackles", etc.). Keep the engine general — don't hardcode "fly".

---

## Audit (brief)
1. Find `POISON_DAGGER_PROC` in game.ts (the test skill const) and the `playerProcSkills` assignment that references it.
2. Find the secondary-attack log line in `tickProcs`: `log.push(\`${attackerLabel}${skill.name} strikes for ${final}!\`)`. Confirm it's the only place the proc attack is logged.
3. Report.

## Build
1. **Add an optional log verb to the skill model.** In types.ts, add to `ProcSkill` (or to `ProcEffect.secondaryAttack`):
   - `attackVerb?: string` — the verb phrase for the secondary-attack log line (e.g. "fly", "strikes", "crackle"). Optional; defaults to a sensible generic if absent.
   - Recommend putting it on the skill (`ProcSkill.attackVerb`) since it describes how that skill's attack reads.
2. **Update the `tickProcs` log line** to use the verb:
   - `const verb = skill.attackVerb ?? "hits";`
   - `log.push(\`${attackerLabel}${skill.name} ${verb} for ${final}!\`);`
   - So "Sparks" + verb "fly" → "Sparks fly for 12!". A future skill with no verb falls back to "hits" (grammatically safe for most names).
3. **Rename the test skill:**
   - `id: "poison-dagger"` → `id: "sparks"`
   - `name: "Poison Dagger"` → `name: "Sparks"`
   - add `attackVerb: "fly"` so it reads "Sparks fly for N!"
   - rename the const `POISON_DAGGER_PROC` → `SPARKS_PROC` and update its reference in the `playerProcSkills` assignment.
   - keep the mechanics identical (every 2 rounds, 60% chance, 45% ATK secondary attack, poison at 10% ATK/round for 3 rounds) — only labels/verb change.

## Verify
- The proc skill is named "Sparks" with id "sparks"; combat log reads "Sparks fly for N!" (natural).
- The `attackVerb` field is optional and defaults sensibly for future skills with no verb set.
- Mechanics unchanged: still every-2-rounds, 60%, 45% ATK + poison.
- `npm run typecheck` clean.

## Note
Adding the per-skill verb now (rather than hardcoding "fly") keeps the proc engine general — every future skill in the catalog can read naturally ("Sword Chi slashes", "Light Spear pierces", "Bolt crackles") without touching engine code.
