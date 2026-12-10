// Gear: six slots of equipment made at the Forge. Ore (from stage-end bosses,
// elites, bounties and the daily gift) buys a random piece; the Forge levels
// up with Ore spent, which raises the odds of better rarities. Unwanted pieces
// salvage into Shards, which level up the pieces you keep. Gear is kept
// through every Evolve and Rebirth. Pure rules (random rolls take an rng, so
// tests can fix them); the screen is ui/GearTab.

import { IDLE_CONFIG, type GearSlot, type GearStat } from "./idleConfig";
import type { IdleState } from "./idleState";

export type GearRoll = { stat: GearStat; value: number };
export type GearPiece = {
  id: number;
  slot: GearSlot;
  rarity: number; // 0 Common .. 4 Legendary
  level: number; // from 1
  main: GearRoll; // value at level 1
  extras: GearRoll[]; // values at level 1
};
export type ForgeState = {
  ore: number;
  shards: number;
  xp: number; // Ore spent at the Forge (sets its level)
  offer: GearPiece | null; // the last piece forged, waiting for Equip or Salvage
  nextId: number;
};

export function createForge(): ForgeState {
  return { ore: 0, shards: 0, xp: 0, offer: null, nextId: 1 };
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

/** Rarity weights (Common..Legendary) at a Forge level; they sum to 1. */
/** The rarity every forged piece has: the best one the Forge level has unlocked. */
export function forgeRarity(level: number) {
  let best = 0;
  G().rarities.forEach((r, i) => {
    if (level >= r.fromLevel && r.weight > 0) best = i;
  });
  return best;
}

/** Odds per rarity: all on the best unlocked one (every piece is the top quality the Forge can make). */
export function rarityOdds(level: number): number[] {
  const best = forgeRarity(level);
  return G().rarities.map((_, i) => (i === best ? 1 : 0));
}

/** The next rarity the Forge unlocks, and at what level (null at the top). */
export function nextForgeRarity(level: number): { rarity: number; level: number } | null {
  const best = forgeRarity(level);
  const next = G().rarities[best + 1];
  return next ? { rarity: best + 1, level: next.fromLevel } : null;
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

function rollValue(range: readonly [number, number], rarity: number, rng: () => number, quality = 0) {
  const [lo, hi] = range;
  const v = (lo + (hi - lo) * rng()) * G().rarities[rarity].statMultiplier * (1 + G().strikes.strikeBonus * quality);
  return Math.round(v * 10000) / 10000;
}

/** Make a random piece at the given Forge level. */
export function rollPiece(level: number, id: number, rng: () => number, quality = 0): GearPiece {
  const q = Math.min(1, Math.max(0, quality));
  const { slots, extras, extraTiers } = G();
  const slotIds = Object.keys(slots) as GearSlot[];
  const slot = slotIds[Math.floor(rng() * slotIds.length) % slotIds.length];
  const rarity = pick([0, 1, 2, 3, 4], rarityOdds(level), rng);
  const mainStat = slots[slot].main;
  const main = { stat: mainStat, value: rollValue(slots[slot].range, rarity, rng, q) };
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
    rolls.push({ stat, value: rollValue(extras[stat].range, rarity, rng, q) });
  }
  return { id, slot, rarity, level: 1, main, extras: rolls };
}

// ---------- Values ----------

/** A roll's value at a piece's level. */
export function rollAt(piece: GearPiece, roll: GearRoll) {
  return roll.value * (1 + (piece.level - 1) * G().levelGrowth);
}

export function maxGearLevel(piece: GearPiece) {
  return G().rarities[piece.rarity].maxLevel;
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

/** A piece's score once leveled to its rarity's max: what it can become. */
export function gearPotential(piece: GearPiece) {
  return gearScore({ ...piece, level: maxGearLevel(piece) });
}

/** Rough strength of a piece, to sort and compare: its rolls weighted by how rare each stat is. */
export function gearScore(piece: GearPiece) {
  const w = (s: GearStat) => G().scoreWeight[s] ?? 1;
  return [piece.main, ...piece.extras].reduce((a, r) => a + rollAt(piece, r) * w(r.stat), 0) * 100;
}

// ---------- Actions ----------

export function forgeCost() {
  return G().forge.oreCost;
}

export function canForge(state: IdleState) {
  return !state.forge?.offer && (state.forge?.ore ?? 0) >= forgeCost();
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
  const piece = rollPiece(level, f.nextId, rng, quality);
  return {
    ...state,
    forge: { ...f, ore: f.ore - forgeCost(), xp: f.xp + forgeCost(), offer: piece, nextId: f.nextId + 1 },
    stats: { ...state.stats, gearForged: (state.stats.gearForged ?? 0) + 1, bestRarity: Math.max(state.stats.bestRarity ?? -1, piece.rarity) }
  };
}

/** Shards a piece salvages for: its rarity's value plus half the shards spent leveling it. */
export function salvageValue(piece: GearPiece) {
  let spent = 0;
  for (let l = 1; l < piece.level; l += 1) spent += upgradeCostAt(piece.rarity, l);
  return G().rarities[piece.rarity].salvage + Math.floor(spent / 2);
}

/** Equip the offer; the piece it replaces is salvaged. */
export function equipOffer(state: IdleState): IdleState {
  const f = state.forge;
  if (!f?.offer) return state;
  const old = state.gear?.[f.offer.slot];
  return {
    ...state,
    gear: { ...state.gear, [f.offer.slot]: f.offer },
    forge: { ...f, offer: null, shards: f.shards + (old ? salvageValue(old) : 0) }
  };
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
    const current = s.gear?.[offer.slot];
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

function upgradeCostAt(rarity: number, level: number) {
  const { upgradeBase, upgradeGrowth } = G();
  return Math.ceil(upgradeBase * G().rarities[rarity].upgradeCostMultiplier * Math.pow(upgradeGrowth, level - 1));
}

/** Shards to raise a piece one level (Infinity at its rarity's max). */
export function upgradeCost(piece: GearPiece) {
  return piece.level >= maxGearLevel(piece) ? Infinity : upgradeCostAt(piece.rarity, piece.level);
}

/** Level up the piece in a slot with Shards. */
export function upgradeGear(state: IdleState, slot: GearSlot): IdleState {
  const piece = state.gear?.[slot];
  if (!piece) return state;
  const cost = upgradeCost(piece);
  if (!Number.isFinite(cost) || state.forge.shards < cost) return state;
  return {
    ...state,
    gear: { ...state.gear, [slot]: { ...piece, level: piece.level + 1 } },
    forge: { ...state.forge, shards: state.forge.shards - cost }
  };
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

export function cleanForge(raw: unknown, gear: Partial<Record<GearSlot, GearPiece>>): ForgeState {
  const f = (raw ?? {}) as Partial<ForgeState>;
  const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const offer = cleanPiece(f.offer);
  const ids = [...Object.values(gear).map((p) => p?.id ?? 0), offer?.id ?? 0];
  const amount = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  return { ore: amount(f.ore), shards: count(f.shards), xp: count(f.xp), offer, nextId: Math.max(count(f.nextId), ...ids.map((i) => i + 1), 1) };
}
