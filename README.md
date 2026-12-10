# Isekai Dragons

An idle prestige game about raising a dragon, built with Expo (SDK 58) and React Native.

Pick one of five dragon eggs and hatch it. Your dragon then fights its way down the Vault on its own while you spend the gold it earns. Evolve it from Hatchling to Ancient, collect relics, Rebirth deeper into the Vault, and raise your four clutch-mates as companions. Progress keeps going while the app is closed.

## Run locally

```bash
npm install
npm start          # Expo dev server
npm run web        # in a browser
npm run typecheck
```

## Test on a phone (Expo Go)

```bash
npm run iphone     # tunnel server, works off your Wi-Fi too
```

Open Expo Go and scan the QR code. Expo Go shows its own icon and splash; the game's own ones appear only in real builds (see Releasing to TestFlight).

## Web version

Every push to `drake-production-integration` builds the web version and publishes it to GitHub Pages (`.github/workflows/deploy-web.yml`):

**https://loganraye1.github.io/IsekaiDragons/**

- Plays in any phone or desktop browser. On a phone, Share → Add to Home Screen installs it with its own icon, full screen.
- Saves live in that browser. Clearing site data, or (on iPhone) not opening it for a few weeks unless it's on the Home Screen, can wipe them, so use Settings → Save backup.
- Sound starts after the first tap (browsers block sound until then).
- To test a build locally the way Pages serves it: `EXPO_BASE_URL=/IsekaiDragons npx expo export --platform web`, then serve `dist/` under `/IsekaiDragons/`. The page template and install icons are in `public/`.

## How the game works

- **Egg:** pick an element (fire, water, earth, light, dark), warm the egg with taps and time, buy egg boosts, then hatch.
- **Fighting:** enemies come one at a time while the dragon is a Hatchling or a Drake, in waves of 3 as a Young Dragon and in waves of 5 from Dragon on (`IDLE_CONFIG.combat.waveSizes`), about 10 per stage, the last ending with a stage boss. The dragon attacks on its own in a fixed rotation: **Claw** hits the front enemy, **Tail Swipe** hits the front 3 on every 4th attack, and **Breath** is an ultimate: every attack charges it (the pips over the dragon's HP bar) and it fires on the 8th, hitting every enemy. The charge carries from wave to wave, so Breath doesn't open each wave; a knock-back loses it. This is the shape a future player-vs-player fight would use. Spirits add their damage to the front enemy on every attack (they aren't drawn in the battle; they live in the Spirit Circle). Gold buys five upgrades: Claws, Tail Swipe and Breath (each attack's damage; Tail Swipe and Breath start unlearned), Ferocity (+5% to all damage per level, spirits included) and Plunder (gold), plus Scales (HP). Attack speed has no gold upgrade: it comes from gear, the egg, temperament and relics, at full value up to 2x the base rate and then with diminishing returns that level off below 3.5x (`IDLE_CONFIG.speed`); Frenzy and combo apply on top. (Ferocity replaced Quickening at the same prices; old saves keep their levels.) The rules are in `src/idle/idleCombat.ts`.
- **Shielded elites** can't be hurt by Claws until a Tail Swipe or Breath breaks the shield; a dragon with neither learned cracks it after a full Breath charge of Claw hits instead, so it's slowed but never stuck.
- **The Arena** (Arena tab, opens with the first Evolve): online dragon-vs-dragon fights against other players' dragons. Your dragon is uploaded as a snapshot of its fight numbers (`src/idle/idlePvp.ts`: Claws, Tail, Breath and the spirits' assist, HP x 2.5, attack speed, crits, combo, dodge, lifesteal, the signature effect and spirit levels) and defends while you're away. Fights are fully automatic, turn-based and seeded, so a fight replays the same for both players. The faster dragon goes first, then they take turns, one attack each (a combo strikes twice): Claws, a Tail Swipe every 3rd turn and the Breath ultimate every 4th (Claws charge it; the pips under each HP bar show the charge). Attack speed makes a dragon's turns hit harder, each hit rolls 80-120% of its damage, crits and dodges are rolled, an element that beats the foe's adds 10% damage and the spirit of the element that beats theirs adds damage and guard. Each fight sets its own pace (both sides' damage scaled alike) so the winner needs about 10 turns, whatever the builds; after 30 turns each, more HP left wins. The replay shows one turn a second, naming the attacker and the attack. Wins and losses move Elo-style trophies through ranks (Bronze, Silver 300, Gold 600, Platinum 1000, Diamond 1500, Dragonlord 2200) and pay glory (10 a win plus 2 per rank above Bronze, 2 a loss), spent in a small shop (1 spirit essence for 15, 5 Ore for 10, an extra fight for 25). Five fights, one back every 2 hours. The Arena scene replays each fight (skip any time); the Defense view shows who attacked you, with replays, and Top 20 is the leaderboard. Without a server it runs in practice mode against rivals built from your own dragon (free, no trophies). Only the attacker's trophies change, and records are kept by each phone (a determined cheater could edit theirs).
  - **Server setup (Supabase, free):** 1) create a project at supabase.com; 2) in SQL Editor, paste and run `supabase/arena.sql`; 3) in Authentication > Sign In / Providers, turn on "Allow anonymous sign-ins"; 4) copy `.env.example` to `.env` and fill in the Project URL and anon public key (Project Settings > API), then restart Expo; 5) for the web build, add the same two values as repository variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` (GitHub: Settings > Secrets and variables > Actions > Variables) and push. Talks to Supabase over its web API in `src/idle/pvpServer.ts`.
- **Kindle and the opening** (`ui/Kindle.tsx`, `ui/KindleSays.tsx`, `ui/IntroFlow.tsx`): Kindle is the game's guide, a little wisp (the last spark of the Elder Wyrm's flame), drawn in vector with moods (happy, excited, surprised, thinking, wink, calm); it bobs and flickers and takes the color of your egg. New players get a title screen (Begin / I already have a dragon, which opens sign-in), then the four-panel origin comic where Kindle appears and introduces itself, all skippable, once per device (`prefs.introSeen`); Settings → Replay the opening story. Kindle comments on each egg, guides the stats and temperament, and speaks every in-game tip, plus cheers for the first Evolve (pointing at the Arena) and the first Rebirth. Players from before Kindle get a one-time hello, and aren't congratulated on Evolves or Rebirths from long ago. Tips wait while the temperament prompt is up.
- **Forge rarity follows the story; Gear Score** (`idleChapters.ts`, `gear.rarityChapters`): every forged piece is the best rarity the story has unlocked: Common at the start, Uncommon with Chapter 2 (first Zone Guardian), Rare with Chapter 3 (Drake), Legendary with Chapter 5 (Dragon), Mythic with Chapter 7 (first Rebirth). Kindle announces each at the end of its chapter, and the Gear tab shows the ladder and what unlocks next. (The old Epic and Legendary tiers are now named Legendary and Mythic.) Forge level now adds +0.5% to every forged roll per level (+9.5% at Lv 20). **Gear Score**: every piece's rolls at its slot level, weighted by how rare each stat is, as a whole number (a fresh Common piece is about 50); shown on every piece, with the gain or loss against what it would replace, per loadout, and in the Forge's header.
- **Story chapters** (`idleStory.ts`, `ui/StoryScene.tsx`, `ui/JournalList.tsx`, `ui/StoryPortrait.tsx`): 12 dialogue scenes from `docs/story/story-spine.md` that play once at big milestones: hatching, the first Zone Guardian, each evolution (Drake, Young Dragon, Dragon, Ancient), the first Rebirth, then depth 2, 3, 5, 8 and 12 (the Void Nest, the Nightmare Wyrm, the ending, the epilogue). Kindle and the story's people speak (Grizzle the goblin trader, Ser Maren, Seraphine of the Dawn Order, Vesper, a Rift Herald, the Elder Wyrm's echo, the Nightmare Wyrm), each with a portrait drawn in code, over the chapter's floor art; lines change with your element, temperament and destiny. Skippable; every chapter is kept in **Stats → Journal** to read again. **Destiny**: "Two Offers" (first time Ancient) ends with choosing Hero (+20% HP, +3% dodge, +5% gold) or Demon Lord (+12% damage, +3% crit chance), each with a title and an aura; it can be switched when choosing the temperament at the start of each new life. Older saves file the chapters they've passed and still get "Two Offers" to choose a destiny. Tips and the temperament prompt wait while a chapter plays.
- **The egg** (`IdleEggScreen.tsx`, `egg` config): five eggs, each card showing its signature effect; tapping one shows how it plays, what it's strong and weak against, and the forms it grows into. Taking an egg grants a fixed essence budget (900) to shape it: five egg stats (Might +8% damage, Vitality +10% HP, Swiftness +4% attack speed, Fortune +8% gold, Instinct +2% crit chance per level), 3 levels each at 60 / 150 / 300, so you can't max them all and pick a focus. Undo is free and you can put the egg back to choose another until it hatches; unspent essence fades. Then pick a **temperament** (Striker: damage and crit; Guardian: HP and dodge; Hoarder: gold and +25% Ore; Tempest: speed and combo; Mystic: +40% signature power) and hatch whenever you're ready. Egg stats last the whole game; the temperament is kept through Evolves and chosen again after each Rebirth (a prompt asks, and once for saves from before temperaments). Older saves' Warm Shell and Gilded Yolk become Might and Fortune at a level giving at least the same bonus.
- **Seasonal events** (`idleEvents.ts`, Dragon tab banner > event; leaderboard table from `supabase/events.sql`): one is always running, a new theme each calendar month (UTC), cycling Frostfall (Dec, Apr, Aug), Ember Festival, Bloom Revel and Starfall Night. Each is a realm of stages fought as the Arena's turn-based battle (replayed in the scene) against themed enemy dragons in the theme's element, a boss every 10th stage. Enemy strength is set from your strongest loadout when you first enter that month, then grows 5% a stage (`events` config), so growing your dragon and picking the loadout you fight with (the active one) takes you deeper; no energy, losses are free. Wins pay the event currency (Snowflakes, Embers, Petals, Stardust), spent in the event shop: exclusives (a title, an aura worn in fights and by your Arena dragon, and a Legendary piece with top rolls in the theme's stats, delivered to the Forge) and limited Ore, Shards, essence and starscale. Leftover currency becomes Shards when the month ends. The calendar is built into the game; the deepest-stage leaderboard uses the server when online.
- **Gear slots and loadouts** (`idleGear.ts`): Shards level the six **slots** (up to 30, `gear.slotLevel`), not the pieces: whatever piece sits in a slot uses its level, so a new piece is instantly as strong as the slot. Kept pieces live in a **bag**; three **loadouts** each pick a piece per slot (e.g. damage for pushing, gold for farming, crit and dodge for the Arena). One loadout is active for the fights, and Gear > Loadouts picks which one the **Arena dragon** wears (`snapshotOf` uses it). A new piece can be equipped in the active loadout (it also fills that slot in loadouts where it's empty; the piece it replaces is salvaged unless another loadout uses it), kept in the bag, or salvaged; tap a slot to level it or swap in a bag piece; "Salvage unused" clears pieces no loadout uses. `state.gear` is always the active loadout at its slot levels (`syncGear`), so the fight code is unchanged. Older saves move their equipped pieces into the bag and into all three loadouts, and each slot starts at its old piece's level.
- **Arena seasons** (`supabase/arena-seasons.sql`, run after `arena.sql`): trophies live on the server and only change through its functions: `arena_sync` (put up your dragon, get your record) and `arena_record_fight` (Elo from the server's numbers; the defender moves half as much; 30 fights a day). Direct writes to the tables are refused. **Weekly ladder**: a season is an ISO week (Monday to Monday, UTC); on a player's first visit of a new week the server remembers last week's trophies and soft-resets (above 100 is halved). Tiers Bronze 0 / Silver 200 / Gold 350 / Platinum 550 / Diamond 800 / Dragonlord 1100 (`arena.ranks`); the Claim card pays last week's tier in spirit essence and Ore plus a title ("Gold · Week 50"). Top 20 shows this week. **Dragon Cup** (Arena > Tournament), every 14 days from Monday 2026-12-07: sign up in the first week (your dragon is locked in; Update replaces it); on day 7 the first visitor's `tournament_seed` sorts entrants by power into brackets of 8 (then 4, then 2; a lone leftover sits out with the taking-part reward); rounds open on days 7, 9 and 11. Matches are seeded fights between the locked-in dragons (`matchSeed`), so every phone gets the same result: players fight their own match, and open matches they're not in are settled by whoever in the bracket looks first. Rewards (`arena.tournament`): taking part, per round won, a champion bonus, and Champion/Finalist titles. **Titles** ride on the dragon's snapshot and show on opponent cards and the leaderboard; tap the title on the Arena card to switch. Fight results still come from the phones.
- **Cloud save** (Settings > Cloud save; same Supabase project, `src/idle/cloudSave.ts`, table from `supabase/cloud-saves.sql`): the save is backed up every 2 minutes while playing and whenever the app is put away, to the player's account (a guest account per device to start). Adding an email and password (Settings) makes the account recoverable: signing in with it on another phone or browser brings the same dragon, Arena record included. The first screen (choosing an egg) also has "Already have a dragon? Sign in", so a returning player on a new device loads their dragon straight away (from a brand-new game there is nothing to choose between, so no "which save?" question). Each upload raises the cloud row's revision and only overwrites the revision the device last saw, so two devices never silently overwrite each other: at launch a newer cloud save is used if this device hasn't been played since its last sync, and if both changed (or when signing in to an account that has a save) the player picks which to keep, with form, stage, gold earned and when each was last played. Offline, the game plays the device save and backs up later. A refresh that fails on the network never replaces the account, and an email account whose session expired is asked to sign in again rather than becoming a guest. Setup: run `supabase/cloud-saves.sql` in the SQL Editor and turn off Authentication > Sign In / Providers > Email > "Confirm email" (Supabase's built-in email only reaches your own team, so players couldn't confirm; passwords can't be reset by email until an email service is connected).
- **Floor 1** of every life (the Hatchling run) has small, cute critters instead of the fierce Vault monsters.
- **Evolve** (prestige layer 1): earn enough gold in a run to evolve, from Hatchling to Drake, Young Dragon, Dragon and Ancient. Each Evolve resets the run and gives soulfire (more gold) and a choice of 1 of 3 relics.
- **Evolution forms**: at each Evolve you choose what your dragon becomes. First one of three Drake branches per element (Flame, Smoke or Magma for fire), each leaning into one attack or stat (Flame: Breath, Smoke: Claw, Magma: Tail Swipe). Then at each later Evolve you choose to deepen that stat or broaden into another. That gives 45 forms per element, such as Inferno Sovereign Dragon or Primordial Ashen Avatar. The path lasts until Rebirth. The tree is in `src/idle/formTree.ts` and the rules are in `src/idle/idleForms.ts`.
- **Enemies hit back:** every enemy still standing wears the dragon down (5% of its own HP per second); the dragon heals fully between waves. If a wave brings it down, it's knocked back a stage and farms there (still earning gold) until it would survive the next stage, then pushes on by itself. Dragon HP is 5x its damage per hit (with a floor so the first stages of a run are safe), +10% per level of the Scales upgrade. More HP also comes from the Dragonhide relic (Earth floor), the Thick Hide Hoard upgrade, the Stone and Sacred evolution branches and Pebble's bond perk. The away report says how often the dragon was knocked back and whether it's farming. More damage helps too: shorter waves mean less time being hit. Matters most in the Ancient push: without Scales, Rebirth stages flatten out (about 125 instead of 155 by life 8) and lives slow down.
- **Elemental spirits** (the old companions; Spirits tab): one spirit for each element other than the dragon's (Cinder fire, Ripple water, Pebble earth, Glimmer light, Murk dark), drawn as glowing wisps (`ui/SpiritWisp.tsx`). Levels cost **spirit essence**, a rare currency from elite waves (0.25) and Zone Guardians (1, first clear +4) while pushing on, and 0.8 an hour while farming after a knock-back (also offline); they rise in price 7% a level and are **kept forever** (through Evolve and Rebirth). About a level a day per spirit early, a level a week by month three, around level 45 after six months. Every spirit is the same: each level adds 4% of the dragon's Claw damage to every attack, plus its element's fight stat (fire crit damage, water combo, earth dodge, light crit chance, dark lifesteal). **Resonance**, the four spirits' average level x 2%, adds to signature power. **Matchups:** enemies have their floor's element, and each spirit beats one (Water > Fire > Earth > Water, Light and Dark beat each other): on that floor the whole team deals +1% damage per level of that spirit and takes half that much less from bites. The **Spirit Circle** scene puts the dragon's element in the middle with its signature effect and resonance, and the four spirits in a circle around it; tap any of them for their stats. Settings in `IDLE_CONFIG.companions` and `IDLE_CONFIG.spirits`.
- **Signature effects:** every dragon has one from hatching, set by its element (`idleElements.ts`): Fire **Burn** (hits burn for extra damage, Breath and Tail Swipe twice as hard), Water **Freeze** (enemies frozen part of the time: fewer bites, more damage taken), Earth **Armor Break** (extra damage, Tail Swipe most; Armored elites lose armor), Light **Radiance** (crit chance and healing, brighter Breath and Tail Swipe), Dark **Poison** (extra damage, three times as much on each stage's last wave). Strength = `signature.base` x (1 + signature power). It rides on the dragon's own attacks, not the companions'. The front enemy's HP line shows its status (Burning, Frozen, ...).
- **Fight stats:** crit chance, crit damage, combo (the old double strike: a chance to strike again), lifesteal, dodge, last-wave damage and signature power now come from gear, relics and forms alike (`combatStat`, capped in total). Gear can roll signature power (named for your effect: "Burn power"); ten new relics carry the fight stats (Prism Lens, Halo Shard, Tidal Knot, Mirror Scale, Bloodstone, Titan Knuckle, Phoenix Talon, Kindling Core, Nightshade Vial, Reaper's Mark); later Evolve forms offer signature power, crit chance and combo. The Dragon tab ends with a **Fight stats** sheet: tap a stat for where it comes from.
- **Dragon vs companions:** Claws, Tail Swipe and Breath were rebalanced to do a real share of the damage (35 / 90 / 70 per level, same price growth, priced to the run like companions), and they double at the same milestones as companions: levels 10, 25, 50, 100, then every 50 (`IDLE_CONFIG.milestones`). The attack cards show real damage and the next milestone. A Shielded elite with nothing to break it (no Breath or Tail Swipe) turns the dragon back at once. Farming after a knock-back pays Ore by the hour (`gear.ore.farmPerHour`) instead of per clear. `node scripts/sim-idle-timeline.js --spend` shows the spending split and the dragon's share of the damage.
- **Tab scenes:** the Gear, Companions, Relics and Stats tabs each swap the battle at the top for their own scene (`src/idle/scenes/`), while the fight keeps running underneath; a chip in the corner shows the stage and zone and goes back to the fight. **The Forge** (Gear): your dragon heats a pile of ore with its breath. Three heats: hold to breathe (a vector flame in your element's color), the ore glows from dark rock to red to white-hot while the heat gauge climbs (slowly, then faster, quicker each heat), and let go inside the gold band; hold too long and it overheats. Perfect / Good / Too cold / Too hot average into a heat quality that raises every stat roll on the piece by up to +15% (`IDLE_CONFIG.gear.strikes`); rarity is never changed. The piece rises from the pile in its rarity's color. **Forge all** in the tab forges everything the Ore pays for with plain strikes, keeps whatever beats your gear and salvages the rest. **The Den** (Companions): your clutch mates resting at home; tap one for a hop and a line. **The Vault** (Relics): equipped relics glowing on pedestals; tap one to read it. **The Hall** (Stats): banners for your latest awards and plaques for your records. New forge sounds (clang, perfect ring, miss, reveal) are in `scripts/gen-sfx.js`.
- **Zones and Zone Guardians:** every 25 stages of a floor is a named zone (Light: Sunlit Meadow, Dawn Ruins, Glimmer Wood…; after six they come round again as Deep, Ancient and Primeval), each with its own background from the chapter art and its own slice of the floor's enemies, including six enemies that weren't used before (Briar Boar, Willow Wisp, Sky Manta, Bouncy Slime, Ruin Knight, Rift Chimera). A zone's last stage ends with a Zone Guardian: one huge enemy (10x HP, 4x bite, 10x gold). The first time you beat a floor's zone guardian it pays Ore and Shards (20 Ore and 10 Shards, more for deeper zones). A banner names each new zone; the Codex has a Zones page. Settings in `IDLE_CONFIG.zones`; names in `idleZones.ts`.
- **Giant elites:** from a floor's third zone, the elite rotation adds Giant: the elite wave is one enemy with the whole wave's HP and bite (so Breath and Tail Swipe lose their spread), paying the whole wave's elite gold. Guardian stages (every 50th is also an elite stage) have their guardian instead of an elite.
- **Gear and the Forge:** a Gear tab with six slots (Claws, Fangs, Scales, Wings, Crown, Heart), kept through every Evolve and Rebirth. Ore comes from stage-end bosses (1), elite waves (4), bounties (3) and the daily gift (10 to 30), offline too. The Forge spends 5 Ore on a random piece and levels up with Ore spent (Lv 1 to 20), raising the odds of better rarities (Common, Uncommon, Rare, Epic from Lv 5, Legendary from Lv 10). Each piece has its slot's main stat plus 0 to 4 extras by rarity, from three tiers: common (damage, HP, gold, attack speed), rare (crit chance, crit damage, dodge, boss wave damage) and very rare (lifesteal, double strike, Breath and Tail Swipe damage). A new piece is shown next to the one it would replace; Equip (the old one is salvaged) or Salvage it for Shards, which level up gear (+10% of base per level, max level by rarity). To keep the fight exact, crit counts as its average damage (the battle view shows random crits), double strike as more attacks, dodge as lower bites; lifesteal heals per attack. Settings in `IDLE_CONFIG.gear`; rules in `idleGear.ts`. The balance sim doesn't forge yet: that comes with the long-timeline retune.
- **Daily gift:** a card on top of Stats → Bounties, claimable once per local calendar day while fighting (the Stats tab gets a dot). A 7-day calendar that repeats: 10m gold, recharge, 20m gold, 10m gold + recharge, 30m gold, 15m gold + recharge, 30m gold + 2 starscale. Gold is that many minutes at the current idle gold rate; a recharge makes every cooling ability ready (10m gold instead if none is cooling). Missing days only pauses the calendar. Settings in `IDLE_CONFIG.daily`; rules in `idleDaily.ts`.
- **Codex:** Stats → Codex lists every evolution form (per element and branch; unknown ones show ???), the enemies of every Vault floor (silhouettes until you fight on that floor, Hatchling critters and monsters counted separately) and the elite traits. It's kept through Rebirth. Achievements: Vault Wanderer and Vault Cartographer (floors), Elite Collector (all four traits).
- **Elite waves:** every 10th stage ends with an elite wave with a trait, in turn: Swarm (7 enemies instead of 5), Armored (Claws do half damage), Swift (enemies bite twice as hard) and Shielded (Claws and companions do nothing until the wave's first Breath or Tail Swipe). The order shifts with depth. Elite kills pay 5x gold; elites beaten count toward achievements and a bounty.
- **Abilities:** tap buttons on the battle scene for a short burst, then they recharge (also while you're away). Frenzy (attack speed x2 for 15 s, unlocks at Drake), Inferno (every attack is a Breath for 10 s, Young Dragon) and Gold Rush (gold x3 for 20 s, Dragon). They stay unlocked once reached. Two relics and matching evolution forms make them last longer or recharge faster. The balance sim never uses them, so its pacing is for a player who only idles.
- **Relics:** twelve of them, from the Vault's five floors. Three can be equipped; finding one again levels it up (max 5).
- **Rebirth** (prestige layer 2): at Ancient, push to the Rebirth stage, then start over as a Hatchling one depth deeper. Rebirth pays Starscale, a permanent boost to damage and gold. Egg, relics and achievements are kept.
- **Dragon Hoard** (Relics tab, after the first Rebirth): nine permanent upgrades paid from the starscale pouch: Deep Pockets (gold), Dragon Might (damage), Thick Hide (dragon HP), Swift Evolve (lower Evolve targets), Starborn (+starscale per Rebirth), Ability Mastery, Bounty Hunter, Lucky Relics (extra relic choice) and Patient Hoard (better time away). Spending never lowers the starscale boost, which counts every starscale earned; the pouch is starscale earned minus Hoard spending. Without the Hoard, lives slow down sharply past life 10 (about 40 min for life 11, 2 h for life 12); with it, lives settle at about 5 to 6 minutes.
- **Companions:** the four elements you didn't pick, joining at stages 5, 10, 18 and 26. They add damage to every attack, bond at Lv 25 for a perk, and grow into drakes (depth 1) and young dragons (depth 3).
- **Bounties:** three short goals at a time in the Stats tab (defeat enemies, clear stages, earn gold, use abilities, buy levels). Claiming one pays about two minutes of your current idle gold, which counts toward Evolve; a new bounty arrives 10 minutes later, also while you're away. Rules in `src/idle/idleBounties.ts`.
- **Achievements:** 35 goals, each worth +2% gold forever.
- **Also:** offline progress (full speed, up to 12 hours; Tidecaller Pearl and Patient Hoard make time away count extra, Void Hourglass and Patient Hoard add hours), first-time tips, a Stats tab, synthesized sound effects, haptics, and save backup codes.

## Project layout

The app starts at `index.ts`, which mounts `src/screens/IdleScreen.tsx`.

| Path | What's there |
|---|---|
| `src/idle/idleConfig.ts` | Every tuning number: costs, growth rates, relics, companions, Rebirth, achievements bonus. |
| `src/idle/idleState.ts` | The game rules as pure functions. `advance()` runs the fight for any length of time and gives the same result in one jump as in many small steps, so live play, offline catch-up and the balance sim all share it. |
| `src/idle/idleAchievements.ts`, `idleHints.ts` | Achievement and first-time-tip rules. |
| `src/idle/idleStorage.ts`, `saveCode.ts` | Saving, loading, migrating old saves, and backup codes. |
| `src/idle/useIdleLoop.ts` | The frame loop, offline catch-up, and every player action. |
| `src/idle/IdleBattleView.tsx`, `src/idle/ui/` | The battle scene, tabs, overlays and icons. |
| `src/idle/feedback.ts` | Sound and haptic cues. |
| `assets/` | Dragon, egg, enemy and floor art; `assets/sfx/` sounds; `assets/app/` app icon and splash. |

`App.tsx` and most of `src/` outside `src/idle/` are the earlier roguelite adventure prototype. It's kept in the repo but not mounted. The idle game only borrows its art (dragons, eggs, enemies, floors) and the theme colors.

## Tuning and the timeline sim

Change numbers in `src/idle/idleConfig.ts`, then check pacing with the timeline sim. It plays one player through the real rules for months of game time, on the routine the game is tuned for: a 1-hour first session, then 4 check-ins a day (8:00, 12:30, 18:00, 22:00) of 8 minutes each, closed in between (offline at full speed, up to 12 hours). At each check-in it claims the daily gift and bounties, forges and equips gear (keeping a piece when it can become better than the one in its slot), spends Shards, buys upgrades and companions, and Evolves or Rebirths when ready.

```bash
node scripts/sim-idle-timeline.js                 # milestones + a daily log of stage, Forge and gear
SIM_SEEDS=3 node scripts/sim-idle-timeline.js --quiet   # milestones only, averaged over 3 seeds
node scripts/sim-idle-timeline.js --days 30       # stop after 30 days
SIM_SET='{"evolve.thresholds":[1.8e8,3e11,1e15,1.5e19]}' node scripts/sim-idle-timeline.js --quiet   # try numbers without editing
```

Current targets (the sim's averages): first Evolve about 1 hour in (inside the first session), the second about 3 days, the third about 30 days, Ancient about 90 days and the first Rebirth about 180 days. The levers are the gold targets: `evolve.thresholds` (one per tier) and `rebirth.minGold` (Rebirth needs that much gold earned in the Ancient run as well as `rebirth.minStage`). Ore is about 100 a day (bosses 0.05 each, elites 1 when pushing, bounties 2, the daily gift 10 to 30), so about 20 forges a day; the Forge reaches Lv 20 around day 110, Legendaries come in around the first month and gear keeps leveling to the end.

`scripts/sim-idle-balance.js` is the older sim: a player with the game open, buying every tick, for a few hours. It's still useful for how a run plays minute to minute, but it can't reach the month-long milestones.

## Sound effects

All sounds are synthesized by `scripts/gen-sfx.js` into `assets/sfx/`. Edit a recipe and rerun it; unchanged sounds come out byte-identical.

Each attack has its own sound (Claw is a quiet scratch, limited to about 4 a second; Tail Swipe a whoosh and thud; Breath a roar), and each ability a start sound. Volumes and spam limits live in `CUES` in `src/idle/feedback.ts`.

```bash
node scripts/gen-sfx.js
```

## Saves

- Stored on the device with AsyncStorage under `isekai-dragons-idle-v1` (save format version 2). Sound and haptics preferences are stored separately.
- New fields are filled in on load, so old saves keep working. Version 1 saves (from before the egg phase) are migrated.
- Settings has **Save backup**: a copyable code (`IDRG1-...`) to restore progress or move it to another phone. Codes are checked (a checksum plus sanity checks) before anything is replaced.

## Dev tools

In development builds, Settings also has:

- **Dev test saves:** jump to Ancient, ready to Rebirth or a few stages short (keeps your egg).
- **Show tips again:** replays the first-time tips.
- A readout of the current state, and a grid of every game icon.

## Releasing to TestFlight

Everything in the repo is ready: app icon and splash (`assets/app/`), version in `app.json`, and build profiles in `eas.json`. Build numbers are managed by EAS and go up by one on every production build.

One-time setup (needs an Apple Developer Program membership, $99/year):

```bash
npx eas-cli login        # your Expo account (same one as expo login)
npx eas-cli init         # links this project to EAS; adds a projectId to app.json, commit it
```

Each release:

1. Bump `expo.version` in `app.json` (and `package.json`), add a section to `RELEASE_NOTES.md`, and run the checks:

   ```bash
   npm run typecheck
   npx expo-doctor
   ```

2. Build in the cloud. The first time, it asks for your Apple ID and offers to create the signing certificate and provisioning profile: say yes.

   ```bash
   npx eas-cli build --platform ios --profile production
   ```

3. Upload the build to App Store Connect. The first time, it offers to create the app record for `com.logan.isekaidragons`.

   ```bash
   npx eas-cli submit --platform ios --latest
   ```

4. In App Store Connect, open the app, then TestFlight. After Apple finishes processing (usually 5-30 minutes), add testers:
   - Internal testers (people on your App Store Connect team, up to 100) can install right away.
   - External testers (anyone with an email or a public link) need a short Beta App Review for the first build.

Testers install the TestFlight app, accept the invite, and get updates automatically.

## Art

- Dragon art lives in `assets/dragons/<element>/`: hatchling, three drake classes, and six young-dragon looks. Dragon and Ancient reuse the young-dragon art drawn bigger until their own art exists.
- Breath effects for the non-fire elements are recolors of the painted fire breath (`assets/effects/breath/`).
- Game icons are drawn in code (`src/idle/ui/GameIcon.tsx`).
- Floor 1 of every life (the Hatchling run) uses small, cute enemies instead of the fierce painted monsters. Their art is in `assets/enemies/cute/`: one critter and one stage-end boss per element (`<element>-critter.png`, `<element>-boss.png`, for light, water, earth, fire and dark). Right now they are recolored copies of the bouncy slime (`node scripts/gen-cute-placeholders.js`). To use real art, save a square transparent PNG (about 450-600 px, facing left, sitting on the bottom edge) over the file with the same name. To add more critters per element, add entries to `CUTE_ENEMIES` in `src/idle/idleVisuals.ts`.
