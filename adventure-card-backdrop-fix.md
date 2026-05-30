# Adventure Card Backdrop Fix (follow-up) — Isekai Dragons

The earlier pre-start stale-background fix worked for the **node-card background**, but the **large backdrop rendered directly behind the adventure card** still shows a stale/generic scene before "Begin Chapter 1" is tapped. The prior fix changed the journey moving-backdrop (`AdventureJourneyScene`) and the focused-view `heroScene`, so this remaining layer is either a separate element neither of those drives, or it consumes a scene through a different image map than `sceneImages`.

Keep changes minimal and consistent with the prior fix's approach (pre-start → use the selected chapter's intended scene).

---

## Step 0 — Audit first, then report (no edits yet)

1. **Identify the element:** find the exact component + element that renders the background **directly behind the adventure card** in the pre-start state (distinct from the node-card background that's now correct, and distinct from the `AdventureJourneyScene` moving backdrop already fixed). What style/view or `<Image>` is it?
2. **What it reads:** what scene/source does that element use pre-start? Is it `heroScene` (already changed) consumed in a second place, a separate backdrop with its own fallback, or `heroScene` mapped through a different image map (e.g. a `heroBackgrounds`/themed map) that lacks a `vaultStone` entry and silently falls back?
3. **Why it's still stale:** confirm the precise reason it isn't showing the chapter's intended scene (`adventureDifficultyDefinitions[nextDifficultyId].background`, = `vaultStone` for ch1 pre-start).

Report the element, its source, and the planned fix. Wait for go-ahead before editing.

## Fix — same principle, applied to this layer

- Pre-start (run not active), derive this backdrop from the **selected chapter's intended scene** — `adventureDifficultyDefinitions[nextDifficultyId].background` — exactly as the node-card and the already-fixed layers now do.
- If it maps scenes through a different image map than `sceneImages`, make sure that map has an entry for the pre-start scene key (`vaultStone` / the chapter backgrounds); add the missing entries rather than letting it fall back.
- Do not regress: the node-card background, the journey moving-backdrop, and the mid-run ch1 stone→meadow reveal must all stay correct.

## Verify before done

- Pre-start ch1 (no active run): the backdrop **behind the adventure card** shows the stone-vault scene — matching the now-correct node-card background, no stale/generic image.
- Tapping "Begin Chapter 1" transitions with no scene pop on any layer.
- ch1 stone→meadow reveal mid-run still fires correctly.
- After finishing a run, the pre-start backdrop for the next chapter shows that chapter's scene, not the previous run's.
- `npm run typecheck` clean.
