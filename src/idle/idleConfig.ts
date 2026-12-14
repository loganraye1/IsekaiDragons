// All idle-core balance numbers live here. Each block is a separate dial:
// change enemy growth, upgrade cost growth, or the Evolve threshold
// independently. No global multipliers.

export type UpgradeId = "claws" | "tail" | "breath" | "ferocity" | "plunder" | "scales";
export type VaultFloor = "light" | "water" | "earth" | "fire" | "dark";
export type IdleElement = "fire" | "water" | "earth" | "light" | "dark";
export type EggBoostId = "might" | "vitality" | "swiftness" | "fortune" | "instinct";
export type TemperamentId = "striker" | "guardian" | "hoarder" | "tempest" | "mystic";
export type DestinyId = "hero" | "demon";
export type RelicId =
  | "sunstoneFang"
  | "auroraFeather"
  | "wardensCoin"
  | "tidecallerPearl"
  | "coralLedger"
  | "graniteHeart"
  | "emberCrown"
  | "umbralEye"
  | "voidHourglass"
  | "roaringHorn"
  | "stormSigil"
  | "dragonhide"
  | "prismLens"
  | "haloShard"
  | "frostCharm"
  | "mirrorScale"
  | "bloodstone"
  | "titanKnuckle"
  | "phoenixTalon"
  | "dawnLantern"
  | "spireHalo"
  | "grottoPearl"
  | "coralCrown"
  | "rootbarkCharm"
  | "heartstone"
  | "forgeEmber"
  | "phoenixPlume"
  | "umbralCrown"
  | "nightsEdge"
  | "kindlingCore"
  | "nightshadeVial"
  | "reapersMark";
export type AbilityId = "frenzy" | "inferno" | "goldRush";
export type GearSlot = "claws" | "fangs" | "scales" | "wings" | "crown" | "heart";
export type GearStat =
  | "damage"
  | "hp"
  | "gold"
  | "speed"
  | "critChance"
  | "critDamage"
  | "dodge"
  | "bossDamage"
  | "lifesteal"
  | "doubleStrike"
  | "breath"
  | "tail"
  | "element";
// Fight stats that gear, relics and forms all add to (see combatStat).
export type CombatStat = "critChance" | "critDamage" | "doubleStrike" | "lifesteal" | "dodge" | "bossDamage" | "element";
export type EliteTrait = "swarm" | "armored" | "swift" | "shielded" | "giant";
export type JewelId = "topaz" | "sapphire" | "emerald" | "ruby" | "amethyst" | "diamond";
export type HoardId = "deepPockets" | "dragonMight" | "swiftEvolve" | "starborn" | "abilityMastery" | "bountyHunter" | "luckyRelics" | "patientHoard" | "thickHide";
// What a relic boosts. Each is added per level, then summed over equipped relics.
export type RelicStat =
  | "damage"
  | "speed"
  | "gold"
  | "offline"
  | "discount"
  | "bossGold"
  | "soulfireGold"
  | "depthGold"
  | "offlineCap"
  | "abilityDuration"
  | "abilityCooldown"
  | "hp"
  | CombatStat;

// dungeon: found only in that floor's landmark dungeons, never offered on Evolve or Rebirth.
type RelicDef = { name: string; floor: VaultFloor; stat: RelicStat; effectPerLevel: number; dungeon?: true };

export const IDLE_CONFIG = {
  dragon: {
    baseDamagePerHit: 35,
    baseAttacksPerSecond: 1,
    // Max HP = (hpPerDamage x damage per hit + a floor) x (1 + Scales). Tied to
    // damage so a stronger dragon is a tougher one; the floor (floorMultiple x
    // the HP of an enemy at floorStage, this depth) keeps the first stages of
    // every run safe while the dragon is still weak.
    hpPerDamage: 5,
    hpFloorStage: 15,
    hpFloorMultiple: 3
  },

  upgrades: {
    // +1 Claw damage per level (the basic attack: hits the front enemy)
    claws: { name: "Claws", baseCost: 10, costGrowth: 1.15, effectPerLevel: 35 },
    // Tail Swipe damage per level: every few attacks, hits everyone around the dragon (0 = not learned)
    tail: { name: "Tail Swipe", baseCost: 60, costGrowth: 1.15, effectPerLevel: 90 },
    // Breath: long range, a narrow cone at the front enemy. Each hit is a multiple of
    // the dragon's raw Claw damage (combat.breathBasePower once learned, + this much
    // per level after the first), so every level counts however far Claws have
    // climbed. It was a flat 120 a level floored at a Claw, which made levels
    // worthless once Claws pulled ahead: the sim stopped at Breath 1. (0 = not learned)
    breath: { name: "Breath", baseCost: 150, costGrowth: 1.15, effectPerLevel: 0.05 },
    // +5% attack speed per level (additive on base speed)
    // +5% to all damage (Claws, Tail Swipe, Breath, spirits) per level, multiplying
    // the rest. Replaced Quickening (+5% attack speed), with the same costs, so
    // total damage is unchanged: the dragon hits harder instead of faster.
    ferocity: { name: "Ferocity", baseCost: 100, costGrowth: 1.2, effectPerLevel: 0.05 },
    // +10% gold per kill per level (additive)
    plunder: { name: "Plunder", baseCost: 150, costGrowth: 1.25, effectPerLevel: 0.1 },
    // +10% max HP per level (additive): survive longer waves
    scales: { name: "Scales", baseCost: 20, costGrowth: 1.15, effectPerLevel: 0.1 }
  } satisfies Record<UpgradeId, { name: string; baseCost: number; costGrowth: number; effectPerLevel: number }>,

  upgradeOrder: ["claws", "tail", "breath", "ferocity", "scales", "plunder"] as UpgradeId[],
  // Attack speed from gear, egg, temperament and relics: full value up to
  // softCapFrom x the base rate, then diminishing returns toward softCapMax x.
  // (Combo and Frenzy apply on top.)
  speed: { softCapFrom: 2, softCapMax: 3.5 },
  // Milestones: Claws, Tail Swipe, Breath and every companion double their
  // damage at each of these levels, then every `thenEvery` levels after the last.
  milestones: { levels: [10, 25, 50, 100], thenEvery: 50 },

  // Signature effects (idleElements.ts): strength = base x (1 + element power).
  signature: {
    base: 0.12,
    // Water: share of time frozen = freezeUptime x strength (capped); frozen enemies take +frozenDamage.
    freezeUptime: 1.5,
    freezeCap: 0.6,
    frozenDamage: 0.5,
    // Light: crit chance and lifesteal added per point of strength.
    radianceCrit: 0.5,
    radianceHeal: 0.125
  },

  // Elite waves: every `every`th stage, the stage's last wave (with the boss)
  // has a trait, taken in `order` (shifted by depth so lives differ). Its kills
  // pay goldMultiplier x gold.
  elites: {
    every: 10,
    order: ["swarm", "armored", "swift", "shielded", "giant"] as EliteTrait[],
    // Traits that join the rotation only from a zone on (zone index from 0)
    fromZone: { giant: 2 } as Partial<Record<EliteTrait, number>>,
    goldMultiplier: 5,
    // Swarm: the elite wave has this many enemies instead of waveSize
    swarmSize: 14,
    // Armored: Claw damage x this (Tail Swipe and Breath do full damage)
    armoredClaw: 0.5,
    // Swift: enemies bite x this
    swiftBite: 2
    // Shielded: Claws and companions do nothing until the wave's first Breath or Tail Swipe
    // Giant: the elite wave is one enemy with the whole wave's HP and bite
  },

  // Zones (idleZones): a run is split into named zones, each walking toward its
  // landmark: stagesByTier[tier] stages each (the Hatchling's short, the
  // Ancient's long). Beating the guardian of zone `landmarks` (the floor's last
  // landmark) unlocks Evolve, or Rebirth for the Ancient. Stage counts are tuned
  // with scripts/sim-idle-timeline.js to keep each form's run about as long as
  // the old gold targets made it. A zone's last stage is its Zone Guardian: the
  // second wave is one guardian with hp x the stage's enemy HP, bite x, and
  // gold x per kill. Beating a floor's zone guardian the first time pays
  // reward Ore and Shards (+perZone for each zone deeper).
  zones: {
    // (13 Dec 2026: the last three cut from 36 / 50 / 65 so the first Rebirth comes
    // in about 2 weeks, not 5 months: sim Dragon 3.8 d, Ancient 6.8 d, Rebirth 15.4 d.)
    stagesByTier: [10, 25, 30, 34, 37],
    landmarks: 6,
    guardianHp: 10,
    guardianBite: 4,
    guardianGold: 10,
    reward: { ore: 20, orePerZone: 4, shards: 10, shardsPerZone: 3 }
  },

  // Gear (idleGear): six slots of Forge-made equipment, kept through every reset.
  // Values are fractions (0.05 = +5%) at a piece's level 1; each level adds
  // levelGrowth of that. Rarity scales every roll by statMultiplier.
  gear: {
    // Ore income: per stage-end boss killed, per elite wave cleared, per bounty claimed
    // (fractions add up: the Forge counts whole Ore)
    // boss/elite: per clear while pushing on. farmPerHour: while farming after a
    // knock-back, Ore comes by time instead (so a fast farm can't flood the Forge).
    ore: { boss: 0.05, elite: 1, bounty: 2, farmPerHour: 4 },
    forge: { oreCost: 5, maxLevel: 20, levelXpBase: 25, levelXpGrowth: 1.3 },
    // Forge minigame: three hammer strikes, Perfect 1 / Good 0.5 / Miss 0;
    // their average (the strike quality, 0..1) raises every roll on the piece
    // by up to strikeBonus. Rarity never changes. Forge all uses quality 0.
    strikes: { count: 3, strikeBonus: 0.15, perfect: 1, good: 0.5 },
    // The Forge's rarity climbs with the story: each rarity (Common .. Mythic)
    // unlocks at a chapter (idleChapters), and every piece is forged at the best
    // one unlocked. (fromLevel/weight above are no longer used for rarity.)
    rarityChapters: ["shell", "gate", "drake", "rises", "memory"] as const,
    // Each piece's rarity rolls around that one (the Forge's usual rarity):
    // one lower or one higher at these chances, the rest the usual (kept within
    // Common..Mythic; up2, two higher, is off). So the Forge only ever reaches one
    // rarity past what the story has unlocked: a new dragon forges Common 90%,
    // Uncommon 10%; after the first Zone Guardian Rare becomes possible, and so on.
    // (Playtesters wanted finds of different rarities.)
    rarityRoll: { down: 0.3, up: 0.1, up2: 0 },
    // Each Forge level above 1 raises every forged roll by this much (Lv 20: +9.5%).
    levelRollBonus: 0.005,
    rarities: [
      { name: "Common", color: "#c9c3dc", weight: 80, perLevel: -3.5, fromLevel: 1, statMultiplier: 1, extras: 0, maxLevel: 10, salvage: 1, upgradeCostMultiplier: 1 },
      { name: "Uncommon", color: "#7fe08a", weight: 18, perLevel: 0.7, fromLevel: 1, statMultiplier: 1.4, extras: 1, maxLevel: 15, salvage: 3, upgradeCostMultiplier: 1.5 },
      { name: "Rare", color: "#6fb8ff", weight: 2, perLevel: 1.3, fromLevel: 1, statMultiplier: 1.9, extras: 2, maxLevel: 20, salvage: 8, upgradeCostMultiplier: 2 },
      { name: "Legendary", color: "#ffb340", weight: 0.9, perLevel: 0.9, fromLevel: 6, statMultiplier: 2.6, extras: 3, maxLevel: 25, salvage: 20, upgradeCostMultiplier: 3 },
      { name: "Mythic", color: "#ff5a7a", weight: 0.6, perLevel: 0.6, fromLevel: 12, statMultiplier: 3.5, extras: 4, maxLevel: 30, salvage: 50, upgradeCostMultiplier: 4 }
    ],
    levelGrowth: 0.1,
    upgradeBase: 2,
    upgradeGrowth: 1.18,
    // Levels belong to the slots: whatever piece is in a slot uses its level
    // (+levelGrowth of the piece's base per level). Cost per level:
    // upgradeBase x costMultiplier x upgradeGrowth^(level-1), in Shards.
    slotLevel: { max: 30, costMultiplier: 2 },
    // Three loadouts (a piece per slot each); kept pieces wait in the bag.
    loadouts: 3,
    bagMax: 40,
    // Each slot's main stat and its range at Common
    slots: {
      claws: { name: "Claws", main: "damage", range: [0.04, 0.06] },
      fangs: { name: "Fangs", main: "critDamage", range: [0.08, 0.12] },
      scales: { name: "Scales", main: "hp", range: [0.04, 0.06] },
      wings: { name: "Wings", main: "speed", range: [0.02, 0.03] },
      crown: { name: "Crown", main: "gold", range: [0.04, 0.06] },
      heart: { name: "Heart", main: "bossDamage", range: [0.06, 0.1] }
    } as Record<GearSlot, { name: string; main: GearStat; range: [number, number] }>,
    // Chance of each tier for an extra stat
    extraTiers: { common: 70, rare: 25, veryRare: 5 },
    extras: {
      damage: { tier: "common", range: [0.02, 0.04] },
      hp: { tier: "common", range: [0.02, 0.04] },
      gold: { tier: "common", range: [0.02, 0.04] },
      speed: { tier: "common", range: [0.01, 0.02] },
      critChance: { tier: "rare", range: [0.01, 0.025] },
      critDamage: { tier: "rare", range: [0.04, 0.08] },
      dodge: { tier: "rare", range: [0.01, 0.02] },
      bossDamage: { tier: "rare", range: [0.03, 0.06] },
      lifesteal: { tier: "veryRare", range: [0.005, 0.015] },
      doubleStrike: { tier: "veryRare", range: [0.01, 0.025] },
      breath: { tier: "veryRare", range: [0.05, 0.1] },
      tail: { tier: "veryRare", range: [0.05, 0.1] },
      // Signature effect power (Burn, Freeze, Armor Break, Radiance or Poison: the dragon's element)
      element: { tier: "rare", range: [0.15, 0.3] }
    } as Record<GearStat, { tier: "common" | "rare" | "veryRare"; range: [number, number] }>,
    caps: { critChance: 0.6, dodge: 0.5, doubleStrike: 0.5, lifesteal: 0.25 } as Partial<Record<GearStat, number>>,
    // A crit deals (1 + baseCritDamage + critDamage) x. The fight uses the
    // average (1 + critChance x that bonus); the battle view shows the crits.
    baseCritDamage: 0.5,
    // For gearScore: rarer stats count for more
    scoreWeight: { speed: 2, critChance: 3, dodge: 3, lifesteal: 5, doubleStrike: 4, element: 0.3 } as Partial<Record<GearStat, number>>
  },

  // Daily gift: one claim per local calendar day, a 7-day calendar that repeats.
  // goldSeconds: that many seconds of the current idle gold rate; recharge:
  // every cooling ability is ready again (or rechargeGoldSeconds of gold if
  // none is cooling); starscale goes in the Hoard pouch and counts as earned.
  daily: {
    rechargeGoldSeconds: 600,
    calendar: [
      { goldSeconds: 600, recharge: false, starscale: 0, ore: 10 },
      { goldSeconds: 0, recharge: true, starscale: 0, ore: 10 },
      { goldSeconds: 1200, recharge: false, starscale: 0, ore: 15 },
      { goldSeconds: 600, recharge: true, starscale: 0, ore: 10 },
      { goldSeconds: 1800, recharge: false, starscale: 0, ore: 20 },
      { goldSeconds: 900, recharge: true, starscale: 0, ore: 15 },
      { goldSeconds: 1800, recharge: false, starscale: 2, ore: 30 }
    ]
  },

  // Bounties: a few short goals at a time. Progress counts from lifetime
  // counters, so it carries through Evolve and Rebirth. Claiming pays a gold
  // burst worth rewardSeconds of the current idle gold rate; the slot then
  // refills after refreshSeconds of fight time (time away counts too).
  bounties: {
    slots: 3,
    refreshSeconds: 600,
    kinds: {
      kills: { target: 150, rewardSeconds: 120 },
      stages: { target: 10, rewardSeconds: 120 },
      // target = this many seconds of the idle gold rate when the bounty is rolled
      gold: { target: 180, rewardSeconds: 150 },
      abilities: { target: 2, rewardSeconds: 120 },
      levels: { target: 20, rewardSeconds: 90 },
      elites: { target: 2, rewardSeconds: 150 }
    }
  },

  // Dragon Hoard: permanent upgrades paid from the starscale pouch. Spending
  // never lowers starscale's damage & gold boost (that counts every starscale
  // earned); the pouch is starscale earned minus Hoard spending. Level n (from
  // 0) costs baseCost + costStep * n. Kept through Evolve and Rebirth.
  hoard: {
    order: ["deepPockets", "dragonMight", "thickHide", "swiftEvolve", "starborn", "abilityMastery", "bountyHunter", "luckyRelics", "patientHoard"] as HoardId[],
    list: {
      // gold per kill x(1 + effect) per level, compounding
      deepPockets: { name: "Deep Pockets", maxLevel: 10, baseCost: 3, costStep: 3, effect: 0.15 },
      // all damage x(1 + effect) per level, compounding
      dragonMight: { name: "Dragon Might", maxLevel: 10, baseCost: 3, costStep: 3, effect: 0.15 },
      // Zone Guardian (landmark gate) HP x(1 - effect) per level, compounding
      swiftEvolve: { name: "Swift Evolve", maxLevel: 5, baseCost: 3, costStep: 3, effect: 0.1 },
      // +effect starscale from every Rebirth, per level
      starborn: { name: "Starborn", maxLevel: 3, baseCost: 8, costStep: 4, effect: 1 },
      // abilities last +effect longer and recharge effect/2 faster, per level
      abilityMastery: { name: "Ability Mastery", maxLevel: 5, baseCost: 1, costStep: 1, effect: 0.2 },
      // bounty rewards +effect per level
      bountyHunter: { name: "Bounty Hunter", maxLevel: 5, baseCost: 1, costStep: 1, effect: 0.5 },
      // +effect relic choice per level
      luckyRelics: { name: "Lucky Relics", maxLevel: 2, baseCost: 2, costStep: 2, effect: 1 },
      // offline rate +effect and +1 hour of time away counted, per level
      patientHoard: { name: "Patient Hoard", maxLevel: 5, baseCost: 1, costStep: 1, effect: 0.1 },
      // dragon max HP +effect per level (additive)
      thickHide: { name: "Thick Hide", maxLevel: 10, baseCost: 1, costStep: 1, effect: 0.25 }
    } satisfies Record<HoardId, { name: string; maxLevel: number; baseCost: number; costStep: number; effect: number }>
  },

  // Treasure pile (the Hoard screen): jewels and the gold of this life.
  // Jewels drop while pushing on (not when farming after a knock-back): one from
  // every stage boss and every elite wave, in the gem of the floor's element;
  // a Zone Guardian drops a diamond (more on its first clear). Each kind's bonus
  // grows with the count and levels off: max * n / (n + half). Jewels are kept
  // forever; the gold in the pile is the gold earned this life (reset on Rebirth).
  jewels: {
    order: ["ruby", "topaz", "emerald", "sapphire", "amethyst", "diamond"] as JewelId[],
    list: {
      topaz: { name: "Topaz", floor: "light", stat: "gold", max: 1, half: 300, color: "#ffc93c" },
      sapphire: { name: "Sapphire", floor: "water", stat: "offline", max: 0.25, half: 300, color: "#3d8bff" },
      emerald: { name: "Emerald", floor: "earth", stat: "hp", max: 0.6, half: 300, color: "#2fd27a" },
      ruby: { name: "Ruby", floor: "fire", stat: "damage", max: 1, half: 300, color: "#ff3b4e" },
      amethyst: { name: "Amethyst", floor: "dark", stat: "critDamage", max: 0.6, half: 300, color: "#b05cff" },
      diamond: { name: "Diamond", floor: null, stat: "bossDamage", max: 0.6, half: 60, color: "#e6f6ff" }
    } satisfies Record<JewelId, { name: string; floor: VaultFloor | null; stat: RelicStat; max: number; half: number; color: string }>,
    drops: { boss: 1, elite: 1, guardian: 1, guardianFirst: 2 },
    // Pile sizes by the gold in it (this life). The pile grows by orders of magnitude.
    pileTiers: [
      { name: "A Few Coins", gold: 0 },
      { name: "Coin Scatter", gold: 1e3 },
      { name: "Glittering Heap", gold: 1e6 },
      { name: "Treasure Mound", gold: 1e10 },
      { name: "Golden Hill", gold: 1e15 },
      { name: "Gilded Dune", gold: 1e20 },
      { name: "Mountain of Gold", gold: 1e26 },
      { name: "Sea of Gold", gold: 1e32 }
    ]
  },

  // Active abilities: tap for a short burst, then they recharge. Timers run on
  // fight time (stats.fightSeconds), so time away recharges them too (at the
  // offline rate). Each unlocks the first time the dragon reaches its tier and
  // stays unlocked. Evolution form choices of the matching stat make it last
  // longer (formDurationBonus per choice).
  abilities: {
    order: ["frenzy", "inferno", "goldRush"] as AbilityId[],
    list: {
      // Attack speed x power
      frenzy: { name: "Frenzy", unlockTier: 1, duration: 15, cooldown: 180, power: 2, formStat: "speed" },
      // Every attack is a Breath (at least as strong as a Claw)
      inferno: { name: "Inferno", unlockTier: 2, duration: 10, cooldown: 240, power: 1, formStat: "breath" },
      // Gold x power
      goldRush: { name: "Gold Rush", unlockTier: 3, duration: 20, cooldown: 300, power: 3, formStat: "gold" }
    } satisfies Record<AbilityId, { name: string; unlockTier: number; duration: number; cooldown: number; power: number; formStat: string }>,
    formDurationBonus: 0.2,
    // Relics can't cut a cooldown below this share of its base.
    minCooldownShare: 0.4
  },

  // Enemies charge in as waves; the dragon's attacks follow a fixed rotation
  // that restarts each wave (attack 1 is the first of the wave):
  //   Breath  on attacks 1, 1 + breathEvery, ...  (every enemy in the wave)
  //   Tail    on every tailEvery-th attack         (everyone around the dragon, up to tailTargets)
  //   Claw    otherwise                            (the front enemy)
  // Companions add their damage to the front enemy on every attack. All
  // enemies in a stage have the same HP, so they always fall front to back.
  // The Arena: dragon vs dragon, against snapshots other players uploaded.
  // Seasonal events (idleEvents): a new themed realm each month (UTC). Stage n's
  // enemy is startScale x stageGrowth^(n-1) of your baseline dragon (bosses x
  // bossScale and bossHp more HP). Clearing a stage pays base + perStage x n of
  // the event currency (bosses x bossMultiplier); leftover currency turns into
  // leftoverShards Shards each when the month ends.
  // Story (idleStory): the destiny chosen at the first Ancient, switchable at each Rebirth.
  // Bonuses are fractions like relics; the title goes to the Arena titles, the aura to cosmetics.
  story: {
    destinies: {
      hero: { name: "Hero", title: "Hero of the Vault", color: "#ffd86b", blurb: "Seal the Rift and shield the realm.", bonuses: { hp: 0.2, dodge: 0.03, gold: 0.05 } },
      demon: { name: "Demon Lord", title: "Demon Lord of the Rift", color: "#a35cff", blurb: "Command the Rift and rule what it touches.", bonuses: { damage: 0.12, critChance: 0.03 } }
    }
  },

  // The Dragonstones shop (idleShop), signed off 11 Dec 2026. Dragonstones are
  // bought with real money and earned slowly from play; the shop sells time,
  // convenience and looks, never power that can't be earned.
  shop: {
    // Earned in play: about 20-30 a day for a daily player in the first month.
    earn: { daily: 5, dailyWeekEnd: 25, bounty: 3, achievement: 10, evolve: 50, rebirth: 100 },
    // What Dragonstones buy. limit = per UTC day (0 = no limit).
    items: {
      timeWarp: { name: "Time warp", cost: 40, limit: 0, seconds: 7200 },
      recharge: { name: "Recharge abilities", cost: 20, limit: 0 },
      ore: { name: "Ore crate", cost: 60, limit: 5, amount: 30 },
      shards: { name: "Shard bundle", cost: 50, limit: 5, amount: 40 },
      essence: { name: "Spirit essence", cost: 80, limit: 3, amount: 5 },
      // Free: a finished rewarded ad (or Ad-free Rewards) gives double gold for adGoldBoostSeconds.
      adBoost: { name: "Double gold", cost: 0, limit: 6 },
      // Free for a rewarded ad: double the gold from one offline report, and one Forge roll's Ore a day.
      offlineDouble: { name: "Double offline gold", cost: 0, limit: 3 },
      freeForge: { name: "Free Forge roll", cost: 0, limit: 1 }
    },
    // Auras sold for Dragonstones (cosmetic). starterOnly: only in the starter pack.
    auras: {
      emberCrown: { name: "Ember Crown aura", color: "#ff7a2f", cost: 0, starterOnly: true },
      moonsilver: { name: "Moonsilver aura", color: "#cfe3ff", cost: 300, starterOnly: false },
      verdant: { name: "Verdant aura", color: "#3be08a", cost: 300, starterOnly: false },
      royalViolet: { name: "Royal Violet aura", color: "#9b5cff", cost: 450, starterOnly: false },
      sunfire: { name: "Sunfire aura", color: "#ffd23b", cost: 600, starterOnly: false }
    },
    // Real-money products (App Store / Play IDs are permanent: never rename one).
    products: {
      starter_pack: { name: "Starter pack", kind: "once", stones: 500, goldBoostSeconds: 3 * 24 * 3600, aura: "emberCrown" },
      stones_80: { name: "Dragonstones", kind: "consumable", stones: 80 },
      stones_500: { name: "Pouch of Dragonstones", kind: "consumable", stones: 500 },
      stones_1100: { name: "Chest of Dragonstones", kind: "consumable", stones: 1100 },
      stones_2400: { name: "Hoard of Dragonstones", kind: "consumable", stones: 2400 },
      stones_6500: { name: "Vault of Dragonstones", kind: "consumable", stones: 6500 },
      golden_hoard: { name: "Golden Hoard", kind: "once", goldMultiplier: 2 },
      adfree_rewards: { name: "Ad-free Rewards", kind: "once" }
    },
    // Double gold from the starter pack and the rewarded ad (x this, in fight seconds).
    boostGold: 2,
    adGoldBoostSeconds: 30 * 60
  },

  events: {
    startScale: 0.55,
    stageGrowth: 1.05,
    bossEvery: 10,
    bossScale: 1.1,
    bossHp: 1.4,
    reward: { base: 20, perStage: 3, bossMultiplier: 3 },
    leftoverShards: 0.5,
    shop: {
      title: 250,
      aura: 500,
      piece: 800,
      ore: { amount: 30, cost: 60, limit: 10 },
      shards: { amount: 40, cost: 50, limit: 10 },
      essence: { amount: 5, cost: 80, limit: 5 },
      starscale: { amount: 1, cost: 250, limit: 3 }
    }
  },

  // Landmark dungeons (idleDungeon.ts, ui/DungeonsTab.tsx): each zone guardian's
  // first clear opens that landmark's dungeon (six per floor, 30 in all). A run
  // costs a key: rooms of fights, treasure, shrines and rests, then the boss.
  // Fights are the Arena's turn-based auto-battle against monsters built from
  // the dragon's own numbers (so a dungeon is a fair test at any form); the
  // build of run-only skills picked along the way decides it. HP carries from
  // room to room.
  dungeon: {
    rooms: 12, // before the boss room
    forkRooms: [3, 7, 10], // rooms that offer a choice of two doors
    roomWeights: { fight: 50, elite: 12, treasure: 12, shrine: 14, rest: 12 },
    eliteFrom: 3, // first room an elite can be in
    restFrom: 4,
    // Monster strength (HP and damage, x the dragon's own): base + perDungeon x
    // the dungeon's index (0..29), x (1 + perRoom x room); elites and the boss more.
    // Tuned in tests/idle/dungeon-tests.js: random skill picks clear the first dungeon
    // about 70% of the time, the middle 60%, the last 20% (good picks 95/90/40).
    strength: { base: 0.38, perDungeon: 0.006, perRoom: 0.035, elite: 1.3, boss: 1.55 },
    bossBreath: 2.5, // the boss breathes for this x its bite every breathEvery-th turn
    rest: 0.35, // a rest heals this share of max HP
    keys: { daily: 3, max: 5, adPerDay: 2, stoneCost: 30 },
    skillOffer: 3,
    skillMaxLevel: 3,
    // Loot per room (x (1 + lootPerDungeon x index)); gold as seconds of the idle gold rate.
    loot: {
      fight: { ore: 3, shards: 1, essence: 0, goldSeconds: 0 },
      elite: { ore: 8, shards: 3, essence: 1, goldSeconds: 60 },
      treasure: { ore: 6, shards: 2, essence: 0, goldSeconds: 240 },
      boss: { ore: 30, shards: 14, essence: 3, goldSeconds: 600 }
    },
    lootPerDungeon: 0.08,
    bossJewels: 2,
    firstClearStones: 15,
    // A boss relic: guaranteed on the first clear of the floor's 3rd and 6th dungeons, else this chance.
    relicChance: 0.15,
    relicZones: [2, 5],
    // Each dungeon cleared once: +blessingDamage damage and +blessingGold gold, forever (additive).
    blessingDamage: 0.01,
    blessingGold: 0.01
  },

  arena: {
    // Off for v1.0 (the Arena needs a crowd of players to feel alive, and its
    // server and name moderation would need review): the tab is hidden. The
    // rules stay tested so v1.1 can switch it back on.
    enabled: false,
    unlockTier: 1, // opens with the first Evolve
    hpMultiplier: 2.5, // PvP HP x the dragon's max HP, so fights last 20-30 seconds
    // Turn-based: the dragons take turns, one attack each (a combo adds a second
    // strike). The faster dragon goes first, and attack speed makes its turns hit harder.
    maxTurns: 30, // per dragon; then the dragon with more HP left (as a share) wins
    // Each fight sets its own pace: both dragons' damage is scaled by the same
    // amount so it takes about this many turns each (who is stronger doesn't change).
    targetTurns: 10,
    damageSpread: 0.2, // each hit rolls 80%-120% of its damage, so close fights can go either way
    breathEvery: 4, // Breath fires on every 4th turn (3 turns of Claws charge it)
    tailEvery: 3, // Tail Swipe on every 3rd turn (Breath wins when both line up)
    elementEdge: 0.1, // +damage when your own element beats theirs
    startTrophies: 100,
    trophyK: 32, // Elo-style: a win against an equal gains about half of this
    minGain: 4,
    minLoss: 2,
    fights: { max: 5, refillHours: 2 },
    glory: { win: 10, loss: 2, rankBonus: 2 }, // + rankBonus per rank above Bronze, on a win
    // Weekly ladder tiers (a season is one ISO week, Monday to Monday UTC; trophies
    // soft-reset on the server: above the start they're halved). Reward: what
    // finishing the week in that tier pays, plus the tier's title.
    ranks: [
      { name: "Bronze", trophies: 0, color: "#d08a52", essence: 2, ore: 10 },
      { name: "Silver", trophies: 200, color: "#c9d2e0", essence: 4, ore: 20 },
      { name: "Gold", trophies: 350, color: "#ffd25e", essence: 7, ore: 35 },
      { name: "Platinum", trophies: 550, color: "#7fe0d8", essence: 10, ore: 50 },
      { name: "Diamond", trophies: 800, color: "#8fb8ff", essence: 14, ore: 70 },
      { name: "Dragonlord", trophies: 1100, color: "#ff7ad9", essence: 20, ore: 100 }
    ],
    // The biweekly tournament (schedule kept by the server; this is for display).
    tournament: {
      epoch: Date.UTC(2026, 11, 7), // Monday 2026-12-07: cycles of 14 days from here
      signupDays: 7, // sign up during the first week
      roundGapDays: 2, // round 1 opens on day 7, round 2 on day 9, round 3 on day 11
      reward: { essence: 4, ore: 20 }, // for taking part
      perWin: { essence: 5, ore: 25 }, // for each round won
      championBonus: { essence: 10, ore: 50 }
    },
    shop: {
      essence: { name: "Spirit essence", amount: 1, cost: 15 },
      ore: { name: "Ore", amount: 5, cost: 10 },
      fight: { name: "Arena fight", amount: 1, cost: 25 }
    },
    matchRange: 150, // look for opponents within this many trophies first
    nameMax: 16
  },
  // Cloud save: back up this often while playing (and whenever the app is put away).
  cloudBackupMs: 120_000,
  combat: {
    // A full wave (and a Giant's size in HP and gold).
    waveSize: 10,
    // Enemies in a stage's crowd by form (the boss follows on its own).
    waveSizes: [20, 20, 20, 20, 20],
    // How a crowd comes in: it trickles down the path, the first one reaching
    // the dragon firstArrive seconds into the crowd and the rest one after
    // another, one every gap seconds (all 20 there about 6.5 s after the first).
    // Each one's walk is a slow march: 4.5 s from the far end of the path.
    // Attacks have range: Claw is melee (the front enemy, once it has arrived),
    // Tail Swipe mid range (the ones around the dragon and those within
    // tailReach seconds of arriving), Breath long range (anyone within
    // breathReach seconds: the whole path in sight) but only a narrow cone,
    // aimed at the front enemy: the ones whose place across the dragon's front
    // (crowdSide, -1 left .. 1 right) is within the form's breathCones entry of
    // the front one's: narrow as a Hatchling, wider with each Evolve. Ranged
    // enemies (idleRoster RANGED_ENEMIES) start shooting shootRange seconds
    // before they arrive; the rest bite once they're there.
    // Reach, in seconds before an enemy arrives: Claws and Tail Swipe only hit
    // enemies at the dragon (0); Breath and the spirits reach the last stretch
    // of the path: Breath the bottom half (any shorter and its charge fires into
    // empty air at the start of a wave), the spirits the bottom third. (Breath
    // used to reach 4.5 s out and the spirits any distance, killing enemies at
    // the top of the path that never seemed to reach the dragon).
    crowd: { firstArrive: 4.5, gap: 0.55, tailReach: 0, breathReach: 2.5, spiritReach: 1.5, shootRange: 1.0 },
    // Breath's cone by form (Hatchling, Drake, Young Dragon, Dragon, Ancient): half its width across the dragon's front (2 = everyone).
    breathCones: [0.1, 0.18, 0.22, 0.27, 0.33],
    // Breath is an ultimate: every attack charges it and it fires on the
    // breathEvery-th; the charge carries from wave to wave (lost when knocked back).
    breathEvery: 8,
    // A learned Breath hits for this many raw Claws (upgrades.breath adds per level).
    breathBasePower: 2,
    tailEvery: 4,
    // Tail Swipe hits everyone around the dragon, up to this many as a Hatchling,
    // tailTargetsPerForm more with each Evolve (4, 5, 6, 7, 8); Wide Sweep adds on top.
    tailTargets: 4,
    tailTargetsPerForm: 1
  },

  enemy: {
    // 20 per stage, each half the HP and gold they had at 10 a stage (the same stage in all).
    baseHp: 2.5,
    hpGrowthPerStage: 1.1,
    // Enemies hit back: every enemy still standing deals this share of its own
    // max HP to the dragon per second (doubled from 0.025 when the crowd became a
    // swarm, so the dragon's HP visibly drains and a weak one gets knocked back).
    // The first stages ease in: biteRampFrom of that at stage 1, full by
    // biteRampStages, so a fresh Hatchling with nothing bought still gets going.
    // The dragon heals when a stage ends; if a stage brings it down it drops back
    // a stage and farms there until it would survive the next one.
    biteShare: 0.05,
    biteRampFrom: 0.5,
    biteRampStages: 10,
    baseGoldPerKill: 1.25,
    goldGrowthPerStage: 1.08,
    // A crowd of 20, then the boss alone (bossHp x an enemy's HP, bossBite x its bite, paying bossGold x).
    killsPerStage: 21,
    bossHp: 5,
    bossBite: 3,
    bossGold: 5,
    // Reshapes a form's stretch: by form (tier), from stage `from` on, enemies'
    // HP and bite are x perStage for every stage past it (gold is unchanged).
    // The Drake's last stretch is softened so it keeps climbing instead of
    // stalling for most of a day.
    lateEase: { 1: { from: 75, perStage: 0.97 } } as Partial<Record<number, { from: number; perStage: number }>>
  },

  evolve: {
    // Gold EARNED this run needed to Evolve, per tier (Hatchling, Drake, Young
    // Dragon, Dragon), tuned with scripts/sim-idle-timeline.js for the
    // check-in routine. x rebirth.thresholdGrowthPerDepth per depth.
    // (The first two came down when Quickening became Ferocity: the Hatchling
    // and Drake fight one enemy at a time and one-shot it, so damage can't
    // speed those kills up the way attack speed did.)
    thresholds: [6e4, 6e11, 2e15, 7.5e20],
    // Companion prices scale with this (x per tier from baseThreshold), so a
    // companion costs about the same share of a run's gold at every tier.
    baseThreshold: 9000,
    thresholdGrowthPerTier: 3,
    // Evolve also needs this many seconds of fighting in the run: early on gold
    // is the limit anyway; late, it keeps each Evolve from taking only seconds.
    minRunSeconds: 60,
    soulfirePerEvolve: 1
  },

  soulfire: {
    // Gold-per-kill multiplier = goldMultiplierBase ^ soulfire (doubles per Evolve).
    goldMultiplierBase: 2
  },

  // The egg is not a fighting tier: it is picked and hatched once, at the start of the game.
  tiers: ["Hatchling", "Drake", "Young Dragon", "Dragon", "Ancient"],

  egg: {
    // Kept for older saves and the balance sim (the hatch no longer waits on it).
    hatchEssence: 600,
    // Picking an egg grants this much essence to shape it: not enough to max
    // every stat, so the player picks a focus. It waits, unspent, until the
    // egg stats open (Dragon tab) once the dragon reaches statsOpenStage.
    budget: 900,
    statsOpenStage: 10,
    // Taps on the chosen egg to crack it open (the first screen of a game).
    hatchTaps: 6,
    // Gold in hand at the hatch: the first Claws level, so Kindle's first
    // pointer (idleCoach) has something to buy right away.
    startGold: 10,
    // Each egg stat has 3 levels; the cost of each level (essence).
    levelCosts: [60, 150, 300],
    // They last the whole game. Might and Fortune multiply damage and gold;
    // the others add to the dragon's stat bonuses.
    boosts: {
      might: { name: "Might", stat: "damage", effectPerLevel: 0.08, blurb: "damage per hit" },
      vitality: { name: "Vitality", stat: "hp", effectPerLevel: 0.1, blurb: "max HP" },
      swiftness: { name: "Swiftness", stat: "speed", effectPerLevel: 0.04, blurb: "attack speed" },
      fortune: { name: "Fortune", stat: "gold", effectPerLevel: 0.08, blurb: "gold per kill" },
      instinct: { name: "Instinct", stat: "critChance", effectPerLevel: 0.02, blurb: "crit chance" }
    } satisfies Record<EggBoostId, { name: string; stat: "damage" | "hp" | "speed" | "gold" | "critChance"; effectPerLevel: number; blurb: string }>,
    boostOrder: ["might", "vitality", "swiftness", "fortune", "instinct"] as EggBoostId[],
    // A temperament is picked at the egg and again at every Rebirth (kept
    // through Evolves). Bonuses add to the dragon's stat bonuses; ore
    // multiplies Ore income.
    temperaments: {
      striker: { name: "Striker", role: "Damage", blurb: "Hits hard and lands crits.", bonuses: { damage: 0.15, critChance: 0.04 } },
      guardian: { name: "Guardian", role: "Defense", blurb: "Tough hide; shrugs off blows and holds deep stages.", bonuses: { hp: 0.25, dodge: 0.05 } },
      hoarder: { name: "Hoarder", role: "Wealth", blurb: "Gold and Ore pile up faster.", bonuses: { gold: 0.15 }, ore: 0.25 },
      tempest: { name: "Tempest", role: "Speed", blurb: "Attacks faster and often strikes twice.", bonuses: { speed: 0.08, doubleStrike: 0.06 } },
      mystic: { name: "Mystic", role: "Signature", blurb: "Its element's signature effect grows much stronger.", bonuses: { element: 0.4 } }
    } satisfies Record<TemperamentId, { name: string; role: string; blurb: string; bonuses: Partial<Record<RelicStat, number>>; ore?: number }>,
    temperamentOrder: ["striker", "guardian", "hoarder", "tempest", "mystic"] as TemperamentId[],
    elements: ["fire", "water", "earth", "light", "dark"] as IdleElement[]
  },

  relics: {
    // Equipped at once. Owned relics can be swapped freely.
    slots: 3,
    // Relics offered on each Evolve; the player keeps one.
    offerSize: 3,
    // Finding an owned relic again levels it up, to this cap.
    maxLevel: 5,
    // floor: a relic joins the Evolve pool once the player has fought on its floor
    // (floor index <= the tier being evolved from). Light relics drop from the first Evolve.
    list: {
      // +20% damage per hit per level (Claws is cheap, so damage needs a bigger step)
      sunstoneFang: { name: "Sunstone Fang", floor: "light", stat: "damage", effectPerLevel: 0.2 },
      // +8% attack speed per level
      auroraFeather: { name: "Aurora Feather", floor: "light", stat: "speed", effectPerLevel: 0.08 },
      // +10% gold per kill per level
      wardensCoin: { name: "Warden's Coin", floor: "light", stat: "gold", effectPerLevel: 0.1 },
      // +10 points of offline speed per level (50% -> 60% ... 100% at level 5)
      tidecallerPearl: { name: "Tidecaller Pearl", floor: "water", stat: "offline", effectPerLevel: 0.1 },
      // Upgrades cost 12% less per level (60% at level 5)
      coralLedger: { name: "Coral Ledger", floor: "water", stat: "discount", effectPerLevel: 0.12 },
      // The stage-end kill pays +100% gold per level (one kill in ten, so ~+10% gold)
      graniteHeart: { name: "Granite Heart", floor: "earth", stat: "bossGold", effectPerLevel: 3 },
      // +5% gold per soulfire point per level
      emberCrown: { name: "Ember Crown", floor: "fire", stat: "soulfireGold", effectPerLevel: 0.05 },
      // Dark relics first drop on Rebirth (the Ancient run is fought on the Dark floor).
      // +15% gold per depth per level
      umbralEye: { name: "Umbral Eye", floor: "dark", stat: "depthGold", effectPerLevel: 0.15 },
      // +2h to the offline cap per level (8h -> 18h at level 5)
      voidHourglass: { name: "Void Hourglass", floor: "dark", stat: "offlineCap", effectPerLevel: 2 },
      // Abilities last +15% longer per level
      roaringHorn: { name: "Roaring Horn", floor: "earth", stat: "abilityDuration", effectPerLevel: 0.15 },
      // Abilities recharge 10% faster per level (cooldown x0.5 at level 5)
      stormSigil: { name: "Storm Sigil", floor: "fire", stat: "abilityCooldown", effectPerLevel: 0.1 },
      // +30% dragon max HP per level
      dragonhide: { name: "Dragonhide", floor: "earth", stat: "hp", effectPerLevel: 0.3 },
      // Fight relics: the stats gear rolls, one or two per floor.
      prismLens: { name: "Prism Lens", floor: "light", stat: "critChance", effectPerLevel: 0.03 },
      haloShard: { name: "Halo Shard", floor: "light", stat: "element", effectPerLevel: 0.25 },
      frostCharm: { name: "Tidal Knot", floor: "water", stat: "doubleStrike", effectPerLevel: 0.03 },
      mirrorScale: { name: "Mirror Scale", floor: "water", stat: "dodge", effectPerLevel: 0.03 },
      bloodstone: { name: "Bloodstone", floor: "earth", stat: "lifesteal", effectPerLevel: 0.01 },
      titanKnuckle: { name: "Titan Knuckle", floor: "earth", stat: "bossDamage", effectPerLevel: 0.1 },
      phoenixTalon: { name: "Phoenix Talon", floor: "fire", stat: "critDamage", effectPerLevel: 0.15 },
      kindlingCore: { name: "Kindling Core", floor: "fire", stat: "element", effectPerLevel: 0.25 },
      nightshadeVial: { name: "Nightshade Vial", floor: "dark", stat: "element", effectPerLevel: 0.3 },
      reapersMark: { name: "Reaper's Mark", floor: "dark", stat: "critChance", effectPerLevel: 0.04 },
      // Dungeon relics: two per floor, only from its landmark dungeons (idleDungeon).
      dawnLantern: { name: "Dawn Lantern", floor: "light", stat: "gold", effectPerLevel: 0.12, dungeon: true },
      spireHalo: { name: "Spire Halo", floor: "light", stat: "critChance", effectPerLevel: 0.03, dungeon: true },
      grottoPearl: { name: "Grotto Pearl", floor: "water", stat: "hp", effectPerLevel: 0.25, dungeon: true },
      coralCrown: { name: "Coral Crown", floor: "water", stat: "doubleStrike", effectPerLevel: 0.03, dungeon: true },
      rootbarkCharm: { name: "Rootbark Charm", floor: "earth", stat: "lifesteal", effectPerLevel: 0.012, dungeon: true },
      heartstone: { name: "Heartstone", floor: "earth", stat: "damage", effectPerLevel: 0.2, dungeon: true },
      forgeEmber: { name: "Forge Ember", floor: "fire", stat: "bossDamage", effectPerLevel: 0.12, dungeon: true },
      phoenixPlume: { name: "Phoenix Plume", floor: "fire", stat: "speed", effectPerLevel: 0.06, dungeon: true },
      umbralCrown: { name: "Umbral Crown", floor: "dark", stat: "depthGold", effectPerLevel: 0.15, dungeon: true },
      nightsEdge: { name: "Night's Edge", floor: "dark", stat: "critDamage", effectPerLevel: 0.2, dungeon: true }
    } satisfies Record<RelicId, RelicDef>,
    order: [
      "sunstoneFang",
      "auroraFeather",
      "wardensCoin",
      "tidecallerPearl",
      "coralLedger",
      "graniteHeart",
      "emberCrown",
      "umbralEye",
      "voidHourglass",
      "roaringHorn",
      "stormSigil",
      "dragonhide",
      "prismLens",
      "haloShard",
      "frostCharm",
      "mirrorScale",
      "bloodstone",
      "titanKnuckle",
      "phoenixTalon",
      "kindlingCore",
      "nightshadeVial",
      "reapersMark",
      "dawnLantern",
      "spireHalo",
      "grottoPearl",
      "coralCrown",
      "rootbarkCharm",
      "heartstone",
      "forgeEmber",
      "phoenixPlume",
      "umbralCrown",
      "nightsEdge"
    ] as RelicId[]
  },

  // Companions: the four clutch-mates (hatchlings of the elements the player
  // didn't pick). Each adds its own damage to every one of the dragon's attacks.
  // Levels are bought with gold and reset on Evolve; a slot unlocks for good
  // once the player has ever reached its stage.
  companions: {
    // Elemental spirits: one for each element other than the dragon's. Slot
    // order = unlock order (egg.elements order, skipping the dragon's own).
    // Levels are bought with spirit essence and kept forever (through Evolve
    // and Rebirth). Every spirit is the same: each level adds damageShare of
    // the dragon's own Claw damage to every attack. Level n costs
    // essenceCost x costGrowth^n essence.
    slots: [{ unlockStage: 5 }, { unlockStage: 10 }, { unlockStage: 18 }, { unlockStage: 26 }],
    damageShare: 0.04,
    essenceCost: 3,
    costGrowth: 1.07,
    // Spirit essence: from elite waves and Zone Guardians while pushing on; a
    // guardian's first clear pays more. While farming after a knock-back the
    // elites and guardians already beaten pay by the hour instead (farmPerHour).
    essence: { elite: 0.25, guardian: 1, guardianFirst: 4, farmPerHour: 0.8 },
    // A spirit at this level is Awakened (achievements and a tip).
    bondLevel: 25,
    // Name and fight stat per element: +amount of the stat per level (under the gear caps).
    roster: {
      fire: { name: "Cinder", stat: "critDamage", amount: 0.012 },
      water: { name: "Ripple", stat: "doubleStrike", amount: 0.004 },
      earth: { name: "Pebble", stat: "dodge", amount: 0.004 },
      light: { name: "Glimmer", stat: "critChance", amount: 0.004 },
      dark: { name: "Murk", stat: "lifesteal", amount: 0.001 }
    } satisfies Record<IdleElement, { name: string; stat: CombatStat; amount: number }>,
    // Spirits grow with Rebirth depth (all four together): more damage, brighter wisps.
    growth: [
      { stage: "hatchling", name: "Wisp", minDepth: 0, damageMultiplier: 1, scale: 1 },
      { stage: "drake", name: "Spirit", minDepth: 1, damageMultiplier: 2, scale: 1.2 },
      { stage: "young", name: "Great spirit", minDepth: 3, damageMultiplier: 4, scale: 1.38 }
    ] as const
  },

  // Spirit powers. Resonance: the spirits' average level x resonancePerLevel
  // adds to signature power. Matchups: enemies have their floor's element;
  // the spirit whose element beats it gives the whole team +advantage damage
  // there and cuts their bites by advantage x advantageBite, where advantage =
  // advantagePerLevel x that spirit's level.
  spirits: {
    resonancePerLevel: 0.02,
    advantagePerLevel: 0.01,
    advantageBite: 0.5,
    beats: { water: "fire", fire: "earth", earth: "water", light: "dark", dark: "light" } as Record<IdleElement, IdleElement>
  },

  // Achievements (list in idleAchievements.ts): each one earned adds this to
  // gold per kill, forever (additive: 30 earned = +60%).
  achievements: {
    goldPerAchievement: 0.02
  },

  // Rebirth (prestige layer 2): from Ancient, start a new life as a Hatchling one
  // depth deeper. Keeps the egg and relics; soulfire, tier and the run reset.
  // Pays Starscale, a permanent boost to damage and gold.
  rebirth: {
    // Ancient-run stage needed before Rebirth unlocks, +minStagePerDepth per depth
    // (deeper lives Evolve faster, so their Ancient push goes further).
    minStage: 70,
    minStagePerDepth: 3,
    // Rebirth also needs this much gold earned in the Ancient run (x thresholdGrowthPerDepth per depth).
    minGold: 4e26,
    // Starscale for reaching minStage, then +1 per this many stages beyond it.
    baseStarscale: 3,
    stagesPerStarscale: 15,
    // Each Starscale multiplies damage per hit and gold per kill by (1 + this): compounds.
    damagePerStarscale: 0.25,
    goldPerStarscale: 0.25,
    // Enemy HP multiplier per depth. Depth also cycles the floors (see floors).
    // x20 keeps each later life about 5-6 days (sim, --lives 6): at 2.75 they
    // shrank to a day each and the whole story was over within a month.
    hpGrowthPerDepth: 20,
    // Evolve gold thresholds multiplier per depth, so bigger gold multipliers
    // don't make deeper lives' Evolves instant.
    thresholdGrowthPerDepth: 3.8
  },

  // Warden's Vault floor per tier, shifted one floor per depth and cycling
  // (depth 1: Hatchling fights on Water ... Ancient on Light). Picks enemy pool + background.
  floors: ["light", "water", "earth", "fire", "dark"] as VaultFloor[],

  offline: {
    // Real time away that counts at all.
    maxMs: 12 * 60 * 60 * 1000,
    // Offline progress runs at this fraction of the live rate: time away counts as
    // rate x elapsed of fighting (kills, gold and stages alike), and the egg's
    // essence trickle too. 0.5 = 2h away plays like 1h live.
    rateMultiplier: 1,
    // Gaps shorter than this still pay out, but don't show a "while you were away" note.
    minReportMs: 60 * 1000
  },

  // Saves are throttled to at most one per this many ms while playing (plus on background).
  saveThrottleMs: 3000,

  // The visual fight never shows attacks closer together than this; faster
  // attacks are paid out in a batch (same math either way).
  minVisualAttackSeconds: 0.3
} as const;

export const MAX_TIER = IDLE_CONFIG.tiers.length - 1;
