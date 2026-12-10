// The story's chapters and when each is reached. Kept apart from idleStory
// (script, destiny) so the Forge (idleGear) can read them without a cycle.

import { MAX_TIER, type VaultFloor } from "./idleConfig";
import type { IdleState } from "./idleState";

export type ChapterId = "shell" | "gate" | "drake" | "remember" | "rises" | "offers" | "memory" | "heralds" | "voidnest" | "nightmare" | "choice" | "epilogue";

type Reach = Pick<IdleState, "phase" | "tier" | "depth" | "stats">;

export const everAncient = (s: Reach) => s.tier >= MAX_TIER || s.depth > 0;

// List order = story order; `when` is "this has happened at some point".
export const CHAPTERS: Array<{ id: ChapterId; title: string; floor: VaultFloor; goal: string; when: (s: Reach) => boolean }> = [
  { id: "shell", title: "The Cracked Shell", floor: "light", goal: "Hatch your egg", when: (s) => s.phase === "fight" },
  { id: "gate", title: "The Warden's Gate", floor: "light", goal: "Beat a Zone Guardian", when: (s) => (s.stats.guardiansBeaten?.length ?? 0) > 0 },
  { id: "drake", title: "The Drake Wakes", floor: "water", goal: "Evolve into a Drake", when: (s) => s.tier >= 1 || s.depth > 0 },
  { id: "remember", title: "Things That Remember", floor: "earth", goal: "Become a Young Dragon", when: (s) => s.tier >= 2 || s.depth > 0 },
  { id: "rises", title: "The Dragon Rises", floor: "fire", goal: "Become a Dragon", when: (s) => s.tier >= 3 || s.depth > 0 },
  { id: "offers", title: "Two Offers", floor: "dark", goal: "Become Ancient", when: everAncient },
  { id: "memory", title: "The Memory Cycle", floor: "light", goal: "Rebirth for the first time", when: (s) => s.depth > 0 || s.stats.rebirths > 0 },
  { id: "heralds", title: "The Herald's Net", floor: "water", goal: "Reach depth 2", when: (s) => s.depth >= 2 },
  { id: "voidnest", title: "The Void Nest", floor: "dark", goal: "Reach depth 3", when: (s) => s.depth >= 3 },
  { id: "nightmare", title: "The Nightmare Wyrm", floor: "dark", goal: "Reach depth 5", when: (s) => s.depth >= 5 },
  { id: "choice", title: "The Wyrm's Choice", floor: "dark", goal: "Reach depth 8", when: (s) => s.depth >= 8 },
  { id: "epilogue", title: "The Shell She Made", floor: "light", goal: "Reach depth 12", when: (s) => s.depth >= 12 }
];


/** Has the story reached this chapter (whether or not its scene has played)? */
export function chapterReached(state: Reach, id: ChapterId) {
  return CHAPTERS.find((c) => c.id === id)?.when(state) ?? false;
}
