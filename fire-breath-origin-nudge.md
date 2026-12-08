# Fire Breath Origin Nudge — Lower & Left — Isekai Dragons

**Issue:** the breath reads correctly now, but the ORIGIN (where it erupts) should be ~30px lower and ~20px to the left. The reach/flare on the enemy end is correct — do NOT move the flare. Origin position only.

## Changes (BattleScreen.tsx styles)
- `battleBreathStream` (base, currently `top: 95`): → **`top: 125`** (~30px lower).
- `battleBreathStreamDragon` (currently `left: 10`): → **`left: -10`** (~20px further left).
- **Do NOT change** `battleBreathFlare` / `battleBreathFlareDragon` (the enemy-side impact stays where it is — currently `top: 150`, `left: 250`).
- **Do NOT change** the `width`/`height`, the scaleX grow, scaleY flip, or opacity.

## Important — verify the left-anchor still pins after the shift
The dragon breath uses `translateX` interpolation `dragonBreathTX = dragonBreathPulse.interpolate({ inputRange: [0,1], outputRange: [140, 11] })` to keep the mouth-end pinned while `scaleX` grows the stream rightward. Moving the container `left` shifts the whole element; the translateX pin logic should still work relative to the new position (it's relative to the element, not absolute screen coords). **Confirm** the breath still erupts from a fixed origin and grows toward the enemy (doesn't drift or detach from the new origin). If the shift makes the resting position look off, the `11` resting offset is the fine-tune dial — report if it needs adjusting, don't guess.

## Enemy breath
- The enemy breath shares `battleBreathStream` base `top`, so it also drops 30px — confirm the enemy breath origin still reads right at the new height (likely fine since cards are equal height). Its horizontal is set by `battleBreathStreamEnemy` (`right: 90`) — leave that unchanged unless the enemy origin now looks off, in which case report.

## Verify
- Dragon breath erupts ~30px lower and ~20px left of before — sits better on the dragon's mouth/body.
- The breath still stretches toward the enemy and the flare still lands on the enemy (flare unmoved).
- Left-anchor pin intact (origin fixed, grows rightward, no drift).
- Enemy breath still reads right at the new height.
- `npm run typecheck` clean.

## Note
Pure origin reposition: stream `top 95→125`, dragon `left 10→-10`, flare untouched. If slightly off in play, `top` and `left` are the dials (±10px). Everything else is correct.
