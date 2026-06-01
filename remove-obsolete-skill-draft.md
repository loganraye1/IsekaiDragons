# Remove the Obsolete Stop-7 Test Skill Draft — Isekai Dragons

**Decision:** the skill draft that appears at **stop 7** is a **leftover test artifact** from when the dev was testing different classes. It should NOT exist anymore. Remove it. It shows as boxes with partial/missing text — a half-wired test stub that was never meant to ship.

**CRITICAL — do not remove the legitimate skill draft.** There may be multiple skill-draft components/triggers. Only the obsolete stop-7 test one should go. Identify precisely which trigger/render produces the stop-7 draft before removing anything.

---

## Audit first, then report (no edits)
1. **Pin down exactly what fires at stop 7.** Earlier audits found the legitimate offer trigger is the step-6 elite/battle win (`createEliteSkillDraftOffer` → `pickSkillDraftCards`, sets `lastSkillDraftOffer`). But a draft is appearing at **stop 7** specifically. Trace what causes a skill draft to render when the active node is step 7:
   - Is it the step-6 offer persisting into step 7 (offer created on step-6 win, still pending/unchosen when the player advances to step 7)?
   - Is there a separate stop-7 / step-7 specific trigger?
   - Is it `FireSkillChoiceRecap` (the hardcoded placeholder, "Skill reward ahead") OR `AdventureSkillDraftCard` ("Choose a skill") rendering at step 7?
   Report the exact component + trigger producing the stop-7 draft.

2. **Distinguish obsolete vs legitimate.** The dev says the stop-7 draft is an obsolete class-testing artifact. Determine: is the WHOLE skill-draft offer obsolete (remove the trigger entirely), or just this stop-7 instance? Report what the legitimate draft is (if any survives) vs what's the test leftover. Check git/code comments or naming that flags test/placeholder code (e.g. `FireSkillChoiceRecap` with hardcoded `fireSkillChoices` is clearly a placeholder).

3. **Map the blast radius.** List everything tied to the obsolete draft: the trigger (where the offer is created/shown at step 7), the component that renders it, `lastSkillDraftOffer` writes, and whether removing it affects the legitimate draft or anything else (rewards, run flow, the elite-win reward).

Report findings and a precise removal plan before editing.

## Fix — remove ONLY the obsolete test draft
Based on the audit:
- **If the stop-7 draft is the `FireSkillChoiceRecap` placeholder:** remove `FireSkillChoiceRecap` and its hardcoded `fireSkillChoices` array, and the JSX that renders it inside `CurrentAdventureEventCard`. That's clearly test scaffolding.
- **If the stop-7 draft is the step-6 offer leaking into step 7 AND that whole offer mechanic is the obsolete class-test thing:** remove the offer creation (the `createEliteSkillDraftOffer` call on elite/step-6 win) and the `AdventureSkillDraftCard` render + `hasPendingSkillDraft` gating — i.e. retire the elite skill draft entirely, since the dev says this skill-draft-for-class-testing shouldn't exist.
- **Confirm with the audit which scope the dev means** — but the instruction is clear: the "choose a skill" / skill-draft that appears around stop 7 should be gone. Remove the obsolete path cleanly: the trigger, the render, the gating condition, and any now-orphaned state/styles/imports.
- Do NOT leave a half-removed state (e.g. offer still created but not rendered → dead state). Remove the whole chain for the obsolete draft.
- Keep the run flow intact: winning the elite/step-6 fight should still grant its normal rewards (gold/xp) — only the skill-draft choice is removed, not the fight reward.

## Verify
- Stop 7 (and the elite-win moment) no longer shows ANY skill-draft / "choose a skill" / "skill reward ahead" UI.
- The run proceeds normally past stop 7 — no empty card, no dead-end, no leftover skill-draft state.
- The elite/step-6 fight still gives its gold/xp reward (only the skill pick is gone).
- No orphaned components, styles, imports, or `lastSkillDraftOffer` writes left dangling.
- `npm run typecheck` clean.

## Note
This is intentional removal of obsolete class-testing scaffolding, not a bug fix. If the audit reveals the dev might still want SOME version of a skill/class draft later, removing it now is still correct — it can be rebuilt properly when the class system is designed. Remove cleanly so it's not half-present.
