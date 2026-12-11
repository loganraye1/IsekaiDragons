// Achievements: goals measured from the lifetime record (state.stats) and the
// current run. Each one earned adds IDLE_CONFIG.achievements.goldPerAchievement
// to gold, forever. They're claimed outside advance() (see claimAchievements),
// so a fight's gold never changes mid-jump and advance stays exact.

import { IDLE_CONFIG } from "./idleConfig";
import { clutchMates, companionBonded, companionLevel, type IdleState } from "./idleState";
import { earnStones } from "./idleShopState";
import type { IconName } from "./ui/GameIcon";

export type AchievementDef = {
  id: string;
  name: string;
  desc: string;
  icon: IconName;
  value: (s: IdleState) => number;
  target: number;
  // Records where smaller is better (fastest life).
  lowerIsBetter?: boolean;
  // How to show the value: a count (default) or a duration in seconds.
  unit?: "count" | "seconds";
};

const st = (key: keyof IdleState["stats"]) => (s: IdleState) => Number(s.stats[key] ?? 0);
const tiered = (
  prefix: string,
  icon: IconName,
  value: (s: IdleState) => number,
  steps: Array<[target: number, name: string, desc: string]>
): AchievementDef[] => steps.map(([target, name, desc]) => ({ id: `${prefix}${target}`, name, desc, icon, value, target }));

const bondedCount = (s: IdleState) => clutchMates(s.element).filter((el) => companionBonded(s, el)).length;
const topCompanion = (s: IdleState) => Math.max(0, ...clutchMates(s.element).map((el) => companionLevel(s, el)));

export const ACHIEVEMENTS: AchievementDef[] = [
  ...tiered("kills", "defeated", st("kills"), [
    [100, "First Hunt", "Defeat 100 enemies"],
    [1_000, "Vault Pest Control", "Defeat 1,000 enemies"],
    [10_000, "Monster Bane", "Defeat 10,000 enemies"],
    [100_000, "Endless Hunger", "Defeat 100,000 enemies"]
  ]),
  ...tiered("stage", "skull", st("bestStage"), [
    [10, "Into the Vault", "Reach stage 10"],
    [25, "Deeper Still", "Reach stage 25"],
    [50, "Halfway Down", "Reach stage 50"],
    [100, "Stage One Hundred", "Reach stage 100"],
    [150, "The Long Dark", "Reach stage 150"],
    [200, "Bottomless", "Reach stage 200"]
  ]),
  ...tiered("elites", "skull", st("elitesBeaten"), [
    [1, "Elite Breaker", "Beat an elite wave"],
    [25, "Elite Hunter", "Beat 25 elite waves"],
    [250, "Bane of Champions", "Beat 250 elite waves"]
  ]),
  ...tiered("floors", "eye", (s) => (s.stats.floorsSeen ?? []).length, [
    [5, "Vault Wanderer", "Fight on 5 different Vault floors (see the Codex)"],
    [10, "Vault Cartographer", "Fight on every floor, critters and monsters alike"]
  ]),
  ...tiered("eliteKinds", "skull", (s) => (s.stats.elitesSeen ?? []).length, [[4, "Elite Collector", "Beat one elite of every trait"]]),
  ...tiered("daily", "coin", st("dailiesClaimed"), [
    [7, "Faithful Keeper", "Claim 7 daily gifts"],
    [30, "Devoted Keeper", "Claim 30 daily gifts"]
  ]),
  ...tiered("forged", "anvil", st("gearForged"), [
    [1, "Smith's Apprentice", "Forge your first piece of gear"],
    [100, "Master Smith", "Forge 100 pieces of gear"]
  ]),
  ...tiered("rarity", "anvil", (s) => (s.stats.bestRarity ?? -1) + 1, [
    [4, "Legendary Find", "Forge a Legendary piece"],
    [5, "Mythic Forged", "Forge a Mythic piece"]
  ]),
  ...tiered("gold", "coin", st("goldEarned"), [
    [1e6, "Hoard Starter", "Earn 1M gold in total"],
    [1e9, "Dragon's Hoard", "Earn 1B gold in total"],
    [1e12, "Mountain of Gold", "Earn 1T gold in total"],
    [1e15, "Gilded Legend", "Earn 1Qa gold in total"]
  ]),
  ...tiered("evolve", "evolve", st("evolves"), [
    [1, "Growing Up", "Evolve once"],
    [4, "Ancient Blood", "Evolve 4 times"],
    [12, "Shapeshifter", "Evolve 12 times"],
    [30, "Ever-Changing", "Evolve 30 times"]
  ]),
  ...tiered("rebirth", "starscale", st("rebirths"), [
    [1, "Born Again", "Rebirth once"],
    [3, "Deep Diver", "Rebirth 3 times"],
    [6, "Vault Walker", "Rebirth 6 times"],
    [10, "Abyssal", "Rebirth 10 times"]
  ]),
  ...tiered("starscale", "starscale", st("starscaleEarned"), [
    [10, "Starlit", "Earn 10 Starscale"],
    [40, "Constellation", "Earn 40 Starscale"]
  ]),
  ...tiered("relics", "relics", st("relicsFound"), [
    [1, "Treasure Seeker", "Find a relic"],
    [5, "Collector", "Find 5 relics"],
    [15, "Curator", "Find 15 relics"],
    [30, "Vault Keeper", "Find 30 relics"]
  ]),
  ...tiered("bonded", "companions", bondedCount, [
    [1, "Kindred", "Bond with a companion"],
    [4, "Whole Clutch", "Bond with all four companions in one run"]
  ]),
  ...tiered("companionLv", "companions", topCompanion, [[100, "Best of Friends", "Raise a companion to Lv 100"]]),
  ...tiered("eggTaps", "claws", st("eggTaps"), [[100, "Egg Whisperer", "Tap your egg 100 times"]]),
  ...tiered("fight", "hourglass", st("fightSeconds"), [
    [3_600, "Seasoned", "Fight for 1 hour"],
    [36_000, "Veteran", "Fight for 10 hours"]
  ]).map((a) => ({ ...a, unit: "seconds" as const })),
  {
    id: "fastLife",
    name: "Swift Wings",
    desc: "Finish a life (Rebirth) in under 20 minutes",
    icon: "quickening",
    value: (s) => s.stats.fastestLifeSeconds ?? Infinity,
    target: 20 * 60,
    lowerIsBetter: true,
    unit: "seconds"
  }
];

export function achievementDone(def: AchievementDef, state: IdleState) {
  const v = def.value(state);
  return def.lowerIsBetter ? v <= def.target : v >= def.target;
}

/** Progress 0..1 toward an achievement (for its bar). */
export function achievementProgress(def: AchievementDef, state: IdleState) {
  if (achievementDone(def, state)) return 1;
  const v = def.value(state);
  if (def.lowerIsBetter) return Number.isFinite(v) && v > 0 ? Math.min(1, def.target / v) : 0;
  return Math.max(0, Math.min(1, v / def.target));
}

/** Adds every newly met achievement to state.achievements; returns the same state if none. */
export function claimAchievements(state: IdleState): { state: IdleState; earned: string[] } {
  const have = state.achievements ?? []; // ?? : in-memory state from before a dev hot reload
  const earned = ACHIEVEMENTS.filter((a) => !have.includes(a.id) && achievementDone(a, state)).map((a) => a.id);
  if (earned.length === 0) return { state, earned };
  return { state: earnStones({ ...state, achievements: [...have, ...earned] }, earned.length * IDLE_CONFIG.shop.earn.achievement), earned };
}

export function achievementById(id: string) {
  return ACHIEVEMENTS.find((a) => a.id === id) ?? null;
}

export const ACHIEVEMENT_GOLD = IDLE_CONFIG.achievements.goldPerAchievement;
