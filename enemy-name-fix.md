# Enemy Name Fix — Isekai Dragons

**Bug:** combat and the adventure preview display a location/area name instead of the actual enemy's name (e.g. it shows the chapter/area label rather than "Coral Golem"). Same family as the sprite-by-name bug — the UI is reading a location-derived value instead of the resolved encounter.

Reuse existing patterns; keep changes minimal.

---

## Step 0 — Audit first, then report (no edits yet)

1. **Where the name is displayed:** find the enemy-name render in combat (BattleScreen) and in the adventure node preview (AdventureScreen). What value does each render — `state.autoBattle.enemyName`, an area/chapter label, or `encounter.name`?
2. **Where the name is set:** find where `autoBattle.enemyName` (and any related enemy-name state) is assigned. Confirm whether it's derived from the area/location/chapter or from the encounter.
3. **Source of truth:** confirm `encounters.find(e => e.id === node.encounterId).name` holds the correct display name for all 19 encounters (it should — these are the names from the v3 roster).

Report findings + the planned fix. Wait for go-ahead before editing.

## Fix — display the resolved encounter's name

- When an adventure battle starts (wherever `autoBattle.enemyName` is set for a fight), set it from the **resolved encounter's `name`** via `node.encounterId`, not from the area/location/chapter.
- Make both the combat HUD and the node preview render that encounter name.
- Leave any genuinely non-encounter contexts (e.g. idle overworld flavor, if it uses a location name there) untouched — only the adventure-fight enemy label should change.

## Verify before done

- Each floor's enemies show their real names in both preview and combat: spot-check Coral Golem, Quartz Stag, Magma Colossus, etc.
- The 3 shadow minions show their names (Shade Wisp, Creeping Shade, Hollow Shade).
- ch10 boss reads "Shadow of the First Demon Lord."
- Name matches sprite for every check (the sprite fix already landed).
- `npm run typecheck` clean.
