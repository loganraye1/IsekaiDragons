# Den Energy Display — Isekai Dragons

**Goal:** energy (N/25) must be visible in the **den** UI. Confirmed: the den shows its own top HUD displaying **Gold and Gems** — this is NOT `ResourceBar` (which has the energy pill but is mounted on another screen). Add an energy display to the den's gold/gems HUD, styled to match its existing pills.

---

## Audit first, then report (no edits)
1. **Find the den's gold/gems HUD.** It's the top bar showing Gold and Gems when `activeScreen === "den"`. Grep for where `player.gold` and `player.gems` are rendered together near the top of `DenScreen.tsx` or the den branch of `HatchlingJourneyStage.tsx`. Identify the exact component/JSX block and the styles used for each gold/gems pill.
2. **Confirm the energy source.** `getEffectiveEnergy(state)` and `state.energyMax` are exported from game.ts — confirm they return sane values (0–25, not undefined/NaN) for a hydrated save. Use `getEffectiveEnergy` (live, accounts for regen), not raw `state.energy`.
3. Report the exact insertion point (which file/line, which JSX element the energy pill sits next to) and the style it'll reuse, before editing.

## Fix (after report)
Add an **energy pill to the den's gold/gems HUD**, sitting alongside Gold and Gems, reusing the same pill style. Display `${getEffectiveEnergy(state)}/${state.energyMax ?? 25}` with an energy label/icon consistent with how Gold and Gems are labeled. Don't introduce a new bar or pull in `ResourceBar` — just extend the existing HUD with one more pill.

## Verify
- Open the den → energy shows as `N/25` next to Gold and Gems, same visual style.
- The number is live (reflects regen) and matches what `ResourceBar` shows elsewhere.
- `npm run typecheck` clean.
