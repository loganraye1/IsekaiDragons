# Raise Combat Round Cap to 15 — Isekai Dragons

**Change:** raise the adventure-fight round cap from **4 → 15**. Keep all enemy stats and the `0.9` damage multiplier unchanged. Intent: 15 is a *safety ceiling*, not a target — typical fights should still end in ~5-6 rounds at current numbers. This gives rage room to fill/fire later, and lets the few fights that were hitting the old 4-round wall resolve by damage instead of the HP%-tiebreaker.

This is deliberately a **minimal, feel-first change** — we want to see how longer-capped fights play before deciding whether a real enemy-stat re-tune is needed.

---

## Audit first, then report (no edits)
1. **Confirm the cap location.** In `createBattle` (game.ts), the loop `for (let round = 1; round <= quickBattleRounds && playerHp > 0 && enemyHp > 0; ...)` with local const `quickBattleRounds = 4`. Confirm it's the only cap and nothing else references the value `4` for rounds.
2. **The round log.** `createBattle` builds a string log (`battle.rounds`) that `BattleScreen` replays. Confirm raising the cap just produces more log lines when a fight runs long — it won't break the replay animation (the animation walks however many events exist). Note the per-event animation delay (~650ms): a 15-round fight would animate ~10s. Flag if that's a concern, but don't change it.
3. **The intro line.** `createBattle` pushes a flavor line like "Fast fight: decisive clashes resolve this battle in four rounds or less." That text will be wrong after the change. Report where it is (we'll fix the string in this pass).
4. **Cap outcome — replacing the tiebreaker.** Today, when the loop exits with both alive, the HP%-tiebreaker decides the winner (`wonByPressure = playerHp/maxHp >= enemyHp/maxHp`). This is being **replaced**: reaching the cap without the enemy dead = **player defeat**, always. Find the post-loop resolution block and confirm exactly how `won` / `playerHp` / `enemyHp` are set so the new rule can replace it cleanly. Report whether anything downstream reads the HP%-tiebreaker result specifically (so removing it doesn't break a dependency).

## Fix
- Change `quickBattleRounds` from `4` to `15`.
- **Replace the HP%-tiebreaker with a defeat-at-cap rule.** When the loop exits with both sides still alive (round limit reached, enemy not dead), the result is a **player loss** — set `won = false` (and `playerHp = 0` / whatever the loss path expects, matching how a normal defeat is represented). Remove the `wonByPressure` HP% comparison entirely. A win requires actually reducing enemy HP to 0 within 15 rounds.
- Update the intro flavor line so it no longer claims "four rounds or less" — replace with neutral combat-open text that doesn't promise a round count (e.g. "The clash begins." — short; flavor only).
- Change nothing else: enemy stats, `0.9` multiplier, per-event animation delay all stay as-is.

## Verify
- A normal ch1 fight still ends in roughly the same number of rounds as before (~3-5) — the cap raise doesn't lengthen fights that were already ending early.
- A fight that previously hit the 4-round wall (boss, tough elite) now runs longer and resolves by actual damage where possible.
- A fight that reaches round 15 without killing the enemy is a **defeat** — `won = false`, routed through the normal loss path (HP→0, defeat recap, energy refund all fire as on any loss).
- The HP%-tiebreaker (`wonByPressure`) is gone — no path still grants a win for "ahead on HP%" at the cap.
- The "four rounds" flavor line is gone.
- `npm run typecheck` clean.

## Flag (don't act on)
- This does NOT re-tune enemy stats — that's a deliberate later decision after playtesting feel.
- **Boss lock-out is now back in play.** With defeat-at-cap, a low-attack/defensive build that can't deal 150 damage in 15 rounds will *lose* the boss (grinding no longer works — the cap is a hard DPS check). This makes the boss re-tune lever — **buff card attack floors so every build deals some damage**, and/or lower boss HP — likely necessary, not just optional. Note it; don't fix it here. Playtest first to see how far a real card haul gets.
- A 15-round fight animating at ~650ms/event is ~10s — if that feels slow in play, the animation delay (not the cap) is the knob; flag for a later pass.
