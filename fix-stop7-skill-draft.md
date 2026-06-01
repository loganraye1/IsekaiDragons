# Find & Replace the Stop-7 Skill Draft Trigger — Isekai Dragons

**Symptom:** on a FIRE dragon (fire HAS 3 skills in `dragonSkillDrafts`), the skill draft at **stop 7** still renders empty — header "Choose a skill / Pick one run skill for the road ahead" shows, but the skill boxes are empty. The recent `pickSkillDraftCards` cross-element fallback fix did NOT resolve it. Since fire has skills, the empty offer means **stop 7 is likely not using `pickSkillDraftCards` at all** — there may be a separate/hardcoded skill-draft trigger tied to a specific stop number.

**Two hypotheses to confirm:**
1. A **hardcoded stop-7 (or stop-index-specific) draft** that builds its own offer (with empty/stale skillIds) instead of calling `pickSkillDraftCards`.
2. A **stale empty offer** persisted in the save: an empty `skillIds: []` passes `hasPendingSkillDraft`'s `.every()` guard **vacuously** (empty array `.every()` === true), so an empty offer renders the header with no boxes.

---

## Audit first, then report (no edits)
1. **What triggers a skill draft at stop 7?** Search for everything that sets `lastSkillDraftOffer` or triggers a skill draft. Look specifically for **stop-number / node-index-specific logic** (e.g. `step === 7`, `stop === 6`, `node.step`, hardcoded indices). Is there a draft trigger keyed to a stop number, separate from the elite-node path (`createEliteSkillDraftOffer`)? Report every place an offer is created and what triggers each.
2. **Does the stop-7 trigger use `pickSkillDraftCards`?** If there's a hardcoded/separate trigger, does it build `skillIds` itself (possibly empty or stale) instead of calling `pickSkillDraftCards`? That's the bug — report its exact skillIds source.
3. **The empty-array guard hole.** Check `hasPendingSkillDraft` and the hydrate validation: confirm an empty `skillIds: []` passes `.every()` (it does — vacuous truth). So an empty offer survives and renders an empty card. Report.
4. **Is stop 7 even an elite node?** Confirm what kind of node stop 7 is in ch1. If it's NOT an elite node but still shows a draft, the draft is coming from a non-elite (likely hardcoded) trigger.

Report which hypothesis is true and the exact code before fixing.

## Fix
- **If there's a hardcoded/separate stop-7 draft trigger:** route it through `pickSkillDraftCards(state)` so it produces 3 valid element-appropriate skill IDs, exactly like the elite path. One source of truth for offer generation — no hardcoded skillIds anywhere. (This is the "replace the stop code" the dev asked for: replace whatever hardcoded offer-building exists with a call to the working picker.)
- **Fix the empty-array guard** so an empty offer can NEVER render: change the guard from `skillIds.every(...)` to `skillIds.length === 3 && skillIds.every(id => dragonSkillDrafts.some(s => s.id === id))`. Apply this in BOTH `hasPendingSkillDraft` (UI) and the hydrate validation (so a stale/empty offer is nulled on load). An offer with fewer than 3 resolvable skills is treated as no offer → card doesn't render → run continues.
- **Net result:** any skill draft (stop 7, elite, or anywhere) either shows 3 real skills via `pickSkillDraftCards`, or doesn't render at all — never an empty header with blank boxes.

## Verify
- Fire dragon, stop 7: shows 3 real skill cards (name + trigger + effect), not empty boxes.
- Test the dark dragon case too (cross-element fallback) — also 3 real cards.
- An empty/short offer never renders an empty card — the guard requires 3 resolvable skills.
- All draft triggers route through `pickSkillDraftCards` — no hardcoded skillIds remain.
- Tapping applies the skill, run continues.
- `npm run typecheck` clean.

## Note
If the audit finds the stop-7 draft is genuinely just the elite path and the offer is stale-in-save (hypothesis 2), then the empty-array guard + hydrate fix alone resolves it — no hardcoded trigger to replace. Report which it was.
