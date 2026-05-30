# Chapter 1 → 30-Step Light Intro Floor — Isekai Dragons

Trim ch1 from 60 → 30 steps and make it a cohesive **introductory Light floor**. Runs **after** `event-pools-and-indicators.md` is installed (this extends the LIGHT pool and reuses its indicator rendering).

Design basis (from the ch1 layout audit):
- ch1 length: `nodeCount: 60` at game.ts:2348 (`hatchlingTrail`). Reveal: `backgroundReveal { fromNode: 50, scene: "lightMeadow" }` at game.ts:2350 (absolute step).
- Steps 1–30 are reachable after trim; steps 31–60 (incl. `chapterOneExtendedStops`) become unreachable.
- Steps 1–10 are the **shared base pool** (also seed ch2–10), so theme ch1 via the per-floor override — do NOT edit base node content.
- ch1 combat is already light (enemy pool + `element: "light"`); only battle *flavor text* and event *content* need theming.
- Step 30 is currently `titan-stone-hoard` (elite) — it must become the chapter boss.

---

## Step 0 — Audit-confirm, then report (no edits yet)
1. Confirm `nodeCount` and `backgroundReveal.fromNode` locations above are current.
2. Confirm ch1 is currently **excluded** from the floor event-pool override (from the event-pools install) and that including it will route its event nodes through the LIGHT pool.
3. Confirm step-30 node id and how to set `kind: "boss"` + a `bossEncounterId` for the light floor.
Report plan + files, then wait for go-ahead.

---

## 1. Structural changes (game.ts)
- `hatchlingTrail.nodeCount`: `60 → 30`.
- `hatchlingTrail.backgroundReveal.fromNode`: `50 → 22` (stone vault for the first ~21 steps, light meadow from step 22 — the "last third" feel).
- Promote **step 30** to `kind: "boss"` and give the light floor a `bossEncounterId` (see §4).
- `chapterOneExtendedStops` (steps 41–60) is now unreachable — leave it in place (dead) for now; flag for later cleanup. No other chapter reaches it.

## 1b. Thin ch1 combat to ~7 fights (event-led intro)
Ch1 currently has ~11 combat nodes in steps 1–30, which makes the 3–4 light enemies repeat too much. Reduce to **7 combat nodes**, spaced as milestones, and convert the freed combat steps into **events** (so ch1 runs ~23 events / 7 fights).

Target ch1 combat layout (steps 1–30):
- **Steps 6, 12, 18, 24** — regular battles (light enemies from the pool).
- **Step 15** — elite (mid-chapter spike).
- **Step 22** — a battle at the stone→meadow reveal beat.
- **Step 30** — boss (Aurora Crown Warden, §4).

All other steps in 1–30 become **event** nodes (shrine/camp/shop/treasure), drawing from the LIGHT pool (existing 6 + the ch1 additions in §3). Convert the extra former-combat steps to events by assigning them an event `kind` and a LIGHT-pool entry — add a few more light event variants if needed so there aren't long identical event runs either. Spread the kinds (don't cluster four shops in a row).

> Implementation note: changing a node's `kind` from battle→event for ch1 means either editing those base nodes' kind for the steps that are ch1-only (11–30), or handling the kind override in the ch1 path. For shared steps 1–10, prefer keeping their existing kinds and instead thinning combat using the ch1-only steps 11–30, so ch2–10 (which use steps 1–10) are unaffected. Confirm in the audit-step which combat steps are safe to convert without touching the shared 1–10 pool.

## 2. Include ch1 in the LIGHT event override
Stop excluding ch1 from the floor event-pool override so its event nodes resolve through `eventPoolsByElement["light"]`. Its steps 1, 2, 4, 5, 7, 8 events then use the existing 6 LIGHT pool events automatically.

## 3. Extend the LIGHT event pool for ch1's steps 11–30
Add light entries for these ch1-only event node ids (keep each node's `kind`; reward tier = intro/light, small values). Choices auto-render stat indicators.

- **moonwell-kelp-camp (11, camp) — "Dawnmist Rest Camp":** A "Rest in the warm mist" → `{health:13}` · B "Stretch toward the light" → `{speed:5, attack:5}`
- **pearlflow-trader (13, shop) — "Lightwell Trader":** A "Glow-ward charm" → `{defense:7, block:5}` · B "Sunlit coin-purse" → `{gold:20}`
- **moonwell-vow-shrine (14, shrine) — "Dawn Vow Shrine":** A "Take the dawn vow" → `{health:12, defense:6}` · B "Pledge to the light" → `{evolution:8, xp:10}`
- **moon-pearl-cache (16, treasure) — "Sun-Pearl Cache":** A "Take the sun-pearl" → `{attack:9, critChance:5}` · B "Gather the motes" → `{gold:18, xp:10}`
- **tideglass-lantern-shop (17, shop) — "Halo Lantern Stall":** A "Lantern-ward" → `{block:6, defense:6}` · B "Take the alms" → `{gold:19, xp:8}`
- **quiet-spring-mastery (19, shrine) — "Stilllight Mastery":** A "Center in the light" → `{defense:10, block:7}` · B "Channel radiance" → `{evolution:9, attack:7}`
- **tidal-hoard-nest (20, treasure) — "Gleamnest Hoard":** A "Claim the gleam-hoard" → `{gold:22, xp:12}` · B "Take the radiant shard" → `{health:10, evolution:6}`
- **gemhide-boar-charge (22, camp) — "Sunhide Rest":** A "Bask and recover" → `{health:14}` · B "Hone in the light" → `{attack:9, critDamage:18}`
- **faultline-rune-market (23, shop) — "Prism Rune Market":** A "Prism-plate" → `{defense:9, block:6}` · B "Sell to the lightsmith" → `{gold:21}`
- **basalt-ram-bulwark (25, shrine) — "Radiant Bulwark Shrine":** A "Raise the light-ward" → `{defense:12, block:8}` · B "Take the dawn-might" → `{attack:11, health:6}`
- **glimmerstone-cache (26, treasure) — "Glimmerlight Cache":** A "Mine the lightstone" → `{gold:20, xp:14}` · B "Pocket the prism-shard" → `{evolution:8, health:8}`
- **rootbound-miner-shop (28, shop) — "Lightroot Shop":** A "Glow-charm" → `{attack:9, critChance:5}` · B "Ore of light" → `{gold:23}`
- **worldroot-mastery-shrine (29, shrine) — "Dawnroot Mastery Shrine":** A "Root in radiance" → `{defense:11, health:9}` · B "Ascend toward dawn" → `{evolution:9}`

(`{key:n}` = a `statBoost` of those values; bare `gold/xp/evolution` are top-level reward fields, same schema as the floor pools.)

## 4. Light capstone boss (step 30)
- Add a light boss encounter, e.g. `aurora-warden` — element `light`, boss-tier stats (scale above the ch1 regulars). **Reuse the `dawn-sentinel` sprite** (radiant construct — fitting capstone), so **no new art** is needed.
- Set the light floor's `bossEncounterId = "aurora-warden"`, and ensure the step-30 boss node resolves to it via the existing boss handling in `scaleAdventureNodeForDifficulty`.

## 5. Light battle flavor (steps 1–30 combat titles/descriptions)
Combat enemies are already light (pool), but the node titles are fire/water/earth. Retheme ch1's battle/elite titles to light via a ch1 title override (mirror how the floor getters retheme battle titles for ch4–9). Suggested titles:

| step | id | → light title |
|---|---|---|
| 3 | slime-crossing | Glimmer Slime Crossing |
| 6 | briar-boar-charge | Sunhide Boar Charge |
| 9 | wisp-ambush | Radiant Wisp Ambush |
| 10 | ruin-knight-gate | Dawnward Sentinel |
| 12 | reef-slime-crossing | Prism Slime Crossing |
| 15 | sky-manta-reef-dive (elite) | Gleamwing Dive |
| 18 | moonwell-tide-gate | Lightwell Gate |
| 21 | crystal-crag-basecamp | Sunspire Basecamp |
| 24 | prism-vow-shrine | Prism Vow Trial |
| 27 | crystal-golem-gate | Dawn Sentinel Gate |
| 30 | titan-stone-hoard → boss | Aurora Crown Warden |

Keep descriptions short and light-flavored to match.

---

## Verify before done
- ch1 is 30 steps with **~7 fights** (steps 6/12/15/18/22/24/30) and ~23 events — combat feels spaced, not grindy, and the 3–4 light enemies no longer repeat back-to-back.
- Walking it shows a coherent **light** intro — event titles/descriptions/choices all light, no fire/water/earth leftovers, no blank descriptions, no long identical event runs.
- Stone vault for steps 1–21, light meadow from step 22 onward (reveal still fires).
- Step 30 is a boss fight (Aurora Crown Warden, light) using the dawn-sentinel sprite — chapter completes there.
- Every event choice shows correct stat-indicator tags.
- ch2–10 are unaffected (shared base nodes 1–10 unchanged; combat-thinning and the steps 11–30 light pool entries are ch1-only).
- `npm run typecheck` clean.
