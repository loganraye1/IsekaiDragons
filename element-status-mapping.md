# Element → Status Mapping for Rage Breath — Isekai Dragons

**Bug:** every element's rage breath applies **burn**, because the status engine was wired with burn as its single proof-of-concept consumer (`applyStatus(enemyStatuses, { type: "burn", ... })` with no element check). A Water dragon's breath shows a fire badge because the status really IS burn. Fix: map each element to its own status.

**Mapping (decided):**
- **Fire → burn** (DoT on enemy) — already correct
- **Water → freeze** (skip enemy turn) — on enemy
- **Earth → poison** (stacking DoT on enemy) — on enemy
- **Dark → curse** (debuff on enemy: amplify damage taken) — on enemy
- **Light → blessing** (buff on SELF: deal more damage) — **on the breather, not the enemy**

**Critical target distinction:** burn/freeze/poison/curse are applied to the **opponent** (the breath's target). **Blessing is a SELF-buff** — a Light breath blesses the dragon that breathed, NOT the enemy. The mapping must encode target (self vs opponent) per status, not assume "always the enemy."

Only the 5 existing statuses are used. Elements not in the list (if any — e.g. storm/gold/ancient) apply **no status** for now (just the existing breath damage), until a future pass decides their effect. Do NOT invent statuses.

---

## Stage 0 — Audit (no edits)
1. **Element roster.** Report the full `DragonElement` type (all element values). Confirm which of fire/water/earth/light/dark exist and what the others are (storm? gold? ancient?). The others map to NO status for now.
2. **The current burn hooks.** Find both breath→burn sites in `createBattle`:
   - dragon breath: `if (rageResult.breathDamage > 0 && rageResult.log) { ... applyStatus(enemyStatuses, { type: "burn", ... }) }`
   - enemy breath: the symmetric `enemyRageResult` block applying burn to `playerStatuses`
   Report both exactly, including how `dragonElement` and `encounter.element` are available at each site.
3. **Status magnitudes.** Report current burn values (BURN_ROUNDS, BURN_DAMAGE_PER_TICK_MULT). We'll need comparable constants for freeze duration, poison damage/stacks/rounds, curse value/rounds, blessing value/rounds.
4. Report the plan before editing.

## Build — a shared element→status helper
Create ONE helper both breaths use (don't duplicate the mapping):

```ts
// Returns the status a given element's breath applies, and to whom.
// target: "opponent" for burn/freeze/poison/curse; "self" for blessing.
function getBreathStatus(element: DragonElement, attackerAttack: number):
  { status: StatusEffect; target: "opponent" | "self" } | null {
  switch (element) {
    case "fire":  return { status: { type: "burn",   damage: Math.max(1, Math.round(attackerAttack * BURN_DAMAGE_PER_TICK_MULT)), stacks: 1, rounds: BURN_ROUNDS }, target: "opponent" };
    case "water": return { status: { type: "freeze", damage: 0, stacks: 1, rounds: FREEZE_ROUNDS }, target: "opponent" };
    case "earth": return { status: { type: "poison", damage: Math.max(1, Math.round(attackerAttack * POISON_DAMAGE_PER_TICK_MULT)), stacks: POISON_STACKS_PER_APPLY, rounds: POISON_ROUNDS }, target: "opponent" };
    case "dark":  return { status: { type: "curse",  damage: 0, stacks: 1, rounds: CURSE_ROUNDS, value: CURSE_VALUE }, target: "opponent" };
    case "light": return { status: { type: "blessing", damage: 0, stacks: 1, rounds: BLESSING_ROUNDS, value: BLESSING_VALUE }, target: "self" };
    default: return null; // elements with no status effect yet
  }
}
```
Add constants near the burn ones (tune later from play — reasonable starting values):
- `FREEZE_ROUNDS = 1` (freeze is strong — one skipped turn per breath is plenty)
- `POISON_DAMAGE_PER_TICK_MULT = 0.10`, `POISON_STACKS_PER_APPLY = 1`, `POISON_ROUNDS = 3` (stacks build over repeated breaths)
- `CURSE_ROUNDS = 3`, `CURSE_VALUE = 20` (enemy takes +20% damage)
- `BLESSING_ROUNDS = 3`, `BLESSING_VALUE = 20` (self deals +20% damage)

## Build — wire both breath sites
Replace the hardcoded burn at BOTH breath sites with the helper:
- **Dragon breath** (uses `dragonElement`, attacker attack = `dragonProfile.attack`):
  - call `getBreathStatus(dragonElement, dragonProfile.attack)`
  - if non-null: apply to `enemyStatuses` if target is "opponent", or to `playerStatuses` (the dragon's own) if target is "self" (Light blessing)
  - push a log line describing the effect (e.g. "The frost breath freezes the enemy!", "Light breath blesses your dragon (+20% damage)!"). Keep the existing breath damage log too.
  - guard like the current burn (only if the relevant target is still alive / fight ongoing — but blessing-self should apply even if enemy is at low HP, since it buffs the dragon).
- **Enemy breath** (uses `encounter.element`, attacker attack = `enemyProfile.attack`):
  - call `getBreathStatus(encounter.element, enemyProfile.attack)`
  - "opponent" target → `playerStatuses` (enemy debuffs/damages the player); "self" target → `enemyStatuses` (a Light enemy blesses itself).
  - symmetric log lines.

## Verify
- A Fire dragon's breath applies burn (🔥) to the enemy — unchanged.
- A Water dragon's breath applies freeze (❄) to the enemy — enemy skips a turn.
- An Earth dragon's breath applies poison (☠) to the enemy — stacks over repeated breaths.
- A Dark dragon's breath applies curse (💀) to the enemy — enemy takes more damage.
- A Light dragon's breath applies blessing (✦) to **the dragon itself** — dragon deals more damage; badge shows on the DRAGON side, not the enemy.
- Enemy breaths mirror this by the enemy's element (Water enemy freezes you, Light enemy blesses itself, etc.).
- Elements with no mapping apply no status (just breath damage), no crash.
- Each badge shows the correct icon for the correct element's effect (this resolves the "everything shows fire" issue).
- `npm run typecheck` clean.

## Note
This gives all 5 statuses a real consumer via element identity, and makes the status badges finally show variety in play. Status magnitudes (freeze 1 round, poison/curse/blessing values) are starting points — tune from playtest. After this, PLAY: each element's breath now feels distinct, which is exactly the kind of thing that needs to be felt, not just coded.
