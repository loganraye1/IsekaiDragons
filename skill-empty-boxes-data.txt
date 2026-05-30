# Skill Cards Render as Empty Boxes — Inspect the DATA — Isekai Dragons

**Symptom:** the skill draft now shows the right LAYOUT (boxes are positioned, "click to select"-style tappable boxes appear) but the boxes are **empty** — no skill name, no trigger, no effect text. So layout is working; the content is missing. This means the skill objects being rendered likely **lack the fields the card reads** (`name`, `trigger`, `activeBonus.combatEffect`), OR `offeredSkills` is resolving to objects that don't have them.

**This is a DATA problem, not a layout/animation problem.** Every prior fix assumed the data was fine and the rendering was broken. Invert that assumption now — inspect what's actually in the skill objects.

---

## Audit — inspect the actual data (no fixing until reported)
1. **Dump `dragonSkillDrafts` structure.** Print/inspect the full shape of a few entries. Confirm EACH has: `id`, `name`, `trigger`, and `activeBonus.combatEffect` (the exact fields `AdventureSkillDraftCard` renders). Report any entry missing any of these, and report the real field names if they differ from what the card reads (e.g. is it `activeBonus.combatEffect`, or `effect`, or `activeBonus.effect`?).
2. **Trace `offeredSkills` at render.** In `AdventureSkillDraftCard`: `offeredSkills = offer.skillIds.map(id => dragonSkillDrafts.find(s => s.id === id)).filter(Boolean)`. For a fresh stop-7 offer, what are the actual `skillIds`? Do they match real `id`s in `dragonSkillDrafts`? If `pickSkillDraftCards` returns ids that don't exist in the pool, `.find` returns undefined, `.filter(Boolean)` drops them → fewer/empty boxes.
3. **Check `pickSkillDraftCards` output.** It filters `dragonSkillDrafts` by `elementFocus === element`. **If the dragon's element has NO matching skills in the pool** (e.g. element is "dark" or "shadow" but `dragonSkillDrafts` only has fire/water/earth/light entries — the audit earlier said "3 per each of fire/water/earth/light", so DARK/SHADOW may have zero skills), then `elementPool` is empty → returns fewer than 3 ids, or ids that then render blank. **Report which elements have skills and which have none.** This is the likely root cause: an Earth or Dark dragon whose element has no/few skills in the pool.
4. **Confirm the card's field access matches the data.** Cross-check the exact property path the JSX reads (`skill.name`, `skill.trigger`, `skill.activeBonus.combatEffect`) against the real `DragonSkillDraft` type and data. A mismatch (renders `activeBonus.combatEffect` but data has `combatEffect` at top level, or vice versa) → blank text.

Report findings before any fix. The key questions: **does every element have ≥3 skills in `dragonSkillDrafts`, and do the rendered field paths match the actual data shape?**

## Likely fixes (pick based on audit)
- **If some elements have no skills** (e.g. dark/shadow/earth missing from `dragonSkillDrafts`): either add skills for the missing elements, OR have `pickSkillDraftCards` fall back to fill from other elements when the dragon's element pool has <3, so it always returns 3 valid ids. (Confirm desired behavior — but it must never return empty/blank.)
- **If field paths mismatch:** fix the card's JSX to read the correct property names so name/trigger/effect actually display.
- **If `skillIds` contains unresolvable ids:** fix `pickSkillDraftCards` so it only returns ids that exist in `dragonSkillDrafts`.

## Verify
- On stop 7, with the player's actual element, the cards show **real skill name + trigger + effect text** — not empty boxes.
- Test specifically with an element the audit flags as thin/empty (e.g. earth or dark) — that's where it breaks.
- `pickSkillDraftCards` always returns exactly 3 resolvable skill ids.
- Tapping applies the skill, run continues.
- `npm run typecheck` clean.
