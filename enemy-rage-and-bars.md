# Enemy Rage + Dual Rage Bars — Isekai Dragons

**Goal:** make rage a two-sided, visible combat system. Three connected pieces, built as **three sequential stages with a typecheck checkpoint between each** — do NOT write all three at once. If a stage fails, stop and report before moving on.

1. **Enemy rage** — enemies (esp. bosses) build rage and cast breaths too, reusing the existing side-agnostic `tickRageAndCast`.
2. **Surface rage per-round** — emit both combatants' rage levels into the round log so the UI can read them.
3. **Dual rage bars** — dragon + enemy rage bars below the HP bar, filling round-by-round as the fight animates, emptying when each side's breath fires.

---

## Stage 0 — Audit (no edits)
- Confirm `tickRageAndCast(currentRage, hitLanded, hitTaken, gainMultiplier, attackStat, element, targetAlive)` signature and that it's side-agnostic (lives outside `createBattle`).
- Find the round loop in `createBattle`: where the dragon's rage is ticked, where per-round damage for both sides is computed, and how round events get pushed to the log (`rounds[]`). Report the round-event shape — is it a plain string, or structured data the animation parses?
- Find how `BattleScreen` replays the log (the `getBattleExchangeEvents` parse + setInterval). Report whether round events can carry extra numeric fields (rage levels) or if it's string-only (regex-parsed) — this determines how stage 2 surfaces rage.
- Find the HP bar render in `BattleScreen` — where the dragon HP bar and enemy HP bar live, so the rage bars sit directly below each.
- Read `frontend-design` skill before stage 3.
- Report all findings and the plan for each stage before editing.

---

## Stage 1 — Enemy rage (combat logic)
- Add a second `tickRageAndCast` call in the round loop for the **enemy**, mirroring the dragon's: enemy gains rage from landing hits on the dragon + taking hits, casts its breath at full (modest damage to the dragon, scaled off enemy attack), resets.
- **Per-enemy config on the `Encounter` type:** add optional fields so enemy rage varies by enemy/boss — e.g. `rageGainMultiplier?` (default 1) and `rageBreathMult?` (breath strength). Bosses can have **slower fill, harder hit** (lower gain multiplier, higher breath mult). Default values for enemies without config = same behavior as the dragon's base. Add the fields; populate aurora-warden (the ch1 boss) with a "slow fill / hard hit" profile as the first example; leave other enemies on defaults.
- Enemy breath pushes its own log line ("Enemy rage erupts — <name> breath hits for N!").
- **Checkpoint:** typecheck. Report the enemy-rage proc math for a normal fight and the boss (how often each side procs, damage). Confirm enemy rage doesn't trivially kill the player or make the boss unwinnable. STOP and report before stage 2.

## Stage 2 — Surface rage per-round (data pipeline)
- Make each round event carry **both** combatants' rage levels at that round (dragon rage 0-100, enemy rage 0-100), plus a flag when a breath fired that round (so the bar can empty/flash). Use whatever shape stage 0 found the log uses — if string-only, extend to structured events; if already structured, add fields.
- Ensure `BattleScreen`'s replay parse reads these new fields without breaking existing HIT/HURT parsing.
- **Checkpoint:** typecheck. Confirm the round events now expose rage progression and the existing animation still works. STOP and report before stage 3.

## Stage 3 — Dual rage bars (UI)
- Render two rage bars: **dragon rage directly below the dragon HP bar**, **enemy rage directly below the enemy HP bar**. Match the app's dark/gold visual language (per frontend-design skill).
- The bars fill round-by-round as the replay animates (driven by the per-round rage from stage 2), and **empty (with a small flash/pulse) when that side's breath fires**.
- Respect `state.settings.reducedMotion`: if on, show rage as a static fill that snaps to values rather than animating.
- Visually distinguish rage from HP (different color — rage reads as a "charge" meter, e.g. amber/orange vs HP's red/green). Keep it compact — a thin bar under each HP bar, not a big element.
- **Checkpoint:** typecheck.

---

## Verify
- Enemy rage fills and casts breaths; the ch1 boss uses a slow-fill/hard-hit profile distinct from trash enemies.
- Both rage bars are visible below their respective HP bars and fill as the fight animates.
- Each bar empties/flashes when that side's breath fires, then resumes filling.
- reducedMotion shows static rage fills, no animation.
- The boss fight is still winnable with enemy rage active — report the net effect on boss difficulty (player rage helps the DPS check; enemy rage adds incoming damage — confirm the boss didn't swing to unwinnable).
- `npm run typecheck` clean at every checkpoint.

## Flag (don't build)
- Status-effect breaths still deferred (both sides currently deal damage bursts, not DoT/freeze/etc.).
- Combo % / counters feeding `rageGainMultiplier` still deferred — the hook stays at 1.
- If enemy rage makes the boss feel too swingy, note it — enemy `rageBreathMult` per encounter is the tuning knob, don't broadly re-tune combat here.
