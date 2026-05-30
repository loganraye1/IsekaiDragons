# Skill-Draft Roulette Wheel — Isekai Dragons

**Replace the presentation of the skill-draft card** (the "CHOOSE A SKILL — Pick one run skill" card with three flat options: Sunbeam Lance / Halo Guard / Aurora Renewal) with a **spinning wheel/reel** that rotates through the offered skills, settles, and then lets the player **tap one to choose**. The player still picks — the spin is presentation/flourish, NOT a randomizer. The underlying draft mechanic (which 3 skills are offered, how the choice is applied) is unchanged.

**This is a UI build only.** Do not touch the draft logic in game.ts (which skills get offered, `selectActiveSkill` / `selectLevelUpCard` / whatever applies the pick). Only the component that renders the choice changes.

---

## Audit first, then report (no edits)
1. **Find the current skill-draft card component.** The "CHOOSE A SKILL" card — likely `AdventureSkillDraftCard` in `AdventureScreen.tsx` (the screenshot shows it rendering when `state.lastSkillDraftOffer` is pending). Report: where it gets its 3 options, what data each option carries (label, trigger text, and — importantly — does it carry the skill's actual *effect* / stat numbers, or only the trigger condition like "After a CRIT"?), and how a pick is dispatched.
2. **Confirm the mechanic is separable from the view.** The list of 3 offered skills and the dispatch-on-pick must be reusable as-is — the wheel is a new way to *display + select*, calling the same dispatch. Confirm no draft logic lives in the component itself (if it does, note what would need to stay).
3. **Effect data.** Does each skill have its effect available (damage %, heal amount, proc chance, etc.), or only the trigger string? Report — the wheel result should show what the skill *does*, not just when it fires.
4. **Read the frontend-design skill** (`/mnt/skills/public/frontend-design/SKILL.md`) before building — this is an animated component and must match the app's existing visual language (the dark/gold theme in the screenshots).
5. Report the wheel structure, animation approach, and how it reuses the existing dispatch before editing.

## Build
- **Spinning reel:** the 3 offered skills rotate/spin past (reel or wheel motion), decelerate, and settle showing all three. Use React Native's `Animated` (the codebase already uses it — check existing animation patterns like the egg/hatch or battle animations for the house style). Respect `state.settings.reducedMotion` — if reduced motion is on, skip the spin and present the three options directly.
- **Player still chooses:** after the reel settles, the three skills are tappable. Tapping one dispatches the **same action the current card dispatches** (reuse it verbatim). The spin does not pick for the player.
- **Show effect, not just trigger:** each settled skill displays its name, trigger ("After a CRIT"), AND its actual effect/numbers if available. If the effect data exists, surface it; if only trigger text exists today, flag that the skill data needs effect fields (don't fabricate numbers).
- **Quick:** the spin should be fast (a brief flourish, ~1-1.5s), not a long casino spin — it's a frequent in-run moment, so it must not become tedious on repeat. Make the duration a named constant.
- Keep it inside the existing card container / layout slot so surrounding screen layout is undisturbed.

## Verify
- The skill draft now presents as a spinning reel that settles on the 3 offered skills, then the player taps one.
- Tapping applies the skill via the **same** dispatch as before — the mechanic is unchanged (same skills offered, same effect applied).
- Each skill shows its effect, not just its trigger condition (or it's flagged that effect data is missing).
- `reducedMotion` skips the spin and shows the options directly.
- The spin is quick (~1-1.5s) and doesn't block or feel tedious on repeat.
- `npm run typecheck` clean.

## Flag (don't build)
- If skills currently have NO effect/number data (only trigger strings), note it — surfacing real effect numbers would need a small data addition, handled as a follow-up (same display==application principle as the event cards).
- A live rage meter / other combat visuals are separate — this is the skill picker only.
- **Reroll (NEXT pass, confirmed coming, rule decided):** later, the player will be able to **reroll the offered skills**. **Number of rerolls available = the player's total evolutions** (for now). So a hatchling (0 evolutions) gets 0 rerolls; once evolved to drake (1), 1 reroll per draft; etc. — confirm in the audit what field tracks evolution count / stage progression so the reroll count can read from it. Do NOT build reroll this pass, BUT: build the wheel so a reroll control slots in cleanly — leave layout room for a small "Reroll (N left)" affordance near the wheel, and structure the offered-skills list so it can be regenerated and re-spun without rebuilding the component. A reroll = regenerate 3 options → spin again → settle → tap, so keep the spin path re-runnable. Report where a reroll dispatch + the evolution-count availability read would wire in.
