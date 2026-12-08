# Fire Breath Vertical Position Fix — Lower to Mid-Dragon — Isekai Dragons

**Issue:** the breath stream starts too HIGH — it originates near the top of the arena instead of at the dragon's mouth/middle. **Fix: lower the breath stream's vertical position to around the dragon's middle.** Horizontal position is correct — do NOT change left/right/width or the scaleX/translateX stretch logic. Vertical (`top`) only.

## Changes (style values in BattleScreen.tsx)
- `battleBreathStream` (base style, currently `top: 5`): change `top` to **`top: 95`** (drops the stream from near-top down toward the dragon's middle — the sprite is ~220px tall in a ~292px card, so mid is ~110; 95 puts the breath body centered around mid). 
- `battleBreathFlare` (currently `top: 140`): nudge to **`top: 150`** so the impact flare sits on the enemy at roughly the same vertical line the lowered stream now reaches. (Small adjustment — the flare was already near the lower-mid.)
- Leave everything else untouched: `left`/`right`/`width`/`height` on the stream, the dragon/enemy left-right offsets, the scaleX grow, translateX anchor, scaleY flip, opacity, and all horizontal logic.

## Verify
- The fire breath now originates around the dragon's middle (not near the top of the arena) and reaches across to the enemy.
- Horizontal travel/anchor unchanged (still erupts at mouth-side, stretches toward enemy).
- Flare lands on the enemy at roughly the breath's vertical line.
- Enemy breath (mirrored) also originates mid-height — since both use the same `battleBreathStream` base `top`, the enemy side moves with it; confirm the enemy breath still reads right vertically (if the enemy sprite sits at a different height, note it but it likely matches since both cards are the same height).
- `npm run typecheck` clean.

## Note
Pure vertical reposition — `top: 5 → 95` on the stream, `top: 140 → 150` on the flare. These are estimates; if 95 is slightly off in play (a touch high or low), the `top` value is the single dial — nudge ±15px to taste. Everything horizontal is already correct.
