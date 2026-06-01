# Find the Original Code Writing an Empty Skill Offer — Isekai Dragons

**Correction to the prior audit:** the empty skill draft is NOT from the "broken-reel era." Per the dev, it originates from the **original / onboarding code** — there is original code that writes a skill offer with empty `skillIds`, and it's still in the codebase. The `length === 3` guards just added DEFEND against an empty offer rendering, but they don't FIX the source — if original code still writes empty offers, the draft is still broken (it would now silently show no draft instead of an empty card). We need to find and fix the SOURCE.

---

## Audit — trace every write to the offer, including onboarding (no fixing until reported)
1. **Find EVERY write site for `lastSkillDraftOffer`** — not just the step-6 one. Grep the whole codebase (game.ts AND any onboarding/intro/egg/awakening/journey-setup code) for anything that sets `lastSkillDraftOffer`, including initial state, onboarding completion, run start, hydrate, and any reducer case. List ALL of them and what each sets `skillIds` to.
2. **Find the onboarding/original path specifically.** The dev says this comes from onboarding/original code. Look at: `initialGameState`, the egg→hatchling transition, `startAdventureRun`, the question/awakening flow, and any "first run" or tutorial setup. Does any of these create a `lastSkillDraftOffer` (or seed one) with empty or unpopulated `skillIds`? Report the exact code.
3. **Why is `skillIds` empty at that write?** If onboarding creates an offer before the dragon's element/path is set, `pickSkillDraftCards` (which filters by element) could return empty — OR the onboarding code builds the offer manually with `skillIds: []` as a placeholder that was never filled in. Report which: is it calling `pickSkillDraftCards` too early (before element exists), or hardcoding an empty/placeholder offer?
4. **Is this offer meant to exist at all?** Determine whether the onboarding/original skill offer is intentional (a real draft that should be populated) or a leftover placeholder from early development that should simply be removed. The dev's phrasing ("hanging on... from a past function... just empty now") suggests it may be a **dead placeholder** that should be deleted, not populated.

Report all write sites, identify the offending one, and recommend remove-vs-populate before editing.

## Fix (based on audit)
- **If it's a dead placeholder offer from onboarding** (created but never meant to be a real draft): remove that write entirely — don't seed `lastSkillDraftOffer` during onboarding. The only offer creation should be the legitimate step-6/elite path via `pickSkillDraftCards`.
- **If it's a real offer created too early** (before element/path set, so `pickSkillDraftCards` returns empty): move the offer creation to AFTER element/path is established, OR have it call `pickSkillDraftCards` at the right time so it returns 3 valid skills.
- **If it hardcodes `skillIds: []`** as a placeholder: replace with a `pickSkillDraftCards(state)` call at a point where element is known, or remove it.
- **Keep** the `length === 3` guards just added — they're a good safety net, but they are NOT the fix; the source write must produce a valid offer or not exist.

## Verify
- Grep confirms NO write site sets `lastSkillDraftOffer` with empty/placeholder `skillIds` — every offer either has 3 valid ids or isn't created.
- The onboarding/original empty-offer source is removed or fixed (report which).
- Fire dragon, stop 7: a real 3-skill draft appears (or, if stop 7 was only ever showing the dead onboarding placeholder, confirm the LEGITIMATE step-6 elite draft still works and stop 7 is correctly clear).
- A fresh run from onboarding through stop 7 never shows an empty draft and never silently swallows a real one.
- `npm run typecheck` clean.

## Note
The key distinction: the prior fix made empty offers stop RENDERING. This pass must make empty offers stop being CREATED. After this, confirm whether the "stop 7 draft" the dev kept seeing was the dead onboarding placeholder all along — if so, the real elite draft fires at step 6 (the actual elite win), and stop 7 showing nothing is correct.
