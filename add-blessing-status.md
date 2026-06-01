# Add Blessing Status — Light Buff (mirror of Curse) — Isekai Dragons

**Goal:** add a fifth status, **blessing** — the light/gold buff mirror of the dark curse debuff. It reuses the modifier machinery curse built, but is its OWN status with its own identity (gold icon, "blessed" log lines) and **coexists with curse** (a combatant can be both blessed and cursed; they apply independently).

**Signed, like curse, but signs map to SELF-BENEFIT:**
- **Positive value = you hit harder:** the blessed combatant deals MORE damage with its attacks.
- **Negative value = you take less:** the blessed combatant TAKES less damage from all sources.

(Note: this sign→effect mapping is the buff mirror of curse. Curse: +amplifies damage TAKEN by target, −weakens damage DEALT by target (debuffs). Blessing: +boosts damage DEALT by self, −reduces damage TAKEN by self (buffs). Don't copy curse's signs verbatim — blessing is a self-benefit, so positive should always HELP the blessed combatant.)

No direct damage/heal — blessing only modifies the math of other damage while active (same category as curse). Self-applied (the dragon blesses itself); structurally it can sit on either combatant's status array like the others.

---

## Audit first, then report (no edits)
1. Re-read the status engine: `StatusType`, `StatusEffect` (has `value?` from curse), `applyStatus`, `tickStatuses`, the curse multiplier helpers `getCurseDamageTakenMult` / `getCurseDamageDealtMult`, and where they're applied at the damage-calc points. Blessing mirrors all of this.
2. Confirm blessing must COEXIST with curse: a combatant's status array could hold both a curse and a blessing simultaneously, and BOTH multipliers apply (curse and blessing stack multiplicatively on the damage math). Report how the damage points currently apply curse mults so blessing mults can be added alongside (not replacing).
3. Report the plan before editing.

## Build
- **Types:** add `"blessing"` to `StatusType`. Reuse the existing `value?: number` field (signed percent), same as curse.
- **`applyStatus`:** add a blessing branch that sums `value` and refreshes rounds (same as curse's behavior — stacking blessings get stronger).
- **`tickStatuses`:** blessing does NO HP damage, NO freeze — decrement/expire like curse, with an expiry log line ("Blessing fades.").
- **Two blessing multiplier helpers** (mirror the curse ones, but signs flipped for self-benefit):
  - `getBlessingDamageDealtMult(statuses)`: if a POSITIVE-value blessing exists on the DEALER, return `1 + value/100` (>1, hits harder); else 1.
  - `getBlessingDamageTakenMult(statuses)`: if a NEGATIVE-value blessing exists on the RECEIVER, return `1 + value/100` (<1, takes less); else 1.
- **Apply at the SAME damage-calc points curse is applied**, multiplicatively alongside curse. At each point where damage is computed, the full modifier chain becomes:
  - damage dealt by attacker × `getCurseDamageDealtMult(attackerStatuses)` × `getBlessingDamageDealtMult(attackerStatuses)`
  - × `getCurseDamageTakenMult(targetStatuses)` × `getBlessingDamageTakenMult(targetStatuses)`
  - So curse and blessing both modify, independently and multiplicatively. Apply to: player attack, active skill triggers, dodge/block counters, enemy counter, both rage breaths — every point curse already touches.
- **statusLog:** blessing flows through the existing snapshot (it's in the status array with `type` + `value`) — confirm it's included so the icon UI shows it. Blessing icon = light/gold (distinct from curse's dark/purple).
- **No consumer yet:** like curse/poison/freeze, blessing ships INERT — no skill applies it. It's foundation for future light-element/buff skills. Do NOT invent a skill. (Optional, only if clean: a Light-element rage breath could self-apply a small blessing — flag it, don't force it. Default: inert.)

## Verify
- `blessing` is a valid status; a blessed combatant with +value deals more damage, with −value takes less.
- Blessing and curse COEXIST: a combatant that's both blessed and cursed has both multipliers applied (verify the math chains correctly, no overwrite).
- Blessing expires per round, deals no direct damage.
- Positive blessing always HELPS the blessed combatant (sign mapping is self-benefit, not copied from curse's target-debuff signs).
- Blessing appears in statusLog (gold icon when the icon UI exists).
- Burn/poison/freeze/curse all unaffected.
- `npm run typecheck` clean.

## Note
Blessing completes a light/dark buff/debuff axis: curse (dark, debuff target) ↔ blessing (light, buff self). Both are modifier statuses reusing the same machinery. The status engine now spans damage (burn/poison), action (freeze), and modifiers in both directions (curse/blessing) — broad foundation for the skill catalog.
