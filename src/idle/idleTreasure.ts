// Treasure pile (the Hoard screen): jewels that drop while pushing on and give
// small permanent bonuses, and the gold of this life heaped up beside them.
// Pure: idleState calls jewelDrops from applyKills and jewelBonus from statBonus.

import { IDLE_CONFIG, type JewelId, type RelicStat, type VaultFloor } from "./idleConfig";

export type Treasure = {
  jewels: Partial<Record<JewelId, number>>; // kept forever
  gold: number; // gold earned this life (reset on Rebirth)
};

export function createTreasure(): Treasure {
  return { jewels: {}, gold: 0 };
}

/** The gem a floor drops. */
export function floorJewel(floor: VaultFloor): JewelId {
  const { order, list } = IDLE_CONFIG.jewels;
  return order.find((id) => list[id].floor === floor) ?? "diamond";
}

export function jewelCount(t: Treasure | undefined, id: JewelId) {
  return t?.jewels?.[id] ?? 0;
}

export function totalJewels(t: Treasure | undefined) {
  return IDLE_CONFIG.jewels.order.reduce((n, id) => n + jewelCount(t, id), 0);
}

/** One kind's bonus at a count: max * n / (n + half), levelling off at max. */
export function jewelEffect(id: JewelId, count: number) {
  const { max, half } = IDLE_CONFIG.jewels.list[id];
  return count <= 0 ? 0 : (max * count) / (count + half);
}

/** Every jewel's bonus to a stat. */
export function jewelBonus(t: Treasure | undefined, stat: RelicStat) {
  let sum = 0;
  for (const id of IDLE_CONFIG.jewels.order) {
    if (IDLE_CONFIG.jewels.list[id].stat === stat) sum += jewelEffect(id, jewelCount(t, id));
  }
  return sum;
}

export type JewelDrop = Partial<Record<JewelId, number>>;

/** What a batch of kills drops: stage boss and elite wave give the floor's gem, a guardian diamonds. Nothing while farming. */
export function jewelDrops(o: { floor: VaultFloor; stageEnd: boolean; eliteDone: boolean; guardianDone: boolean; guardianFirst: boolean; farming: boolean }): JewelDrop {
  if (o.farming) return {};
  const d = IDLE_CONFIG.jewels.drops;
  const gem = floorJewel(o.floor);
  const out: JewelDrop = {};
  const floorGems = (o.stageEnd && !o.guardianDone ? d.boss : 0) + (o.eliteDone ? d.elite : 0);
  if (floorGems > 0) out[gem] = floorGems;
  const diamonds = (o.guardianDone ? d.guardian : 0) + (o.guardianFirst ? d.guardianFirst : 0);
  if (diamonds > 0) out.diamond = (out.diamond ?? 0) + diamonds;
  return out;
}

export function addJewels(t: Treasure | undefined, drop: JewelDrop, gold = 0): Treasure {
  const base = t ?? createTreasure();
  const keys = Object.keys(drop) as JewelId[];
  if (keys.length === 0 && gold === 0) return base;
  const jewels = { ...base.jewels };
  for (const id of keys) jewels[id] = (jewels[id] ?? 0) + (drop[id] ?? 0);
  return { jewels, gold: base.gold + gold };
}

/** The pile's size tier (index into pileTiers) for the gold in it. */
export function pileTier(gold: number) {
  const tiers = IDLE_CONFIG.jewels.pileTiers;
  let i = 0;
  while (i + 1 < tiers.length && gold >= tiers[i + 1].gold) i += 1;
  return i;
}

/** How full the pile looks, 0..1: smooth in orders of magnitude up to the last tier. */
export function pileFill(gold: number) {
  const top = Math.log10(IDLE_CONFIG.jewels.pileTiers[IDLE_CONFIG.jewels.pileTiers.length - 1].gold);
  return Math.max(0, Math.min(1, Math.log10(1 + Math.max(0, gold)) / top));
}

/** Jewels in `after` that weren't in `before` (for "while you were away" and the battle sparkle). */
export function jewelGain(before: Treasure | undefined, after: Treasure | undefined): JewelDrop {
  const out: JewelDrop = {};
  for (const id of IDLE_CONFIG.jewels.order) {
    const n = jewelCount(after, id) - jewelCount(before, id);
    if (n > 0) out[id] = n;
  }
  return out;
}
