# AUDIT — Ch1 Enemy Durability vs Player Damage (Before Beefing) — Isekai Dragons

**Context:** after adding the proc engine, 15 proc skills, status effects (burn/poison/curse/blessing), percentage stat boosts, and flat crits, **ch1 enemies die too fast** — player damage outgrew enemy durability. Decision: **beef enemies (HP/defense), keep player power.** But beef by a MEASURED amount, not a guess. This is an AUDIT — measure first, then a follow-up spec tunes against real numbers.

**Make NO balance edits this pass. Report numbers only.** (Small read-only helper code to compute estimates is fine, but don't change enemy stats yet.)

---

## Measure and report

### 1. Player damage output (current, ch1)
For a typical ch1 dragon (early stage, ch1-appropriate stats — use the actual starting/early stats from `getStartingStats`/`getRunEffectiveStats` for a stage-1 dragon with a path), estimate **damage per round** including all the new sources:
- Base attack damage per round (the `playerDamage` formula: attack × advantage × path mult × quickBattleDamageMultiplier × crit).
- Proc contribution: for each role's signature proc, the secondary-attack damage and status DoT it adds over a fight (e.g. earth-raider Sparks: 45% ATK every 2 rounds at 60% + poison 10% ATK/round stacking).
- Status DoT from rage breath (burn ~15% ATK/round for 3 rounds, fires ~every few rounds).
- Curse/blessing multipliers if a dark/light dragon (amplify damage).
- Report an estimated **total damage over a typical fight** and **average per round**, for a representative ch1 dragon (pick one or two: e.g. fire-raider and earth-raider).

### 2. Ch1 enemy durability (current)
- List ch1 encounters (the ch1 `adventureNodes` and their `encounter` refs) with each enemy's **HP and defense**.
- Note the ch1 `difficultyMultiplier` and how it scales enemy stats.
- Identify the regular trash, the elite (step 6?), and the boss — their HP/defense.

### 3. The gap
- For the representative dragon vs a representative ch1 enemy: **how many rounds does the enemy currently survive?** (player damage/round vs enemy effective HP.)
- What SHOULD it be? A fight that feels good is probably ~4–8 rounds for trash, more for elite/boss (not the 1–2 rounds it sounds like now). Report the current rounds-to-kill and the multiplier needed to reach a target (e.g. "trash dies in 2 rounds, want ~5, so enemy HP needs ~2.5×").

### 4. The knobs available
Report the levers for beefing enemies, and which is cleanest:
- Per-encounter `stats.health` / `stats.defense` in content.ts (direct, granular).
- Ch1 `difficultyMultiplier` (global ch1 scaler — one number, broad).
- The combat `quickBattleDamageMultiplier` (affects player damage — but we're keeping player power, so probably leave it).
- Recommend: scale ch1 enemy HP via the difficulty multiplier (broad first pass) and/or per-encounter HP, and whether defense also needs a bump (defense vs the player's now-higher attack).

### 5. Curve note (later chapters)
- Briefly: report each chapter's `difficultyMultiplier` so we can see the whole curve. If ch1 needs ~2.5× more enemy HP, later chapters likely need scaling too — but we tune ch1 first, then re-check. Just report the numbers; don't change them.

## Output
A clear report: representative player damage/round now, ch1 enemy HP/defense, current rounds-to-kill, the target, the multiplier needed, and a recommendation on which knob(s) to turn. The dev will approve the target feel, then a follow-up spec applies the beef.

## Note
Measuring first means we beef enemies by the right amount in one pass instead of guessing and re-tuning repeatedly. Keep player power intact — the goal is enemies that survive long enough for the new systems (procs, stacking statuses) to be felt and enjoyed, not a player nerf.
