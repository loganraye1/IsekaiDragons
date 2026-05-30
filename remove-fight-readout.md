# Remove "Fight Readout" Block — Isekai Dragons

**Target:** a battle-screen UI block labeled **"Fight readout"** with a matchup subline like **"Even matchup: stats decide the exchange"** (the text varies by element matchup — even / advantage / disadvantage). Remove this block entirely.

---

## Audit first, then report (no edits)
1. **Find it by string.** Grep for `"Fight readout"` (or `Fight Readout` / `readout`) and for `"stats decide the exchange"` / `matchup`. It's likely in `BattleScreen.tsx`, possibly a `BattleTacticPreview` component or a header/section near the combatant stats. Report the exact component + line range.
2. **Map what it renders.** The label, the matchup subline, and any logic computing the matchup text (e.g. reading `getElementMatchupMultiplier`). Identify which parts are ONLY used by this block vs. shared elsewhere.
3. **Check for shared dependencies.** Does the matchup calc (`getElementMatchupMultiplier` or similar) feed anything besides this readout — e.g. actual combat damage? It almost certainly does (matchup affects real damage). So removing the *display* must NOT touch the damage calc — only the UI block and any helper/variable used solely to render the readout text.
4. Report exactly what will be deleted (JSX block + any now-orphaned local variables/styles) and confirm nothing else reads them, before editing.

## Fix
- Remove the "Fight readout" UI block (label + matchup subline) from the battle screen.
- Remove any local variables, helper text functions, or styles that become orphaned and are used *only* by this block.
- Do NOT touch `getElementMatchupMultiplier` or any combat-damage logic — the element matchup still affects the fight, it just won't be shown in this readout.
- If the readout sits inside a larger container that would now be empty or awkwardly spaced, tidy the layout (remove the empty wrapper / fix spacing) but don't restyle surrounding elements.

## Verify
- The "Fight readout" block no longer appears on the battle screen.
- Combat still resolves correctly — element advantage/disadvantage still affects damage (the calc is untouched).
- No orphaned-variable or unused-style warnings introduced.
- `npm run typecheck` clean.

## Flag (do not act on yet)
Separately, the user is considering updating combat **flavor text** — that is NOT part of this pass. If you notice flavor strings near the readout, just note where they live (file + the data structure that holds them) so a later flavor pass can find them. Do not rewrite any flavor here.
