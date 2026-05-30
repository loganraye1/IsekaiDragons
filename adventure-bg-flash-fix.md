# Adventure Pre-Start Stale Background Fix — Isekai Dragons

**Bug:** before starting an adventure, the adventure/chapter-select screen shows an old/stale background (and likely a stale enemy) — and it stays wrong until the player taps "Begin Chapter 1," at which point it corrects. So the pre-start screen is rendering off leftover state because the new run hasn't been initialized yet; only the begin/select action populates the correct ch1 scene.

This is a stale-state bug, not a render-timing flash. Keep changes minimal.

---

## Step 0 — Audit first, then report (no edits yet)

1. **Pre-start state:** what does the adventure screen render *before* a run is begun / before "Begin Chapter 1" is tapped? Identify the screen/component shown in that pre-start window and where its background scene (and enemy, if shown) come from.
2. **Why it's stale:** confirm the pre-start view is reading leftover state — e.g. the previous run's `adventureRun`, the idle/overworld scene, or a default — because the ch1 run/nodes aren't created until the begin action fires. Find where the run is actually initialized (the begin/select handler).
3. **Both layers:** confirm both the behind-dragon layer (`heroScene` / `activeNode.scene`) and the node-card background pull from that stale source in the pre-start state.

Report findings + planned fix. Wait for go-ahead before editing.

## Fix — show the correct ch1 scene before the run begins

Pick whichever is cleanest given the audit:
- Initialize (or preview) the **selected chapter's scene** as soon as the chapter-select screen is shown, so the backdrop reflects ch1's stone-vault entry before "Begin" is tapped — not after, **or**
- Have the pre-start view derive its background from the **selected/about-to-start chapter's intended scene** rather than leftover `adventureRun` / idle state.
- Clear or ignore the prior run's stale scene/enemy when on the chapter-select screen so nothing old leaks through.
- Apply to both layers.

## Verify before done

- On the adventure/chapter-select screen *before* tapping Begin, ch1 already shows the correct stone-vault entry (and no stale enemy), not a leftover background.
- Tapping "Begin Chapter 1" transitions cleanly with no scene change/pop.
- The ch1 stone→meadow reveal mid-run still behaves correctly (don't regress it).
- Selecting a later chapter previews that floor's correct backdrop before begin.
- Starting a *second* adventure after finishing one doesn't show the previous run's leftover scene.
- `npm run typecheck` clean.
