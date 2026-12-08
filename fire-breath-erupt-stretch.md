# Fire Breath: Projectile → Breath (Erupt-Stretch-Flare) — Isekai Dragons

**Problem:** the wired fire breath reads as a flying PROJECTILE (spawns offset, translates across, lands) — not a BREATH. It should: **erupt from the dragon's mouth, stretch/reach diagonally toward the enemy, and flare on impact at the enemy's base.** Layout is dragon-left, enemy-right.

**Approach (Path A — reuse current art):** the existing `fire.png` is a diagonal flame (head/dense-end at lower-left, plume upper-right). **Mirror it vertically (`scaleY: -1`)** so it reads top-left → bottom-right: dense mouth-end at the TOP-LEFT (the dragon's head), plume reaching toward the BOTTOM-RIGHT (the enemy's base). Then animate it as a breath, not a projectile. NO new art this pass — if the flipped diagonal reads badly in play, we regenerate as a horizontal stream (Path B) later.

Replace the current translate-fly animation with an **erupt → stretch → flare** breath animation.

---

## Stage 0 — Audit (no edits)
1. Re-read the current breath projectile code in `BattleScreen.tsx` (the `dragonBreathSrc` / `enemyBreathSrc` `Animated.View` overlays, `battleBreathProjectile*` styles, the `dragonBreathPulse`/`enemyBreathPulse` interpolations).
2. **Find the actual combatant layout positions.** Report:
   - The dragon combatant card and enemy combatant card — their on-screen positions/sizes and how they're laid out (side by side? the container flex direction, widths).
   - Where the **dragon sprite** sits within its card (so we can estimate the "mouth" anchor — roughly the upper area of the dragon, facing the enemy).
   - Where the **enemy sprite** sits (so the breath's far end / flare lands at the enemy's base).
   - Whether there's a shared arena container that spans BOTH combatants (a breath stretching from dragon to enemy ideally mounts in a container that covers the gap between them, not inside one card). Report if such a parent exists or if the breath must mount in one card and visually extend past its edge.
3. Report the plan: where to anchor the breath origin (dragon mouth), how far/which direction it stretches (toward enemy base), and how to mount it so it spans the gap. STOP and report before editing.

## Stage 1 — Rework the dragon breath animation
Change the dragon breath overlay from translate-fly to **erupt-stretch-flare**, driven by the existing `dragonBreathPulse` (extend its duration if needed — a breath should take ~600–800ms, slower than the current 400ms; report/adjust where the pulse timing is set).

- **Art orientation:** apply `scaleY: -1` to the fire image so the diagonal runs top-left (mouth) → bottom-right (enemy). Confirm the dense/bright end is at the mouth anchor after flipping.
- **Anchor (origin) at the dragon's mouth:** position the breath's origin at the dragon sprite's mouth area (upper, enemy-facing side), based on the audit's layout findings — NOT at an arbitrary card-edge offset.
- **Erupt → stretch:** animate the breath GROWING from the mouth toward the enemy. Use `scaleX`/`scaleY` (or width) growing from ~0.2 to full with the transform anchored at the mouth end (set the transform origin so it expands AWAY from the mouth toward the enemy, not from its own center). The breath should visibly *reach* across the gap, not slide as a rigid object.
  - Opacity: fade in fast at the start (erupt), hold during the stretch.
- **Flare on impact:** as the breath reaches full extension (pulse near end), add a brief flare at the enemy end — a scale-up pop and/or a bright flash overlay at the enemy's base — then fade out. Reuse the existing `enemyHpFlash` or proc-glow flash pattern at the enemy if convenient, timed to the breath's arrival.
- **Mount so it spans the gap:** per the audit, mount the breath in a container that lets it visually extend from the dragon's mouth to the enemy (a shared arena layer if one exists, or absolutely positioned to overflow toward the enemy). It must not be clipped to the dragon's card.
- Keep the existing rage-bar flash (secondary cue) if it still reads well alongside.
- `reducedMotion`: skip the stretch animation; optionally a brief static flare at the enemy, or just the existing bar flash.

## Stage 2 — Mirror for the enemy breath
- The enemy breath (enemy-right, firing at dragon-left) is the horizontal mirror: erupt at the enemy's mouth, stretch toward the dragon's base (bottom-LEFT direction), flare on the dragon.
- Apply the appropriate flips (`scaleX: -1` and/or `scaleY: -1`) so the art's mouth-end anchors at the enemy and the plume reaches the dragon.
- Same erupt-stretch-flare timing; flare on the dragon's base.

## Verify
- The fire breath now reads as a BREATH: it erupts from the dragon's mouth area, visibly stretches/reaches diagonally toward the enemy, and flares on impact at the enemy — it does NOT look like a discrete object flying across.
- It originates at the mouth (anchored to the dragon sprite position), not a random card edge.
- Slower, sustained timing (~600–800ms) so it "moves out onto" the enemy rather than snapping.
- Enemy fire breath mirrors correctly (erupts at enemy, reaches dragon).
- Non-fire elements still show nothing (fallback to bar flash); no crash.
- `reducedMotion` respected.
- `npm run typecheck` clean.

## Note
If the flipped-diagonal art still doesn't read as a breath (e.g. the shape looks like a flying head rather than an emanating stream), that's the signal to regenerate fire as a 16:9 horizontal stream (Path B) — dense bright source on one end, dispersing plume on the other, built to stretch along the mouth→enemy axis. But try Path A (flip + erupt-stretch-flare animation) first; the animation change alone may be enough to sell it. Tune origin position, stretch distance, duration, and flare intensity from feel once it's on screen.
