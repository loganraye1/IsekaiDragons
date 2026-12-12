// Kindle's guided first taps: in a player's first life, before the first
// Evolve, Kindle points at the one thing worth tapping next (the first Claws
// levels, learning Tail Swipe and Breath) until it's done; and at the first
// ability (they open with the Drake) until it's been used once.
// Pure rules: the screens draw the pointer (ui/CoachMark.tsx) and the line.

import type { KindleMood } from "./ui/Kindle";
import { IDLE_CONFIG, type AbilityId, type UpgradeId } from "./idleConfig";
import { abilityReadyIn, abilityUnlocked, costDiscount, upgradeCost, upgradeScale, type IdleState } from "./idleState";

export type CoachTarget = { kind: "upgrade"; id: UpgradeId } | { kind: "ability"; id: AbilityId };
export type CoachStep = { key: string; target: CoachTarget; mood: KindleMood; line: string };

// Claws to this level, pointed at each time a level is affordable.
export const COACH_CLAWS = 5;

/** Only a first life, before the first Evolve: later lives know the buttons. */
export function coachOn(state: IdleState) {
  return state.phase === "fight" && state.depth === 0 && state.tier === 0 && (state.stats.evolves ?? 0) === 0 && (state.stats.rebirths ?? 0) === 0;
}

const afford = (state: IdleState, id: UpgradeId) => state.gold >= upgradeCost(id, state.upgrades[id] ?? 0, costDiscount(state), upgradeScale(state, id));

/** What Kindle points at now, or null. */
export function coachStep(state: IdleState): CoachStep | null {
  if (state.phase !== "fight") return null;
  // An ability ready that's never been used beats everything: it's on the scene.
  if ((state.stats.abilityUses ?? 0) === 0) {
    const id = IDLE_CONFIG.abilities.order.find((a) => abilityUnlocked(state, a) && abilityReadyIn(state, a) <= 0);
    if (id) return { key: `ability:${id}`, target: { kind: "ability", id }, mood: "excited", line: `${IDLE_CONFIG.abilities.list[id].name} is ready! Tap it for a burst of power.` };
  }
  if (!coachOn(state)) return null;
  const up = state.upgrades;
  const claws = up.claws ?? 0;
  if (claws === 0 && afford(state, "claws")) return { key: "claws0", target: { kind: "upgrade", id: "claws" }, mood: "excited", line: "Gold! Tap here to sharpen your Claws: every level hits harder." };
  if ((up.tail ?? 0) === 0 && claws >= COACH_CLAWS - 2 && afford(state, "tail")) return { key: "tail", target: { kind: "upgrade", id: "tail" }, mood: "excited", line: "Learn Tail Swipe! Every 4th attack hits everyone around you." };
  if (claws < COACH_CLAWS && claws > 0 && afford(state, "claws")) return { key: "claws", target: { kind: "upgrade", id: "claws" }, mood: "happy", line: "More gold, more Claws! The slimes get tougher every stage." };
  if ((up.breath ?? 0) === 0 && (up.tail ?? 0) > 0 && afford(state, "breath")) return { key: "breath", target: { kind: "upgrade", id: "breath" }, mood: "excited", line: "Now Breath, your ultimate: your attacks charge it, then whoosh!" };
  return null;
}

/** Buy-amount buttons (x5, x10, Max) wait until levels come in bulk. */
export function buyModesShown(state: IdleState) {
  return !coachOn(state) || (state.upgrades.claws ?? 0) >= 10 || state.stats.bestStage >= 8;
}
