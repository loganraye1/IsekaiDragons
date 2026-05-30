# Event Card Rework — Per-Choice Reward Chips + Cleanup — Isekai Dragons

**This targets the focused ADVENTURE event card** — the component rendering the screenshot: "ACTIVE STOP / Pearlflow Trader", with an "Enemy: Gleam Moth" line, three empty ATK/DEF/SPD pills, and two truncated choice rows ("Buy pearl guard charm…", "Trade for a ripple map") above a "Choose" button. This is `CurrentAdventureEventCard` (focused variant) in `src/components/AdventureScreen.tsx` — **NOT** `BattleTacticPreview` in BattleScreen (a prior cleanup may have edited that one instead; this is a different component that looks similar).

Four fixes to one card:

---

## Audit first, then report (no edits)
1. **Locate the exact component** rendering this card — focused event/shop/shrine/camp view in `AdventureScreen.tsx`. Confirm by finding the "ACTIVE STOP" kicker, the `#13`-style stop number, the enemy line, the ATK/DEF/SPD pill row, and the choice rows + "Choose" button all in one component.
2. **The empty ATK/DEF/SPD pills.** Find where they render. Confirm they currently show labels with **no values** (the screenshot shows hollow "ATK / DEF / SPD" pills). Confirm whether anything else uses them. They are being **removed**.
3. **The "Enemy: <name>" line.** On a non-combat event (shop/shrine/camp/treasure) this shouldn't show. Find where it renders and whether it's gated by node kind. (Note: on event nodes there is no real fight, so the enemy line is meaningless here.)
4. **Choice rows.** Find how each choice renders its `label` + `description`, and confirm the description is truncated (numberOfLines / clamp). Find the existing reward formatter (`formatAdventureReward` / `RewardChips` used elsewhere) that turns `choice.reward` into display chips — reuse it, don't write a new one.
5. Report exactly what's removed, what's added, and the existing formatter you'll reuse, before editing.

---

## Fix

**A. Remove the empty ATK/DEF/SPD pill row.** Delete the pill row entirely (label-only, no data — it was never wired to anything useful). Remove orphaned styles.

**B. Remove the "Enemy: <name>" line on event nodes.** Gate it to combat kinds only (`battle`/`elite`/`boss`), or remove it from this event-card path entirely if this component only ever renders non-combat events. Confirm in the audit which is correct. Combat nodes must keep their enemy display.

**C. Add per-choice reward chips.** Under each choice's label + description, render the reward as chips using the existing `formatAdventureReward`/`RewardChips` path — e.g. "Buy pearl guard charm" shows `+8 DEF` `+4 block` (whatever `choice.reward.statBoost` / gold / xp actually contains). These must be driven by the same `choice.reward` data the reducer applies, so display == application. Small chips, one row per choice, under the description.

**D. Untruncate choice descriptions.** Remove the `numberOfLines` clamp on the choice description so the full text wraps and is readable ("A shell charm adds defense and block for Guardian-style walls." shows in full). Let the card grow vertically as needed.

---

## Verify
- The focused event card shows: kicker, title, stop #, event description, then each choice with **full (wrapping) text + reward chips** showing its actual stat/gold/xp deltas.
- No empty ATK/DEF/SPD pill row.
- No "Enemy: <name>" line on shop/shrine/camp/treasure events (combat nodes still show their enemy).
- The reward chips on each choice match what's actually applied when that choice is chosen (same `choice.reward` source).
- `npm run typecheck` clean.

## Note
If a choice's `reward` has no displayable fields (rare), show nothing for that choice rather than an empty chip row. Reuse the existing formatter — do not create a parallel one (that's how display drifts from application).
