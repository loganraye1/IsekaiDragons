// "What to buy next": the upgrade that pushes the dragon furthest per gold.
// Pure, and asks the fight's own rules: it finds the wall (the first stage the
// dragon can't survive, by survivesStage, the check that ends farming) and
// measures each upgrade's next level by how much it closes the gap there
// (max HP against the most damage taken in that stage), per gold.

import { IDLE_CONFIG, type UpgradeId } from "./idleConfig";
import { formatNumber } from "./formatNumber";
import { bulkCost, clutchMates, companionUnlocked, costDiscount, dragonMaxHp, soulfireMultiplier, starscaleMultiplier, survivesStage, upgradeScale, waveHurtAt, type IdleState } from "./idleState";
import { totalJewels } from "./idleTreasure";
import { gearOpen, pastFirstEvolve } from "./idleUnlocks";

// Upgrades that make the dragon stronger. (Plunder pays more gold but never wins a fight.)
const CANDIDATES: UpgradeId[] = ["claws", "ferocity", "tail", "breath", "scales"];
// Look this far past the current stage for the wall; past that, nothing needs pointing at.
const LOOK_AHEAD = 4096;

/** The first stage from the current one that the dragon can't survive (null: none within LOOK_AHEAD). */
export function wallStage(state: IdleState): number | null {
  const from = state.stage;
  if (!survivesStage(state, from)) return from;
  // Double the step until a stage is lost, then halve back to the first one lost.
  let good = from;
  let step = 1;
  let bad = -1;
  while (step <= LOOK_AHEAD) {
    const s = from + step;
    if (!survivesStage(state, s)) {
      bad = s;
      break;
    }
    good = s;
    step *= 2;
  }
  if (bad < 0) return null;
  while (bad - good > 1) {
    const mid = (good + bad) >> 1;
    if (survivesStage(state, mid)) good = mid;
    else bad = mid;
  }
  return bad;
}

/** Max HP over the worst damage taken at `stage`: below 1, the dragon falls there. */
function margin(state: IdleState, stage: number) {
  const hurt = waveHurtAt(state, stage);
  if (!Number.isFinite(hurt)) return 0;
  return hurt <= 0 ? Infinity : dragonMaxHp(state) / hurt;
}

export type BestBuy = { id: UpgradeId; wall: number };

/** The upgrade whose next level does the most for the wall per gold (null when there's no wall in sight). */
export function bestBuy(state: IdleState): BestBuy | null {
  if (state.phase !== "fight") return null;
  const wall = wallStage(state);
  if (wall === null) return null;
  const before = margin(state, wall);
  const discount = costDiscount(state);
  let best: { id: UpgradeId; score: number } | null = null;
  for (const id of CANDIDATES) {
    const after = margin({ ...state, upgrades: { ...state.upgrades, [id]: state.upgrades[id] + 1 } }, wall);
    if (!(after > before)) continue;
    const gold = bulkCost(id, state.upgrades[id], 1, discount, upgradeScale(state, id));
    // Closing the gap is multiplicative (twice the HP or half the damage taken
    // count the same), so compare the log of the gain, per gold.
    const gain = before > 0 && Number.isFinite(after) ? Math.log(after / before) : Infinity;
    const score = gain / Math.max(1, gold);
    if (!best || score > best.score) best = { id, score };
  }
  return best ? { id: best.id, wall } : null;
}

// ---------------------------------------------------------------------------
// "What is each currency for?": the guide behind the currency row. Only the
// currencies the player has met are listed, so a new game shows two, not eight.

export type CurrencyId = "gold" | "soulfire" | "starscale" | "essence" | "ore" | "shards" | "jewels" | "dragonstones";

export type CurrencyEntry = { id: CurrencyId; name: string; have: number; does: string; from: string; keeps: string };

export function currencyGuide(state: IdleState): CurrencyEntry[] {
  const out: CurrencyEntry[] = [];
  const evolved = pastFirstEvolve(state);
  out.push({
    id: "gold",
    name: "Gold",
    have: state.gold,
    does: "Buys the upgrades on the Dragon tab: Claws, Ferocity, Scales and the rest.",
    from: "Every kill, and more while you're away.",
    keeps: "Lasts one form: an Evolve resets it to zero."
  });
  out.push({
    id: "soulfire",
    name: "Soulfire",
    have: state.soulfire,
    does: `Multiplies all gold: ×${IDLE_CONFIG.soulfire.goldMultiplierBase} for each point${state.soulfire > 0 ? ` (×${formatNumber(soulfireMultiplier(state.soulfire))} now)` : ""}.`,
    from: `${IDLE_CONFIG.evolve.soulfirePerEvolve} each time your dragon evolves.`,
    keeps: "Kept through every Evolve; a Rebirth starts it again."
  });
  if ((state.spiritEssence ?? 0) > 0 || clutchMates(state.element).some((el) => companionUnlocked(state, el))) {
    out.push({
      id: "essence",
      name: "Spirit essence",
      have: Math.floor(state.spiritEssence ?? 0),
      does: "Levels your spirits on the Spirits tab: more damage, their element's fight stat, and your signature effect.",
      from: "Elite waves and Zone Guardians while pushing on (a guardian's first clear pays more), and a trickle while farming.",
      keeps: "Kept forever, and so are spirit levels."
    });
  }
  if (gearOpen(state) || (state.forge?.ore ?? 0) > 0) {
    out.push({
      id: "ore",
      name: "Ore",
      have: Math.floor(state.forge?.ore ?? 0),
      does: `Forges gear: ${IDLE_CONFIG.gear.forge.oreCost} Ore a piece${gearOpen(state) ? " on the Gear tab" : " (the Forge lights at your first Evolve)"}.`,
      from: "Stage bosses, elite waves, bounties and the daily gift, also while you're away.",
      keeps: "Kept forever."
    });
  }
  if (gearOpen(state)) {
    out.push({
      id: "shards",
      name: "Shards",
      have: state.forge?.shards ?? 0,
      does: "Level the gear slots: a slot's level powers whatever piece you wear there.",
      from: "Salvaging gear you don't keep.",
      keeps: "Kept forever."
    });
  }
  if (totalJewels(state.treasure) > 0) {
    out.push({
      id: "jewels",
      name: "Jewels",
      have: totalJewels(state.treasure),
      does: "Small permanent bonuses, one kind for each floor of the Vault (see the Hoard).",
      from: "Stage bosses, elite waves and Zone Guardians drop them while pushing on (not while farming).",
      keeps: "Kept forever."
    });
  }
  if (state.depth > 0 || state.starscale > 0) {
    out.push({
      id: "starscale",
      name: "Starscale",
      have: state.starscale,
      does: `Boosts damage and gold for every one ever earned (×${formatNumber(starscaleMultiplier(state.starscale))} gold now), and buys Dragon Hoard upgrades without losing that boost.`,
      from: "Rebirth: the deeper you got, the more you earn.",
      keeps: "Kept forever."
    });
  }
  const stones = state.shop?.stones ?? 0;
  if (evolved || stones > 0) {
    out.push({
      id: "dragonstones",
      name: "Dragonstones",
      have: stones,
      does: "Spent in the Shop on time warps, ability recharges, Ore, Shards, spirit essence and auras.",
      from: "The daily gift, bounties, achievements, every Evolve and Rebirth, or bought in the Shop.",
      keeps: "Kept forever."
    });
  }
  return out;
}
