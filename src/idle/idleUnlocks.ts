// When each system opens (the v1.0 scope, signed off 10 Dec 2026). The first
// session teaches one idea: the dragon fights, gold buys upgrades, the dragon
// evolves. The Forge, Talents, bounties and the daily gift open with the first
// Evolve; the Relics tab with the first jewel or relic; the Arena waits for v1.1
// (IDLE_CONFIG.arena.enabled). Pure, so the rules, the sim and the UI agree.

import { IDLE_CONFIG } from "./idleConfig";

type Progress = { tier: number; depth?: number; stats?: { evolves?: number; relicsFound?: number }; treasure?: { jewels?: Record<string, number | undefined> } };

/** True once the dragon has evolved at least once (in any life). */
export function pastFirstEvolve(s: Progress) {
  return s.tier >= 1 || (s.stats?.evolves ?? 0) > 0 || (s.depth ?? 0) > 0;
}

/** The Forge and gear: from the first Evolve. Ore piles up before that. */
export const gearOpen = pastFirstEvolve;
/** Talents: from Drake (the first Evolve). */
export const talentsOpen = pastFirstEvolve;
/** Bounties and the daily gift: reasons to come back, from the first Evolve. */
export const dailiesOpen = pastFirstEvolve;

/** The Relics tab holds the treasure pile too: it opens with the first jewel or relic. */
export function relicsTabOpen(s: Progress) {
  return pastFirstEvolve(s) || (s.stats?.relicsFound ?? 0) > 0 || Object.values(s.treasure?.jewels ?? {}).some((n) => (n ?? 0) > 0);
}

/** The Arena (and its tournaments) ship in v1.1. */
export function arenaInBuild() {
  return IDLE_CONFIG.arena.enabled;
}
