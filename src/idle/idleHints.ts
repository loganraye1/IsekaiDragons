// First-time tips: one short banner the first time each system opens up.
// Pure rules only (which tips are due); the words live in ui/HintBanner.
// Each `when` is "this has happened at some point", so a tip that is
// dismissed, or skipped by an old save, never comes back on its own.

import { MAX_TIER } from "./idleConfig";
import { claimableBounties } from "./idleBounties";
import { IDLE_CONFIG as CFG } from "./idleConfig";
import { isGuardianStage } from "./idleZones";
import { totalJewels } from "./idleTreasure";
import { arenaInBuild, gearOpen } from "./idleUnlocks";
import { abilityUnlocked, canEvolve, canRebirth, clutchMates, companionBonded, companionUnlocked, eggSpent, eggStatsOpen, eliteTrait, type IdleState } from "./idleState";

export type HintId =
  | "kindleHello"
  | "firstFight"
  | "companion0"
  | "companion1"
  | "companion2"
  | "companion3"
  | "evolveReady"
  | "firstRelic"
  | "firstBond"
  | "ancient"
  | "rebirthReady"
  | "growDrake"
  | "growYoung"
  | "abilityFrenzy"
  | "abilityInferno"
  | "abilityGoldRush"
  | "firstBounty"
  | "firstHoard"
  | "firstJewel"
  | "firstDefeat"
  | "firstElite"
  | "firstForge"
  | "firstGuardian"
  | "firstDungeon"
  | "eggStats"
  | "evolved"
  | "reborn";

// Tab the banner points at (and dots until visited); null = nowhere to go.
export type HintTab = "dragon" | "companions" | "gear" | "relics" | "stats" | "arena" | "dungeons" | null;

const companionJoined = (slot: number) => (s: IdleState) => companionUnlocked(s, clutchMates(s.element)[slot]);

// List order = priority when several are due at once.
export const HINTS: Array<{ id: HintId; tab: HintTab; when: (s: IdleState) => boolean }> = [
  // Kindle greets players whose dragon hatched before Kindle existed (new games start with it seen).
  { id: "kindleHello", tab: null, when: (s) => s.phase === "fight" },
  { id: "firstFight", tab: null, when: (s) => s.phase === "fight" },
  { id: "companion0", tab: "companions", when: companionJoined(0) },
  { id: "companion1", tab: "companions", when: companionJoined(1) },
  { id: "companion2", tab: "companions", when: companionJoined(2) },
  { id: "companion3", tab: "companions", when: companionJoined(3) },
  { id: "evolveReady", tab: "dragon", when: (s) => canEvolve(s) || s.stats.evolves > 0 },
  // Kindle reacting to big moments.
  { id: "evolved", tab: arenaInBuild() ? "arena" : "gear", when: (s) => s.phase === "fight" && s.stats.evolves > 0 },
  { id: "reborn", tab: "dragon", when: (s) => s.phase === "fight" && s.stats.rebirths > 0 },
  { id: "firstRelic", tab: "relics", when: (s) => s.stats.relicsFound > 0 },
  // Abilities: the buttons are on the battle scene, so there's no tab to open.
  { id: "abilityFrenzy", tab: null, when: (s) => abilityUnlocked(s, "frenzy") },
  { id: "abilityInferno", tab: null, when: (s) => abilityUnlocked(s, "inferno") },
  { id: "abilityGoldRush", tab: null, when: (s) => abilityUnlocked(s, "goldRush") },
  { id: "eggStats", tab: "dragon", when: (s) => eggStatsOpen(s) && eggSpent(s.eggBoosts) === 0 },
  { id: "firstGuardian", tab: null, when: (s) => s.phase === "fight" && isGuardianStage(s.stage, s.tier) },
  // A landmark's guardian beaten opens its dungeon (the first six zones of a floor).
  { id: "firstDungeon", tab: "dungeons", when: (s) => s.phase === "fight" && (s.stats.guardiansBeaten ?? []).some((k) => Number(k.split(":")[1]) < CFG.zones.landmarks) },
  { id: "firstForge", tab: "gear", when: (s) => s.phase === "fight" && gearOpen(s) && (s.forge?.ore ?? 0) >= CFG.gear.forge.oreCost && (s.stats.gearForged ?? 0) === 0 },
  { id: "firstElite", tab: null, when: (s) => s.phase === "fight" && eliteTrait(s.stage, s.depth, s.tier) !== null },
  { id: "firstDefeat", tab: "dragon", when: (s) => (s.stats.defeats ?? 0) > 0 },
  { id: "firstJewel", tab: "relics", when: (s) => totalJewels(s.treasure) > 0 },
  { id: "firstHoard", tab: "relics", when: (s) => s.phase === "fight" && s.starscale > 0 },
  { id: "firstBounty", tab: "stats", when: (s) => (s.stats.bountiesClaimed ?? 0) > 0 || claimableBounties(s) > 0 },
  { id: "firstBond", tab: "companions", when: (s) => clutchMates(s.element).some((el) => companionBonded(s, el)) },
  { id: "ancient", tab: "dragon", when: (s) => s.tier >= MAX_TIER || s.depth > 0 },
  { id: "rebirthReady", tab: "dragon", when: (s) => canRebirth(s) || s.stats.rebirths > 0 },
  { id: "growDrake", tab: "companions", when: (s) => s.depth >= CFG.companions.growth[1].minDepth },
  { id: "growYoung", tab: "companions", when: (s) => s.depth >= CFG.companions.growth[2].minDepth }
];

/** The tip to show now: the first one that is due and not yet seen. */
export function dueHint(state: IdleState) {
  if (state.phase !== "fight") return null;
  return HINTS.find((h) => !(state.seenHints ?? []).includes(h.id) && h.when(state)) ?? null;
}

/** Marks every tip whose moment has already passed as seen (old saves, dev saves). */
export function markReachedHints(state: IdleState): IdleState {
  const reached = HINTS.filter((h) => h.when(state)).map((h) => h.id);
  return { ...state, seenHints: [...new Set([...(state.seenHints ?? []), ...reached])] };
}

// Tips added with Kindle. A save from before then has seenHints but not
// "kindleHello": mark these as seen if their moment has passed (no "your
// first Evolve!" for a dragon that evolved long ago), but leave the hello due.
const KINDLE_ERA: HintId[] = ["evolved", "reborn"];
export function upgradeHints(state: IdleState): IdleState {
  const seen = state.seenHints ?? [];
  if (seen.includes("kindleHello")) return state;
  const reached = HINTS.filter((h) => KINDLE_ERA.includes(h.id) && h.when(state)).map((h) => h.id);
  return reached.length ? { ...state, seenHints: [...new Set([...seen, ...reached])] } : state;
}

export function dismissHint(state: IdleState, id: HintId): IdleState {
  const seen = state.seenHints ?? []; // ?? : in-memory state from before a dev hot reload
  if (seen.includes(id)) return state;
  return { ...state, seenHints: [...seen, id] };
}
