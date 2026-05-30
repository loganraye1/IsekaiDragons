# Skill-Draft Reel Animation — Redo as Vertical Spin — Isekai Dragons

**Context:** `AdventureSkillDraftCard` in `AdventureScreen.tsx` was just rebuilt, but the animation came out as a **slide-up stagger** (cards drop in one by one). We want a **vertical spinning reel** instead: the 3 offered skills cycle/blur upward fast, decelerate, and **settle** showing all three in their slots — then the player taps one. Everything else from the last pass stays (mechanic untouched, effect numbers showing, reroll hook, reducedMotion).

**Only the animation changes.** Do NOT touch: the `selectActiveSkill` dispatch, the effect-number display (`activeBonus.combatEffect`), the reroll-slot comment, or the offered-skills data flow.

---

## Audit first (no edits)
- Re-read the current `AdventureSkillDraftCard` (around line 601): the `anim0/1/2` refs, the `skillKey`-keyed `useEffect`, the stagger spin, and the per-card `Animated.View` with the slide-up `translateY`.
- Confirm `Animated` + `Easing` are already imported (they are, from the last pass).
- Report the plan before editing.

## Build — vertical reel
Replace the slide-up stagger with a vertical spinning reel. Design intent:

- **The reel spins the 3 skills vertically.** Conceptually a vertical strip containing the skill cards repeated several times (e.g. the 3 skills listed 3-4× in a column) that translates upward fast, blurs/streaks, then decelerates and lands so the final 3 cards sit in their slots. Because there are only 3 real options, the reel **cycles those same 3 repeatedly** during the spin — no decoy/filler skills, no random landing. It always settles on the same 3 (the player still chooses after).
- **Motion:** one continuous vertical translate with `Easing.out` deceleration (a long ease-out so it whips fast then eases to a stop — the slot-machine "settle"). Drive it with a single `Animated.Value` (0→1) mapped to the vertical offset of the strip, rather than 3 separate per-card anims.
- **Blur/streak feel (optional but desired):** during fast motion, a slight opacity reduction or motion-streak on the cycling cards sells the speed; full opacity + crispness once settled. Keep it cheap — opacity interpolation is fine; don't add real blur libraries.
- **Settle:** ends with all 3 skill cards static, fully visible, tappable, in their normal layout — identical end-state to now (name + trigger + effect, tappable → `selectActiveSkill`).
- **Timing:** quick — total spin+settle ≤ ~1.2s (it's a frequent in-run moment; a named constant for the duration). Faster than a real casino spin.
- **reducedMotion:** if on, skip the reel entirely — cards appear settled immediately (same as the current reduced-motion path).
- **Re-runnable for reroll:** keep the spin keyed on `skillKey` so a future reroll (changing `skillIds`) re-triggers the reel — same as now. Don't break that hook.

Implementation note: a vertical reel is usually a tall inner strip inside a fixed-height clipping container (`overflow: hidden`) that translates Y. The strip holds the cards repeated enough times to spin past, landing offset so the real 3 are in view at rest. Use whatever's cleanest in RN `Animated`; the end-state layout must match the current 3-slot grid so surrounding layout is undisturbed.

## Verify
- The skill draft now shows a **vertical spinning reel**: the 3 skills cycle upward fast, decelerate, settle into their slots.
- After settling, all 3 are tappable; tapping dispatches the same `selectActiveSkill` — mechanic unchanged.
- Each settled card still shows name + trigger + effect numbers.
- Spin is quick (≤~1.2s) and doesn't feel tedious on repeat.
- reducedMotion skips the spin (cards appear settled).
- The `skillKey`-keyed re-trigger (for future reroll) still works.
- `npm run typecheck` clean.

## Note
The frontend-design skill failed to load last pass ("Unknown skill: frontend-design") — if it's available now, read it for the reel's visual treatment; if not, match the existing skill-card styling (the `skillReelCard*` styles added last pass) so the reel stays on-theme.
