// The Dragonstones record and the shop's effect on gold. Kept apart from
// idleShop (buying) so the core rules (idleState, daily gift, bounties,
// achievements) can pay Dragonstones without import cycles.

import { IDLE_CONFIG } from "./idleConfig";
import type { IdleState } from "./idleState";

export type ShopItemId = keyof typeof IDLE_CONFIG.shop.items;
export type ProductId = keyof typeof IDLE_CONFIG.shop.products;
export type ShopAuraId = keyof typeof IDLE_CONFIG.shop.auras;

/** Kept through every Evolve and Rebirth. */
export type ShopState = {
  stones: number; // Dragonstones to spend
  earned: number; // Dragonstones earned in play, ever
  day: string | null; // UTC day the daily limits count for
  bought: Partial<Record<ShopItemId, number>>; // items bought that day
  owned: ProductId[]; // one-time products owned (starter pack, Golden Hoard, Ad-free Rewards)
  granted: string[]; // store transaction ids already granted (never twice)
  goldUntil: number; // double gold until this many fight seconds
};

export function createShop(): ShopState {
  return { stones: 0, earned: 0, day: null, bought: {}, owned: [], granted: [], goldUntil: 0 };
}

export function shopOf(state: Pick<IdleState, "shop">): ShopState {
  return state.shop ?? createShop();
}

export function dragonstones(state: Pick<IdleState, "shop">) {
  return shopOf(state).stones;
}

export function ownsProduct(state: Pick<IdleState, "shop">, id: ProductId) {
  return shopOf(state).owned.includes(id);
}

/** Pay Dragonstones earned in play. */
export function earnStones<S extends Pick<IdleState, "shop">>(state: S, n: number): S {
  if (!(n > 0)) return state;
  const s = shopOf(state);
  return { ...state, shop: { ...s, stones: s.stones + n, earned: s.earned + n } };
}

/** Fight seconds of double gold left (starter pack, rewarded ad). */
export function goldBoostLeft(state: Pick<IdleState, "shop" | "stats">) {
  return Math.max(0, shopOf(state).goldUntil - state.stats.fightSeconds);
}

/** The shop's gold multiplier: Golden Hoard x2 forever, a double-gold boost x2 while it lasts. */
export function shopGoldMultiplier(state: Pick<IdleState, "shop" | "stats">) {
  const cfg = IDLE_CONFIG.shop;
  return (ownsProduct(state, "golden_hoard") ? cfg.products.golden_hoard.goldMultiplier : 1) * (goldBoostLeft(state) > 0 ? cfg.boostGold : 1);
}

/** Add double-gold time (stacks onto whatever is left). */
export function addGoldBoost<S extends Pick<IdleState, "shop" | "stats">>(state: S, seconds: number): S {
  const s = shopOf(state);
  return { ...state, shop: { ...s, goldUntil: Math.max(s.goldUntil, state.stats.fightSeconds) + seconds } };
}
