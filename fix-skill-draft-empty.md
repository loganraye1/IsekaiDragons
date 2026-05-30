# Skill Draft Renders Empty With Valid Data — Strip the Reel — Isekai Dragons

**Status:** the stale-save fix (validating `lastSkillDraftOffer` skillIds on hydrate) is banked and correct, but a **separate** bug remains. Confirmed: after a full force-close (stale save cleared on re-hydrate), the skill draft at stop 7 is **STILL empty**. So a **freshly generated, valid offer renders empty** — the 3 skills resolve fine, but the body shows nothing. The cause is the **reel layout itself** (the clipped-window + translated-strip rewrite in `AdventureSkillDraftCard`), which renders an empty window even with valid data.

**Decision: drop the fragile reel. Replace it with a simple, guaranteed-visible picker.** The reel has now caused two rounds of breakage and is blocking playtesting. A working picker that always shows the 3 tappable skills is worth far more than a spinning animation right now. We can revisit a spin later, built more carefully.

---

## Audit first, then report (no edits)
1. Read the current `AdventureSkillDraftCard` (the reel version: `reelSpin`, `stripTranslateY`, `skillReelWindow` with `height: SKILL_CARD_HEIGHT` + `overflow: hidden`, the strip of copies + real Pressable).
2. Confirm the data IS valid for a fresh offer: log/trace that `offeredSkills` resolves to 3 real skills (it should — `createEliteSkillDraftOffer` pulls live IDs). Confirm the empty body is a **layout/clipping** problem, not a data problem (the data is there; the window is hiding it).
3. Report the specific layout failure (most likely: `skillReelWindow` height 70 + overflow hidden + strip translated such that the visible 70px slice is empty/between cards; or content taller than 70px clipped to nothing).

## Fix — replace reel with a plain visible picker
Rewrite the card body to render the 3 skills as **simple, always-visible tappable cards** — like the working version before the reel (a row/grid of 3 cards, each showing name + trigger + effect, tappable → `selectActiveSkill`). Specifically:
- **Remove** the clipped window (`skillReelWindow` / `overflow: hidden`), the translated strip, the `Array.from({length: SKILL_REEL_PASSES})` copies, and the `reelSpin`/`stripTranslateY` machinery.
- Render each offered skill as ONE tappable card (no strip, no clipping), in the existing 3-up grid layout. Let cards size to their content (name + trigger + effect) — no forced 70px height that clips.
- **Keep:** the `selectActiveSkill` dispatch, the effect-number display (`activeBonus.combatEffect`), the reroll-slot comment, and `reducedMotion` handling (now trivial — there's no animation to gate).
- **Optional gentle animation that CANNOT render empty:** if you want a touch of motion, a simple opacity/scale fade-in on the 3 cards (`Animated.timing` on opacity 0→1) is fine — but the cards must be in normal layout flow (no clipping window), so even mid-animation or if animation fails, they're present and tappable. Do NOT reintroduce a clipped translated strip.

## Verify
- On the skill draft (stop 7 and any level-up/elite draft), the card shows **3 tappable skills** (name + trigger + effect) — never an empty body.
- Tapping applies the skill via `selectActiveSkill` and the run continues.
- Works with a FRESH run (not just cleared saves) — generate an offer this session and confirm it renders.
- reducedMotion on/off both show the skills.
- `npm run typecheck` clean.
- **A run can be completed start to finish with no empty-draft dead end.**

## Note
Keep the reroll-slot comment so the future reroll feature still has its anchor. The spinning reel is shelved, not forgotten — if revisited, it must be built so the skills render in normal layout flow first, with the spin as a non-destructive overlay, never a clipping window that can hide them.
