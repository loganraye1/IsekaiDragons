# Combat Readability — Pass 1: Speed Controls + Pacing + Flash Cues + Floating Numbers — Isekai Dragons

**Goal:** make combat legible and watchable so the new systems (procs, statuses, breaths, curses) can be SEEN and playtested. No new art this pass — everything uses existing UI (HP bars, badges, numbers) plus flash/pulse/float effects. Sprite-based attack animations (dragon lunges, projectiles) are a SEPARATE later pass gated on art assets — do NOT attempt them here.

Four parts: (1) speed controls 1x/2x/3x, (2) readable base pacing, (3) flash/pulse cues on existing elements, (4) floating damage/status numbers.

---

## Stage 0 — Audit (no edits)
1. **The replay timing mechanism.** In `BattleScreen.tsx`, find how the battle replay advances — the timer/`useEffect` that increments `currentExchangeIndex` through `battleEvents`, and the delay constant (the ~650ms per-event noted earlier). Report exactly where the per-exchange delay lives and how it's set.
2. **The exchange event structure.** Report `BattleExchangeEvent` fields (playerDamage, enemyDamage, dragonRage, statuses, etc.) — these drive what to flash/float. Confirm we can tell per event: damage dealt to each side, a status newly applied, a proc/breath firing.
3. **Existing animation patterns.** Report how the rage-bar flash / breath pulse currently works (there's a `dragonBreathPulse` / `enemyBreathPulse` Animated.Value). Reuse this pattern for new flashes. Confirm `reducedMotion` is respected and where it's read.
4. **HP bar + badge components.** Report the HP bar fill and `StatusBadgesRow` so we can add a flash on HP change and a pop on new badge.
5. Report the plan before editing.

## Stage 1 — Speed controls (1x / 2x / 3x)
- Add a battle replay speed state (default 1x). The per-exchange delay = `BASE_DELAY / speed`.
- Add a small control in the battle UI: three buttons (1x / 2x / 3x) or a single cycling button, clearly showing current speed. Place near the fight HUD, unobtrusive.
- Changing speed mid-replay takes effect immediately (next tick uses new delay).
- Persist the choice for the session if easy (a module/state var), so it doesn't reset every fight — optional, report.
- **Checkpoint:** typecheck. Speed buttons change replay pace. STOP, report.

## Stage 2 — Readable base pacing
- Set `BASE_DELAY` (the 1x speed) to a comfortable, readable value so each event registers — recommend ~700–900ms per event at 1x (tune to feel; the point is 1x should be watchable, 2x brisk, 3x skim). Report the chosen value.
- Ensure 15-round fights remain reasonable: at 3x they should be quick to skim. (No round-cap change — just the per-event delay.)
- **Checkpoint:** typecheck. STOP, report.

## Stage 3 — Flash/pulse cues on existing UI (no new art)
Using the existing Animated.Value pulse pattern (like breath pulse), add subtle cues, all `reducedMotion`-aware (skip/instant when reduced motion is on):
- **HP bar flash** when a combatant takes damage this exchange (quick red/white flash on the bar that lost HP).
- **Status badge pop** when a status is newly applied (badge scales up briefly on first appearance) — burn/poison/freeze/curse/blessing all benefit.
- **Proc/breath flash** when a proc or breath fires this exchange (a brief glow/pulse on the acting combatant or the relevant readout) so the player notices "something special happened."
- Keep all cues SUBTLE and SHORT — enhancement, never blocking. The replay must still advance on its timer regardless of whether a cue plays. (Lesson: animation never gates progression or visibility.)
- **Checkpoint:** typecheck. STOP, report.

## Stage 4 — Floating damage / status numbers
- When an exchange deals damage, float a number up from the struck combatant (e.g. "-42" rising and fading) — color by source if easy (normal hit white, crit yellow, burn/poison the status color, proc a distinct tint).
- When a status is applied, optionally float its label ("Poisoned!", "Frozen!", "+20% Curse") briefly.
- Floating numbers are positioned over each combatant; multiple in one exchange can stack/offset so they don't fully overlap.
- `reducedMotion`: show the number briefly without motion (or a static tick) rather than the rising animation.
- Driven entirely from the current exchange's data (damage values, statuses) — no new data needed if `BattleExchangeEvent` already carries per-side damage; if it doesn't carry what's needed, report and add minimal fields.
- **Checkpoint:** typecheck.

## Verify
- 1x/2x/3x buttons work; 1x is comfortably readable, 3x skims fast; mid-fight changes apply immediately.
- HP bars flash on damage; status badges pop when newly applied; procs/breaths give a noticeable cue.
- Floating numbers appear over combatants on damage, colored sensibly; status labels float on application.
- Everything is `reducedMotion`-aware (cues become instant/static, replay still advances).
- The replay always progresses on its timer; no cue can stall or hide combat.
- Procs/statuses are now clearly visible in play (the whole point — you can SEE Sparks fire, poison stack, curse apply).
- `npm run typecheck` clean at each checkpoint.

## Flag (separate later pass — do NOT build now)
- **Sprite-based attack animations** — dragon lunge frames, projectile sprites per element, breath visuals. These need ART ASSETS that don't exist yet. Spec + build when the dev provides the art (same as the deferred rage-breath asset spec). This pass deliberately uses only flash/pulse/float on existing UI.

## Note
This pass makes combat watchable and tunable WITHOUT art — the readability needed to finally playtest the proc/status systems. After it lands: PLAY at 1x, watch procs fire and statuses stack, judge the feel and balance. Then tune. The sprite-animation layer comes later when art exists.
