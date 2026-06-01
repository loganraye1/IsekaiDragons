# Find the REAL Skill Draft Component (Duplicate Wording) — Isekai Dragons

**Critical finding:** a debug log was added to `AdventureSkillDraftCard` ("Pick one run skill for the road ahead"), but when the empty draft screen renders on device, **the log NEVER prints** — while other logs DO print fine. This proves `AdventureSkillDraftCard` is NOT the component rendering the empty screen. There is a **SECOND component (or code block) using the same/similar wording** ("Choose a skill" / "Pick one run skill for the road ahead") that is the real one rendering empty. Every prior fix targeted the wrong component.

## Find it — grep the wording across the WHOLE codebase
1. Grep every occurrence of the draft text, broadly:
   ```
   grep -rn "Pick one run skill" src/
   grep -rn "Choose a skill" src/
   grep -rn "CHOOSE A SKILL" src/
   grep -rn "road ahead" src/
   grep -rn "run skill" src/
   ```
   Report EVERY file and line that matches. There should be at least TWO render sites (the known `AdventureSkillDraftCard`, plus the real culprit). List them all.

2. For each match that is NOT `AdventureSkillDraftCard`, report:
   - What component/function it's in
   - What it renders for the skill options (what data source, what fields)
   - What condition causes it to mount/render
   - Whether it's the one shown on screen (it is — it's the one whose render produces the empty boxes)

3. **Add a debug log to the OTHER component too** (the newly-found one), right before its return:
   ```
   console.log("REAL SKILL DRAFT", { /* whatever options/data it maps over */ });
   ```
   Confirm on device that THIS log prints when the empty screen shows (proving it's the real one), and report its output — what is its options array, is it empty, what's its data source.

## Then report before fixing
Once the real component is found and confirmed (its log prints, the other doesn't), report:
- Which component actually renders the empty draft
- What data it reads and why that data is empty
- How it relates to (or duplicates) `AdventureSkillDraftCard` — is it a dead/old duplicate that should be removed, or the intended one that needs wiring to `pickSkillDraftCards`?

## Likely fix (confirm via audit first)
- If it's an **old duplicate** rendering from stale/empty data: either delete it and route to the working `AdventureSkillDraftCard`, or wire it to `pickSkillDraftCards` so it shows 3 real skills. The dev has said this feels like leftover original/onboarding code — it may simply need to be removed in favor of the working path.
- Whatever it is, it must show 3 real skills or not render. Remove both debug logs once fixed.

## Verify
- The empty screen's real component is identified (confirmed by which debug log prints).
- It either shows 3 real skill cards or is removed in favor of the working draft.
- No empty "Choose a skill" screen renders anywhere.
- Both temporary debug logs removed.
- `npm run typecheck` clean.
