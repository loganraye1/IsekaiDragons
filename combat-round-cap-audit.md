# Combat Round-Cap Audit — Isekai Dragons

**Goal (audit only — no edits):** map every combat resolution path and its round behavior. We need a clear picture of the round model before building the rage mechanic (which fills over rounds and auto-casts at full). Report findings; change nothing.

---

## Questions

1. **Enumerate every combat path.** Find all functions/loops that resolve a fight or step through combat rounds. Known starting point: `simulateAdventureBattle` (has `quickBattleRounds = 4`). Look also for:
   - Any live/interactive battle loop driven by `BattleScreen` (the setInterval there?) — does the on-screen fight tick rounds independently, or just animate the result of `simulateAdventureBattle`?
   - Idle/auto-battle resolution (the overworld auto-battle) — does it have rounds at all, or is it instant?
   - Any boss-specific or elite-specific combat handling.
   For each path, report: where it lives, whether it loops over discrete rounds, and what (if anything) caps the round count.

2. **Is the 4-round cap universal or local?** `quickBattleRounds = 4` — is that constant the only cap, used by every adventure fight? Or do different paths have different (or no) caps? Quote the exact loop condition for each.

3. **What happens at the cap?** When a fight hits the round limit without either side dying, what's the outcome — does the player win, lose, or is it decided by remaining HP%? Find the resolution logic after the loop exits.

4. **Is "rounds" even the right unit?** In each path, is a "round" one dragon-hit + one enemy-hit exchange, or something else (e.g. a fixed number of damage ticks)? Rage "fills per round" needs a consistent round unit — confirm whether the paths agree on what a round is.

5. **Where would a rage meter live and tick?** Given the above, identify the single place a per-round rage accrual + auto-cast-at-full would hook in cleanly. If the live BattleScreen loop and `simulateAdventureBattle` are *separate* round models, flag that — rage would have to be implemented in whichever one is the source of truth for damage, and the other kept in sync (or they need unifying first).

## Report format
A short table: path name · location · loops over rounds? · round cap · cap outcome · is-source-of-truth-for-damage. Then a one-paragraph recommendation on where rage should hook and whether the round models need unifying first.

Do not change any code. This is reconnaissance for the rage build.
