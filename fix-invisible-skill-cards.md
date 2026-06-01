# Skill Cards Render Invisible (opacity 0) — Animation Bug, Data Is Fine — Isekai Dragons

**DEFINITIVELY DIAGNOSED via debug log.** The skill draft data is 100% correct:
- `skillIds: ["earth-crystal-break", "gold-hoardflare", "ancient-rune-cycle"]` — 3 valid ids
- `offeredSkillsLength: 3` — all resolve in `dragonSkillDrafts`
- `offeredSkills` maps all 3 correctly
- The component (`AdventureSkillDraftCard`) mounts and runs (`SKILL DRAFT DEBUG` prints)

**So the cards ARE being rendered with real content — they're just not VISIBLE.** The bug is in the stagger reveal animation: the 3 cards each use a per-card `Animated.Value` for opacity that initializes to 0, and the `useEffect` that animates them to 1 is NOT running (or not completing), leaving the cards stuck at opacity 0 = invisible. The "empty boxes" are fully-formed cards rendered transparent.

This is purely a render/animation fix. Do NOT touch data, offer creation, `pickSkillDraftCards`, or guards — all confirmed working.

---

## Audit (brief — go straight to the animation)
1. Read `AdventureSkillDraftCard` — specifically the `cardAnims` array of `Animated.Value`s, their initial values, and the `useEffect` that runs the `Animated.stagger`/`parallel` to animate them 0→1.
2. Identify why the cards stay at opacity 0:
   - Does the `useEffect` actually fire? Check its dependency array (`[skillKey, reducedMotion]` or similar) — does `skillKey` change/exist when the card mounts? If the effect's deps don't trigger on mount, the anim never starts.
   - Is `reducedMotion` involved? If `reducedMotion` is false, cards init to 0 and rely on the effect; if the effect doesn't run, they're stuck invisible.
   - Is there a mount-order issue (effect runs before/after the cards, anim value not connected)?
   - Is `useNativeDriver` on opacity conflicting with anything?
3. Report the exact reason the opacity never reaches 1.

## Fix — guarantee the cards are visible
The safest fix given this saga: **make the cards visible by default and treat animation as enhancement, not a gate.**
- Initialize the card opacity `Animated.Value`s to **1**, not 0 — so if the animation never runs, cards are still fully visible. Then, if animating, set to 0 and run the stagger *only* when the effect confirmably fires. (i.e., visible is the default state, fade-in is the optional flourish.)
- OR simplest: ensure the `useEffect` reliably fires on mount/offer-change and animates 0→1. But given the history, defaulting-to-visible is more robust — a broken animation should never hide content.
- Verify the effect dependency actually triggers when the draft appears.
- Keep `reducedMotion` support (instant visible) and the reroll hook.

**Priority: cards MUST be visible. Animation is secondary.** If there's any doubt, make them render at full opacity with no animation, then layer the stagger back only if it provably works.

## Verify
- The "Choose a skill" draft shows **3 visible, readable, tappable skill cards** (name + trigger + effect) — Crystal Break / Hoardflare / Rune Cycle for the logged earth dragon.
- Cards are visible even if the animation doesn't run (opacity defaults to 1, or the effect reliably fires).
- Tapping a card applies the skill, run continues.
- reducedMotion still works.
- **Remove the `SKILL DRAFT DEBUG` console.log and the `REAL SKILL DRAFT` console.log** — both temporary debug logs, no longer needed.
- `npm run typecheck` clean.

## Note
This was the actual bug the entire time: the data and logic were always correct; the stagger animation left the cards at opacity 0. The earlier "log doesn't print" observation was a misread — the component does mount. Make content visible-by-default so animation can never hide it again.
