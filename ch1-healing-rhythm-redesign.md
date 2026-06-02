# Ch1 Healing Rhythm Redesign — Camps + Shrines as One System — Isekai Dragons

**Goal:** ch1 currently has ~9 healing nodes (6 shrines + 3 camps) across 30 steps / 11 fights — nearly one heal per fight, which neutralizes the HP pressure we just tuned. **Redesign target: fewer heals, deliberately spaced, so HP pressure BUILDS across a run and a heal feels precious.** Keep BOTH node types — camp (modest ~55% heal) and shrine (bigger ~75% heal) — but cut the total count and place them with intent.

Treat camps + shrines as ONE healing-rhythm system (both restore HP; shrine heals more). The question is total healing cadence across the chapter, not just camp spacing.

**Two phases: (A) audit total heal density vs HP bleed + propose a full healing layout, STOP for approval; (B) apply only after approved.** Do Part A, report, WAIT.

---

## Part A — Audit & propose (report, then STOP)

### Audit
1. **Current healing nodes.** From the ch1 node list, list every `camp` and `shrine` node with its step, and the heal amount each gives (camp ≈ max(55% maxHp, cur+35%); shrine ≈ max(75% maxHp, cur+50%) — confirm exact formulas).
2. **HP bleed per fight (from the damage tuning).** Using the just-tuned enemy damage: trash costs ~13–27% of player HP per fight, elite more, boss ~64%. Estimate cumulative HP loss across the 11 ch1 fights if the player did NOT heal — to show how much healing the chapter currently offsets.
3. **Current heal-to-fight ratio.** Show that ~9 heals vs 11 fights ≈ a heal nearly every fight, and that several heals are shrines (big). Conclude how much this flattens HP pressure.

### Propose
Design a sparse, deliberate healing layout where pressure builds:
- **Target ~3–4 total healing nodes** for the whole chapter (down from 9). Mix of camp (modest) and shrine (big).
- Suggested cadence (tune in proposal):
  - one early-mid **camp** (modest) after ~3–4 fights,
  - one mid **shrine** (big) after another ~3–4 fights,
  - one **camp or shrine guaranteed immediately before the boss** (so the long boss fight is survivable).
  - optionally one more if 11 fights needs it — but lean SPARSE; the goal is the player often fighting at 50–70% HP.
- The non-healing nodes that used to be shrines/camps become other node types (shop / treasure / event / extra fight?) — report what they should become (recommend converting most former heal nodes to their neighbors' style: events, treasures, or shops, NOT more fights unless you want a longer gauntlet).
- Ensure: no two heals adjacent, longest no-heal fight stretch is deliberate (it's OK to have a tense 4-fight stretch), pre-boss heal guaranteed.
- Present as a before→after node map (all 30 steps, marking fights, heals, and what each former heal node becomes) so the dev can eyeball the whole pacing.

**STOP and report. Do not edit. Wait for approval.**

## Part B — Apply (only after approval)
- Retag the ch1 nodes to the approved layout (kind changes; convert removed heal nodes to the agreed types).
- Keep heal formulas for camp/shrine unchanged (we're changing COUNT and PLACEMENT, not per-heal amounts — unless the proposal recommends otherwise and dev approves).
- Preserve node ids where possible; report any id/label changes.
- Verify run flows start→boss; step numbering consistent; boss has a heal directly before it.
- `npm run typecheck` clean.

## Verify (after Part B)
- ~3–4 total healing nodes (camps + shrines combined), down from 9.
- Heals deliberately spaced; player HP pressure builds across the run (estimate: player reaches boss having needed to manage HP, not topped off constantly).
- Pre-boss heal guaranteed.
- Former heal nodes converted to sensible non-heal types (no awkward gaps).
- Camp/shrine heal amounts unchanged; run flows cleanly.
- `npm run typecheck` clean.

## Note
This couples healing density to the HP-bleed tuning — they're the same balance question. After applying: PLAY a full ch1 run and feel whether pressure builds right (often at 50–70% HP, tense but winnable, boss survivable with the pre-boss heal). Heal count/placement is the dial; tune from the full-run feel. Later chapters likely need the same healing-density pass once ch1 feels right.
