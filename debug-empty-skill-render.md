# Find the Empty Skill Card by Its Wording — Fix at the Render — Isekai Dragons

The skill draft STILL renders empty: header "Choose a skill" + "Pick one run skill for the road ahead." then blank boxes. Stop guessing at causes — go straight to the render and instrument it.

## Do this directly:
1. **Grep the exact string** to find the component:
   `grep -rn "Pick one run skill for the road ahead" src/`
   This lands on `AdventureSkillDraftCard`. Open it.

2. **Add a temporary debug log right before the return**, to see what's actually happening at render time:
   ```
   console.log("SKILL DRAFT DEBUG", {
     offer: state.lastSkillDraftOffer,
     skillIds: state.lastSkillDraftOffer?.skillIds,
     offeredSkillsLength: offeredSkills.length,
     offeredSkills: offeredSkills.map(s => s?.id),
     hasPendingSkillDraft: /* the computed value if accessible */,
   });
   ```
   Run the app, hit the empty draft, and **report the exact console output.** This tells us definitively: is `skillIds` empty? Is it populated but `offeredSkills` resolves empty (id mismatch)? Is the offer itself malformed?

3. **Based on the actual logged values, identify the precise failure:**
   - `skillIds: []` → the offer was created/persisted empty. Check if hydrate is even running (is the stale save being cleared? log in the hydrate case too).
   - `skillIds: ["x","y","z"]` but `offeredSkills: []` → the ids don't match `dragonSkillDrafts` ids (`.find` fails). Log `dragonSkillDrafts.map(s => s.id)` and compare.
   - offer exists with valid ids but cards still don't show → the map/render is the problem (field access, or the Animated wrapper hiding them).

## Likely real cause + fix
The dev force-closed and it's STILL empty, which means either:
- **(A) The stale offer isn't being cleared on hydrate** — the hydrate guard may not be running, or the save isn't re-hydrating. Verify hydrate fires on cold start and actually nulls the bad offer. If the persisted offer has `skillIds: []`, confirm `skillIds.length === 3` check nulls it. If hydrate ISN'T the load path (e.g. state restored elsewhere), find the actual restore path and apply the same guard there.
- **(B) `offeredSkills` resolves empty even with a fresh offer** — if a fresh step-6 win still shows empty, log inside `pickSkillDraftCards`: what element does it see, what does `elementPool` contain, what does it return? A fire dragon MUST get 3 fire skills.

## Fix
Whatever the debug log reveals, fix the actual point of failure:
- If stale offer surviving load → ensure the load/restore path (hydrate or wherever) nulls offers without 3 resolvable ids.
- If fresh offer empty → fix `pickSkillDraftCards` so it returns 3 valid ids for the dragon's element (it has a cross-element fallback now — confirm it's actually running and returning 3).
- If ids valid but cards blank → fix the render (field paths / the Animated wrapper).
- **Remove the debug log once fixed.**

## Verify
- Report the debug output BEFORE fixing (so we know the real cause this time).
- After fix: fire dragon, step-6 win → 3 real skill cards with text.
- An empty offer never renders.
- `npm run typecheck` clean.
- Remove the temporary console.log.
