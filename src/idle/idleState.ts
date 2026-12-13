// Pure idle-core game math. No React, no I/O: every function takes a state
// and returns a new one, so live play, offline catch-up and the balance sim
// all run through the same rules.

import type { EventState } from "./idleEvents";
import {
  IDLE_CONFIG,
  MAX_TIER,
  type AbilityId,
  type EggBoostId,
  type TemperamentId,
  type IdleElement,
  type RelicId,
  type RelicStat,
  type UpgradeId,
  type VaultFloor,
  type HoardId,
  type EliteTrait,
  type GearSlot,
  type GearStat,
  type CombatStat
} from "./idleConfig";
import { createForge, gearStat, type ForgeState, type GearPiece } from "./idleGear";
import { signatureMods, signatureStrength } from "./idleElements";
import { guardianReward, isGuardianStage, landmarkGoal, zoneKey, zoneLength, zoneOf } from "./idleZones";
import type { BountySlot } from "./idleBounties";
import type { ArenaState } from "./idlePvp";
import type { DungeonState } from "./idleDungeon";
import type { StoryState } from "./idleStory";
import { arrivedBy, biters, breathConeOf, tailTargetsOf, sumOf, rotationLength, shieldBreakAttack, waveHurt, waveHurtEnd, waveHurtFloor, attackKind, strike, waveAttacks, waveSeconds, type AttackKind, type Loadout } from "./idleCombat";
import { defaultPath, formId, formStatBonus, validFormChoice } from "./idleForms";
import { addJewels, createTreasure, jewelBonus, jewelDrops, type Treasure } from "./idleTreasure";
import { RANGED_ENEMIES, rosterEnemyFor } from "./idleRoster";
import { addXp, canLearn, clearTalents, createTalents, learn, talentMods, TALENT_CONFIG, type TalentId, type Talents } from "./idleTalents";
import { talentsOpen } from "./idleUnlocks";
import { earnStones, shopGoldMultiplier, type ShopState } from "./idleShopState";

export type IdlePhase = "egg" | "fight";

/** Lifetime record for the Stats tab. Survives Evolve and Rebirth; only a full reset clears it. */
export type IdleStats = {
  startedAt: number; // ms epoch tracking began (game start, or first load of an older save)
  goldEarned: number;
  kills: number;
  stagesCleared: number;
  evolves: number;
  rebirths: number;
  relicsFound: number; // relic picks, new or level-up
  starscaleEarned: number;
  eggTaps: number;
  bestStage: number;
  bestAncientStage: number; // 0 until Ancient is reached
  deepestDepth: number;
  // Fight time in game seconds: live play plus time away at the offline rate.
  fightSeconds: number;
  awayMs: number; // real time away that counted toward offline earnings
  lifeStartSeconds: number; // fightSeconds when the current life began
  runStartSeconds: number; // fightSeconds when the current run (since the last Evolve or Rebirth) began
  fastestLifeSeconds: number | null; // shortest life from hatch/Rebirth to Rebirth
  formsSeen: string[]; // every evolution form ever reached (idleForms formId)
  levelsBought: number; // upgrade + companion levels bought
  abilityUses: number;
  bountiesClaimed: number;
  defeats: number; // waves that brought the dragon down
  elitesBeaten: number; // elite waves cleared
  floorsSeen: string[]; // Vault floors fought on, for the codex: "water", or "cute-water" for Floor 1's critters
  elitesSeen: EliteTrait[]; // elite traits beaten at least once
  dailiesClaimed: number; // daily gifts claimed
  gearForged: number;
  bestRarity: number; // best gear rarity ever forged (-1: none)
  oreEarned: number;
  spiritEssenceEarned: number;
  zonesSeen: string[]; // "floor:zone" fought in, for the codex
  guardiansBeaten: string[]; // "floor:zone" guardians beaten (first clears paid)
  enemiesMet?: string[]; // first-meeting intros already played (idleRoster introId)
};

export function createStats(now = Date.now()): IdleStats {
  return {
    startedAt: now,
    goldEarned: 0,
    kills: 0,
    stagesCleared: 0,
    evolves: 0,
    rebirths: 0,
    relicsFound: 0,
    starscaleEarned: 0,
    eggTaps: 0,
    bestStage: 1,
    bestAncientStage: 0,
    deepestDepth: 0,
    fightSeconds: 0,
    awayMs: 0,
    lifeStartSeconds: 0,
    runStartSeconds: 0,
    fastestLifeSeconds: null,
    formsSeen: [],
    levelsBought: 0,
    abilityUses: 0,
    bountiesClaimed: 0,
    defeats: 0,
    elitesBeaten: 0,
    floorsSeen: [],
    elitesSeen: [],
    dailiesClaimed: 0,
    gearForged: 0,
    bestRarity: -1,
    oreEarned: 0,
    spiritEssenceEarned: 0,
    zonesSeen: [],
    guardiansBeaten: [],
    enemiesMet: []
  };
}

export type IdleState = {
  version: 2;
  // "egg": pick and charge an egg (no fighting). "fight": the idle loop proper.
  phase: IdlePhase;
  element: IdleElement | null; // chosen egg; null until picked. Look only.
  essence: number; // spendable egg essence
  essenceEarned: number; // lifetime egg essence; fills the hatch meter
  eggBoosts: Record<EggBoostId, number>; // levels (0-3); permanent for the whole game
  temperament: TemperamentId | null; // picked at the egg and at each Rebirth; kept through Evolves
  gold: number;
  goldEarnedThisRun: number;
  soulfire: number;
  // Rebirths so far (0 in the first life) and every Starscale earned from them
  // (the Hoard spends from a pouch beside it: see starscalePouch).
  depth: number;
  starscale: number;
  tier: number; // 0..MAX_TIER
  stage: number; // starts at 1
  killsInStage: number; // 0..killsPerStage-1
  upgrades: Record<UpgradeId, number>;
  // Companion levels this run, by element (reset on Evolve).
  companions: Partial<Record<IdleElement, number>>; // spirit levels, kept forever
  spiritEssence: number; // spendable spirit essence (fractional)
  arena?: ArenaState; // the Arena record (trophies, glory, fights); kept forever
  dungeon?: DungeonState; // landmark dungeons: keys, clears and the run in progress (idleDungeon); kept forever
  event?: EventState; // this month's seasonal event (idleEvents); kept through resets
  cosmetics?: { auras: string[]; aura: string }; // event (and destiny) auras owned and the one worn; kept forever
  shop?: ShopState; // Dragonstones, daily shop limits and purchases (idleShopState); kept forever
  story?: StoryState; // story chapters seen and the destiny (idleStory); kept forever
  // First-time tips already shown (HintId values from idleHints; kept through every reset).
  seenHints: string[];
  // Evolution form choices this life, one index per Evolve (idleForms; reset on Rebirth).
  evolvePath: number[];
  // Achievement ids earned (idleAchievements; kept through every reset).
  achievements: string[];
  // Active abilities unlocked so far, with their timers in fight seconds
  // (stats.fightSeconds). Kept through every reset once unlocked.
  abilities: Partial<Record<AbilityId, AbilityTimer>>;
  // Bounty slots (idleBounties) and the counter that seeds the next roll. Kept through every reset.
  bounties: BountySlot[];
  bountySeed: number;
  // Daily gift calendar (idleDaily): gifts claimed and the local day of the last one. Kept through every reset.
  daily: { claimed: number; lastDay: string | null };
  // Dragon Hoard levels (bought with starscale; kept through every reset but a full one).
  hoard: Partial<Record<HoardId, number>>;
  // Treasure pile (idleTreasure): jewels kept forever, and the gold earned this life (reset on Rebirth).
  treasure?: Treasure;
  // The dragon's level (from kill XP) and talent tree; reset on Evolve and Rebirth.
  talents?: Talents;
  // Gear (idleGear): equipped pieces and the Forge (Ore, Shards, XP, the piece waiting). Kept through every reset.
  gear: Partial<Record<GearSlot, GearPiece>>;
  forge: ForgeState;
  // Relics: owned levels (kept for the whole game), which are equipped, and an
  // Evolve offer still waiting for the player's pick (null when none).
  relics: Partial<Record<RelicId, number>>;
  equippedRelics: RelicId[];
  relicOffer: RelicId[] | null;
  // Progress on the current wave, so a save/restore or offline gap resumes mid-fight:
  // damage taken by each enemy in the wave (those before the front, killsInStage %
  // waveSize, are dead) and attacks landed this wave (picks the next in the rotation).
  waveDamage: number[];
  waveAttacks: number;
  // Attacks into the Breath/Tail rotation when the current wave began; carries across waves.
  wavePhase?: number;
  attackTimer: number; // seconds since the last attack landed
  // Damage the dragon has taken in this stage (it heals fully when a stage ends, or when knocked back).
  dragonDamage: number;
  // Fell and dropped back a stage: it repeats the stage it's on until it would
  // survive the next one (checked at each stage end).
  retreated: boolean;
  // Where it last fell: the stage and how many of that stage it had beaten (idleKnock explains it).
  lastKnock?: { stage: number; kills: number } | null;
  lastSeenAt: number; // ms epoch
  stats: IdleStats;
};

export type AbilityTimer = { activeUntil: number; readyAt: number };

export type AdvanceResult = {
  state: IdleState;
  kills: number;
  attacks: number; // attacks landed (for the battle view)
  lastAttack: AttackKind | null; // the most recent one
  goldGained: number;
  essenceGained: number;
  defeats?: number; // waves that brought the dragon down
};

const EPSILON = 1e-9;

export function createIdleState(now = Date.now()): IdleState {
  return {
    version: 2,
    phase: "egg",
    element: null,
    essence: 0,
    essenceEarned: 0,
    eggBoosts: { might: 0, vitality: 0, swiftness: 0, fortune: 0, instinct: 0 },
    temperament: null,
    gold: 0,
    goldEarnedThisRun: 0,
    soulfire: 0,
    depth: 0,
    starscale: 0,
    tier: 0,
    stage: 1,
    killsInStage: 0,
    upgrades: { claws: 0, tail: 0, breath: 0, ferocity: 0, plunder: 0, scales: 0 },
    companions: {},
    spiritEssence: 0,
    seenHints: ["kindleHello"], // new games meet Kindle in the intro
    story: { seen: [], destiny: null, beats: [] },
    evolvePath: [],
    achievements: [],
    abilities: {},
    bounties: [],
    bountySeed: 0,
    daily: { claimed: 0, lastDay: null },
    hoard: {},
    treasure: createTreasure(),
    talents: createTalents(),
    gear: {},
    forge: createForge(),
    relics: {},
    equippedRelics: [],
    relicOffer: null,
    waveDamage: freshWave(),
    waveAttacks: 0,
    attackTimer: 0,
    dragonDamage: 0,
    retreated: false,
    lastSeenAt: now,
    stats: createStats(now)
  };
}

// ---------- Derived stats ----------

/** A fight stat: gear + relics + forms, under the gear cap for it (crit chance, combo, dodge, lifesteal). */
export function combatStat(state: IdleState, stat: CombatStat) {
  const total = statBonus(state, stat);
  const cap = (IDLE_CONFIG.gear.caps as Partial<Record<string, number>>)[stat];
  return cap === undefined ? total : Math.min(cap, total);
}

/** The signature effect's strength for this dragon. */
export function signaturePower(state: IdleState) {
  return signatureStrength(state.element, combatStat(state, "element") + spiritResonance(state));
}

/** The signature effect's numbers for the current wave. */
function signatureFor(state: IdleState) {
  const wave = currentWave(state);
  return signatureMods(state.element, signaturePower(state), wave.index === stageWaves(state.stage, state.depth, state.tier).length - 1);
}

/** Multipliers that apply to every point of damage (dragon and companions alike). */
/** Ferocity's damage multiplier (the gold upgrade). */
export function ferocityMultiplier(state: Pick<IdleState, "upgrades">) {
  return 1 + (state.upgrades.ferocity ?? 0) * IDLE_CONFIG.upgrades.ferocity.effectPerLevel;
}

function damageMultiplier(state: IdleState) {
  return ferocityMultiplier(state) * eggBoostMultiplier(state, "might") * (1 + statBonus(state, "damage")) * starscaleDamageMultiplier(state.starscale) * hoardPower(state, "dragonMight") * dungeonBlessing(state, "damage") * critMultiplier(state);
}

/** Bonus to one attack from the evolution form (Flame Drake: Breath, and so on). */
function attackBonus(state: IdleState, kind: AttackKind) {
  return formStatBonus(state.element, state.evolvePath, kind) + (kind === "claw" ? 0 : gearStat(state, kind));
}

/** Milestones reached by `level` (IDLE_CONFIG.milestones: the list, then every thenEvery). */
export function milestonesReached(level: number) {
  const { levels, thenEvery } = IDLE_CONFIG.milestones;
  const last = levels[levels.length - 1];
  return levels.filter((m) => level >= m).length + (level > last ? Math.floor((level - last) / thenEvery) : 0);
}

/** x2 damage per milestone reached (Claws, Tail Swipe, Breath and companions). */
export function milestoneMultiplier(level: number) {
  return Math.pow(2, milestonesReached(level));
}

/** The next milestone level above `level`. */
export function nextMilestone(level: number) {
  const { levels, thenEvery } = IDLE_CONFIG.milestones;
  const last = levels[levels.length - 1];
  return levels.find((m) => m > level) ?? last + (Math.floor((level - last) / thenEvery) + 1) * thenEvery;
}


/** Claw damage to the front enemy (the dragon's own share), after multipliers. */
export function clawDamage(state: IdleState) {
  const { dragon, upgrades } = IDLE_CONFIG;
  return (dragon.baseDamagePerHit + state.upgrades.claws * upgrades.claws.effectPerLevel) * milestoneMultiplier(state.upgrades.claws) * damageMultiplier(state) * (1 + attackBonus(state, "claw")) * talentMods(state.talents).claw;
}

/** Tail Swipe damage to each enemy around the dragon (0 until learned). */
export function tailDamage(state: IdleState) {
  return (state.upgrades.tail ?? 0) * IDLE_CONFIG.upgrades.tail.effectPerLevel * milestoneMultiplier(state.upgrades.tail ?? 0) * damageMultiplier(state) * (1 + attackBonus(state, "tail")) * talentMods(state.talents).tail;
}

/** How many raw Claws a Breath hit is worth at this Breath level (0 until learned). */
export function breathPower(level: number) {
  return level > 0 ? IDLE_CONFIG.combat.breathBasePower + (level - 1) * IDLE_CONFIG.upgrades.breath.effectPerLevel : 0;
}

/** Breath damage to each enemy in its cone (0 until learned): a multiple of the raw Claw (no Claw-only bonuses), with Breath's own. */
export function breathDamage(state: IdleState) {
  const { dragon, upgrades } = IDLE_CONFIG;
  const rawClaw = (dragon.baseDamagePerHit + state.upgrades.claws * upgrades.claws.effectPerLevel) * milestoneMultiplier(state.upgrades.claws);
  return rawClaw * breathPower(state.upgrades.breath ?? 0) * damageMultiplier(state) * (1 + attackBonus(state, "breath")) * talentMods(state.talents).breath;
}

/** Companions' assist: added to the front enemy on every attack. */
export function assistDamage(state: IdleState) {
  return companionBaseDamage(state) * damageMultiplier(state);
}

/** The dragon's own share of a Claw hit. */
export function dragonDamage(state: IdleState) {
  return clawDamage(state);
}

/** Total damage of a Claw hit: the dragon plus every companion's assist. */
export function damagePerHit(state: IdleState) {
  return clawDamage(state) + assistDamage(state);
}

/** The numbers the wave fight runs on: the current wave of the current stage (elite traits included). */
export function loadout(state: IdleState): Loadout {
  const wave = currentWave(state);
  const trait = wave.trait;
  const { armoredClaw, swiftBite } = IDLE_CONFIG.elites;
  // Boss damage on the stage's last wave (the boss's), dodge lowers bites, lifesteal heals.
  const boss = wave.index === stageWaves(state.stage, state.depth, state.tier).length - 1 ? 1 + combatStat(state, "bossDamage") : 1;
  // The dragon's signature effect (Burn, Freeze, ...) rides on its own attacks, not the companions'.
  const sig = signatureFor(state);
  // The spirit that beats this floor's element: more damage for everyone, fewer bites.
  const adv = spiritAdvantage(state);
  const vs = 1 + adv.damage;
  // One big enemy: a Giant has the whole wave's HP and bite; a Zone Guardian its own multiples.
  const { waveSize } = IDLE_CONFIG.combat;
  // The stage boss, alone after the crowd, has bossHp x an enemy's HP and bossBite x its bite.
  const lone = isBossWave(state.stage, state.depth, wave, state.tier);
  const big = wave.guardian ? IDLE_CONFIG.zones.guardianHp * guardianHpFactor(state) : trait === "giant" ? waveSize : lone ? IDLE_CONFIG.enemy.bossHp : 1;
  const bigBite = wave.guardian ? IDLE_CONFIG.zones.guardianBite : trait === "giant" ? waveSize : lone ? IDLE_CONFIG.enemy.bossBite : 1;
  return {
    claw: clawDamage(state) * (trait === "armored" ? sig.armoredClaw : 1) * boss * sig.claw * vs,
    tail: tailDamage(state) * boss * sig.tail * vs,
    breath: breathDamage(state) * boss * sig.breath * vs,
    assist: assistDamage(state) * vs,
    hp: enemyHp(state.stage, state.depth) * big * lateEase(state.stage, state.tier),
    interval: 1 / attacksPerSecond(state),
    inferno: abilityActive(state, "inferno"),
    cone: breathConeOf(state.tier),
    tailTargets: tailTargetsOf(state.tier),
    bite: enemyBite(state.stage, state.depth) * lateEase(state.stage, state.tier) * (trait === "swift" ? swiftBite : 1) * bigBite * (1 - combatStat(state, "dodge")) * sig.bite * (1 - adv.bite),
    shielded: trait === "shielded",
    phase: state.wavePhase ?? 0,
    ranged: rangedMask(state, wave),
    ...talentLoadout(state),
    lifesteal: Math.min(IDLE_CONFIG.gear.caps.lifesteal ?? 1, combatStat(state, "lifesteal") + sig.lifesteal)
  };
}

/** Which members of a crowd shoot from range (bit i: member i), from who they are. */
function rangedMask(state: IdleState, wave: WaveInfo) {
  const floor = currentFloor(state.tier, state.depth);
  const last = stageKills(state.stage, state.depth, state.tier) - 1;
  let mask = 0;
  for (let i = 0; i < wave.size && i < 30; i += 1) {
    const k = wave.start + i;
    if (RANGED_ENEMIES.has(rosterEnemyFor(floor, state.stage, k, state.tier, k === last).key)) mask |= 1 << i;
  }
  return mask;
}

/** The talents' part of the loadout (only what's learned, so an empty tree changes nothing). */
function talentLoadout(state: IdleState): Partial<Loadout> {
  const m = talentMods(state.talents);
  const out: Partial<Loadout> = {};
  if (m.cleave) out.cleave = m.cleave;
  if (m.execute) out.execute = m.execute;
  if (m.killHeal) out.killHeal = m.killHeal * dragonMaxHp(state);
  if (m.tailExtra) out.tailTargets = tailTargetsOf(state.tier) + m.tailExtra;
  if (m.wall) out.wall = m.wall;
  if (m.tailEvery) out.tailEvery = m.tailEvery;
  if (m.breathEvery) out.breathEvery = m.breathEvery;
  if (m.fury) out.fury = m.fury;
  if (m.burn) out.burn = m.burn;
  if (m.aura) out.aura = m.aura;
  if (m.terror) out.terror = m.terror;
  return out;
}

// ---------- Stages and elite waves ----------

/** Is this stage an elite stage for a form? Every elites.every stages; where the zones are that short (the Hatchling's), halfway between guardians instead. */
function isEliteStage(stage: number, tier?: number) {
  const { every } = IDLE_CONFIG.elites;
  const offset = zoneLength(tier) <= every ? Math.floor(every / 2) : 0;
  return stage > 0 && stage % every === offset && !isGuardianStage(stage, tier);
}

/** The elite trait of a stage (every elites.every stages; a guardian's stage has its guardian instead), or null. */
export function eliteTrait(stage: number, depth = 0, tier?: number): EliteTrait | null {
  const { every, order, fromZone } = IDLE_CONFIG.elites;
  if (!isEliteStage(stage, tier)) return null;
  const zone = zoneOf(stage, tier);
  const pool = order.filter((t) => zone >= (fromZone[t] ?? 0));
  // Count only the elite stages before this one, so every trait gets its turn.
  let k = 0;
  for (let s = stage % every; s < stage; s += every) if (isEliteStage(s, tier)) k += 1;
  return pool[(k + depth) % pool.length];
}

/**
 * Wave sizes of a stage: one big crowd, then the stage boss on its own (one
 * enemy). A Swarm elite's crowd is bigger; on a Giant elite or Zone Guardian
 * stage the Giant or Guardian takes the boss's place.
 */
export function stageWaves(stage: number, depth = 0, tier?: number): number[] {
  const crowd = ordinaryWaveSize(tier);
  const trait = eliteTrait(stage, depth, tier);
  const swarm = Math.max(crowd + 1, Math.round((IDLE_CONFIG.elites.swarmSize * crowd) / IDLE_CONFIG.combat.waveSize));
  return [trait === "swarm" ? swarm : crowd, 1];
}

/** Which wave of a stage carries its elite trait: the crowd, or for a Giant the last (the Giant itself). */
function traitWave(trait: EliteTrait | null, waves: number) {
  return trait === "giant" ? waves - 1 : 0;
}

/** True for an ordinary stage boss's wave: the last, one enemy, not a Giant or Zone Guardian. */
export function isBossWave(stage: number, depth: number, wave: WaveInfo, tier?: number) {
  return !wave.guardian && wave.trait !== "giant" && wave.index === stageWaves(stage, depth, tier).length - 1;
}

/** Enemies in a stage's crowd for a form (tier); the latest form's if no tier given. */
export function ordinaryWaveSize(tier?: number) {
  const { waveSizes } = IDLE_CONFIG.combat;
  const last = waveSizes.length - 1;
  return waveSizes[Math.min(Math.max(0, tier ?? last), last)];
}

/** Enemies in a stage (the last one is the stage-end boss). */
export function stageKills(stage: number, depth = 0, tier?: number) {
  return stageWaves(stage, depth, tier).reduce((a, b) => a + b, 0);
}

export type WaveInfo = { index: number; start: number; size: number; trait: EliteTrait | null; guardian: boolean };

/** The wave holding kill slot `killsInStage` of a stage: its index, first slot, size and elite trait (on the wave that has it). */
export function waveAt(stage: number, depth: number, killsInStage: number, tier?: number): WaveInfo {
  const sizes = stageWaves(stage, depth, tier);
  let start = 0;
  for (let i = 0; i < sizes.length; i += 1) {
    if (killsInStage < start + sizes[i] || i === sizes.length - 1) {
      const last = i === sizes.length - 1;
      const trait = eliteTrait(stage, depth, tier);
      return { index: i, start, size: sizes[i], trait: i === traitWave(trait, sizes.length) ? trait : null, guardian: last && isGuardianStage(stage, tier) };
    }
    start += sizes[i];
  }
  return { index: 0, start: 0, size: sizes[0], trait: null, guardian: false };
}

export function currentWave(state: IdleState): WaveInfo {
  return waveAt(state.stage, state.depth, state.killsInStage, state.tier);
}

/** True while a Shielded elite wave's shield is still up. */
export function shieldUp(state: IdleState) {
  const l = loadout(state);
  return !!l.shielded && state.waveAttacks < shieldBreakAttack(l);
}

/** The dragon's max HP: from its damage per hit (plus a floor for early stages), raised by Scales. */
export function dragonMaxHp(state: IdleState) {
  const { dragon, upgrades } = IDLE_CONFIG;
  const floor = enemyHp(dragon.hpFloorStage, state.depth) * dragon.hpFloorMultiple;
  const scales = 1 + (state.upgrades.scales ?? 0) * upgrades.scales.effectPerLevel;
  const hide = (1 + statBonus(state, "hp") + hoardLevel(state, "thickHide") * IDLE_CONFIG.hoard.list.thickHide.effect) * talentMods(state.talents).hp;
  return (dragon.hpPerDamage * damagePerHit(state) + floor) * scales * hide;
}

/** Damage per second one standing enemy deals to the dragon at a stage. */
export function enemyBite(stage: number, depth = 0) {
  const { biteShare, biteRampFrom, biteRampStages } = IDLE_CONFIG.enemy;
  const ramp = depth > 0 ? 1 : Math.min(1, biteRampFrom + ((1 - biteRampFrom) * (stage - 1)) / Math.max(1, biteRampStages - 1));
  return enemyHp(stage, depth) * biteShare * ramp;
}

/** The most damage the dragon has taken at once over `stage`, from full HP, the waves adding up (Infinity if it can't be cleared). */
export function waveHurtAt(state: IdleState, stage = state.stage) {
  // The damage carries from wave to wave (it heals only when the stage ends):
  // what it has taken by the end of the stage's last wave.
  let carried = 0;
  let worst = 0;
  let start = 0;
  for (const size of stageWaves(stage, state.depth, state.tier)) {
    const l = loadout({ ...state, stage, killsInStage: start });
    worst = Math.max(worst, carried + waveHurt(l, size));
    carried += waveHurtEnd(l, size);
    start += size;
  }
  return worst;
}

/**
 * Would the dragon live through every wave of `stage` (from full HP, the damage adding up)?
 * Checked at every point of the attack rotation a wave can start on: against
 * a crowd, when the Breath lands matters, and the rotation can't be foreseen.
 */
export function survivesStage(state: IdleState, stage = state.stage) {
  const maxHp = dragonMaxHp(state);
  const len = rotationLength();
  const waves = stageWaves(stage, state.depth, state.tier);
  // From full HP at the start of the stage, whatever point of the rotation it
  // starts on: the damage carries from wave to wave (it heals only when the
  // stage ends). With lifesteal, carrying damage in only lets it heal more, so
  // adding up each wave's fresh run is on the safe side.
  for (let p = 0; p < len; p += 1) {
    let hurt = 0;
    let phase = p;
    let start = 0;
    for (const size of waves) {
      const l = { ...loadout({ ...state, stage, killsInStage: start }), phase };
      if (!waveSafe(l, maxHp - hurt, size)) return false;
      hurt += waveHurtEnd(l, size);
      phase = (phase + waveAttacks(l, size)) % len;
      start += size;
    }
  }
  return true;
}

/** True when the dragon (with hp left, attack timer 0) outlasts a fresh wave with this loadout. */
function waveSafe(l: Loadout, maxHp: number, size: number) {
  if (maxHp <= 0) return false;
  const limit = maxHp * (1 - 1e-9);
  return waveHurtFloor(l, size) < limit && waveHurt(l, size) < limit;
}

/** Dragon HP left in this wave. */
export function dragonHp(state: IdleState) {
  return Math.max(0, dragonMaxHp(state) - (state.dragonDamage ?? 0));
}

/** 1 + level * effect for an egg boost. */
export function eggBoostMultiplier(state: IdleState, id: EggBoostId) {
  return 1 + (state.eggBoosts?.[id] ?? 0) * IDLE_CONFIG.egg.boosts[id].effectPerLevel;
}

/** Speed multiplier after the soft cap: x up to softCapFrom, then easing toward softCapMax. */
export function softCapSpeed(x: number) {
  const { softCapFrom: from, softCapMax: max } = IDLE_CONFIG.speed;
  if (x <= from) return x;
  const room = max - from;
  const over = x - from;
  return from + over / (1 + over / room);
}

export function attacksPerSecond(state: IdleState) {
  const { dragon } = IDLE_CONFIG;
  return (
    dragon.baseAttacksPerSecond *
    softCapSpeed(1 + statBonus(state, "speed")) *
    // Double strike: that share of attacks hit twice; the fight counts it as more attacks.
    (1 + combatStat(state, "doubleStrike")) *
    (abilityActive(state, "frenzy") ? IDLE_CONFIG.abilities.list.frenzy.power : 1)
  );
}

export function soulfireMultiplier(soulfire: number) {
  return Math.pow(IDLE_CONFIG.soulfire.goldMultiplierBase, soulfire);
}

export function goldMultiplier(state: IdleState) {
  const plunder = 1 + state.upgrades.plunder * IDLE_CONFIG.upgrades.plunder.effectPerLevel;
  const relics =
    (1 + statBonus(state, "gold")) *
    (1 + relicBonus(state, "soulfireGold") * state.soulfire) *
    (1 + relicBonus(state, "depthGold") * state.depth);
  const starscale = starscaleMultiplier(state.starscale);
  const rush = abilityActive(state, "goldRush") ? IDLE_CONFIG.abilities.list.goldRush.power : 1;
  const hoard = hoardPower(state, "deepPockets");
  return plunder * eggBoostMultiplier(state, "fortune") * soulfireMultiplier(state.soulfire) * relics * starscale * hoard * dungeonBlessing(state, "gold") * achievementMultiplier(state) * rush * shopGoldMultiplier(state);
}

/** The landmark dungeons' blessing: + a share of damage or gold per dungeon whose boss has been beaten (additive). */
export function dungeonBlessing(state: Pick<IdleState, "dungeon">, kind: "damage" | "gold") {
  const n = Object.values(state.dungeon?.cleared ?? {}).filter((c) => c > 0).length;
  return 1 + n * (kind === "damage" ? IDLE_CONFIG.dungeon.blessingDamage : IDLE_CONFIG.dungeon.blessingGold);
}

/** Gold bonus from achievements earned: +goldPerAchievement each, additive. */
export function achievementMultiplier(state: IdleState) {
  return 1 + (state.achievements?.length ?? 0) * IDLE_CONFIG.achievements.goldPerAchievement;
}

// ---------- Enemies ----------

/** Enemy HP at a stage; each depth (Rebirth) multiplies it. */
/** A form's late-stretch ease (enemy.lateEase): x on enemies' HP and bite, 1 outside it. */
export function lateEase(stage: number, tier: number) {
  const e = IDLE_CONFIG.enemy.lateEase?.[tier];
  return e && stage > e.from ? Math.pow(e.perStage, stage - e.from) : 1;
}

export function enemyHp(stage: number, depth = 0) {
  const { baseHp, hpGrowthPerStage } = IDLE_CONFIG.enemy;
  return baseHp * Math.pow(hpGrowthPerStage, stage - 1) * Math.pow(IDLE_CONFIG.rebirth.hpGrowthPerDepth, depth);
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

function freshWave(size: number = IDLE_CONFIG.combat.waveSize) {
  return new Array<number>(size).fill(0);
}

/** Seconds to clear a fresh ordinary (non-elite) wave at the current stage. */
export function waveTime(state: IdleState) {
  return waveSeconds(loadout({ ...state, killsInStage: 0 }), ordinaryWaveSize(state.tier));
}

/** Average seconds per kill at the current stage (an ordinary wave's time / its size). */
export function killTime(state: IdleState) {
  return waveTime(state) / ordinaryWaveSize(state.tier);
}

/** How many of the current crowd are around the dragon right now (arrived and standing). */
export function crowdAround(state: IdleState) {
  const w = currentWave(state);
  const f = waveFront(state);
  if (f >= w.size) return 0;
  // Seconds into this crowd: the attacks made so far plus the time toward the next.
  const t = state.waveAttacks * loadout(state).interval + state.attackTimer;
  return Math.max(0, arrivedBy(t, w.size) - f);
}

/** Index in the current wave of the front enemy (the ones before it have fallen). */
export function waveFront(state: IdleState) {
  return state.killsInStage - currentWave(state).start;
}

/** HP left on enemy i of the current wave (default: the front one). */
export function currentEnemyHp(state: IdleState, i = waveFront(state)) {
  return Math.max(0, waveEnemyHp(state) - (state.waveDamage?.[i] ?? 0));
}

/** Full HP of each enemy in the current wave (a Giant or Zone Guardian has more). */
export function waveEnemyHp(state: IdleState) {
  return loadout(state).hp;
}

// ---------- Kills ----------

/** Apply n kills at the current stage (n must not cross a stage boundary). */
function applyKills(state: IdleState, n: number): IdleState {
  // n kills within the current wave. The kill that finishes a stage is the
  // stage-end enemy: Granite Heart pays extra for it. Elite waves pay more.
  const wave = currentWave(state);
  const total = stageKills(state.stage, state.depth, state.tier);
  const stageEnd = state.killsInStage + n >= total;
  const eliteDone = wave.trait !== null && state.killsInStage + n >= wave.start + wave.size;
  // Elite kills pay goldMultiplier x (a Giant, the whole wave's worth); a guardian guardianGold x.
  const elite = wave.guardian
    ? IDLE_CONFIG.zones.guardianGold
    : wave.trait !== null
      ? IDLE_CONFIG.elites.goldMultiplier * (wave.trait === "giant" ? IDLE_CONFIG.combat.waveSize : 1)
      : isBossWave(state.stage, state.depth, wave, state.tier)
        ? IDLE_CONFIG.enemy.bossGold
        : 1;
  const reward = killReward(state) * (n * elite + (stageEnd ? statBonus(state, "bossGold") : 0));
  let stage = state.stage;
  let killsInStage = state.killsInStage + n;
  let retreated = state.retreated ?? false;
  if (killsInStage >= total) {
    killsInStage = 0;
    // After a defeat, move on only once the next stage is survivable; until then repeat this one.
    if (!retreated || survivesStage(state, stage + 1)) {
      stage += 1;
      retreated = false;
    }
  }
  const st = state.stats;
  const oreCfg = IDLE_CONFIG.gear.ore;
  // Stage bosses and elites pay Ore when pushing on, not when farming after a knock-back.
  const zKey = zoneKey(currentFloor(state.tier, state.depth), zoneOf(state.stage, state.tier));
  const guardianFirst = wave.guardian && stageEnd && !(st.guardiansBeaten ?? []).includes(zKey);
  const gReward = guardianFirst ? guardianReward(zoneOf(state.stage, state.tier)) : { ore: 0, shards: 0 };
  const ore = ((stageEnd && !state.retreated ? oreCfg.boss : 0) + (eliteDone && !state.retreated ? oreCfg.elite : 0) + gReward.ore) * oreMultiplier(state);
  // Spirit essence: elites and guardians while pushing on; a guardian's first clear pays more.
  const ess = IDLE_CONFIG.companions.essence;
  const guardianDone = !!wave.guardian && stageEnd;
  const essence = (eliteDone && !state.retreated ? ess.elite : 0) + (guardianDone && !state.retreated ? ess.guardian : 0) + (guardianFirst ? ess.guardianFirst : 0);
  const jewels = jewelDrops({ floor: currentFloor(state.tier, state.depth), stageEnd, eliteDone, guardianDone, guardianFirst, farming: !!state.retreated });
  const forge0 = state.forge ?? createForge();
  const forge = gReward.shards > 0 ? { ...forge0, shards: forge0.shards + gReward.shards } : forge0;
  return {
    ...state,
    gold: state.gold + reward,
    goldEarnedThisRun: state.goldEarnedThisRun + reward,
    stage,
    killsInStage,
    retreated,
    forge: ore > 0 ? { ...forge, ore: forge.ore + ore } : forge,
    spiritEssence: (state.spiritEssence ?? 0) + essence,
    treasure: addJewels(state.treasure, jewels, reward),
    // One XP a kill: the dragon levels up and earns talent points.
    talents: addXp(state.talents, n),
    stats: {
      ...st,
      goldEarned: st.goldEarned + reward,
      kills: st.kills + n,
      stagesCleared: st.stagesCleared + (stageEnd ? 1 : 0),
      elitesBeaten: (st.elitesBeaten ?? 0) + (eliteDone ? 1 : 0),
      oreEarned: (st.oreEarned ?? 0) + ore,
      spiritEssenceEarned: (st.spiritEssenceEarned ?? 0) + essence,
      floorsSeen: withItem(st.floorsSeen, floorKey(state)),
      zonesSeen: withItem(st.zonesSeen, zKey),
      guardiansBeaten: guardianFirst ? [...(st.guardiansBeaten ?? []), zKey] : st.guardiansBeaten ?? [],
      elitesSeen: eliteDone && wave.trait ? withItem(st.elitesSeen, wave.trait) : st.elitesSeen ?? [],
      bestStage: Math.max(st.bestStage, stage),
      bestAncientStage: state.tier >= MAX_TIER ? Math.max(st.bestAncientStage, stage) : st.bestAncientStage
    }
  };
}

/** The list with `item` added (the same list if it's already there). */
function withItem<T>(list: T[] | undefined, item: T): T[] {
  const l = list ?? [];
  return l.includes(item) ? l : [...l, item];
}

/** Codex key of the floor being fought on: Floor 1 of a life (Hatchling) has the cute critters. */
export function floorKey(state: Pick<IdleState, "tier" | "depth">) {
  const floor = currentFloor(state.tier, state.depth);
  return state.tier === 0 ? `cute-${floor}` : floor;
}

export function onKill(state: IdleState): IdleState {
  return applyKills(state, 1);
}

/**
 * Run the fight forward by `seconds` with no animation. Exact: attacks land
 * every 1/attacksPerSecond in the wave rotation (idleCombat), and enemies fall
 * on the attack that empties their HP. Whole waves are stepped at once when
 * they fit, so hours of offline time stay cheap.
 */
export function advance(state: IdleState, seconds: number): AdvanceResult {
  if (state.phase === "egg") return advanceEgg(state, seconds);
  // Abilities change the numbers while they last: run the time in pieces that
  // end where an active ability runs out, so every piece has constant buffs.
  let s = state;
  let t = Math.max(0, seconds);
  let kills = 0;
  let attacks = 0;
  let lastAttack: AttackKind | null = null;
  let defeats = 0;
  for (let guard = 0; guard < 16; guard += 1) {
    const now = s.stats.fightSeconds;
    let piece = t;
    for (const a of Object.values(s.abilities ?? {})) {
      if (a && a.activeUntil - now > EPSILON) piece = Math.min(piece, a.activeUntil - now);
    }
    const r = advanceFight(s, piece);
    s = r.state;
    kills += r.kills;
    attacks += r.attacks;
    lastAttack = r.lastAttack ?? lastAttack;
    defeats += r.defeats ?? 0;
    t -= piece;
    if (t <= EPSILON) break;
  }
  return { state: s, kills, attacks, lastAttack, goldGained: s.gold - state.gold, essenceGained: 0, defeats };
}

function advanceFight(state: IdleState, seconds: number): AdvanceResult {
  let s = state;
  let t = Math.max(0, seconds);
  let kills = 0;
  let attacks = 0;
  let lastAttack: AttackKind | null = null;
  let defeats = 0;
  const goldBefore = state.gold;

  // Time spent farming (after a knock-back) pays Ore by the hour. Retreated only
  // changes at the end of a pass of this loop, so each pass is all one or the other.
  let farmSeconds = 0;
  let passStart = t;
  let passFarming = !!s.retreated;
  for (let guard = 0; guard < 1_000_000 && t > EPSILON; guard += 1) {
    if (passFarming) farmSeconds += passStart - t;
    passStart = t;
    passFarming = !!s.retreated;
    const l = loadout(s);
    const wave = currentWave(s);
    const W = wave.size;
    const front0 = s.killsInStage - wave.start;

    // 1. At the start of a wave: the whole wave at once when it fits in the
    // time left. Only waves the dragon lives through (from the HP it has left,
    // timer 0). With lifesteal, only from full HP (its healing stops at full,
    // so a run from part-way down isn't simply the fresh run added on).
    const h0 = s.dragonDamage ?? 0;
    const healing = !!(l.lifesteal || l.killHeal);
    if (front0 === 0 && s.waveAttacks === 0 && (h0 <= 0 || !healing) && waveSafe(l, dragonMaxHp(s) - h0, W)) {
      const perWave = waveSeconds(l, W);
      // attackTimer can exceed a new, shorter interval right after a Quickening buy.
      const first = Math.max(0, perWave - s.attackTimer);
      if (Number.isFinite(perWave) && t + EPSILON >= first) {
        const perWaveAttacks = waveAttacks(l, W);
        s = applyKills(s, W);
        // Healed only when the stage is over (its count back to 0); otherwise the damage carries into the next wave.
        const after = s.killsInStage === 0 ? 0 : h0 + waveHurtEnd(l, W);
        s = { ...s, waveDamage: freshWave(currentWave(s).size), waveAttacks: 0, wavePhase: ((s.wavePhase ?? 0) + perWaveAttacks) % rotationLength(), attackTimer: 0, dragonDamage: after };
        kills += W;
        attacks += perWaveAttacks;
        lastAttack = attackKind(l, perWaveAttacks);
        t -= first;
        continue;
      }
    }

    // 2. Part of a wave (or a wave longer than the time left): attack by attack.
    const damage = s.waveDamage?.length === W ? [...s.waveDamage] : freshWave(W);
    let front = front0;
    let a = s.waveAttacks;
    let timer = s.attackTimer;
    const maxHp = dragonMaxHp(s);
    const bite = l.bite ?? 0;
    let hurt = s.dragonDamage ?? 0;
    // A Shielded wave with nothing to break the shield (no Breath or Tail Swipe)
    // can't be cleared however tough the dragon is: turned back at once.
    let fell = !!l.shielded && a < shieldBreakAttack(l) && !Number.isFinite(shieldBreakAttack(l));
    while (!fell && front < W) {
      const toNext = Math.max(0, l.interval - timer);
      // Everyone around the dragon wears it down until the next attack lands.
      const rate = biters(l, a + 1, W, front) * bite;
      const span = Math.min(t, toNext);
      if (rate > 0 && hurt + rate * span >= maxHp) {
        t -= Math.max(0, (maxHp - hurt) / rate);
        fell = true;
        break;
      }
      hurt += rate * span;
      if (t + EPSILON < toNext) {
        timer += t;
        t = 0;
        break;
      }
      t -= toNext;
      timer = 0;
      a += 1;
      attacks += 1;
      lastAttack = attackKind(l, a);
      const before = l.lifesteal ? sumOf(damage) : 0;
      const next = strike(l, a, damage, front);
      if (l.lifesteal || l.killHeal) hurt = Math.max(0, hurt - (l.lifesteal ? l.lifesteal * (sumOf(damage) - before) : 0) - (next - front) * (l.killHeal ?? 0));
      front = next;
    }
    const killed = front - front0;
    if (killed > 0) {
      s = applyKills(s, killed);
      kills += killed;
    }
    if (fell) {
      // Down: back one stage (it repeats that one until the next is survivable), healed, a fresh wave.
      defeats += 1;
      s = {
        ...s,
        lastKnock: { stage: s.stage, kills: s.killsInStage },
        stage: Math.max(1, s.stage - 1),
        killsInStage: 0,
        retreated: true,
        waveDamage: freshWave(),
        waveAttacks: 0,
        wavePhase: 0,
        attackTimer: 0,
        dragonDamage: 0,
        stats: { ...s.stats, defeats: (s.stats.defeats ?? 0) + 1 }
      };
      continue;
    }
    s =
      front >= W
        ? { ...s, waveDamage: freshWave(currentWave(s).size), waveAttacks: 0, wavePhase: ((s.wavePhase ?? 0) + a) % rotationLength(), attackTimer: 0, dragonDamage: s.killsInStage === 0 ? 0 : hurt }
        : { ...s, waveDamage: damage, waveAttacks: a, attackTimer: timer, dragonDamage: hurt };
  }

  if (passFarming) farmSeconds += passStart - Math.max(0, t);
  const farmOre = (farmSeconds / 3600) * IDLE_CONFIG.gear.ore.farmPerHour * oreMultiplier(s);
  const farmEssence = (farmSeconds / 3600) * IDLE_CONFIG.companions.essence.farmPerHour;
  if (farmOre > 0) {
    const f = s.forge ?? createForge();
    s = {
      ...s,
      forge: { ...f, ore: f.ore + farmOre },
      spiritEssence: (s.spiritEssence ?? 0) + farmEssence,
      stats: { ...s.stats, oreEarned: (s.stats.oreEarned ?? 0) + farmOre, spiritEssenceEarned: (s.stats.spiritEssenceEarned ?? 0) + farmEssence }
    };
  }
  s = { ...s, stats: { ...s.stats, fightSeconds: s.stats.fightSeconds + Math.max(0, seconds) } };
  return { state: s, kills, attacks, lastAttack, goldGained: s.gold - goldBefore, essenceGained: 0, defeats };
}

// ---------- Offline ----------

export type OfflineResult = AdvanceResult & { elapsedMs: number; capped: boolean };

/** Fraction of live speed the dragon fights at while away (Tidecaller Pearl raises it). */
export function offlineRate(state: IdleState) {
  // Not capped at 1: Tidecaller Pearl and Patient Hoard make time away count extra.
  return IDLE_CONFIG.offline.rateMultiplier + statBonus(state, "offline") + hoardLevel(state, "patientHoard") * IDLE_CONFIG.hoard.list.patientHoard.effect;
}

/** Longest absence that counts (Void Hourglass adds hours). */
export function offlineCapMs(state: IdleState) {
  return IDLE_CONFIG.offline.maxMs + (relicBonus(state, "offlineCap") + hoardLevel(state, "patientHoard")) * 3_600_000;
}

export function offlineEarnings(state: IdleState, now = Date.now()): OfflineResult {
  const rawElapsed = Math.max(0, now - state.lastSeenAt);
  const cap = offlineCapMs(state);
  const elapsedMs = Math.min(rawElapsed, cap);
  // Same rules as live play, over a shortened stretch of time.
  const result = advance(state, (elapsedMs / 1000) * offlineRate(state));
  return {
    ...result,
    state: { ...result.state, lastSeenAt: now, stats: { ...result.state.stats, awayMs: result.state.stats.awayMs + elapsedMs } },
    elapsedMs,
    capped: rawElapsed > cap
  };
}

// ---------- Upgrades ----------

/** Fraction knocked off every upgrade price (Coral Ledger). */
export function costDiscount(state: IdleState) {
  return Math.min(0.9, statBonus(state, "discount"));
}

/** Sum of n prices growing by g from `first`. */
function geometricSum(first: number, g: number, n: number) {
  return n <= 0 ? 0 : (first * (Math.pow(g, n) - 1)) / (g - 1);
}

/** Most levels affordable with `gold` when prices start at `first` and grow by g. */
function geometricMax(first: number, g: number, gold: number) {
  if (gold + EPSILON < first) return 0;
  let n = Math.floor(Math.log((gold * (g - 1)) / first + 1) / Math.log(g));
  // Correct float drift at the edge.
  while (geometricSum(first, g, n + 1) <= gold + EPSILON) n += 1;
  while (n > 0 && geometricSum(first, g, n) > gold + EPSILON) n -= 1;
  return n;
}

export function upgradeCost(id: UpgradeId, level: number, discount = 0, scale = 1) {
  const u = IDLE_CONFIG.upgrades[id];
  return u.baseCost * Math.pow(u.costGrowth, level) * (1 - discount) * scale;
}

/** The run's price scale (x thresholdGrowthPerTier per tier, x thresholdGrowthPerDepth per depth). */
export function runPriceScale(state: Pick<IdleState, "tier" | "depth">) {
  return Math.pow(IDLE_CONFIG.evolve.thresholdGrowthPerTier, state.tier) * Math.pow(IDLE_CONFIG.rebirth.thresholdGrowthPerDepth, state.depth);
}

/**
 * Claws, Tail Swipe and Breath are priced like companions (scaled to the run),
 * so the dragon's share of the damage stays steady from Evolve to Evolve.
 */
export function upgradeScale(state: Pick<IdleState, "tier" | "depth">, id: UpgradeId) {
  return id === "claws" || id === "tail" || id === "breath" ? runPriceScale(state) : 1;
}

/** Total cost of buying n levels starting at `level` (geometric sum of upgradeCost). */
export function bulkCost(id: UpgradeId, level: number, n: number, discount = 0, scale = 1) {
  return geometricSum(upgradeCost(id, level, discount, scale), IDLE_CONFIG.upgrades[id].costGrowth, n);
}

/** Most levels affordable with `gold`, starting at `level`. */
export function maxAffordable(id: UpgradeId, level: number, gold: number, discount = 0, scale = 1) {
  return geometricMax(upgradeCost(id, level, discount, scale), IDLE_CONFIG.upgrades[id].costGrowth, gold);
}

/** Buy n levels at once. Buys nothing if the whole batch isn't affordable. */
export function buyUpgrade(state: IdleState, id: UpgradeId, n = 1): IdleState {
  if (n <= 0) return state;
  const cost = bulkCost(id, state.upgrades[id], n, costDiscount(state), upgradeScale(state, id));
  if (state.gold + EPSILON < cost) return state;
  return {
    ...state,
    gold: Math.max(0, state.gold - cost),
    upgrades: { ...state.upgrades, [id]: state.upgrades[id] + n },
    stats: { ...state.stats, levelsBought: (state.stats.levelsBought ?? 0) + n }
  };
}

// ---------- Companions ----------

/** The player's four clutch-mates, in slot (unlock) order. */
export function clutchMates(element: IdleElement | null): IdleElement[] {
  return IDLE_CONFIG.egg.elements.filter((e) => e !== (element ?? "fire"));
}

export function companionSlot(state: IdleState, element: IdleElement) {
  return clutchMates(state.element).indexOf(element);
}

/** A slot opens for good once any run has reached its stage. */
export function companionUnlocked(state: IdleState, element: IdleElement) {
  const slot = companionSlot(state, element);
  if (slot < 0) return false;
  return Math.max(state.stats.bestStage, state.stage) >= IDLE_CONFIG.companions.slots[slot].unlockStage;
}

export function companionLevel(state: IdleState, element: IdleElement) {
  // ?. : a state held in memory across a dev hot reload can predate companions.
  return state.companions?.[element] ?? 0;
}

/** x2 for every milestone level reached. */
export function companionMilestoneMultiplier(level: number) {
  return milestoneMultiplier(level);
}

/** Next milestone level above `level` (milestones go on forever). */
export function nextCompanionMilestone(level: number): number | null {
  return nextMilestone(level);
}

/** One companion's assist before global damage multipliers. */
/** How grown-up the companions are at a depth (last growth stage reached). */
export function companionGrowth(depth: number) {
  const stages = IDLE_CONFIG.companions.growth;
  let current: (typeof stages)[number] = stages[0];
  for (const g of stages) if (depth >= g.minDepth) current = g;
  return current;
}

/** The dragon's own Claw damage before global multipliers (spirits add a share of it). */
function dragonClawBase(state: IdleState) {
  const { dragon, upgrades } = IDLE_CONFIG;
  return (dragon.baseDamagePerHit + state.upgrades.claws * upgrades.claws.effectPerLevel) * milestoneMultiplier(state.upgrades.claws) * (1 + attackBonus(state, "claw"));
}

function companionBase(state: IdleState, element: IdleElement, level = companionLevel(state, element)) {
  const slot = companionSlot(state, element);
  if (slot < 0 || level <= 0) return 0;
  return IDLE_CONFIG.companions.damageShare * level * companionGrowth(state.depth).damageMultiplier * dragonClawBase(state);
}

function companionBaseDamage(state: IdleState) {
  let total = 0;
  for (const el of clutchMates(state.element)) total += companionBase(state, el);
  return total;
}

/** A companion's damage added to each attack, after global multipliers. */
export function companionDamage(state: IdleState, element: IdleElement, level?: number) {
  return companionBase(state, element, level) * damageMultiplier(state);
}

export function companionBonded(state: IdleState, element: IdleElement) {
  return companionLevel(state, element) >= IDLE_CONFIG.companions.bondLevel;
}

/** Spirit essence for level `level` -> level + 1 (the same for every spirit). */
export function companionCost(_state: IdleState, _element: IdleElement, level: number) {
  return IDLE_CONFIG.companions.essenceCost * Math.pow(IDLE_CONFIG.companions.costGrowth, level);
}

export function companionBulkCost(state: IdleState, element: IdleElement, n: number) {
  return geometricSum(companionCost(state, element, companionLevel(state, element)), IDLE_CONFIG.companions.costGrowth, n);
}

export function companionMaxAffordable(state: IdleState, element: IdleElement) {
  return geometricMax(companionCost(state, element, companionLevel(state, element)), IDLE_CONFIG.companions.costGrowth, state.spiritEssence ?? 0);
}

/** Buy n spirit levels with spirit essence. Buys nothing if locked or the batch isn't affordable. */
export function buyCompanion(state: IdleState, element: IdleElement, n = 1): IdleState {
  if (n <= 0 || state.phase !== "fight" || !companionUnlocked(state, element)) return state;
  const cost = companionBulkCost(state, element, n);
  const essence = state.spiritEssence ?? 0;
  if (essence + EPSILON < cost) return state;
  return {
    ...state,
    spiritEssence: Math.max(0, essence - cost),
    companions: { ...state.companions, [element]: companionLevel(state, element) + n },
    stats: { ...state.stats, levelsBought: (state.stats.levelsBought ?? 0) + n }
  };
}

/** Spirits' fight stats: each adds its element's stat per level this run. */
function companionPerkBonus(state: IdleState, stat: RelicStat) {
  let total = 0;
  for (const el of clutchMates(state.element)) {
    const perk = IDLE_CONFIG.companions.roster[el];
    if (perk.stat === stat) total += perk.amount * companionLevel(state, el);
  }
  return total;
}

/** One spirit's stat bonus at its level. */
export function spiritStatBonus(state: IdleState, element: IdleElement) {
  return IDLE_CONFIG.companions.roster[element].amount * companionLevel(state, element);
}

/** Resonance: the four spirits' average level x resonancePerLevel, added to signature power. */
export function spiritResonance(state: IdleState) {
  const mates = clutchMates(state.element);
  if (mates.length === 0) return 0;
  const avg = mates.reduce((a, el) => a + companionLevel(state, el), 0) / mates.length;
  return avg * IDLE_CONFIG.spirits.resonancePerLevel;
}

/** The element of the enemies being fought: their floor's. */
export function enemyElement(state: Pick<IdleState, "tier" | "depth">): IdleElement {
  return currentFloor(state.tier, state.depth);
}

/** Advantage from the spirit (if any) whose element beats `against`: +damage, and bites cut by half as much. */
export function spiritAdvantage(state: IdleState, against: IdleElement = enemyElement(state)) {
  const { beats, advantagePerLevel, advantageBite } = IDLE_CONFIG.spirits;
  const spirit = clutchMates(state.element).find((el) => beats[el] === against) ?? null;
  const level = spirit ? companionLevel(state, spirit) : 0;
  const damage = advantagePerLevel * level;
  return { spirit, damage, bite: Math.min(0.8, damage * advantageBite) };
}

/** Relics plus companion bond perks: the total bonus for a stat. */
const GEAR_SHARED: Partial<Record<RelicStat, GearStat>> = {
  damage: "damage",
  hp: "hp",
  gold: "gold",
  speed: "speed",
  critChance: "critChance",
  critDamage: "critDamage",
  doubleStrike: "doubleStrike",
  lifesteal: "lifesteal",
  dodge: "dodge",
  bossDamage: "bossDamage",
  element: "element"
};

export function statBonus(state: IdleState, stat: RelicStat) {
  const gear = GEAR_SHARED[stat];
  return relicBonus(state, stat) + companionPerkBonus(state, stat) + formStatBonus(state.element, state.evolvePath, stat) + (gear ? gearStat(state, gear) : 0) + eggStatBonus(state, stat) + temperamentBonus(state, stat) + destinyStatBonus(state, stat) + jewelBonus(state.treasure, stat);
}

/** Egg stats that add to a stat bonus (Might and Fortune multiply instead; see eggBoostMultiplier). */
function eggStatBonus(state: IdleState, stat: RelicStat) {
  const b = IDLE_CONFIG.egg.boosts;
  if (stat === "hp") return (state.eggBoosts?.vitality ?? 0) * b.vitality.effectPerLevel;
  if (stat === "speed") return (state.eggBoosts?.swiftness ?? 0) * b.swiftness.effectPerLevel;
  if (stat === "critChance") return (state.eggBoosts?.instinct ?? 0) * b.instinct.effectPerLevel;
  return 0;
}

/** The temperament's bonus to a stat. */
export function temperamentBonus(state: Pick<IdleState, "temperament">, stat: RelicStat) {
  const t = state.temperament ? IDLE_CONFIG.egg.temperaments[state.temperament] : null;
  return (t?.bonuses as Partial<Record<RelicStat, number>> | undefined)?.[stat] ?? 0;
}

/** The destiny's bonus (Hero or Demon Lord, idleStory). Read from the config here to keep idleState free of idleStory. */
export function destinyStatBonus(state: Pick<IdleState, "story">, stat: RelicStat) {
  const d = state.story?.destiny;
  return d && d in IDLE_CONFIG.story.destinies ? ((IDLE_CONFIG.story.destinies[d].bonuses as Partial<Record<RelicStat, number>>)[stat] ?? 0) : 0;
}

/** Ore income multiplier (Hoarder). */
export function oreMultiplier(state: Pick<IdleState, "temperament">) {
  const t = state.temperament ? (IDLE_CONFIG.egg.temperaments[state.temperament] as { ore?: number }) : null;
  return 1 + (t?.ore ?? 0);
}

/** Average damage multiplier from crits: 1 + crit chance x crit bonus. */
export function critMultiplier(state: IdleState) {
  return 1 + critChance(state) * (IDLE_CONFIG.gear.baseCritDamage + combatStat(state, "critDamage"));
}

/** Crit chance: the fight stat plus Radiance (Light), under the cap. */
export function critChance(state: IdleState) {
  const radiance = state.element === "light" ? signatureMods("light", signaturePower(state), false).critChance : 0;
  return Math.min(IDLE_CONFIG.gear.caps.critChance ?? 1, combatStat(state, "critChance") + radiance);
}

// ---------- Evolve (prestige layer 1) ----------

export function evolveThreshold(tier: number, depth = 0) {
  const list = IDLE_CONFIG.evolve.thresholds;
  return list[Math.min(Math.max(0, tier), list.length - 1)] * Math.pow(IDLE_CONFIG.rebirth.thresholdGrowthPerDepth, depth);
}

/** Zone Guardians' HP share: Swift Evolve weakens the landmark gates. */
export function guardianHpFactor(state: IdleState) {
  return Math.pow(1 - IDLE_CONFIG.hoard.list.swiftEvolve.effect, hoardLevel(state, "swiftEvolve"));
}

/** The stage to clear to Evolve (or Rebirth): the guardian of the floor's last landmark. */
export function evolveGoal(state: IdleState) {
  return landmarkGoal(state.tier);
}

/** Landmarks reached this run (0..landmarks): guardians beaten on the way to the last one. */
export function landmarksReached(state: IdleState) {
  return Math.min(IDLE_CONFIG.zones.landmarks, Math.floor((Math.max(1, state.stage) - 1) / zoneLength(state.tier)));
}

/** Seconds fought since this run began. */
export function runSeconds(state: IdleState) {
  return state.stats.fightSeconds - (state.stats.runStartSeconds ?? 0);
}

/** Seconds until the run is long enough to Evolve (0 once it is). */
export function evolveWait(state: IdleState) {
  return Math.max(0, IDLE_CONFIG.evolve.minRunSeconds - runSeconds(state));
}

export function canEvolve(state: IdleState) {
  return state.tier < MAX_TIER && state.stage > evolveGoal(state) && evolveWait(state) <= EPSILON;
}

/**
 * Evolve into the form at `choice` (an index into formOptions for this Evolve;
 * left out, the default form). `rng` returns [0, 1); pass a seeded one for
 * repeatable relic offers (the sim does).
 */
export function evolve(state: IdleState, rng: () => number = Math.random, choice?: number): IdleState {
  if (!canEvolve(state)) return state;
  const path = state.evolvePath ?? [];
  const pick = choice ?? defaultPath(state.element ?? "fire", path.length + 1)[path.length];
  if (!validFormChoice(state.element, path, pick)) return state;
  const evolvePath = [...path, pick];
  const reached = formId(state.element, evolvePath);
  const fresh = createIdleState(state.lastSeenAt);
  // Past the first life every floor has been fought on, so the whole pool is open.
  const offer = rollRelicOffer(state, state.depth > 0 ? IDLE_CONFIG.floors.length - 1 : state.tier, rng);
  return {
    ...fresh,
    // The egg is hatched once per game: element, egg boosts and the temperament carry through every Evolve.
    phase: "fight",
    element: state.element,
    eggBoosts: state.eggBoosts,
    temperament: state.temperament ?? null,
    // Relics and seen tips are kept for the whole game too.
    relics: state.relics,
    seenHints: state.seenHints,
    achievements: state.achievements,
    abilities: unlockAbilities(state.abilities, state.tier + 1),
    bounties: state.bounties ?? [],
    bountySeed: state.bountySeed ?? 0,
    daily: state.daily ?? { claimed: 0, lastDay: null },
    hoard: state.hoard ?? {},
    gear: state.gear ?? {},
    forge: state.forge ?? createForge(),
    // Spirit levels and essence are kept forever.
    companions: state.companions ?? {},
    spiritEssence: state.spiritEssence ?? 0,
    arena: state.arena,
    dungeon: state.dungeon,
    event: state.event,
    cosmetics: state.cosmetics,
    // Dragonstones and purchases are kept forever; an Evolve pays some.
    shop: earnStones(state, IDLE_CONFIG.shop.earn.evolve).shop,
    story: state.story,
    equippedRelics: state.equippedRelics,
    relicOffer: offer.length > 0 ? offer : null,
    treasure: state.treasure ?? createTreasure(),
    soulfire: state.soulfire + IDLE_CONFIG.evolve.soulfirePerEvolve,
    depth: state.depth,
    starscale: state.starscale,
    tier: state.tier + 1,
    evolvePath,
    // bestStage also keeps companion slots open after the reset to stage 1.
    stats: {
      ...state.stats,
      evolves: state.stats.evolves + 1,
      runStartSeconds: state.stats.fightSeconds,
      bestStage: Math.max(state.stats.bestStage, state.stage),
      formsSeen: (state.stats.formsSeen ?? []).includes(reached) ? state.stats.formsSeen : [...(state.stats.formsSeen ?? []), reached]
    }
  };
}

// ---------- Rebirth (prestige layer 2) ----------

/** Ancient-run stage the Rebirth payout counts from (Starscale: +1 per stagesPerStarscale beyond it). */
export function rebirthMinStage(depth: number) {
  return IDLE_CONFIG.rebirth.minStage + depth * IDLE_CONFIG.rebirth.minStagePerDepth;
}

/** Gold to earn in the Ancient run before Rebirth unlocks. */
export function rebirthMinGold(depth: number) {
  return IDLE_CONFIG.rebirth.minGold * Math.pow(IDLE_CONFIG.rebirth.thresholdGrowthPerDepth, depth);
}

export function canRebirth(state: IdleState) {
  return (
    state.phase === "fight" &&
    state.tier >= MAX_TIER &&
    state.stage > evolveGoal(state)
  );
}

/** Starscale a Rebirth would pay now: more the further the Ancient run has pushed. */
export function starscaleGain(state: IdleState) {
  if (!canRebirth(state)) return 0;
  const { baseStarscale, stagesPerStarscale } = IDLE_CONFIG.rebirth;
  const starborn = hoardLevel(state, "starborn") * IDLE_CONFIG.hoard.list.starborn.effect;
  return baseStarscale + starborn + Math.max(0, Math.floor((state.stage - rebirthMinStage(state.depth)) / stagesPerStarscale));
}

/** Stage at which the Rebirth payout next goes up by one. */
export function nextStarscaleStage(state: IdleState) {
  const { stagesPerStarscale } = IDLE_CONFIG.rebirth;
  const minStage = rebirthMinStage(state.depth);
  if (state.stage < minStage) return minStage;
  return minStage + (Math.floor((state.stage - minStage) / stagesPerStarscale) + 1) * stagesPerStarscale;
}

/** New life: Hatchling one depth deeper, with Starscale. Keeps egg and relics; offers a relic from every floor. */
export function rebirth(state: IdleState, rng: () => number = Math.random): IdleState {
  if (!canRebirth(state)) return state;
  const fresh = createIdleState(state.lastSeenAt);
  const offer = rollRelicOffer(state, IDLE_CONFIG.floors.length - 1, rng);
  const lifeSeconds = state.stats.fightSeconds - state.stats.lifeStartSeconds;
  return {
    ...fresh,
    phase: "fight",
    element: state.element,
    eggBoosts: state.eggBoosts,
    // A new life: pick a temperament again (the game asks).
    temperament: null,
    relics: state.relics,
    seenHints: state.seenHints,
    achievements: state.achievements,
    abilities: state.abilities ?? {},
    bounties: state.bounties ?? [],
    bountySeed: state.bountySeed ?? 0,
    daily: state.daily ?? { claimed: 0, lastDay: null },
    hoard: state.hoard ?? {},
    gear: state.gear ?? {},
    forge: state.forge ?? createForge(),
    // Spirit levels and essence are kept forever.
    companions: state.companions ?? {},
    spiritEssence: state.spiritEssence ?? 0,
    arena: state.arena,
    dungeon: state.dungeon,
    event: state.event,
    cosmetics: state.cosmetics,
    // Dragonstones and purchases are kept forever; a Rebirth pays some.
    shop: earnStones(state, IDLE_CONFIG.shop.earn.rebirth).shop,
    story: state.story,
    equippedRelics: state.equippedRelics,
    relicOffer: offer.length > 0 ? offer : null,
    // Jewels stay; the gold heap starts over with the new life.
    treasure: { jewels: state.treasure?.jewels ?? {}, gold: 0 },
    depth: state.depth + 1,
    starscale: state.starscale + starscaleGain(state),
    tier: 0,
    stats: {
      ...state.stats,
      rebirths: state.stats.rebirths + 1,
      bestStage: Math.max(state.stats.bestStage, state.stage),
      starscaleEarned: state.stats.starscaleEarned + starscaleGain(state),
      deepestDepth: Math.max(state.stats.deepestDepth, state.depth + 1),
      fastestLifeSeconds: Math.min(lifeSeconds, state.stats.fastestLifeSeconds ?? Infinity),
      lifeStartSeconds: state.stats.fightSeconds,
      runStartSeconds: state.stats.fightSeconds
    }
  };
}

// ---------- Active abilities ----------

/** Add every ability whose tier has been reached (keeps existing timers). */
export function unlockAbilities(abilities: IdleState["abilities"] | undefined, tier: number): IdleState["abilities"] {
  const next = { ...(abilities ?? {}) };
  for (const id of IDLE_CONFIG.abilities.order) {
    if (tier >= IDLE_CONFIG.abilities.list[id].unlockTier && !next[id]) next[id] = { activeUntil: 0, readyAt: 0 };
  }
  return next;
}

export function abilityUnlocked(state: IdleState, id: AbilityId) {
  return !!state.abilities?.[id];
}

export function abilityActive(state: IdleState, id: AbilityId) {
  const a = state.abilities?.[id];
  return !!a && a.activeUntil - state.stats.fightSeconds > EPSILON;
}

/** Seconds left on an active ability (0 when not active). */
export function abilityTimeLeft(state: IdleState, id: AbilityId) {
  const a = state.abilities?.[id];
  return a ? Math.max(0, a.activeUntil - state.stats.fightSeconds) : 0;
}

/** Seconds until it can be used again (0 = ready). */
export function abilityReadyIn(state: IdleState, id: AbilityId) {
  const a = state.abilities?.[id];
  return a ? Math.max(0, a.readyAt - state.stats.fightSeconds) : Infinity;
}

/** How long it lasts: base, +relics, +each evolution choice of the matching stat. */
export function abilityDuration(state: IdleState, id: AbilityId) {
  const def = IDLE_CONFIG.abilities.list[id];
  const matching = formStatBonus(state.element, state.evolvePath, def.formStat) > 0 ? countFormChoices(state, def.formStat) : 0;
  const mastery = hoardLevel(state, "abilityMastery") * IDLE_CONFIG.hoard.list.abilityMastery.effect;
  return def.duration * (1 + relicBonus(state, "abilityDuration") + matching * IDLE_CONFIG.abilities.formDurationBonus + mastery);
}

function countFormChoices(state: IdleState, stat: string) {
  // formStatBonus sums the choices; dividing by one choice's size is fiddly, so count directly.
  let n = 0;
  for (let level = 1; level <= (state.evolvePath?.length ?? 0); level += 1) {
    const before = formStatBonus(state.element, state.evolvePath.slice(0, level - 1), stat);
    if (formStatBonus(state.element, state.evolvePath.slice(0, level), stat) > before) n += 1;
  }
  return n;
}

/** Recharge time, after relics (never below minCooldownShare of the base). */
export function abilityCooldown(state: IdleState, id: AbilityId) {
  const { minCooldownShare } = IDLE_CONFIG.abilities;
  const mastery = Math.pow(1 - IDLE_CONFIG.hoard.list.abilityMastery.effect / 2, hoardLevel(state, "abilityMastery"));
  return IDLE_CONFIG.abilities.list[id].cooldown * Math.max(minCooldownShare, 1 - relicBonus(state, "abilityCooldown")) * mastery;
}

/** Use an ability: it runs for its duration and recharges from now. */
export function triggerAbility(state: IdleState, id: AbilityId): IdleState {
  if (state.phase !== "fight" || !abilityUnlocked(state, id) || abilityReadyIn(state, id) > EPSILON) return state;
  const now = state.stats.fightSeconds;
  return {
    ...state,
    abilities: { ...state.abilities, [id]: { activeUntil: now + abilityDuration(state, id), readyAt: now + abilityCooldown(state, id) } },
    stats: { ...state.stats, abilityUses: (state.stats.abilityUses ?? 0) + 1 }
  };
}

/** Gold multiplier from Starscale. Compounds, so it keeps pace with deeper enemies. */
export function starscaleMultiplier(starscale: number) {
  return Math.pow(1 + IDLE_CONFIG.rebirth.goldPerStarscale, starscale);
}

export function starscaleDamageMultiplier(starscale: number) {
  return Math.pow(1 + IDLE_CONFIG.rebirth.damagePerStarscale, starscale);
}

// ---------- Dragon Hoard ----------

export function hoardLevel(state: IdleState, id: HoardId) {
  return state.hoard?.[id] ?? 0;
}

/** Multiplier from a compounding Hoard upgrade (Deep Pockets, Dragon Might). */
export function hoardPower(state: IdleState, id: "deepPockets" | "dragonMight") {
  return Math.pow(1 + IDLE_CONFIG.hoard.list[id].effect, hoardLevel(state, id));
}

/** Starscale for the next level (Infinity at max level). */
export function hoardCost(state: IdleState, id: HoardId) {
  const def = IDLE_CONFIG.hoard.list[id];
  const level = hoardLevel(state, id);
  return level >= def.maxLevel ? Infinity : def.baseCost + def.costStep * level;
}

/** Starscale spent in the Hoard so far (the sum of every bought level's cost). */
export function hoardSpent(state: IdleState) {
  let total = 0;
  for (const id of IDLE_CONFIG.hoard.order) {
    const { baseCost, costStep } = IDLE_CONFIG.hoard.list[id];
    const n = hoardLevel(state, id);
    total += n * baseCost + (costStep * n * (n - 1)) / 2;
  }
  return total;
}

/** Starscale left to spend in the Hoard. */
export function starscalePouch(state: IdleState) {
  return Math.max(0, state.starscale - hoardSpent(state));
}

/** Buy one level from the pouch. starscale itself (and its boost) is unchanged. */
export function buyHoard(state: IdleState, id: HoardId): IdleState {
  const cost = hoardCost(state, id);
  if (!Number.isFinite(cost) || starscalePouch(state) < cost) return state;
  return { ...state, hoard: { ...state.hoard, [id]: hoardLevel(state, id) + 1 } };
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

/** Relics from floors up to `maxFloorIndex` that aren't at max level yet. */
/** A dungeon relic: found only in its floor's landmark dungeons. */
export function relicIsDungeon(id: RelicId) {
  return "dungeon" in IDLE_CONFIG.relics.list[id];
}

export function relicPool(state: IdleState, maxFloorIndex: number) {
  return IDLE_CONFIG.relics.order.filter(
    (id) => !relicIsDungeon(id) && relicFloorIndex(id) <= maxFloorIndex && relicLevel(state, id) < IDLE_CONFIG.relics.maxLevel
  );
}

export function rollRelicOffer(state: IdleState, maxFloorIndex: number, rng: () => number = Math.random): RelicId[] {
  const pool = [...relicPool(state, maxFloorIndex)];
  // Fisher-Yates, then take the first few.
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, IDLE_CONFIG.relics.offerSize + hoardLevel(state, "luckyRelics") * IDLE_CONFIG.hoard.list.luckyRelics.effect);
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
    relicOffer: null,
    stats: { ...state.stats, relicsFound: state.stats.relicsFound + 1 }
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

/** Floor fought on at this tier and depth: each depth shifts one floor along, cycling. */
export function currentFloor(tier: number, depth = 0): VaultFloor {
  const floors = IDLE_CONFIG.floors;
  return floors[(Math.max(0, tier) + Math.max(0, depth)) % floors.length];
}

// ---------- Egg phase ----------

// The egg waits for the player: nothing happens over time.
function advanceEgg(state: IdleState, _seconds: number): AdvanceResult {
  return { state, kills: 0, attacks: 0, lastAttack: null, goldGained: 0, essenceGained: 0 };
}

/** Take an egg: it comes with the essence budget to shape it. */
export function chooseEgg(state: IdleState, element: IdleElement): IdleState {
  if (state.phase !== "egg" || state.element) return state;
  return { ...state, element, essence: IDLE_CONFIG.egg.budget, essenceEarned: IDLE_CONFIG.egg.hatchEssence, eggBoosts: createIdleState(0).eggBoosts };
}

/** Put the egg back to choose another (before hatching; the essence is refunded). */
export function unpickEgg(state: IdleState): IdleState {
  if (state.phase !== "egg" || !state.element) return state;
  return { ...state, element: null, essence: 0, eggBoosts: createIdleState(0).eggBoosts, temperament: null };
}

/** Tapping the egg just wobbles it (and counts, for the achievement). */
export function tapEgg(state: IdleState): IdleState {
  if (state.phase !== "egg" || !state.element) return state;
  return { ...state, stats: { ...state.stats, eggTaps: state.stats.eggTaps + 1 } };
}

/** Essence spent on the egg's stats. */
export function eggSpent(boosts: Record<EggBoostId, number>) {
  let total = 0;
  for (const id of IDLE_CONFIG.egg.boostOrder) for (let l = 0; l < (boosts[id] ?? 0); l += 1) total += IDLE_CONFIG.egg.levelCosts[l];
  return total;
}

/**
 * Egg stats are shaped after the hatch, in the Dragon tab: they open once the
 * dragon first reaches egg.statsOpenStage (or has already evolved, been reborn
 * or spent essence on them, as older saves did at the egg).
 */
export function eggStatsOpen(state: IdleState) {
  if (state.phase !== "fight" || !state.element) return false;
  return state.stats.bestStage >= IDLE_CONFIG.egg.statsOpenStage || state.tier > 0 || state.depth > 0 || eggSpent(state.eggBoosts) > 0;
}

/** Egg essence still to spend (once the egg stats are open). */
export function eggEssenceLeft(state: IdleState) {
  return Math.max(0, Math.floor(state.essence + EPSILON));
}

/** Undo every egg stat level, refunding the essence (free, any time they're open). */
export function resetEggBoosts(state: IdleState): IdleState {
  if (!state.element || (state.phase !== "egg" && !eggStatsOpen(state))) return state;
  const spent = eggSpent(state.eggBoosts);
  if (spent === 0) return state;
  return { ...state, essence: state.essence + spent, eggBoosts: createIdleState(0).eggBoosts };
}

/** The game asks for a temperament from the first Evolve on (and after each Rebirth); a Hatchling has none. */
export function temperamentDue(state: IdleState) {
  return state.phase === "fight" && !!state.element && !state.temperament && (state.tier > 0 || state.depth > 0);
}

/** Pick the temperament: at the egg, or after a Rebirth (or for an older save) when none is set. */
export function setTemperament(state: IdleState, id: TemperamentId): IdleState {
  if (!(id in IDLE_CONFIG.egg.temperaments)) return state;
  if (state.phase === "egg" ? !state.element : !!state.temperament) return state;
  if (state.temperament === id) return state;
  return { ...state, temperament: id };
}

/** Time spent in the current life (game seconds, away time at the offline rate). */
export function lifeSeconds(state: IdleState) {
  return state.stats.fightSeconds - state.stats.lifeStartSeconds;
}

export function hatchProgress(state: IdleState) {
  return state.element ? 1 : 0;
}

/** The egg hatches whenever the player is ready (it's tapped open; no setup first). */
export function canHatch(state: IdleState) {
  return state.phase === "egg" && !!state.element;
}

/** Cost of an egg stat's next level, or null at the max (3). */
export function eggBoostCost(_id: EggBoostId, level: number) {
  return IDLE_CONFIG.egg.levelCosts[level] ?? null;
}

export function buyEggBoost(state: IdleState, id: EggBoostId): IdleState {
  if (!state.element || (state.phase !== "egg" && !eggStatsOpen(state))) return state;
  const cost = eggBoostCost(id, state.eggBoosts[id]);
  if (cost === null || state.essence + EPSILON < cost) return state;
  return {
    ...state,
    essence: Math.max(0, state.essence - cost),
    eggBoosts: { ...state.eggBoosts, [id]: state.eggBoosts[id] + 1 }
  };
}

/** Hatch: the fight starts fresh at stage 1 as a Hatchling. The egg essence waits for the egg stats to open. */
export function hatch(state: IdleState): IdleState {
  if (!canHatch(state)) return state;
  return { ...state, gold: Math.max(state.gold, IDLE_CONFIG.egg.startGold), phase: "fight", tier: 0, stage: 1, killsInStage: 0, waveDamage: freshWave(), waveAttacks: 0, wavePhase: 0, attackTimer: 0, dragonDamage: 0, retreated: false };
}

// ---------- Talents ----------

/** Spend a talent point (no-op if it can't be learned). */
export function learnTalent(state: IdleState, id: TalentId): IdleState {
  const t = state.talents ?? createTalents();
  if (state.phase !== "fight" || !talentsOpen(state) || !canLearn(t, id)) return state;
  return { ...state, talents: learn(t, id) };
}

/** Gold to take every talent point back: respecKills kills' worth at the current stage. */
export function respecCost(state: IdleState) {
  return killReward(state) * TALENT_CONFIG.respecKills;
}

/** Take every talent point back, for gold. */
export function respecTalents(state: IdleState): IdleState {
  const t = state.talents ?? createTalents();
  const cost = respecCost(state);
  if (state.phase !== "fight" || state.gold < cost || Object.keys(t.ranks).length === 0) return state;
  return { ...state, gold: state.gold - cost, talents: clearTalents(t) };
}
