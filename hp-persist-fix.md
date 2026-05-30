# HP Persistence Fix — Isekai Dragons

The run-reset spec (Part C) called for **HP to persist across fights with no auto-heal**, but in testing the dragon still heals to full at the end of each battle. This piece was missed in the reset implementation. Find why and finish it.

Likely cause: each fight starts the player at **full effective health** (`getRunEffectiveStats().health`) instead of the run's **current** HP, and/or `run.currentHp` is reset/refilled after a win.

---

## Audit first, then report (no edits)
1. **Where does a fight's starting HP come from?** In `createBattle` / `simulateAdventureBattle` / the battle resolution inside `selectAdventureNode` — does the player start each fight at full health, or at `run.currentHp`? Show the code.
2. **After a winning battle, what is `run.currentHp` set to?** Written from the post-battle remaining HP, reset to `maxHp`, or untouched? Show it.
3. **Display vs combat source:** the journey UI shows `run.currentHp` (AdventureScreen `chapterHpCurrent`). Is that the same HP the combat actually starts from and writes back? If they diverge, that's the bug surface.
4. **List every site that restores `currentHp` toward `maxHp`.** Shrine/camp recovery (`withAdventureRecoveryStop`) is *intended*. Anything that refills after a normal fight is the bug.

Report the HP flow + the exact heal/refill site, then fix.

## Fix — HP carries across fights
- A fight **starts from `run.currentHp`** (the HP left from the previous fight), not from full health.
- When a fight ends, **write the remaining HP back to `run.currentHp`** and carry it into the next node.
- **Do not restore `currentHp` to `maxHp` after a normal fight.** Only shrines/camps (`withAdventureRecoveryStop`) and healing skills/events restore HP.
- If `maxHp` rises mid-run (level-up/event), raise `currentHp` by the same delta — don't refill to full.
- Loss path unchanged (run fails).

## Verify
- Win a fight ending at ~60% HP → the **next fight starts at ~60%**, not full.
- HP refills **only** at shrines/camps or via heal skills/events — never automatically after a fight.
- The journey HP bar matches the HP combat actually uses.
- A stretch of fights with no healing visibly wears the dragon down (attrition is real).
- `npm run typecheck` clean.

---

## Balance note (playtest after)
Once HP truly persists with no auto-heal, replay **ch1** for survivability. With no class/sustain skills yet and the floor event pools not installed, shrines/camps are the only healing — if ch1 becomes a death spiral, either ensure enough recovery stops or address it when the event pools land. Don't over-tune now; just confirm it's beatable.
