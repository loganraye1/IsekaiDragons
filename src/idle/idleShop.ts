// The Dragonstones shop: spending Dragonstones, and granting real-money
// products once the store has confirmed them (src/services/purchases).
// Pure: every function returns the same state back when it can't act.

import { IDLE_CONFIG } from "./idleConfig";
import type { IdleState } from "./idleState";
import { idleGoldRate } from "./idleBounties";
import { forgeCost, forgeRarity, rarityOdds } from "./idleGear";
import { gearOpen } from "./idleUnlocks";
import { addGoldBoost, createShop, earnStones, shopOf, type ProductId, type ShopAuraId, type ShopItemId, type ShopState } from "./idleShopState";

export * from "./idleShopState";

const CFG = () => IDLE_CONFIG.shop;

/** The daily counts, reset when the UTC day changes. */
function today(s: ShopState, day: string): ShopState {
  return s.day === day ? s : { ...s, day, bought: {} };
}

/** How many more of an item can be bought today (Infinity when unlimited). */
export function leftToday(state: IdleState, id: ShopItemId, day: string) {
  const limit = CFG().items[id].limit;
  if (!limit) return Infinity;
  return Math.max(0, limit - (today(shopOf(state), day).bought[id] ?? 0));
}

/** Abilities cooling down (what a recharge would make ready). */
export function abilitiesCooling(state: IdleState) {
  const now = state.stats.fightSeconds;
  return Object.values(state.abilities ?? {}).filter((a) => a && a.activeUntil <= now && a.readyAt > now).length;
}

/** Gold a time warp pays right now. */
export function timeWarpGold(state: IdleState) {
  return idleGoldRate(state) * CFG().items.timeWarp.seconds;
}

/** Gold that isn't fight gold (time warps, doubled offline gold): kept out of gold bounties' progress. */
function addBonusGold(state: IdleState, gold: number): IdleState {
  if (!(gold > 0)) return state;
  return {
    ...state,
    gold: state.gold + gold,
    goldEarnedThisRun: state.goldEarnedThisRun + gold,
    bounties: (state.bounties ?? []).map((b) => (b.kind === "gold" ? { ...b, base: b.base + gold } : b)),
    stats: { ...state.stats, goldEarned: state.stats.goldEarned + gold }
  };
}

export function canBuyItem(state: IdleState, id: ShopItemId, day: string) {
  if (state.phase !== "fight") return false;
  // Doubling offline gold needs the report's gold: doubleOfflineGold.
  if (id === "offlineDouble") return false;
  if (id === "freeForge" && !gearOpen(state)) return false;
  if (shopOf(state).stones < CFG().items[id].cost || leftToday(state, id, day) <= 0) return false;
  if (id === "recharge") return abilitiesCooling(state) > 0;
  if (id === "timeWarp") return timeWarpGold(state) > 0;
  return true;
}

/** Spend Dragonstones on an item. */
export function buyItem(state: IdleState, id: ShopItemId, day: string): IdleState {
  if (!canBuyItem(state, id, day)) return state;
  const it = CFG().items;
  const s0 = today(shopOf(state), day);
  let next: IdleState = { ...state, shop: { ...s0, stones: s0.stones - it[id].cost, bought: { ...s0.bought, [id]: (s0.bought[id] ?? 0) + 1 } } };
  if (id === "timeWarp") next = addBonusGold(next, timeWarpGold(state));
  if (id === "recharge") {
    const now = next.stats.fightSeconds;
    next = { ...next, abilities: Object.fromEntries(Object.entries(next.abilities ?? {}).map(([k, a]) => [k, a && a.activeUntil <= now ? { ...a, readyAt: Math.min(a.readyAt, now) } : a])) };
  }
  if (id === "ore") next = { ...next, forge: { ...next.forge, ore: next.forge.ore + it.ore.amount } };
  if (id === "shards") next = { ...next, forge: { ...next.forge, shards: next.forge.shards + it.shards.amount } };
  if (id === "essence") next = { ...next, spiritEssence: (next.spiritEssence ?? 0) + it.essence.amount };
  if (id === "adBoost") next = addGoldBoost(next, CFG().adGoldBoostSeconds);
  if (id === "freeForge") next = { ...next, forge: { ...next.forge, ore: next.forge.ore + forgeCost() } };
  return next;
}

export function canDoubleOffline(state: IdleState, gold: number, day: string) {
  return gold > 0 && leftToday(state, "offlineDouble", day) > 0;
}

/** A rewarded ad on the "while you were away" report: the same gold again. */
export function doubleOfflineGold(state: IdleState, gold: number, day: string): IdleState {
  if (!canDoubleOffline(state, gold, day)) return state;
  const s0 = today(shopOf(state), day);
  return addBonusGold({ ...state, shop: { ...s0, bought: { ...s0.bought, offlineDouble: (s0.bought.offlineDouble ?? 0) + 1 } } }, gold);
}

export type ForgeOdds = { rarities: Array<{ name: string; chance: number; extras: number }>; slots: Array<{ name: string; chance: number }>; extraTiers: Array<{ name: string; chance: number }>; extras: number };

/**
 * What a Forge strike can make, as chances (0..1). Shown before Ore is bought
 * (Apple requires the odds of random paid items to be shown).
 */
export function forgeOdds(state: IdleState): ForgeOdds {
  const g = IDLE_CONFIG.gear;
  const r = forgeRarity(state);
  const slots = Object.values(g.slots);
  const tiers = Object.entries(g.extraTiers) as Array<[string, number]>;
  const total = tiers.reduce((a, [, w]) => a + w, 0);
  const tierName: Record<string, string> = { common: "Common", rare: "Rare", veryRare: "Very rare" };
  return {
    rarities: rarityOdds(state)
      .map((chance, i) => ({ name: g.rarities[i].name, chance, extras: g.rarities[i].extras }))
      .filter((x) => x.chance > 0),
    slots: slots.map((s) => ({ name: s.name, chance: 1 / slots.length })),
    extraTiers: tiers.map(([t, w]) => ({ name: tierName[t] ?? t, chance: w / total })),
    extras: g.rarities[r].extras
  };
}

/** Auras on sale (the starter pack's isn't). */
export function shopAuras() {
  return (Object.keys(CFG().auras) as ShopAuraId[]).filter((id) => !CFG().auras[id].starterOnly);
}

function giveAura(state: IdleState, id: ShopAuraId): IdleState {
  const c = state.cosmetics ?? { auras: [], aura: "" };
  return { ...state, cosmetics: { auras: [...new Set([...c.auras, id])], aura: id } };
}

export function ownsAura(state: IdleState, id: string) {
  return (state.cosmetics?.auras ?? []).includes(id);
}

export function canBuyAura(state: IdleState, id: ShopAuraId) {
  const a = CFG().auras[id];
  return !!a && !a.starterOnly && !ownsAura(state, id) && shopOf(state).stones >= a.cost;
}

/** Buy an aura with Dragonstones and wear it. */
export function buyAura(state: IdleState, id: ShopAuraId): IdleState {
  if (!canBuyAura(state, id)) return state;
  const s = shopOf(state);
  return giveAura({ ...state, shop: { ...s, stones: s.stones - CFG().auras[id].cost } }, id);
}

export function isProductId(id: string): id is ProductId {
  return id in CFG().products;
}

/**
 * Grant a product the store has confirmed. Each store transaction is granted
 * once (consumables can be bought again with a new transaction); a one-time
 * product is granted once per save, however many times it is restored.
 */
export function grantProduct(state: IdleState, productId: string, transactionId: string): IdleState {
  if (!isProductId(productId)) return state;
  const s = shopOf(state);
  if (transactionId && s.granted.includes(transactionId)) return state;
  const p = CFG().products[productId] as { kind: string; stones?: number; goldBoostSeconds?: number; aura?: ShopAuraId };
  const granted = transactionId ? [...s.granted, transactionId] : s.granted;
  if (p.kind === "once" && s.owned.includes(productId)) return { ...state, shop: { ...s, granted } };
  // Bought stones aren't "earned in play": add them to stones only.
  let next: IdleState = { ...state, shop: { ...s, granted, owned: p.kind === "once" ? [...s.owned, productId] : s.owned, stones: s.stones + (p.stones ?? 0) } };
  if (p.goldBoostSeconds) next = addGoldBoost(next, p.goldBoostSeconds);
  if (p.aura) next = giveAura(next, p.aura);
  return next;
}

/** A finished rewarded ad (or Ad-free Rewards): double gold for a while. */
export function adGoldBoost(state: IdleState): IdleState {
  return addGoldBoost(state, CFG().adGoldBoostSeconds);
}

export type StoreTx = { productId: string; transactionId: string; date: number };

/** How long after a purchase it is still granted on catch-up (the app closed mid-purchase). */
const CATCH_UP_MS = 24 * 3600 * 1000;

/**
 * Grant what the store has that this save hasn't. One-time products always
 * (they're kept forever); Dragonstone packs only from the last day, so a
 * reinstall or a second device doesn't hand out old packs again. restore:
 * the Restore Purchases button, which only ever brings back one-time products.
 */
export function catchUpPurchases(state: IdleState, txs: StoreTx[], nowMs: number, restore = false): IdleState {
  let next = state;
  for (const t of [...txs].sort((a, b) => a.date - b.date)) {
    if (!isProductId(t.productId)) continue;
    const once = CFG().products[t.productId].kind === "once";
    if (once || (!restore && nowMs - t.date < CATCH_UP_MS)) next = grantProduct(next, t.productId, t.transactionId);
  }
  return next;
}

// ---------- Saves ----------

export function cleanShop(raw: unknown): ShopState {
  const o = raw as Partial<ShopState> | null;
  const fresh = createShop();
  if (!o || typeof o !== "object") return fresh;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  const bought: Partial<Record<ShopItemId, number>> = {};
  for (const k of Object.keys(CFG().items) as ShopItemId[]) {
    const v = (o.bought as Record<string, unknown> | undefined)?.[k];
    if (Number.isInteger(v) && (v as number) > 0) bought[k] = v as number;
  }
  return {
    stones: Math.floor(num(o.stones)),
    earned: Math.floor(num(o.earned)),
    day: typeof o.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.day) ? o.day : null,
    bought,
    owned: Array.isArray(o.owned) ? [...new Set(o.owned.filter((id): id is ProductId => typeof id === "string" && isProductId(id) && CFG().products[id].kind === "once"))] : [],
    granted: Array.isArray(o.granted) ? o.granted.filter((t) => typeof t === "string").slice(-500) : [],
    goldUntil: num(o.goldUntil)
  };
}

