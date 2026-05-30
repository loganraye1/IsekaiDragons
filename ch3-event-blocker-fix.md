# Chapter 3 Event Blocker Fix — Isekai Dragons

**Symptom:** in **chapter 3**, an event node can't be completed — the run can't proceed past it (soft-lock). Likely stale/legacy code in that chapter's content, or a choice that no longer resolves after recent changes (retired `evolution` reward, enemy-roster swap, reward-flow rework).

---

## Audit first, then report (no edits)
1. **Map chapter 3** to its `difficultyId` (via `adventureDifficultyOrder` / `adventureDifficultyDefinitions`, `chapter === 3`).
2. **Enumerate ch3's nodes** for its steps (shared base steps + any ch3-specific nodes). For each **event** node (shrine/camp/shop/treasure with choices), verify:
   - It has at least one valid, selectable choice that resolves via `resolveAdventureChoice`.
   - Selecting a choice **advances the run** (resolves `pendingNodeId` → next stop, increments step, doesn't throw or no-op).
   - No choice/handler references **retired content** (the `evolution` reward path, removed encounters, old fields/mechanics) in a way that breaks resolution.
3. **Hunt for "old code"** specifically: legacy ch3-specific branches/overrides (the way ch1 had a hardcoded 60-stop floor and `chapterOneExtendedStops` dead code), hardcoded step logic, or nodes referencing removed enemies/fields.
4. Identify the **exact node** and the **exact reason** the run can't proceed. Report it before fixing.

## Fix
- Make the blocking event **resolvable** so the run proceeds: repair the broken choice/handler, remove/replace the legacy code, or fix the malformed node — minimal change to unblock.
- Don't broadly rewrite ch3 content; just restore progression.

## Verify
- Walk ch3 from start to finish: every event resolves and advances to the next stop; no soft-lock.
- The previously-blocking event now completes.
- Other ch3 stops still behave.
- `npm run typecheck` clean.

## Flag (don't fix beyond ch3 yet)
If the root cause is shared — e.g. the retired `evolution` reward or a legacy pattern breaking choice resolution — report whether the **same pattern exists in other chapters' events**, but only fix ch3 here. We'll address any others as a separate pass once we know the scope.
