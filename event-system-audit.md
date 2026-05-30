# Event System Audit — Isekai Dragons (REPORT ONLY)

Goal: understand the non-combat event stops so we can make them chapter/floor-appropriate. **Make NO code changes.** Just report the following.

1. **Event definitions:** where are events defined, and what is the data shape? Paste one complete example event definition (all fields — id, title/description, choices, effects/rewards, conditions, etc.).

2. **Assignment to nodes:** how does an adventure node become an "event" rather than a battle? How is the specific event chosen — random pool, hardcoded per node, by area/floor, by step? Show the relevant selection logic.

3. **Inventory:** how many distinct events exist? List their ids and titles.

4. **Theming today:** does any event content currently reference a floor, element, or location? Is anything already floor-keyed, or is it all generic/global?

5. **Rendering:** which component renders event text and choices to the player?

6. **Difficulty/scaling hook:** does `scaleAdventureNodeForDifficulty` (or the per-floor difficulty defs) touch events at all today, or only battles?

Report all six. No edits — this is purely so the themed-event design can target the real structure.
