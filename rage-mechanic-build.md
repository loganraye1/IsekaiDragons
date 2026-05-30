# Rage Mechanic — Build (Per-Fight, Fast Fill) — Isekai Dragons

**Design (confirmed):** a rage meter that fills from damage dealt + damage taken during a fight, **auto-casts an elemental breath when full, then resets** — all within a single fight. Per-fight (no carry across nodes). Tuned so it fills fast enough to fire **~once even in a 2-3 round fight**, with a **modest** breath effect (it fires often, so it shouldn't be huge). Breath type is keyed to the dragon's element.

This is the keystone the future class/skill system hooks into, so build it cleanly and leave the breath effect easy to tune.

---

## Audit first, then report (no edits — this is a real combat-loop change, confirm structure before touching it)

1. **The combat loop.** In `createBattle` (game.ts), confirm the round loop structure (`quickBattleRounds = 15`, the per-round dragon-strike + enemy-counter). Identify exactly where per-round damage is computed for both sides — that's where rage accrues. Confirm the loop is the single source of truth (it is, per the round-cap audit).

2. **Is there a status-effect system?** The original rage design wanted element-keyed breaths that apply statuses (Burn/Freeze/Poison/etc.). Check whether combat has ANY status/DoT mechanism today (does `createBattle` track per-round enemy debuffs, burn ticks, etc.?). Report yes/no. **If there's no status system, the first breath version should be a direct effect (bonus damage burst), NOT a DoT** — we don't build a whole status engine in this pass. Flag status-based breaths as a follow-up.

3. **The round log / animation.** `createBattle` builds `battle.rounds` (string log) that BattleScreen replays. A rage cast needs a log line so it animates ("Rage breath erupts!"). Confirm adding log lines is safe (the replay walks whatever length exists).

4. **Element → breath mapping.** Where should the element-keyed breath data live? The dragon's element is on `state.dragon.element`. Report the cleanest place for a `rageBreathByElement` map (game.ts near combat, or content.ts). Per the original design the families are: Fire→burn-flavored, Water→ice, Earth→poison, Light→crit/light burst, Dark→shadow/lifesteal — but **for this pass all five can be a simple bonus-damage burst** (flavored text differs, effect is the same modest damage) until the status system exists.

5. **Where rage state lives during a fight.** Since it's per-fight and `createBattle` resolves the whole fight in one call, rage can be a **local variable inside the loop** (`let rage = 0`) — it does NOT need to persist on `adventureRun`. Confirm this. (Only carry-across-fights designs need run state; we chose per-fight.)

6. Report the fill formula you'll use, the cast threshold, the breath effect, and all touch points before editing.

---

## Build

**Rage accrual (inside the round loop):**
- Local `let rage = 0`, `const RAGE_CAP = 100` (or whatever reads cleanly).
- Rage fills **per combat action** — primarily from **landing a hit**, and also from taking one. More hits landed = more rage = more procs. Each round: `rage += (rageFromLandingHit + rageFromTakingHit) * rageGainMultiplier`. Recommend a **flat per-action base** (e.g. a set amount for landing a hit, a smaller amount for taking one) so rage scales with *number of hits*, not raw damage totals — this makes "land enough hits → proc again" hold cleanly and sets up combo-chain scaling later. (A damage-proportional term can be layered in if you want big hits to fill faster, but the hit-count base is the primary driver — report which you use.)
- **Multiple procs per fight is intended.** When rage hits the cap it casts and resets to 0, then *keeps filling* — so a fight with enough hits procs rage repeatedly (fast trash fight: ~once; long boss fight: several times). Do NOT cap procs-per-fight.
- **`rageGainMultiplier` (build-axis hook — required now, even though it does nothing yet):** compute rage gain through a single multiplier that defaults to `1`. This is where future mechanics plug in — **combo % and counters will raise rage generation later** (combo = hit chains, which is why hit-count-based gain matters), as will class skills and items. Set it up now as `let rageGainMultiplier = 1` (or `getRageGainMultiplier(state)` returning 1) so those inputs scale rage without rewriting the accrual formula. Do NOT implement combo/counter logic this pass — route gain through the multiplier, leave it at 1. Report exactly where combo/counter would feed in later.
- Tune the per-action base so a **typical 2-round fight reaches the cap around round 2** (fast fill — model against the balance audit's per-round hit cadence and report the values).
- Expose the rage gain bases, `RAGE_CAP`, the breath damage, and `rageGainMultiplier` as named constants/variables so they're trivially tunable and extensible.

**Auto-cast at full:**
- When `rage >= RAGE_CAP` at the end of a round (after damage resolves), fire the breath: deal a **modest** bonus damage burst to the enemy (recommend ~scaling off dragon attack, e.g. `breathDamage = round(effectiveAttack * BREATH_MULT)` with a modest `BREATH_MULT` — report the value), then `rage = 0` (reset).
- Push a log line so it animates (e.g. `"Rage builds — <element> breath erupts for N!"`).
- The breath damage counts toward killing the enemy within the 15-round cap (it helps the DPS check — good synergy).

**Element flavor (effect identical this pass):**
- `rageBreathByElement`: fire/water/earth/light/dark → flavor string only. Effect = the same modest bonus-damage burst for all five for now. Status-based variants (burn DoT, freeze, etc.) are a **flagged follow-up** once a status system exists.

**Per-fight reset:** rage is a fight-local variable; it starts at 0 every `createBattle` call. No `adventureRun` field, no cross-fight carry.

---

## Verify
- A normal 2-3 round fight fires the rage breath roughly once (confirm via the round log).
- A long fight with many hits fires it **multiple times** — rage refills and re-procs after each cast (no per-fight proc cap). Confirm the boss fight shows several rage casts in the log, and report the cast count + total bonus damage at the chosen constants (so repeated procs don't trivialize the boss).
- Rage starts fresh each fight (no carry — a fresh fight begins at 0 rage).
- The breath shows in the battle animation via the log line.
- The breath damage helps clear the 15-round DPS check (it's bonus damage toward the kill).
- `npm run typecheck` clean.

## Flag (don't build this pass)
- **Enemy rage (NEXT pass, confirmed coming):** enemies — especially bosses — will get their own rage bar so they stay dangerous. Bosses may have a *slower-filling but harder-hitting* rage depending on boss type. This pass should NOT build enemy rage, BUT: **write the player rage accrual + cast + reset as a generic, side-agnostic routine** (e.g. a small helper that takes "this combatant's damage this round, this combatant's rage state, this combatant's breath config" → returns updated rage + any cast damage), rather than a player-hardcoded block inline. That way the enemy-rage pass is a second caller pointed the other direction, not a copy-paste. If a clean generic helper isn't natural given the loop structure, at minimum keep the player rage logic self-contained and clearly factored so it's easy to mirror. Report how you structured it for reuse.
- **Per-enemy rage config (NEXT pass):** enemy rage fill rate + breath strength will vary by enemy/boss type, so they'll live on the encounter definition (alongside stats), not as one global constant. Note where on the `Encounter` type that would go — but do NOT add the fields this pass.
- **Status-effect breaths** (Fire=burn DoT, Water=freeze/skip-turn, Earth=poison, Dark=lifesteal, Light=crit burst): deferred until a status system exists. Note where it'd hook.
- **Second rage identity at Young Dragon** (the A/B pick from the original design) — deferred to the evolution/class phase.
- **Combo % and counters raising rage gain:** the `rageGainMultiplier` hook is built this pass (defaults to 1). The actual combo-tracking and counter-detection logic that feeds it is deferred — wire those inputs into the multiplier later. Report where they'd plug in.
- **Rage as a build axis** (items/skills that raise rage gain): also routes through `rageGainMultiplier` — deferred to the class-skill phase. The hook is ready for it.
- **Visual rage meter** in BattleScreen: this pass is the mechanic + log line only. A live on-screen meter is a follow-up (it'd need rage progress surfaced from createBattle, e.g. in the round log or a returned field).
