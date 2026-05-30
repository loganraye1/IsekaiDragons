# Fix Broken Skill Draft — Empty Body / Stale Render Path — Isekai Dragons

**Bug:** the skill draft correctly **fires on level-up** (the mechanic works — the "CHOOSE A SKILL" card appears), but its body is **empty** — header ("Choose a skill" / "Pick one run skill for the road ahead.") renders, then a blank void where the 3 skill options should be. The pick is a dead end → can't continue a run.

**Key insight from the dev:** the skill happens on level-up but it's "stale event coding" — i.e. the card may be rendered by an **old/disconnected component or code path** that no longer wires up to the live skill-offer data, OR the offer data it reads is empty/mismatched. So the body renders nothing because `offeredSkills` resolves to an empty array (or the wrong source). This is likely NOT a reel-geometry CSS problem — it's a data/wiring problem.

---

## Audit first, then report (no edits) — find the REAL render path
1. **Which component actually renders the level-up skill draft?** There may be more than one skill-draft-ish component (a level-up version vs an event/Fire-skill version). The recent reel work edited `AdventureSkillDraftCard` (reads `state.lastSkillDraftOffer`). But the screenshot fires **on level-up** — confirm: does level-up populate `state.lastSkillDraftOffer`, or does it use a DIFFERENT field/component (e.g. `runLevel.pendingLevelUpCards`, a `selectLevelUpCard` flow, or a separate "choose a skill" card)? Trace the level-up path in the reducer to the exact component that draws this card.
2. **Where does the empty body come from?** In whichever component renders it: what populates the options list? If it's `AdventureSkillDraftCard`, `offeredSkills = offer.skillIds.map(... dragonSkillDrafts.find ...)`. Report whether `offer.skillIds` is populated on level-up, and whether `dragonSkillDrafts.find` resolves them (an id mismatch → `.filter(Boolean)` → empty array → empty card body). 
3. **Is there a mismatch between level-up data and the component reading it?** The core suspicion: level-up sets one field (e.g. `pendingLevelUpCards`) but the rendered component reads another (e.g. `lastSkillDraftOffer`), so the card shows with no options. OR the skill ids on the offer don't exist in `dragonSkillDrafts` (renamed/removed), so every lookup fails. Confirm which.
4. Report the exact disconnect (component + the field/source that's empty or mismatched) BEFORE editing.

## Fix
Based on the audit, reconnect the render to live data:
- **If two components/fields are crossed** (level-up populates X, the card reads Y): point the rendered card at the field level-up actually populates, so its options list is non-empty.
- **If skill ids don't resolve** in `dragonSkillDrafts` (stale/renamed ids): fix the id source so the lookups succeed and 3 skills resolve.
- **If it's a dead/old component** still mounted: ensure level-up renders the CURRENT skill-draft component (the one with the reel + effect chips), wired to the live offer.
- Preserve: the spinning reel, effect-number display, reroll hook, reducedMotion — but the FIRST priority is that 3 tappable skills render and the run can continue. If the reel makes diagnosis hard, it's fine to confirm the data renders first, then layer the animation.

## Verify
- On level-up, the "CHOOSE A SKILL" card shows **three tappable skills** (name + trigger + effect), not an empty void.
- Tapping one applies the skill and the run continues — the dead end is gone.
- Works in reducedMotion on and off.
- `npm run typecheck` clean.
- **Most important: level-up skill pick is completable — a run is no longer blocked.**
