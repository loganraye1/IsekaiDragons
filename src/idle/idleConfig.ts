// All idle-core balance numbers live here. Each block is a separate dial:
// change enemy growth, upgrade cost growth, or the Evolve threshold
// independently. No global multipliers.

export type UpgradeId = "claws" | "quickening" | "plunder";
export type VaultFloor = "light" | "water" | "earth" | "fire" | "dark";
export type IdleElement = "fire" | "water" | "earth" | "light" | "dark";
export type EggBoostId = "warmth" | "gilding";

export const IDLE_CONFIG = {
  dragon: {
    baseDamagePerHit: 1,
    baseAttacksPerSecond: 1
  },

  upgrades: {
    // +1 damage per hit per level
    claws: { name: "Claws", baseCost: 10, costGrowth: 1.15, effectPerLevel: 1 },
    // +5% attack speed per level (additive on base speed)
    quickening: { name: "Quickening", baseCost: 100, costGrowth: 1.2, effectPerLevel: 0.05 },
    // +10% gold per kill per level (additive)
    plunder: { name: "Plunder", baseCost: 150, costGrowth: 1.25, effectPerLevel: 0.1 }
  } satisfies Record<UpgradeId, { name: string; baseCost: number; costGrowth: number; effectPerLevel: number }>,

  upgradeOrder: ["claws", "quickening", "plunder"] as UpgradeId[],

  enemy: {
    baseHp: 5,
    hpGrowthPerStage: 1.1,
    baseGoldPerKill: 3,
    goldGrowthPerStage: 1.08,
    killsPerStage: 10
  },

  evolve: {
    // Gold EARNED this run needed to Evolve.
    baseThreshold: 6000,
    thresholdGrowthPerTier: 3,
    soulfirePerEvolve: 1
  },

  soulfire: {
    // Gold-per-kill multiplier = goldMultiplierBase ^ soulfire (doubles per Evolve).
    goldMultiplierBase: 2
  },

  // The egg is not a fighting tier: it is picked and hatched once, at the start of the game.
  tiers: ["Hatchling", "Drake", "Young Dragon", "Dragon", "Ancient"],

  egg: {
    // Essence gathered (lifetime, spending doesn't lower it) needed before Hatch unlocks.
    hatchEssence: 600,
    // Trickles in on its own, offline too.
    essencePerSecond: 1,
    // Each tap on the egg.
    essencePerTap: 3,
    // Spend essence on these before hatching; they last the whole game.
    boosts: {
      // +5% damage per hit per level (multiplies Claws damage)
      warmth: { name: "Warm Shell", stat: "damage", effectPerLevel: 0.05, baseCost: 50, costGrowth: 1.5, maxLevel: 5 },
      // +5% gold per kill per level
      gilding: { name: "Gilded Yolk", stat: "gold", effectPerLevel: 0.05, baseCost: 50, costGrowth: 1.5, maxLevel: 5 }
    } satisfies Record<EggBoostId, { name: string; stat: "damage" | "gold"; effectPerLevel: number; baseCost: number; costGrowth: number; maxLevel: number }>,
    boostOrder: ["warmth", "gilding"] as EggBoostId[],
    elements: ["fire", "water", "earth", "light", "dark"] as IdleElement[]
  },

  // Warden's Vault floor per tier. Picks enemy pool + background only.
  // Tiers past the last floor stay on the last floor.
  floors: ["light", "water", "earth", "fire", "dark"] as VaultFloor[],

  offline: {
    // Real time away that counts at all.
    maxMs: 8 * 60 * 60 * 1000,
    // Offline progress runs at this fraction of the live rate: time away counts as
    // rate x elapsed of fighting (kills, gold and stages alike), and the egg's
    // essence trickle too. 0.5 = 2h away plays like 1h live.
    rateMultiplier: 0.5,
    // Gaps shorter than this still pay out, but don't show a "while you were away" note.
    minReportMs: 60 * 1000
  },

  // Saves are throttled to at most one per this many ms while playing (plus on background).
  saveThrottleMs: 3000,

  // The visual fight never shows a kill faster than this; extra kills pay out in a batch.
  minVisualKillSeconds: 0.4
} as const;

export const MAX_TIER = IDLE_CONFIG.tiers.length - 1;
