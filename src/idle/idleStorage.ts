import AsyncStorage from "@react-native-async-storage/async-storage";
import { seedEnemiesMet } from "./idleRoster";
import type { Treasure } from "./idleTreasure";
import { cleanTalents } from "./idleTalents";
import { cleanArena, readSnapshot } from "./idlePvp";
import { cleanDungeons } from "./idleDungeon";
import { cleanCosmetics, cleanEvent } from "./idleEvents";
import { rotationLength } from "./idleCombat";
import { IDLE_CONFIG, MAX_TIER, type RelicId } from "./idleConfig";
import { claimAchievements } from "./idleAchievements";
import { refreshBounties, type BountySlot } from "./idleBounties";
import { defaultPath, formId, validFormChoice } from "./idleForms";
import { markReachedHints, upgradeHints } from "./idleHints";
import { cleanStory, upgradeStory } from "./idleStory";
import { cleanForge, cleanGear, loadoutGear } from "./idleGear";
import { createIdleState, createStats, eggSpent, floorKey, hoardSpent, stageKills, waveAt, unlockAbilities, type AbilityTimer, type IdleState, type IdleStats } from "./idleState";
import { cleanShop } from "./idleShop";

const isRelic = (id: unknown): id is RelicId => typeof id === "string" && id in IDLE_CONFIG.relics.list;

/**
 * Saves from before stats existed start a record from what the save still knows:
 * depth, Starscale, relic levels and Evolves are exact; totals like gold start at 0.
 */
function loadStats(parsed: Partial<IdleState>, now: number): IdleStats {
  if (parsed.stats) return { ...createStats(now), ...parsed.stats };
  const depth = parsed.depth ?? 0;
  const tier = parsed.tier ?? 0;
  const relicsFound = Object.values(parsed.relics ?? {}).reduce((sum, lv) => sum + (typeof lv === "number" ? lv : 0), 0);
  return {
    ...createStats(now),
    evolves: depth * MAX_TIER + tier, // MAX_TIER Evolves per finished life
    rebirths: depth,
    deepestDepth: depth,
    starscaleEarned: parsed.starscale ?? 0,
    relicsFound,
    bestStage: parsed.stage ?? 1
  };
}

function cleanCompanions(parsed: Partial<IdleState>) {
  const out: IdleState["companions"] = {};
  for (const [el, level] of Object.entries(parsed.companions ?? {})) {
    if ((IDLE_CONFIG.egg.elements as string[]).includes(el) && typeof level === "number" && level > 0) {
      out[el as keyof IdleState["companions"]] = Math.floor(level);
    }
  }
  return out;
}

/** Keep only relic ids this build knows, so a renamed or removed relic can't break a save. */
function cleanRelics(parsed: Partial<IdleState>) {
  const relics: Partial<Record<RelicId, number>> = {};
  for (const [id, level] of Object.entries(parsed.relics ?? {})) {
    if (isRelic(id) && typeof level === "number" && level > 0) relics[id] = Math.min(level, IDLE_CONFIG.relics.maxLevel);
  }
  const equippedRelics = (parsed.equippedRelics ?? [])
    .filter((id) => isRelic(id) && relics[id])
    .slice(0, IDLE_CONFIG.relics.slots);
  const offer = (parsed.relicOffer ?? []).filter(isRelic);
  return { relics, equippedRelics, relicOffer: offer.length > 0 ? offer : null };
}

// Separate key from the roguelite save (isekai-dragons-save-v1), which is left untouched.
const IDLE_SAVE_KEY = "isekai-dragons-idle-v1";

/**
 * v1 saves had a fighting Egg tier (0 = Egg ... 5 = Ancient). v2 picks and hatches
 * the egg up front, so tiers shift down by one. A v1 save still on the Egg tier
 * starts over at egg selection; anything past it keeps its run as a fire dragon
 * (the only look v1 had).
 */
function migrate(raw: Record<string, unknown>): Partial<IdleState> | null {
  if (raw.version === 2) return raw as Partial<IdleState>;
  if (raw.version === 1) {
    const oldTier = typeof raw.tier === "number" ? raw.tier : 0;
    if (oldTier <= 0) return { soulfire: (raw.soulfire as number) ?? 0 };
    return {
      ...(raw as Partial<IdleState>),
      version: 2,
      phase: "fight",
      element: "fire",
      tier: oldTier - 1
    };
  }
  return null;
}

/**
 * Egg stats from a save, levels 0-3. Older saves had Warm Shell (+5% damage)
 * and Gilded Yolk (+5% gold) up to level 5: they become Might and Fortune at
 * the level that gives at least the same bonus (8% a level).
 */
function cleanEggBoosts(raw: unknown): IdleState["eggBoosts"] {
  const o = (raw ?? {}) as Record<string, unknown>;
  const lvl = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? Math.min(3, v as number) : 0);
  const old = (v: unknown, per: number, to: number) => (Number.isInteger(v) && (v as number) > 0 ? Math.min(3, Math.ceil(((v as number) * per) / to - 1e-9)) : 0);
  const b = IDLE_CONFIG.egg.boosts;
  return {
    might: Math.max(lvl(o.might), old(o.warmth, 0.05, b.might.effectPerLevel)),
    vitality: lvl(o.vitality),
    swiftness: lvl(o.swiftness),
    fortune: Math.max(lvl(o.fortune), old(o.gilding, 0.05, b.fortune.effectPerLevel)),
    instinct: lvl(o.instinct)
  };
}

// Upgrade levels; Quickening (attack speed) became Ferocity (damage) at the same costs, so its levels carry over.
function upgradesOf(fresh: IdleState["upgrades"], raw: unknown): IdleState["upgrades"] {
  const o = { ...((raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>) };
  if (o.ferocity === undefined && o.quickening !== undefined) o.ferocity = o.quickening;
  delete o.quickening;
  const out = { ...fresh };
  for (const k of Object.keys(fresh) as Array<keyof IdleState["upgrades"]>) if (o[k] !== undefined) out[k] = o[k] as number;
  return out;
}

export async function loadIdleState(): Promise<IdleState | null> {
  try {
    const raw = await AsyncStorage.getItem(IDLE_SAVE_KEY);
    if (!raw) return null;
    return parseSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Turns a stored save object (any version) into a full current IdleState, or
 * null if it isn't one. Used for the device save and for imported save codes.
 */
export function parseSave(raw: unknown): IdleState | null {
  try {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const parsed = migrate(raw as Record<string, unknown>);
    if (!parsed) return null;
    // Fill any fields added after the save was written.
    const fresh = createIdleState(parsed.lastSeenAt ?? Date.now());
    const loaded = {
      ...fresh,
      ...parsed,
      version: 2,
      upgrades: upgradesOf(fresh.upgrades, parsed.upgrades),
      eggBoosts: cleanEggBoosts(parsed.eggBoosts),
      temperament: typeof parsed.temperament === "string" && parsed.temperament in IDLE_CONFIG.egg.temperaments ? parsed.temperament : null,
      companions: cleanCompanions(parsed),
      ...cleanRelics(parsed),
      seenHints: Array.isArray(parsed.seenHints) ? parsed.seenHints.filter((h) => typeof h === "string") : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements.filter((a) => typeof a === "string") : [],
      stats: loadStats(parsed, Date.now())
    } as IdleState;
    // Abilities: keep valid timers; unlock whatever the save's progress has
    // reached (a save past its first life has been to Ancient).
    loaded.abilities = unlockAbilities(cleanAbilities(parsed.abilities), loaded.depth > 0 ? MAX_TIER : loaded.tier);
    // Bounties: keep well-formed slots (refreshBounties fills the rest on load).
    loaded.bounties = cleanBounties(parsed.bounties);
    loaded.hoard = cleanHoard(parsed.hoard);
    loaded.treasure = cleanTreasure(parsed.treasure, loaded);
    loaded.talents = cleanTalents(parsed.talents);
    loaded.forge = cleanForge(parsed.forge, cleanGear(parsed.gear));
    loaded.gear = loadoutGear(loaded, loaded.forge.active);
    // An egg still being shaped: the essence left is the budget minus what its stats cost.
    if (loaded.phase === "egg" && loaded.element) loaded.essence = Math.max(0, IDLE_CONFIG.egg.budget - eggSpent(loaded.eggBoosts));
    // Spirit essence: a finite, non-negative number.
    const ess = Number(parsed.spiritEssence);
    loaded.spiritEssence = Number.isFinite(ess) && ess > 0 ? ess : 0;
    const event = cleanEvent(parsed.event, readSnapshot);
    if (event) loaded.event = event;
    else delete loaded.event;
    loaded.cosmetics = cleanCosmetics(parsed.cosmetics);
    loaded.shop = cleanShop(parsed.shop);
    const story = cleanStory(parsed.story);
    if (story) loaded.story = story;
    else delete loaded.story;
    const arena = cleanArena(parsed.arena, Date.now());
    if (arena) loaded.arena = arena;
    else delete loaded.arena;
    const dungeon = cleanDungeons(parsed.dungeon);
    if (dungeon) loaded.dungeon = dungeon;
    else delete loaded.dungeon;
    // Never more spent than earned (a hand-edited save): drop the Hoard if so.
    if (hoardSpent(loaded) > loaded.starscale) loaded.hoard = {};
    const daily = (parsed.daily ?? {}) as { claimed?: unknown; lastDay?: unknown };
    loaded.daily = {
      claimed: Number.isInteger(daily.claimed) && (daily.claimed as number) >= 0 ? (daily.claimed as number) : 0,
      lastDay: typeof daily.lastDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(daily.lastDay) ? daily.lastDay : null
    };
    loaded.bountySeed = Number.isInteger(parsed.bountySeed) && (parsed.bountySeed as number) >= 0 ? (parsed.bountySeed as number) : 0;
    // Wave fight progress: saves from before waves had one enemy's damage
    // (enemyDamageTaken); it becomes the front enemy's.
    // Stage sizes vary (Swarm elites): keep killsInStage inside the stage, size the wave from it.
    loaded.killsInStage = Math.min(loaded.killsInStage, stageKills(loaded.stage, loaded.depth, loaded.tier) - 1);
    const W = waveAt(loaded.stage, loaded.depth, loaded.killsInStage, loaded.tier).size;
    const rawWave = parsed.waveDamage as unknown;
    const okWave = Array.isArray(rawWave) && rawWave.length === W && rawWave.every((d) => Number.isFinite(d) && d >= 0);
    loaded.waveDamage = okWave ? (rawWave as number[]) : new Array<number>(W).fill(0);
    if (!okWave) {
      const old = (parsed as { enemyDamageTaken?: unknown }).enemyDamageTaken;
      if (typeof old === "number" && Number.isFinite(old) && old > 0) loaded.waveDamage[loaded.killsInStage % W] = old;
    }
    // A wave that no longer fits (a save from before the stage changed shape) starts over.
    loaded.waveAttacks = okWave && Number.isInteger(parsed.waveAttacks) && (parsed.waveAttacks as number) >= 0 ? (parsed.waveAttacks as number) : 0;
    loaded.wavePhase = Number.isInteger(parsed.wavePhase) && (parsed.wavePhase as number) >= 0 ? (parsed.wavePhase as number) % rotationLength() : 0;
    delete (loaded as { enemyDamageTaken?: unknown }).enemyDamageTaken;
    // Enemies hit back (saves from before it start healthy, not retreated).
    loaded.dragonDamage = Number.isFinite(parsed.dragonDamage) && (parsed.dragonDamage as number) >= 0 ? (parsed.dragonDamage as number) : 0;
    loaded.retreated = parsed.retreated === true;
    // Saves from before tips existed skip the tips for what they've already reached.
    // Evolution forms: keep a valid saved path; saves from before forms (or a
    // damaged path) get the default path for their tier, which keeps their old look.
    loaded.evolvePath = cleanPath(parsed.evolvePath, loaded);
    if (loaded.evolvePath.length > 0) {
      const here = formId(loaded.element, loaded.evolvePath);
      const seen = Array.isArray(loaded.stats.formsSeen) ? loaded.stats.formsSeen.filter((f) => typeof f === "string") : [];
      loaded.stats = { ...loaded.stats, formsSeen: seen.includes(here) ? seen : [...seen, here] };
      // Codex lists: strings only; a save from before the codex knows at least the floor it's on.
      const floors = Array.isArray(loaded.stats.floorsSeen) ? loaded.stats.floorsSeen.filter((f) => typeof f === "string") : [];
      const floorHere = floorKey(loaded);
      loaded.stats.floorsSeen = loaded.phase === "fight" && !floors.includes(floorHere) ? [...floors, floorHere] : floors;
      const traits: string[] = IDLE_CONFIG.elites.order;
      const keys = (v: unknown) => (Array.isArray(v) ? v.filter((k): k is string => typeof k === "string" && /^[a-z]+:\d+$/.test(k)) : []);
      loaded.stats.zonesSeen = keys(loaded.stats.zonesSeen);
      loaded.stats.guardiansBeaten = keys(loaded.stats.guardiansBeaten);
      loaded.stats.elitesSeen = Array.isArray(loaded.stats.elitesSeen) ? loaded.stats.elitesSeen.filter((t) => traits.includes(t)) : [];
    }
    // Enemy intros: a save from before them has met everything it has fought.
    loaded.stats.enemiesMet = Array.isArray(parsed.stats?.enemiesMet)
      ? (loaded.stats.enemiesMet ?? []).filter((k): k is string => typeof k === "string")
      : seedEnemiesMet(loaded.stats);
    const hinted = upgradeStory(Array.isArray(parsed.seenHints) ? upgradeHints(loaded) : markReachedHints(loaded));
    // Saves from before achievements existed get what they've already earned, quietly.
    const full = Array.isArray(parsed.achievements) ? hinted : claimAchievements(hinted).state;
    return isSane(full) ? full : null;
  } catch {
    return null;
  }
}

/**
 * Treasure: whole, non-negative jewel counts and a finite gold heap. A save from
 * before the treasure pile starts with this run's gold in the heap and the
 * diamonds its beaten Zone Guardians would have dropped on their first clears.
 */
function cleanTreasure(raw: unknown, loaded: IdleState): Treasure {
  if (!raw || typeof raw !== "object") {
    const d = IDLE_CONFIG.jewels.drops;
    const beaten = Array.isArray(loaded.stats.guardiansBeaten) ? loaded.stats.guardiansBeaten.length : 0;
    return { jewels: beaten > 0 ? { diamond: beaten * (d.guardian + d.guardianFirst) } : {}, gold: Math.max(0, loaded.goldEarnedThisRun || 0) };
  }
  const r = raw as { jewels?: unknown; gold?: unknown };
  const jewels: Treasure["jewels"] = {};
  if (r.jewels && typeof r.jewels === "object") {
    for (const id of IDLE_CONFIG.jewels.order) {
      const n = (r.jewels as Record<string, unknown>)[id];
      if (typeof n === "number" && Number.isInteger(n) && n > 0) jewels[id] = n;
    }
  }
  const gold = Number(r.gold);
  return { jewels, gold: Number.isFinite(gold) && gold > 0 ? gold : 0 };
}

function cleanHoard(raw: unknown): IdleState["hoard"] {
  const out: IdleState["hoard"] = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of IDLE_CONFIG.hoard.order) {
    const lv = (raw as Record<string, unknown>)[id];
    if (typeof lv === "number" && Number.isInteger(lv) && lv > 0) out[id] = Math.min(lv, IDLE_CONFIG.hoard.list[id].maxLevel);
  }
  return out;
}

function cleanBounties(raw: unknown): BountySlot[] {
  if (!Array.isArray(raw)) return [];
  const kinds = Object.keys(IDLE_CONFIG.bounties.kinds);
  return raw.slice(0, IDLE_CONFIG.bounties.slots).filter((s): s is BountySlot => {
    if (!s || typeof s !== "object") return false;
    if (s.kind === null) return Number.isFinite(s.readyAt);
    return kinds.includes(s.kind) && Number.isFinite(s.target) && s.target > 0 && Number.isFinite(s.base) && s.base >= 0;
  });
}

function cleanAbilities(raw: unknown): IdleState["abilities"] {
  if (!raw || typeof raw !== "object") return {};
  const out: IdleState["abilities"] = {};
  for (const id of IDLE_CONFIG.abilities.order) {
    const a = (raw as Record<string, Partial<AbilityTimer> | undefined>)[id];
    if (a && Number.isFinite(a.activeUntil) && Number.isFinite(a.readyAt)) out[id] = { activeUntil: a.activeUntil as number, readyAt: a.readyAt as number };
  }
  return out;
}

function cleanPath(raw: unknown, s: IdleState): number[] {
  if (s.phase !== "fight" || s.tier <= 0) return [];
  if (Array.isArray(raw) && raw.length === s.tier) {
    const ok = raw.every((choice, level) => validFormChoice(s.element, raw.slice(0, level) as number[], choice as number));
    if (ok) return raw as number[];
  }
  return defaultPath(s.element ?? "fire", s.tier);
}

const finiteAtLeast = (v: unknown, min: number) => typeof v === "number" && Number.isFinite(v) && v >= min;

/** Rejects saves whose core numbers can't be right (a damaged or hand-edited save code). */
function isSane(s: IdleState) {
  return (
    (s.phase === "egg" || s.phase === "fight") &&
    (s.element === null || (IDLE_CONFIG.egg.elements as readonly string[]).includes(s.element)) &&
    Number.isInteger(s.tier) && s.tier >= 0 && s.tier <= MAX_TIER &&
    Number.isInteger(s.stage) && s.stage >= 1 &&
    Number.isInteger(s.depth) && s.depth >= 0 &&
    finiteAtLeast(s.gold, 0) &&
    finiteAtLeast(s.soulfire, 0) &&
    finiteAtLeast(s.starscale, 0) &&
    finiteAtLeast(s.goldEarnedThisRun, 0) &&
    finiteAtLeast(s.lastSeenAt, 0) &&
    Object.values(s.upgrades).every((v) => Number.isInteger(v) && v >= 0)
  );
}

export async function saveIdleState(state: IdleState) {
  try {
    await AsyncStorage.setItem(IDLE_SAVE_KEY, JSON.stringify(state));
  } catch {
    // A failed save only costs progress since the last one; never crash the loop.
  }
}

export async function clearIdleState() {
  await AsyncStorage.removeItem(IDLE_SAVE_KEY);
}
