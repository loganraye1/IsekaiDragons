# Status Effect Icons (Burn/Poison/Freeze) — Combatant UI — Isekai Dragons

**Goal:** the status engine works (burn ticks, logged), but there's NO visual — statuses are invisible to the player. Add **small status icon badges with stack count** on each combatant during a fight, driven by the per-round `statusLog` data that already exists on `BattleResult`. Polished, permanent UI element. Mirror how the rage bars read `rageLog`.

---

## Audit first, then report (no edits)
1. **`statusLog` shape.** Confirm `BattleResult.statusLog` is `Array<{ round, playerStatuses, enemyStatuses }>` where each status entry is `{ type, rounds, stacks }`. Confirm it's populated per round (it is, from the status-engine build).
2. **How the rage bars read their data.** In `BattleScreen`, find how the dual rage bars derive the current per-round value from `rageLog` during the replay (the `rageStates` memo + `currentExchangeIndex` pattern). The status icons should use the SAME approach — read the current round's statuses from `statusLog` synced to the replay step. Report that pattern.
3. **Where combatant UI lives.** Find the dragon-side and enemy-side blocks (where HP bars + rage bars render). Status icons go near each combatant (e.g. a small row above/beside their HP bar). Report the exact spots.
4. **Existing icon assets/approach.** Does the app have an icon system (image assets? an icon font? emoji? vector shapes)? Report what's available so the status icons match the app's style. If there's no icon system, simple styled badges (colored circle + letter/emoji + stack number) are fine.
5. Report the plan before editing.

## Build
- **Per-round status state, synced to replay:** like `rageStates`, derive the current round's `playerStatuses` / `enemyStatuses` from `statusLog` at the current replay index. As the fight animates, icons appear when a status is applied and disappear when it expires — in sync with the round log.
- **Status icon badge:** for each active status on a combatant, render a small badge showing:
  - the status type (burn/poison/freeze) — distinct color + icon/glyph (e.g. flame/orange, droplet/green, snowflake/blue). Use the app's icon system if one exists; else a clean styled badge.
  - the **stack count** (e.g. poison ×3) — show the number when stacks > 1; rounds-remaining optional/secondary.
- **Placement:** a small horizontal row of badges near each combatant (above or beside their HP/rage bars), dragon's statuses on the dragon side, enemy's on the enemy side. Compact — these sit alongside HP and rage.
- **CRITICAL — render in normal layout flow:** badges are driven directly by the current-round status data and render whenever a status is active. NO clipping container, NO animation that can hide them. A subtle fade/pulse when a status is newly applied is fine as ENHANCEMENT, but the badge must be visible whenever the data says the status is active, even if animation does nothing. (Lesson from the skill-card saga: never let animation gate visibility.)
- **reducedMotion:** if any pulse/fade is added, respect reducedMotion (static badges).
- Read the `frontend-design` skill if available for styling; else match the existing HP/rage bar visual language (the dark/gold/amber theme).

## Verify
- During a fight, when burn is applied (rage breath), a burn badge appears on the afflicted combatant and disappears when it expires — visibly in sync with the round log.
- Stack count shows for stacking statuses (poison ×N) once poison has a consumer; for now burn (non-stacking) shows without a count or with ×1.
- Both combatants show their own statuses on their own side.
- Badges are always visible when the status is active (not hidden by animation/clipping).
- reducedMotion shows static badges.
- `npm run typecheck` clean.

## Note
This makes the status engine visible so you can confirm it works in play and so future statuses (poison/freeze from skills) show automatically. Since icons are data-driven from statusLog, any future status that gets applied will display with no extra UI work.
