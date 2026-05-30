# Adventure/Event UI Cleanup — Three Removals — Isekai Dragons

Three independent UI removals in the adventure screens. All display-only — no reducer/combat logic changes. Audit each, report, then remove.

---

## Removal 1 — Enemy text on EVENT cards
**Target:** event nodes (shrine/camp/shop/treasure — non-combat) are showing enemy text/info that shouldn't be there.

### Audit
- Find the event card component(s) in `AdventureScreen.tsx` (the compact list card and/or focused card for non-combat nodes).
- Identify what "enemy" content renders on them — an enemy name, enemy sprite, enemy HP bar, or enemy-flavored copy. Report exactly what it is and where (the enemy display may be unconditionally rendered even when the node is a non-combat event).
- Confirm whether the enemy display is gated on node kind at all. If a fight node and an event node share a render path, the fix is to gate the enemy block to combat kinds (`battle`/`elite`/`boss`) only — not to delete it outright (combat nodes still need it).

### Fix
- Ensure enemy name/sprite/HP/text shows ONLY on combat nodes. On event nodes (shrine/camp/shop/treasure), no enemy content renders.
- Prefer gating by node kind over deleting, so combat nodes keep their enemy display.

---

## Removal 2 — ATK/DEF/SPD chip description sublines
**Target:** in the battle preview (`BattleTacticPreview` in `BattleScreen.tsx`), each stat chip has a small description subline (e.g. "advantage breath", "brace counter", "veil pierce" — the `detail` values in `tacticChips`, ~lines 448-450 per the earlier flag). Remove the **sublines only**; keep the ATK/DEF/SPD chips and their numbers.

### Audit
- Find `tacticChips` and the chip render. Confirm the structure: each chip has a label (ATK/DEF/SPD), a value (number), and a `detail` subline string. Report exactly which Text node renders the detail.

### Fix
- Remove the detail-subline Text from each chip. Keep the label + numeric value.
- Remove the now-unused `detail` field from the `tacticChips` data and any helper that only computed it, plus any orphaned styles used solely by the subline.
- Don't touch the chip values or the matchup damage calc.

---

## Removal 3 — Chapter HP in the stops header
**Target:** the adventure progress header shows something like "Stop X/30 · [HP]" — remove the HP portion, keep the stop counter.

### Audit
- Find the progress/header line in `AdventureScreen.tsx` (the `progressLabel` / chapter-stop display). Identify where chapter HP (current/max) is appended to or shown next to the stop count.
- Report the exact string/JSX so the HP piece can be cut without disturbing the stop counter.

### Fix
- Remove the chapter HP display from the stops header line. Keep "Stop X/maxSteps" intact.
- Note: this only removes HP from the *header* — the HP bar elsewhere on the adventure screen (the main HP gauge) stays. Confirm you're removing the header instance, not the primary HP bar.

---

## Verify
- Event cards (shrine/camp/shop/treasure) show no enemy name/sprite/HP/text; combat nodes still do.
- Battle preview ATK/DEF/SPD chips show label + number, no description subline.
- The adventure stops header shows "Stop X/30" with no HP next to it; the main HP bar elsewhere is unchanged.
- No orphaned-variable / unused-style warnings.
- `npm run typecheck` clean.
