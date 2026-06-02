# Ch1 Healing Camp Respacing — Audit & Propose (Then Apply) — Isekai Dragons

**Goal:** healing camps in ch1 are hand-placed and currently mis-spaced. Re-place them so a camp appears roughly **every 3rd fight** with **natural variance (2–4 fights apart, averaging ~3)** — not rigid clockwork — plus a **guaranteed camp immediately before the boss**. Fixed layout (same every run); NO per-run randomization. This is content respacing, not procedural generation.

**Two phases in this pass: (A) audit + propose the new layout and STOP for approval; (B) apply only after the dev approves.** Do Part A, report, and WAIT — do not apply until told.

---

## Part A — Audit & propose (report, then STOP)
1. **Map the current ch1 node order.** List the `hatchlingTrail` (ch1) `adventureNodes` in sequence by step, showing each node's `kind` (battle / elite / boss / event / camp-or-rest / etc.) and a short label. Mark which nodes are **fights** (battle/elite/boss) and which are **healing camps/rests**.
2. **Identify the camp node kind.** What exactly is a "healing camp" in the data — a node `kind`, an event with a heal reward, a rest node? Report how camps are represented so respacing targets the right thing.
3. **Current camp spacing.** Report where camps currently fall relative to fights (e.g. "camp after fight 1, then not until fight 8" — whatever the actual pattern is) so we can see how it's off.
4. **Propose the new layout.** Produce a proposed ch1 sequence that:
   - places a camp after roughly every 3rd **fight**, with variance (gaps of 2–4 fights, averaging ~3 — e.g. camp after fights 3, 5, 9, 12... not a rigid every-3),
   - **guarantees a camp immediately before the boss** node,
   - doesn't bunch two camps adjacent, and doesn't leave a very long fight stretch (>4) with no camp,
   - preserves the total node count / overall structure as much as possible (move/retag camp placement; don't redesign the chapter).
   Present it as a before→after node list so the dev can eyeball it.
5. **STOP and report.** Do not edit yet. Wait for approval of the proposed layout.

## Part B — Apply (only after approval)
- Re-place the camp nodes in the ch1 `adventureNodes` to match the approved layout (reorder/retag steps as needed; keep node ids stable where possible, or report id changes).
- Keep camp heal values/behavior unchanged — this is placement only.
- Ensure step numbering / node sequencing stays consistent (no gaps/dupes), and the boss remains the final node with a camp right before it.
- Verify the run flows: the adventure still progresses start→boss with the new camp positions.
- `npm run typecheck` clean.

## Verify (after Part B)
- Camps fall ~every 3rd fight with 2–4 variance; one is guaranteed right before the boss.
- No adjacent double-camps; no fight stretch longer than ~4 without a camp.
- Total chapter length/structure roughly preserved.
- Camp heal behavior unchanged (placement only).
- Run flows start→boss cleanly.
- `npm run typecheck` clean.

## Note
Fixed layout, same each run — variance comes from the authored spacing (2–4), not runtime randomness. If the dev later wants true per-run randomized camp placement, that's a separate procedural-layout change. Keep this to respacing the hand-placed nodes.
