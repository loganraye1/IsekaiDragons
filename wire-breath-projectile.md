# Wire Breath Projectile Art into Battle — Fire First, Element-Keyed — Isekai Dragons

**Goal:** the rage breath currently shows only a bar flash in the adventure battle. Wire a **breath projectile image** that flies from the breathing combatant toward the target, driven by the EXISTING `dragonBreathPulse` / `enemyBreathPulse` Animated.Values. Build it **element-keyed and general** (ready for all 5 elements) but only **fire** has art right now — every other element gracefully falls back to the current bar-flash (no crash, no missing-image box).

**Asset is ready:** `assets/effects/breath/fire.png` exists as a transparent cutout PNG. Other elements' files do NOT exist yet — the code must NOT `require()` them (a require pointing at a missing file crashes Metro).

**Reuse the proven pattern:** the audit found the auto-battle's `FireBreathCombatVisual` already mounts an absolutely-positioned Animated overlay driven by a breath pulse. Copy that mounting/animation approach for the adventure battle's projectile.

---

## Stage 0 — Audit (no edits)
1. Confirm `assets/effects/breath/fire.png` exists. Report its presence/path. (If absent, STOP and tell the dev — do not add a require to a missing file.)
2. Re-read in `BattleScreen.tsx` (the adventure battle component, NOT the auto-battle `FireBreathCombatVisual`):
   - `dragonBreathPulse` / `enemyBreathPulse` Animated.Values — how they fire (on `currentRageState.dragonBreath` / `.enemyBreath`), their current 1→0 timing, and that they currently only drive `styles.battleRageFlash` opacity.
   - The dragon combatant card and enemy combatant card containers — their layout/position, where the sprites mount, zIndex/layering, so a projectile can be absolutely positioned over/between them.
   - How `dragonElement` / the enemy's element are available in this component (for keying which breath art to use).
3. Confirm the auto-battle particle overlay mounting pattern (absolute position, pointerEvents="none", Animated transforms) to mirror it.
4. Report the plan before editing.

## Stage 1 — Breath art registry (safe, fire-only)
- Create a new constants file, e.g. `src/constants/breathArt.ts`:
  ```ts
  import type { ImageSourcePropType } from "react-native";
  import type { DragonElement } from "../types";

  // Only elements with real cutout art are registered. Others intentionally absent → fallback.
  const BREATH_ART: Partial<Record<DragonElement, ImageSourcePropType>> = {
    fire: require("../../assets/effects/breath/fire.png"),
    // water/earth/dark/light: add when their cutout PNGs exist
  };

  export function getBreathArt(element: DragonElement | null | undefined): ImageSourcePropType | undefined {
    if (!element) return undefined;
    return BREATH_ART[element];
  }
  ```
  - ONLY `require()` fire — do NOT add lines for elements whose files don't exist.
  - Adjust the relative path to match the file's actual location from the constants folder.
- **Checkpoint:** typecheck. STOP, report.

## Stage 2 — Mount the projectile, driven by the breath pulse
- In the adventure `BattleScreen`, add a breath-projectile overlay for each side (dragon breath → travels toward enemy; enemy breath → travels toward dragon).
- **Driven by the existing pulse Animated.Values** — no new trigger needed; `dragonBreathPulse`/`enemyBreathPulse` already fire at the breath moment. Use them to drive the projectile's opacity AND a translate (and optional scale) so the image flies across.
- **Dragon breath projectile:**
  - `source = getBreathArt(dragonElement)`. **If undefined (no art for that element), render NOTHING new** — the existing bar-flash still plays (fallback). Only render the projectile `<Animated.Image>` when art exists.
  - Mount as an absolutely-positioned `Animated.Image`, `pointerEvents="none"`, layered over the battle scene (high zIndex), sized ~120–160px (tune).
  - Animate from the dragon's side toward the enemy's side using the pulse: e.g. `translateX` interpolated from dragon position → enemy position, `opacity` from the pulse (visible during flight, fades at end), optional `scale` up slightly on "impact." Match the breath art's diagonal orientation (it travels lower-left → upper-right, which suits dragon-left → enemy-right).
- **Enemy breath projectile (symmetric):**
  - `source = getBreathArt(enemyElement)`. Same fallback. Travels enemy → dragon (flip translate direction; the image can be horizontally flipped via `scaleX: -1` if needed for orientation).
- Keep the existing `battleRageFlash` bar flash as-is (it's a nice secondary cue; the projectile is additive). Or, if it looks redundant with the projectile, the dev can decide later — for now keep both.
- **reducedMotion:** if reducedMotion is on, skip the flight animation — either show the projectile briefly at the target (static) or just keep the existing flash. Don't animate motion under reducedMotion.
- **Checkpoint:** typecheck.

## Verify
- When the dragon's fire breath fires in an adventure fight, the fire breath PNG flies from the dragon toward the enemy, fading/scaling per the pulse — visible and readable.
- A non-fire dragon (e.g. water) shows NO projectile (art absent) but still gets the existing bar-flash — no crash, no missing-image box, no black rectangle.
- Enemy fire breath (if a fire enemy) mirrors toward the dragon.
- The projectile is `pointerEvents="none"` and doesn't block touches.
- reducedMotion: no flight animation; existing cue still plays.
- `npm run typecheck` clean at each checkpoint.

## Note
This proves the full breath-art path with ONE element. Once fire looks good in play, adding the other four is purely: make the cutout PNG → drop it in `assets/effects/breath/` → add one `require()` line to `BREATH_ART`. No engine changes. The projectile system is element-general from day one; only the art catalog grows.
After it works: tune the flight (duration, size, translate distance, scale-on-impact) from feel — the breath should read as a fast, punchy projectile, not a slow drift.
