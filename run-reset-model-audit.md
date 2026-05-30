# Run Reset Model Audit — Isekai Dragons (REPORT ONLY)

Goal: redesign adventure runs so **every run starts at level 1 with base stats**, building up in-run through fights + event choices, while **gold, evolution progress, and unlocked skills/treasures persist** between runs. Before any edits, report the current model. **Make NO code changes.**

1. **Level & XP:** where are the dragon's level and XP stored? How does `levelUpDragon` work — what does gaining XP/levels do to stats, and is level/XP currently persistent on `dragon`?

2. **Stats source of truth:** confirm `dragon.stats` is the persistent base. How are stats derived — flat values, or computed from level + base + evolution? Show the derivation if there is one.

3. **Evolution:** how is evolution progress stored and applied? Does evolution modify base stats, unlock stages, or both? Is it independent of level?

4. **Run state:** full shape of `adventureRun` — what it currently holds (maxHp, currentHp, level?, stats?, nodes, etc.). Does combat during a run read `dragon.stats` directly, or a run-local copy?

5. **Persistent vs run data today:** list what currently persists on the save (gold, evolution, skills, treasures, dragon level/stats) vs what's already run-scoped.

6. **Treasures → stats:** where are treasures stored, and do they feed into combat stats? Treasures must **persist** AND boost the level-1 starting stats. Show how a treasure's stat contribution is computed today.

7. **Evolution → stats:** confirm whether evolution progress modifies base/starting stats and exactly how (the formula/multiplier). It must **persist** and boost the level-1 starting stats.

8. **Skills (run-scoped):** where are skills stored and how are they drafted? Confirm the skill-draft system is already run-scoped. How are skills granted on **level-up** and via **events**, and how is the random draft pool defined? These should reset each run.

9. **Run lifecycle:** where a run is created (initial level/stats/skills set) and where it ends (complete/fail/abandon) — the hooks for "reset to level 1 + meta-boosted base at start" and "bank only gold/evolution/treasures at end."

Report all nine. No edits — purely to design the loop:
- **Resets each run:** level, XP, stats, skills, in-run event stat boosts.
- **Persists:** gold, evolution, treasures — and evolution + treasures boost the level-1 starting stats.
