// Gear: six slots of equipment made at the Forge. Ore (from stage-end bosses,
// elites, bounties and the daily gift) buys a random piece; the Forge levels
// up with Ore spent (each level raises every roll a little); its rarity climbs
// with the story (Common .. Mythic, one per chapter milestone). Unwanted pieces
// salvage into Shards, which level up the SLOTS: a slot's level powers
// whatever piece is in it, so a new piece is as leveled as the one it
// replaces. Kept pieces wait in the bag; three loadouts each pick a piece per
// slot (one is active for the fights, one is the Arena's). Gear is kept
// through every Evolve and Rebirth. Pure rules (random rolls take an rng, so
// tests can fix them); the screen is ui/GearTab.
//
// state.gear is always the active loadout's pieces with their slot's level
// (syncGear keeps it so), which is what the fight reads.

import { IDLE_CONFIG, type GearSlot, type GearStat } from "./idleConfig";
import type { IdleState } from "./idleState";
import { CHAPTERS, chapterReached, type ChapterId } from "./idleChapters";
import { gearOpen } from "./idleUnlocks";

export type GearRoll = { stat: GearStat; value: number };
export type GearPiece = {
  id: number;
  slot: GearSlot;
  rarity: number; // 0 Common, 1 Uncommon, 2 Rare, 3 Legendary, 4 Mythic
  level: number; // from 1
  main: GearRoll; // value at level 1
  extras: GearRoll[]; // values at level 1
};
export type Loadout = Partial<Record<GearSlot, number>>; // piece id per slot
export type ForgeState = {
  ore: number;
  shards: number;
  xp: number; // Ore spent at the Forge (sets its level)
  offer: GearPiece | null; // the last piece forged, waiting for Equip, Keep or Salvage
  nextId: number;
  slotLevels: Record<GearSlot, number>; // from 1
  bag: GearPiece[]; // every kept piece (equipped or not), stored at level 1
  loadouts: Loadout[];
  active: number; // the loadout the fights use
  arenaLoadout: number; // the loadout the Arena dragon uses
};

const SLOT_IDS = () => Object.keys(IDLE_CONFIG.gear.slots) as GearSlot[];
const ones = () => Object.fromEntries(SLOT_IDS().map((s) => [s, 1])) as Record<GearSlot, number>;

export function createForge(): ForgeState {
  return { ore: 0, shards: 0, xp: 0, offer: null, nextId: 1, slotLevels: ones(), bag: [], loadouts: Array.from({ length: IDLE_CONFIG.gear.loadouts }, () => ({})), active: 0, arenaLoadout: 0 };
}

/** The forge with every gear field present (older test states may lack some). */
function full(f: ForgeState | undefined): ForgeState {
  const base = createForge();
  if (!f) return base;
  return {
    ...base,
    ...f,
    slotLevels: { ...base.slotLevels, ...(f.slotLevels ?? {}) },
    bag: f.bag ?? [],
    loadouts: f.loadouts && f.loadouts.length === base.loadouts.length ? f.loadouts : base.loadouts.map((l, i) => f.loadouts?.[i] ?? l),
    active: f.active ?? 0,
    arenaLoadout: f.arenaLoadout ?? 0
  };
}

/** The state's forge with loadouts; a state from before loadouts moves its equipped gear in. */
function forgeOf(state: Pick<IdleState, "forge" | "gear">): ForgeState {
  return state.forge && Array.isArray(state.forge.bag) ? full(state.forge) : cleanForge(state.forge, state.gear ?? {});
}

/** A loadout's pieces, each at its slot's level. */
export function loadoutGear(state: Pick<IdleState, "forge"> & Partial<Pick<IdleState, "gear">>, index: number): Partial<Record<GearSlot, GearPiece>> {
  const f = forgeOf(state as Pick<IdleState, "forge" | "gear">);
  const lo = f.loadouts[index] ?? {};
  const out: Partial<Record<GearSlot, GearPiece>> = {};
  for (const slot of SLOT_IDS()) {
    const piece = f.bag.find((p) => p.id === lo[slot]);
    if (piece && piece.slot === slot) out[slot] = { ...piece, level: f.slotLevels[slot] };
  }
  return out;
}

/** Recompute state.gear (the active loadout) after the forge changed. */
export function syncGear<T extends Pick<IdleState, "forge" | "gear">>(state: T): T {
  const forge = forgeOf(state);
  return { ...state, forge, gear: loadoutGear({ forge }, forge.active) };
}

/** Is this piece in any loadout? */
export function pieceInUse(f: ForgeState, id: number) {
  return full(f).loadouts.some((lo) => Object.values(lo).includes(id));
}

/** Which loadouts (indexes) use this piece. */
export function loadoutsUsing(f: ForgeState, id: number) {
  return full(f).loadouts.flatMap((lo, i) => (Object.values(lo).includes(id) ? [i] : []));
}

const G = () => IDLE_CONFIG.gear;

// ---------- Forge level and odds ----------

/** Total Forge XP (Ore spent) to reach level `level`. */
export function forgeXpFor(level: number) {
  const { levelXpBase, levelXpGrowth } = G().forge;
  let total = 0;
  for (let l = 1; l < level; l += 1) total += Math.round(levelXpBase * Math.pow(levelXpGrowth, l - 1));
  return total;
}

export function forgeLevel(state: Pick<IdleState, "forge">) {
  const xp = state.forge?.xp ?? 0;
  let level = 1;
  while (level < G().forge.maxLevel && xp >= forgeXpFor(level + 1)) level += 1;
  return level;
}

type Reach = Parameters<typeof chapterReached>[0];

/** The Forge's usual rarity: the best one the story has unlocked (pieces roll around it, rarityOdds). */
export function forgeRarity(state: Reach) {
  let best = 0;
  G().rarityChapters.forEach((ch, i) => {
    if (chapterReached(state, ch as ChapterId)) best = i;
  });
  return best;
}

/**
 * Odds per rarity for the next piece: the usual rarity, or one lower, one
 * higher or two higher (gear.rarityRoll), kept within Common..Mythic.
 */
export function rarityOdds(state: Reach): number[] {
  const best = forgeRarity(state);
  const { down, up, up2 } = G().rarityRoll;
  const top = G().rarities.length - 1;
  const odds = G().rarities.map(() => 0);
  const add = (r: number, p: number) => {
    odds[Math.max(0, Math.min(top, r))] += p;
  };
  add(best - 1, down);
  add(best + 1, up);
  add(best + 2, up2);
  add(best, 1 - down - up - up2);
  return odds;
}

/** Roll a piece's rarity from rarityOdds. */
export function rollRarity(state: Reach, rng: () => number) {
  const odds = rarityOdds(state);
  let r = rng();
  for (let i = 0; i < odds.length; i += 1) {
    r -= odds[i];
    if (r < 0) return i;
  }
  return forgeRarity(state);
}

/** The next rarity the Forge unlocks, and the chapter that unlocks it (null at the top). */
export function nextForgeRarity(state: Reach): { rarity: number; chapter: (typeof CHAPTERS)[number]; number: number } | null {
  const next = forgeRarity(state) + 1;
  const id = G().rarityChapters[next];
  if (!id) return null;
  const index = CHAPTERS.findIndex((c) => c.id === id);
  return { rarity: next, chapter: CHAPTERS[index], number: index + 1 };
}

/** The rarity a chapter unlocks at the Forge, if any. */
export function rarityUnlockedBy(id: ChapterId): number | null {
  const i = (G().rarityChapters as readonly string[]).indexOf(id);
  return i > 0 ? i : null;
}

/** Every forged roll's bonus from the Forge level. */
export function forgeLevelBonus(level: number) {
  return G().levelRollBonus * (Math.max(1, level) - 1);
}

// ---------- Rolling a piece ----------

function pick<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= weights[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}

function rollValue(range: readonly [number, number], rarity: number, rng: () => number, quality = 0, level = 1) {
  const [lo, hi] = range;
  const v = (lo + (hi - lo) * rng()) * G().rarities[rarity].statMultiplier * (1 + G().strikes.strikeBonus * quality) * (1 + forgeLevelBonus(level));
  return Math.round(v * 10000) / 10000;
}

/** Make a random piece of a rarity at the given Forge level. */
export function rollPiece(level: number, id: number, rng: () => number, quality = 0, rarity = 0): GearPiece {
  const q = Math.min(1, Math.max(0, quality));
  const { slots, extras, extraTiers } = G();
  const slotIds = Object.keys(slots) as GearSlot[];
  const slot = slotIds[Math.floor(rng() * slotIds.length) % slotIds.length];
  const mainStat = slots[slot].main;
  const main = { stat: mainStat, value: rollValue(slots[slot].range, rarity, rng, q, level) };
  const rolls: GearRoll[] = [];
  const count = G().rarities[rarity].extras;
  for (let n = 0; n < count; n += 1) {
    const taken = new Set<GearStat>([mainStat, ...rolls.map((r) => r.stat)]);
    const tierIds = Object.keys(extraTiers) as Array<keyof typeof extraTiers>;
    const tier = pick(tierIds, tierIds.map((t) => extraTiers[t]), rng);
    let pool = (Object.keys(extras) as GearStat[]).filter((s) => extras[s].tier === tier && !taken.has(s));
    if (pool.length === 0) pool = (Object.keys(extras) as GearStat[]).filter((s) => !taken.has(s));
    if (pool.length === 0) break;
    const stat = pool[Math.floor(rng() * pool.length) % pool.length];
    rolls.push({ stat, value: rollValue(extras[stat].range, rarity, rng, q, level) });
  }
  return { id, slot, rarity, level: 1, main, extras: rolls };
}

/**
 * How good a piece's rolls came out, 0..1: each roll's place between the
 * lowest a plain heat can give and the highest a perfect strike can, averaged
 * over the main stat and the extras. (Rarity is set by the story, so this is
 * what makes one piece a better find than another.) `forgeLevel` is the
 * level it was forged at; its bonus is taken out first.
 */
export function rollQuality(piece: GearPiece, forgeLevel: number) {
  const { slots, extras, rarities, strikes } = G();
  const mult = rarities[piece.rarity].statMultiplier * (1 + forgeLevelBonus(forgeLevel));
  const place = (r: GearRoll, range: readonly [number, number]) => {
    const [lo, hi] = range;
    const top = hi * (1 + strikes.strikeBonus);
    return Math.min(1, Math.max(0, (r.value / mult - lo) / Math.max(1e-9, top - lo)));
  };
  const all = [place(piece.main, slots[piece.slot].range), ...piece.extras.map((r) => place(r, extras[r.stat].range))];
  return all.reduce((x, y) => x + y, 0) / all.length;
}

/** A word for rollQuality: the reveal gets grander for the better ones. */
export function rollGrade(q: number): { name: string; tier: 0 | 1 | 2 | 3 } {
  if (q >= 0.85) return { name: "Perfect roll", tier: 3 };
  if (q >= 0.6) return { name: "Great roll", tier: 2 };
  if (q >= 0.35) return { name: "Good roll", tier: 1 };
  return { name: "Plain roll", tier: 0 };
}

// ---------- Values ----------

/** A roll's value at a piece's level. */
export function rollAt(piece: GearPiece, roll: GearRoll) {
  return roll.value * (1 + (piece.level - 1) * G().levelGrowth);
}

export function maxGearLevel(_piece?: GearPiece) {
  return G().slotLevel.max;
}

/** Sum of one stat over the equipped gear (capped where the config caps it). */
// Totals per gear set. Gear is never changed in place (every change makes a new
// object), so each set's totals are worked out once.
const totalsCache = new WeakMap<object, Partial<Record<GearStat, number>>>();

function gearTotals(gear: IdleState["gear"]) {
  const key = gear ?? EMPTY_GEAR;
  let totals = totalsCache.get(key);
  if (!totals) {
    totals = {};
    for (const piece of Object.values(key)) {
      if (!piece) continue;
      for (const r of [piece.main, ...piece.extras]) totals[r.stat] = (totals[r.stat] ?? 0) + rollAt(piece, r);
    }
    totalsCache.set(key, totals);
  }
  return totals;
}
const EMPTY_GEAR = {};

export function gearStat(state: Pick<IdleState, "gear">, stat: GearStat) {
  const total = gearTotals(state.gear)[stat] ?? 0;
  const cap = (G().caps as Partial<Record<GearStat, number>>)[stat];
  return cap === undefined ? total : Math.min(cap, total);
}

/** A piece's strength in a slot of the same level (slot levels scale every piece alike). */
export function gearPotential(piece: GearPiece) {
  return gearScore({ ...piece, level: 1 });
}

/** Rough strength of a piece, to sort and compare: its rolls weighted by how rare each stat is. */
export function gearScore(piece: GearPiece) {
  const w = (s: GearStat) => G().scoreWeight[s] ?? 1;
  return [piece.main, ...piece.extras].reduce((a, r) => a + rollAt(piece, r) * w(r.stat), 0) * 100;
}

// ---------- Gear Score ----------
// The number players see: a piece's rolls at a slot level, weighted like
// gearScore, as a whole number (a fresh Common piece is about 50).

/** Gear Score of a piece in a slot of this level. */
export function pieceGearScore(piece: GearPiece, level: number) {
  return Math.round(gearScore({ ...piece, level: Math.max(1, level) }) * 10);
}

/** Gear Score of a loadout: its pieces at their slots' levels. */
export function loadoutGearScore(state: Pick<IdleState, "forge"> & Partial<Pick<IdleState, "gear">>, index: number) {
  const gear = loadoutGear(state, index);
  return (Object.keys(gear) as GearSlot[]).reduce((a, slot) => a + (gear[slot] ? pieceGearScore(gear[slot]!, slotLevel(state, slot)) : 0), 0);
}

/** Gear Score of the gear being fought in (the active loadout). */
export function totalGearScore(state: Pick<IdleState, "forge"> & Partial<Pick<IdleState, "gear">>) {
  return loadoutGearScore(state, forgeOf(state as Pick<IdleState, "forge" | "gear">).active);
}

// ---------- Actions ----------

export function forgeCost() {
  return G().forge.oreCost;
}

export function canForge(state: IdleState) {
  return gearOpen(state) && !state.forge?.offer && (state.forge?.ore ?? 0) >= forgeCost();
}

/** Strike quality (0..1) from the minigame's strikes ("perfect" | "good" | "miss"). */
export function strikeQuality(strikes: Array<"perfect" | "good" | "miss">) {
  const { count, perfect, good } = G().strikes;
  const score = strikes.slice(0, count).reduce((a, s) => a + (s === "perfect" ? perfect : s === "good" ? good : 0), 0);
  return score / count;
}

/** Spend Ore on a random piece; it waits as the offer until equipped or salvaged. `quality` is the minigame's strike quality. */
export function forgeGear(state: IdleState, rng: () => number = Math.random, quality = 0): IdleState {
  if (!canForge(state)) return state;
  const f = state.forge;
  const level = forgeLevel(state);
  const piece = rollPiece(level, f.nextId, rng, quality, rollRarity(state, rng));
  return {
    ...state,
    forge: { ...f, ore: f.ore - forgeCost(), xp: f.xp + forgeCost(), offer: piece, nextId: f.nextId + 1 },
    stats: { ...state.stats, gearForged: (state.stats.gearForged ?? 0) + 1, bestRarity: Math.max(state.stats.bestRarity ?? -1, piece.rarity) }
  };
}

/** Shards a piece salvages for (levels belong to the slot, so it's just the rarity's value). */
export function salvageValue(piece: GearPiece) {
  return G().rarities[piece.rarity].salvage;
}

/** Drop pieces no loadout uses from the bag, for Shards (only those listed). */
function salvageUnused(f: ForgeState, ids: number[]): ForgeState {
  let shards = f.shards;
  const bag = f.bag.filter((p) => {
    if (!ids.includes(p.id) || pieceInUse(f, p.id)) return true;
    shards += salvageValue(p);
    return false;
  });
  return { ...f, bag, shards };
}

/**
 * Equip the offer in the active loadout (and in any loadout with that slot
 * empty). The piece it replaces is salvaged unless another loadout uses it.
 */
export function equipOffer(state: IdleState): IdleState {
  const f = forgeOf(state);
  if (!f.offer) return state;
  const piece = { ...f.offer, level: 1 };
  const slot = piece.slot;
  const old = f.loadouts[f.active][slot];
  const loadouts = f.loadouts.map((lo, i) => (i === f.active || lo[slot] === undefined ? { ...lo, [slot]: piece.id } : lo));
  let forge: ForgeState = { ...f, offer: null, bag: [...f.bag, piece], loadouts };
  if (old !== undefined) forge = salvageUnused(forge, [old]);
  return syncGear({ ...state, forge });
}

/** Keep the offer in the bag without equipping it (for another loadout). */
export function keepOffer(state: IdleState): IdleState {
  const f = forgeOf(state);
  if (!f.offer || f.bag.length >= G().bagMax) return state;
  return syncGear({ ...state, forge: { ...f, offer: null, bag: [...f.bag, { ...f.offer, level: 1 }] } });
}

/** Put a bag piece into the active loadout (the piece it replaces stays in the bag). */
export function equipFromBag(state: IdleState, id: number): IdleState {
  const f = forgeOf(state);
  const piece = f.bag.find((p) => p.id === id);
  if (!piece || f.loadouts[f.active][piece.slot] === id) return state;
  const loadouts = f.loadouts.map((lo, i) => (i === f.active ? { ...lo, [piece.slot]: id } : lo));
  return syncGear({ ...state, forge: { ...f, loadouts } });
}

/** Salvage a bag piece no loadout uses. */
export function salvagePiece(state: IdleState, id: number): IdleState {
  const f = forgeOf(state);
  if (!f.bag.some((p) => p.id === id) || pieceInUse(f, id)) return state;
  return syncGear({ ...state, forge: salvageUnused(f, [id]) });
}

/** Salvage every bag piece no loadout uses. */
export function salvageAllUnused(state: IdleState): IdleState {
  const f = forgeOf(state);
  const ids = f.bag.filter((p) => !pieceInUse(f, p.id)).map((p) => p.id);
  if (!ids.length) return state;
  return syncGear({ ...state, forge: salvageUnused(f, ids) });
}

/** Switch the loadout the fights use. */
export function setActiveLoadout(state: IdleState, index: number): IdleState {
  const f = forgeOf(state);
  if (index < 0 || index >= f.loadouts.length || index === f.active) return state;
  return syncGear({ ...state, forge: { ...f, active: index } });
}

/** Choose the loadout the Arena dragon defends and fights with. */
export function setArenaLoadout(state: IdleState, index: number): IdleState {
  const f = forgeOf(state);
  if (index < 0 || index >= f.loadouts.length || index === f.arenaLoadout) return state;
  return { ...state, forge: { ...f, arenaLoadout: index } };
}

/** Copy the active loadout's pieces into another loadout. */
export function copyLoadout(state: IdleState, to: number): IdleState {
  const f = forgeOf(state);
  if (to < 0 || to >= f.loadouts.length || to === f.active) return state;
  const loadouts = f.loadouts.map((lo, i) => (i === to ? { ...f.loadouts[f.active] } : lo));
  return syncGear({ ...state, forge: { ...f, loadouts } });
}

export type ForgeAllResult = { forged: number; equipped: GearPiece[]; salvaged: number; shards: number; best: number };

/**
 * Forge every piece the Ore pays for (no strike bonus). Each is kept when it
 * can become better than the piece in its slot (gearPotential), which is then
 * salvaged; otherwise it's salvaged. Waits for a pending offer to be decided.
 */
export function forgeAll(state: IdleState, rng: () => number = Math.random): { state: IdleState; result: ForgeAllResult } {
  let s = state;
  const result: ForgeAllResult = { forged: 0, equipped: [], salvaged: 0, shards: 0, best: -1 };
  const shards0 = s.forge?.shards ?? 0;
  while (canForge(s)) {
    s = forgeGear(s, rng);
    const offer = s.forge.offer!;
    const current = syncGear(s).gear?.[offer.slot];
    result.forged += 1;
    result.best = Math.max(result.best, offer.rarity);
    if (!current || gearPotential(offer) > gearPotential(current)) {
      s = equipOffer(s);
      result.equipped = [...result.equipped.filter((p) => p.slot !== offer.slot), offer];
    } else {
      s = salvageOffer(s);
      result.salvaged += 1;
    }
  }
  result.shards = (s.forge?.shards ?? 0) - shards0;
  return { state: s, result };
}

/** Salvage the offer for Shards. */
export function salvageOffer(state: IdleState): IdleState {
  const f = state.forge;
  if (!f?.offer) return state;
  return { ...state, forge: { ...f, offer: null, shards: f.shards + salvageValue(f.offer) } };
}

/** A slot's level. */
export function slotLevel(state: Pick<IdleState, "forge"> & Partial<Pick<IdleState, "gear">>, slot: GearSlot) {
  return forgeOf(state as Pick<IdleState, "forge" | "gear">).slotLevels[slot];
}

/** Shards to raise a slot from `level` (Infinity at the max). */
export function slotUpgradeCost(level: number) {
  const { upgradeBase, upgradeGrowth, slotLevel: sl } = G();
  return level >= sl.max ? Infinity : Math.ceil(upgradeBase * sl.costMultiplier * Math.pow(upgradeGrowth, level - 1));
}

/** Shards to raise a slot one level. */
export function upgradeCost(state: Pick<IdleState, "forge"> & Partial<Pick<IdleState, "gear">>, slot: GearSlot) {
  return slotUpgradeCost(slotLevel(state, slot));
}

/** Level up a slot with Shards (every loadout's piece in it gets the level). */
export function upgradeGear(state: IdleState, slot: GearSlot): IdleState {
  const f = forgeOf(state);
  const cost = slotUpgradeCost(f.slotLevels[slot]);
  if (!Number.isFinite(cost) || f.shards < cost) return state;
  return syncGear({ ...state, forge: { ...f, shards: f.shards - cost, slotLevels: { ...f.slotLevels, [slot]: f.slotLevels[slot] + 1 } } });
}

// ---------- Saves ----------

function cleanRoll(raw: unknown): GearRoll | null {
  const r = raw as { stat?: unknown; value?: unknown } | null;
  if (!r || typeof r.stat !== "string" || !(r.stat in G().extras)) return null;
  if (typeof r.value !== "number" || !Number.isFinite(r.value) || r.value < 0 || r.value > 10) return null;
  return { stat: r.stat as GearStat, value: r.value };
}

/** A well-formed piece from a save, or null. */
export function cleanPiece(raw: unknown): GearPiece | null {
  const p = raw as Partial<GearPiece> | null;
  if (!p || typeof p !== "object") return null;
  if (typeof p.slot !== "string" || !(p.slot in G().slots)) return null;
  if (!Number.isInteger(p.rarity) || (p.rarity as number) < 0 || (p.rarity as number) >= G().rarities.length) return null;
  const main = cleanRoll(p.main);
  if (!main || main.stat !== G().slots[p.slot as GearSlot].main) return null;
  const extras = Array.isArray(p.extras) ? p.extras.map(cleanRoll).filter((r): r is GearRoll => r !== null) : [];
  const max = G().rarities[p.rarity as number].maxLevel;
  const level = Number.isInteger(p.level) ? Math.min(max, Math.max(1, p.level as number)) : 1;
  const id = Number.isInteger(p.id) && (p.id as number) > 0 ? (p.id as number) : 0;
  return { id, slot: p.slot as GearSlot, rarity: p.rarity as number, level, main, extras: extras.slice(0, G().rarities[p.rarity as number].extras) };
}

export function cleanGear(raw: unknown): Partial<Record<GearSlot, GearPiece>> {
  const out: Partial<Record<GearSlot, GearPiece>> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const slot of Object.keys(G().slots) as GearSlot[]) {
    const piece = cleanPiece((raw as Record<string, unknown>)[slot]);
    if (piece && piece.slot === slot) out[slot] = piece;
  }
  return out;
}

/**
 * The forge from a save. `gear` is the save's equipped pieces: an older save
 * (no bag yet) moves them into the bag, every loadout starts with them, and
 * each slot starts at its piece's level, so nothing is lost.
 */
export function cleanForge(raw: unknown, gear: Partial<Record<GearSlot, GearPiece>>): ForgeState {
  const f = (raw ?? {}) as Partial<ForgeState>;
  const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const offer = cleanPiece(f.offer);
  const amount = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  const base = createForge();
  const n = base.loadouts.length;
  const max = G().slotLevel.max;
  let bag: GearPiece[] = [];
  let loadouts: Loadout[] = base.loadouts;
  let slotLevels = base.slotLevels;
  let active = 0;
  let arenaLoadout = 0;
  let nextId = count(f.nextId);
  if (Array.isArray(f.bag)) {
    const seen = new Set<number>();
    for (const r of f.bag) {
      const p = cleanPiece(r);
      if (p && p.id > 0 && !seen.has(p.id)) {
        seen.add(p.id);
        bag.push({ ...p, level: 1 });
      }
    }
    bag = bag.slice(0, G().bagMax + SLOT_IDS().length * n);
    const byId = new Map(bag.map((p) => [p.id, p]));
    loadouts = base.loadouts.map((_, i) => {
      const lo = (Array.isArray(f.loadouts) ? f.loadouts[i] : null) as Record<string, unknown> | null;
      const out: Loadout = {};
      for (const slot of SLOT_IDS()) {
        const id = lo?.[slot];
        if (typeof id === "number" && byId.get(id)?.slot === slot) out[slot] = id;
      }
      return out;
    });
    const sl = (f.slotLevels ?? {}) as Record<string, unknown>;
    slotLevels = Object.fromEntries(SLOT_IDS().map((s) => [s, Number.isInteger(sl[s]) ? Math.min(max, Math.max(1, sl[s] as number)) : 1])) as Record<GearSlot, number>;
    const idx = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : 0);
    active = idx(f.active);
    arenaLoadout = idx(f.arenaLoadout);
  } else {
    const lo: Loadout = {};
    slotLevels = { ...base.slotLevels };
    for (const slot of SLOT_IDS()) {
      const p = gear[slot];
      if (!p) continue;
      const id = p.id > 0 ? p.id : 0;
      bag.push({ ...p, id, level: 1 });
      lo[slot] = id;
      slotLevels[slot] = Math.min(max, Math.max(1, p.level));
    }
    // Pieces from very old saves may have no id: give them fresh ones.
    let next = Math.max(nextId, ...bag.map((p) => p.id + 1), offer ? offer.id + 1 : 1, 1);
    bag = bag.map((p) => {
      if (p.id > 0) return p;
      const id = next++;
      lo[p.slot] = id;
      return { ...p, id };
    });
    loadouts = base.loadouts.map(() => ({ ...lo }));
    nextId = next;
  }
  const ids = [...bag.map((p) => p.id), offer?.id ?? 0];
  return { ore: amount(f.ore), shards: count(f.shards), xp: count(f.xp), offer, nextId: Math.max(nextId, ...ids.map((i) => i + 1), 1), slotLevels, bag, loadouts, active, arenaLoadout };
}
