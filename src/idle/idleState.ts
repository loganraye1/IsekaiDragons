// Pure idle-core game math. No React, no I/O: every function takes a state
// and returns a new one, so live play, offline catch-up and the balance sim
// all run through the same rules.

import {
  IDLE_CONFIG,
  MAX_TIER,
  type EggBoostId,
  type IdleElement,
  type RelicId,
  type RelicStat,
  type UpgradeId,
  type VaultFloor
} from "./idleConfig";

export type IdlePhase = "egg" | "fight";

export type IdleState = {
  version: 2;
  // "egg": pick and charge an egg (no fighting). "fight": the idle loop proper.
  phase: IdlePhase;
  element: IdleElement | null; // chosen egg; null until picked. Look only.
  essence: number; // spendable egg essence
  essenceEarned: number; // lifetime egg essence; fills the hatch meter
  eggBoosts: Record<EggBoostId, number>; // levels; permanent for the whole game
  gold: number;
  goldEarnedThisRun: number;
  soulfire: number;
  tier: number; // 0..MAX_TIER
  stage: number; // starts at 1
  killsInStage: number; // 0..killsPerStage-1
  upgrades: Record<UpgradeId, number>;
  // Relics: owned levels (kept for the whole game), which are equipped, and an
  // Evolve offer still waiting for the player's pick (null when none).
  relics: Partial<Record<RelicId, number>>;
  equippedRelics: RelicId[];
  relicOffer: RelicId[] | null;
  // Progress on the current enemy, so a save/restore or offline gap resumes mid-fight.
  enemyDamageTaken: number;
  attackTimer: number; // seconds since the last attack landed
  lastSeenAt: number; // ms epoch
};

export type AdvanceResult = {
  state: IdleState;
  kills: number;
  goldGained: number;
  essenceGained: number;
};

const EPSILON = 1e-9;

export function createIdleState(now = Date.now()): IdleState {
  return {
    version: 2,
    phase: "egg",
    element: null,
    essence: 0,
    essenceEarned: 0,
    eggBoosts: { warmth: 0, gilding: 0 },
    gold: 0,
    goldEarnedThisRun: 0,
    soulfire: 0,
    tier: 0,
    stage: 1,
    killsInStage: 0,
    upgrades: { claws: 0, quickening: 0, plunder: 0 },
    relics: {},
    equippedRelics: [],
    relicOffer: null,
    enemyDamageTaken: 0,
    attackTimer: 0,
    lastSeenAt: now
  };
}

// ---------- Derived stats ----------

export function damagePerHit(state: IdleState) {
  const { dragon, upgrades } = IDLE_CONFIG;
  const base = dragon.baseDamagePerHit + state.upgrades.claws * upgrades.claws.effectPerLevel;
  return base * eggBoostMultiplier(state, "warmth") * (1 + relicBonus(state, "damage"));
}

/** 1 + level * effect for an egg boost. */
export function eggBoostMultiplier(state: IdleState, id: EggBoostId) {
  return 1 + state.eggBoosts[id] * IDLE_CONFIG.egg.boosts[id].effectPerLevel;
}

export function attacksPerSecond(state: IdleState) {
  const { dragon, upgrades } = IDLE_CONFIG;
  return (
    dragon.baseAttacksPerSecond *
    (1 + state.upgrades.quickening * upgrades.quickening.effectPerLevel) *
    (1 + relicBonus(state, "speed"))
  );
}

export function soulfireMultiplier(soulfire: number) {
  return Math.pow(IDLE_CONFIG.soulfire.goldMultiplierBase, soulfire);
}

export function goldMultiplier(state: IdleState) {
  const plunder = 1 + state.upgrades.plunder * IDLE_CONFIG.upgrades.plunder.effectPerLevel;
  const relics = (1 + relicBonus(state, "gold")) * (1 + relicBonus(state, "soulfireGold") * state.soulfire);
  return plunder * eggBoostMultiplier(state, "gilding") * soulfireMultiplier(state.soulfire) * relics;
}

// ---------- Enemies ----------

export function enemyHp(stage: number) {
  const { baseHp, hpGrowthPerStage } = IDLE_CONFIG.enemy;
  return baseHp * Math.pow(hpGrowthPerStage, stage - 1);
}

/** Base gold for a kill at this stage, before Plunder and soulfire. */
export function goldPerKill(stage: number) {
  const { baseGoldPerKill, goldGrowthPerStage } = IDLE_CONFIG.enemy;
  return baseGoldPerKill * Math.pow(goldGrowthPerStage, stage - 1);
}

/** Gold actually paid for one kill at the current stage. */
export function killReward(state: IdleState) {
  return goldPerKill(state.stage) * goldMultiplier(state);
}

export function hitsToKill(state: IdleState) {
  return Math.max(1, Math.ceil(enemyHp(state.stage) / damagePerHit(state) - EPSILON));
}

/** Seconds to kill a fresh enemy at the current stage. */
export function killTime(state: IdleState) {
  return hitsToKill(state) / attacksPerSecond(state);
}

/** How long one kill takes on screen. Below the minimum, extra kills are paid in a batch. */
export function visualKillTime(state: IdleState) {
  return Math.max(killTime(state), IDLE_CONFIG.minVisualKillSeconds);
}

export function currentEnemyHp(state: IdleState) {
  return Math.max(0, enemyHp(state.stage) - state.enemyDamageTaken);
}

// ---------- Kills ----------

/** Apply n kills at the current stage (n must not cross a stage boundary). */
function applyKills(state: IdleState, n: number): IdleState {
  // The kill that finishes a stage is the stage-end enemy: Granite Heart pays extra for it.
  const stageEnd = state.killsInStage + n >= IDLE_CONFIG.enemy.killsPerStage;
  const reward = killReward(state) * (n + (stageEnd ? relicBonus(state, "bossGold") : 0));
  let stage = state.stage;
  let killsInStage = state.killsInStage + n;
  if (killsInStage >= IDLE_CONFIG.enemy.killsPerStage) {
    stage += 1;
    killsInStage = 0;
  }
  return {
    ...state,
    gold: state.gold + reward,
    goldEarnedThisRun: state.goldEarnedThisRun + reward,
    stage,
    killsInStage,
    enemyDamageTaken: 0,
    attackTimer: 0
  };
}

export function onKill(state: IdleState): IdleState {
  return applyKills(state, 1);
}

/**
 * Run the fight forward by `seconds` with no animation. Exact: attacks land
 * every 1/attacksPerSecond, an enemy dies on the hit that empties its HP.
 * Steps whole stages at once, so hours of offline time stay cheap.
 */
export function advance(state: IdleState, seconds: number): AdvanceResult {
  if (state.phase === "egg") return advanceEgg(state, seconds);
  let s = state;
  let t = Math.max(0, seconds);
  let kills = 0;
  const goldBefore = state.gold;

  for (let guard = 0; guard < 100_000; guard += 1) {
    const interval = 1 / attacksPerSecond(s);
    const dmg = damagePerHit(s);

    // 1. Finish the current (possibly part-damaged) enemy.
    const hitsLeft = Math.max(1, Math.ceil((enemyHp(s.stage) - s.enemyDamageTaken) / dmg - EPSILON));
    // attackTimer can exceed a new, shorter interval right after a Quickening buy.
    const timeToKill = Math.max(0, hitsLeft * interval - s.attackTimer);
    if (t + EPSILON < timeToKill) {
      const hits = Math.floor((s.attackTimer + t) / interval + EPSILON);
      s = {
        ...s,
        enemyDamageTaken: s.enemyDamageTaken + hits * dmg,
        attackTimer: s.attackTimer + t - hits * interval
      };
      break;
    }
    t -= timeToKill;
    s = onKill(s);
    kills += 1;

    // 2. Fresh enemies for the rest of this stage, in one batch.
    const kt = killTime(s);
    const remainingInStage = IDLE_CONFIG.enemy.killsPerStage - s.killsInStage;
    const n = Math.min(remainingInStage, Math.floor(t / kt + EPSILON));
    if (n > 0) {
      s = applyKills(s, n);
      kills += n;
      t -= n * kt;
    }
    if (t <= EPSILON) break;
  }

  return { state: s, kills, goldGained: s.gold - goldBefore, essenceGained: 0 };
}

// ---------- Offline ----------

export type OfflineResult = AdvanceResult & { elapsedMs: number; capped: boolean };

/** Fraction of live speed the dragon fights at while away (Tidecaller Pearl raises it). */
export function offlineRate(state: IdleState) {
  return Math.min(1, IDLE_CONFIG.offline.rateMultiplier + relicBonus(state, "offline"));
}

export function offlineEarnings(state: IdleState, now = Date.now()): OfflineResult {
  const rawElapsed = Math.max(0, now - state.lastSeenAt);
  const elapsedMs = Math.min(rawElapsed, IDLE_CONFIG.offline.maxMs);
  // Same rules as live play, over a shortened stretch of time.
  const result = advance(state, (elapsedMs / 1000) * offlineRate(state));
  return {
    ...result,
    state: { ...result.state, lastSeenAt: now },
    elapsedMs,
    capped: rawElapsed > IDLE_CONFIG.offline.maxMs
  };
}

// ---------- Upgrades ----------

/** Fraction knocked off every upgrade price (Coral Ledger). */
export function costDiscount(state: IdleState) {
  return Math.min(0.9, relicBonus(state, "discount"));
}

export function upgradeCost(id: UpgradeId, level: number, discount = 0) {
  const u = IDLE_CONFIG.upgrades[id];
  return u.baseCost * Math.pow(u.costGrowth, level) * (1 - discount);
}

/** Total cost of buying n levels starting at `level` (geometric sum of upgradeCost). */
export function bulkCost(id: UpgradeId, level: number, n: number, discount = 0) {
  if (n <= 0) return 0;
  const g = IDLE_CONFIG.upgrades[id].costGrowth;
  return (upgradeCost(id, level, discount) * (Math.pow(g, n) - 1)) / (g - 1);
}

/** Most levels affordable with `gold`, starting at `level`. */
export function maxAffordable(id: UpgradeId, level: number, gold: number, discount = 0) {
  const g = IDLE_CONFIG.upgrades[id].costGrowth;
  const first = upgradeCost(id, level, discount);
  if (gold + EPSILON < first) return 0;
  let n = Math.floor(Math.log((gold * (g - 1)) / first + 1) / Math.log(g));
  // Correct float drift at the edge.
  while (bulkCost(id, level, n + 1, discount) <= gold + EPSILON) n += 1;
  while (n > 0 && bulkCost(id, level, n, discount) > gold + EPSILON) n -= 1;
  return n;
}

/** Buy n levels at once. Buys nothing if the whole batch isn't affordable. */
export function buyUpgrade(state: IdleState, id: UpgradeId, n = 1): IdleState {
  if (n <= 0) return state;
  const cost = bulkCost(id, state.upgrades[id], n, costDiscount(state));
  if (state.gold + EPSILON < cost) return state;
  return {
    ...state,
    gold: Math.max(0, state.gold - cost),
    upgrades: { ...state.upgrades, [id]: state.upgrades[id] + n }
  };
}

// ---------- Evolve (prestige layer 1) ----------

export function evolveThreshold(tier: number) {
  const { baseThreshold, thresholdGrowthPerTier } = IDLE_CONFIG.evolve;
  return baseThreshold * Math.pow(thresholdGrowthPerTier, tier);
}

export function canEvolve(state: IdleState) {
  return state.tier < MAX_TIER && state.goldEarnedThisRun + EPSILON >= evolveThreshold(state.tier);
}

/** `rng` returns [0, 1); pass a seeded one for repeatable relic offers (the sim does). */
export function evolve(state: IdleState, rng: () => number = Math.random): IdleState {
  if (!canEvolve(state)) return state;
  const fresh = createIdleState(state.lastSeenAt);
  const offer = rollRelicOffer(state, state.tier, rng);
  return {
    ...fresh,
    // The egg is hatched once per game: element and egg boosts carry through every Evolve.
    phase: "fight",
    element: state.element,
    eggBoosts: state.eggBoosts,
    // Relics are kept for the whole game too.
    relics: state.relics,
    equippedRelics: state.equippedRelics,
    relicOffer: offer.length > 0 ? offer : null,
    soulfire: state.soulfire + IDLE_CONFIG.evolve.soulfirePerEvolve,
    tier: state.tier + 1
  };
}

// ---------- Relics ----------

export function relicLevel(state: IdleState, id: RelicId) {
  return state.relics[id] ?? 0;
}

/** Sum of one stat's bonus over the equipped relics (0 when none). */
export function relicBonus(state: IdleState, stat: RelicStat) {
  let total = 0;
  for (const id of state.equippedRelics) {
    const r = IDLE_CONFIG.relics.list[id];
    if (r && r.stat === stat) total += relicLevel(state, id) * r.effectPerLevel;
  }
  return total;
}

/** Floor index (0 = Light) whose runs add this relic to the Evolve pool. */
export function relicFloorIndex(id: RelicId) {
  return IDLE_CONFIG.floors.indexOf(IDLE_CONFIG.relics.list[id].floor);
}

/** Relics an Evolve from `tier` can offer: reached floors only, and not already at max level. */
export function relicPool(state: IdleState, tier: number) {
  return IDLE_CONFIG.relics.order.filter(
    (id) => relicFloorIndex(id) <= tier && relicLevel(state, id) < IDLE_CONFIG.relics.maxLevel
  );
}

export function rollRelicOffer(state: IdleState, tier: number, rng: () => number = Math.random): RelicId[] {
  const pool = [...relicPool(state, tier)];
  // Fisher-Yates, then take the first few.
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, IDLE_CONFIG.relics.offerSize);
}

/** Keep one relic from the pending offer: new relics start at level 1, owned ones level up. */
export function chooseRelic(state: IdleState, id: RelicId): IdleState {
  if (!state.relicOffer?.includes(id)) return state;
  const level = Math.min(IDLE_CONFIG.relics.maxLevel, relicLevel(state, id) + 1);
  const autoEquip = !state.equippedRelics.includes(id) && state.equippedRelics.length < IDLE_CONFIG.relics.slots;
  return {
    ...state,
    relics: { ...state.relics, [id]: level },
    equippedRelics: autoEquip ? [...state.equippedRelics, id] : state.equippedRelics,
    relicOffer: null
  };
}

export function equipRelic(state: IdleState, id: RelicId): IdleState {
  if (relicLevel(state, id) <= 0) return state;
  if (state.equippedRelics.includes(id) || state.equippedRelics.length >= IDLE_CONFIG.relics.slots) return state;
  return { ...state, equippedRelics: [...state.equippedRelics, id] };
}

export function unequipRelic(state: IdleState, id: RelicId): IdleState {
  if (!state.equippedRelics.includes(id)) return state;
  return { ...state, equippedRelics: state.equippedRelics.filter((r) => r !== id) };
}

// ---------- Labels ----------

export function tierName(tier: number) {
  return IDLE_CONFIG.tiers[Math.min(Math.max(0, tier), MAX_TIER)];
}

export function currentFloor(tier: number): VaultFloor {
  const floors = IDLE_CONFIG.floors;
  return floors[Math.min(Math.max(0, tier), floors.length - 1)];
}

// ---------- Egg phase ----------

function advanceEgg(state: IdleState, seconds: number): AdvanceResult {
  const gained = Math.max(0, seconds) * IDLE_CONFIG.egg.essencePerSecond;
  // No essence before an egg is picked.
  if (!state.element || gained <= 0) return { state, kills: 0, goldGained: 0, essenceGained: 0 };
  return {
    state: { ...state, essence: state.essence + gained, essenceEarned: state.essenceEarned + gained },
    kills: 0,
    goldGained: 0,
    essenceGained: gained
  };
}

export function chooseEgg(state: IdleState, element: IdleElement): IdleState {
  if (state.phase !== "egg" || state.element) return state;
  return { ...state, element };
}

export function tapEgg(state: IdleState): IdleState {
  if (state.phase !== "egg" || !state.element) return state;
  const add = IDLE_CONFIG.egg.essencePerTap;
  return { ...state, essence: state.essence + add, essenceEarned: state.essenceEarned + add };
}

export function hatchProgress(state: IdleState) {
  return Math.min(1, state.essenceEarned / IDLE_CONFIG.egg.hatchEssence);
}

export function canHatch(state: IdleState) {
  return state.phase === "egg" && !!state.element && state.essenceEarned + EPSILON >= IDLE_CONFIG.egg.hatchEssence;
}

/** Cost of the next level of an egg boost, or null at max level. */
export function eggBoostCost(id: EggBoostId, level: number) {
  const b = IDLE_CONFIG.egg.boosts[id];
  if (level >= b.maxLevel) return null;
  return b.baseCost * Math.pow(b.costGrowth, level);
}

export function buyEggBoost(state: IdleState, id: EggBoostId): IdleState {
  if (state.phase !== "egg" || !state.element) return state;
  const cost = eggBoostCost(id, state.eggBoosts[id]);
  if (cost === null || state.essence + EPSILON < cost) return state;
  return {
    ...state,
    essence: Math.max(0, state.essence - cost),
    eggBoosts: { ...state.eggBoosts, [id]: state.eggBoosts[id] + 1 }
  };
}

/** Hatch: the fight starts fresh at stage 1 as a Hatchling. Leftover essence has no further use. */
export function hatch(state: IdleState): IdleState {
  if (!canHatch(state)) return state;
  return { ...state, phase: "fight", tier: 0, stage: 1, killsInStage: 0, enemyDamageTaken: 0, attackTimer: 0 };
}
