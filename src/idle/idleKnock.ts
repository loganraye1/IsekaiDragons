// Why the dragon was knocked back, and the cheapest upgrade that would win it
// the stage back. Pure: reads the state (lastKnock: where it fell) and asks the
// fight's own rules (survivesStage, the same check that ends farming), so the
// advice is exactly what makes it push on by itself.

import { IDLE_CONFIG, type EliteTrait, type UpgradeId } from "./idleConfig";
import { bulkCost, costDiscount, currentFloor, stageKills, stageWaves, survivesStage, upgradeScale, waveAt, type IdleState } from "./idleState";
import { rosterEnemyFor } from "./idleRoster";

export type KnockCause = "guardian" | "giant" | "boss" | "elite" | "crowd";

export type KnockFix = { id: UpgradeId; levels: number; gold: number };

export type KnockReason = {
  stage: number;
  cause: KnockCause;
  trait: EliteTrait | null;
  enemy: string; // who it was fighting (the boss's or guardian's name; the front enemy's kind for a crowd)
  killed: number; // of the wave it fell to, how many it had beaten
  size: number;
  ready: boolean; // strong enough to win it now: it pushes on at the next stage clear
  fix: KnockFix | null; // the cheapest upgrade that wins it (null: ready, or no single upgrade gets there soon)
};

// Upgrades worth suggesting: the damage ones and HP. (Plunder never wins a fight.)
const CANDIDATES: UpgradeId[] = ["claws", "ferocity", "tail", "breath", "scales"];
// Further than this many levels away isn't "a fix": the card says to grow stronger instead.
const MAX_LEVELS = 200;

/** Fewest extra levels of `id` that win `stage` (null: none within MAX_LEVELS). */
function levelsToWin(state: IdleState, id: UpgradeId, stage: number): number | null {
  // Tail Swipe and Breath only help once learned: learning them is a different decision.
  if ((id === "tail" || id === "breath") && state.upgrades[id] <= 0) return null;
  const wins = (n: number) => survivesStage({ ...state, upgrades: { ...state.upgrades, [id]: state.upgrades[id] + n } }, stage);
  if (!wins(MAX_LEVELS)) return null;
  // More levels never hurt, so the first winning count is found by halving.
  let lo = 0;
  let hi = MAX_LEVELS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (wins(mid)) hi = mid;
    else lo = mid;
  }
  return wins(lo) ? lo : hi;
}

/** The cheapest single upgrade (in gold) that wins `stage` back, from where the dragon is now. */
export function knockFix(state: IdleState, stage: number): KnockFix | null {
  if (survivesStage(state, stage)) return null;
  const discount = costDiscount(state);
  let best: KnockFix | null = null;
  for (const id of CANDIDATES) {
    const levels = levelsToWin(state, id, stage);
    if (levels === null || levels <= 0) continue;
    const gold = bulkCost(id, state.upgrades[id], levels, discount, upgradeScale(state, id));
    if (!best || gold < best.gold) best = { id, levels, gold };
  }
  return best;
}

/** Why the last knock-back happened (null: it hasn't been knocked back this life, or it's past that stage now). */
export function knockReason(state: IdleState): KnockReason | null {
  const k = state.lastKnock;
  if (!k || state.stage >= k.stage) return null;
  const wave = waveAt(k.stage, state.depth, k.kills, state.tier);
  const waves = stageWaves(k.stage, state.depth, state.tier);
  const last = stageKills(k.stage, state.depth, state.tier) - 1;
  const bossWave = wave.index === waves.length - 1;
  const killed = Math.max(0, Math.min(wave.size, k.kills - wave.start));
  const front = rosterEnemyFor(currentFloor(state.tier, state.depth), k.stage, Math.min(last, wave.start + killed), state.tier, wave.start + killed >= last, state.depth);
  const cause: KnockCause = wave.guardian ? "guardian" : wave.trait === "giant" ? "giant" : wave.trait ? "elite" : bossWave && wave.size === 1 ? "boss" : "crowd";
  const ready = survivesStage(state, k.stage);
  return { stage: k.stage, cause, trait: wave.trait, enemy: front.name, killed, size: wave.size, ready, fix: ready ? null : knockFix(state, k.stage) };
}

/** One line on what beat the dragon. */
export function knockHeadline(r: KnockReason): string {
  switch (r.cause) {
    case "guardian":
      return `${r.enemy}, the Zone Guardian at stage ${r.stage}, outlasted you.`;
    case "giant":
      return `A Giant at stage ${r.stage}: one huge enemy with a whole wave's HP and bite.`;
    case "boss":
      return `${r.enemy}, the stage ${r.stage} boss, wore you down.`;
    case "elite":
      return `The ${ELITE_NAME[r.trait ?? "swarm"]} elite wave at stage ${r.stage}: ${r.killed} of ${r.size} down.`;
    case "crowd":
      return `The crowd at stage ${r.stage} outlasted you: ${r.killed} of ${r.size} down.`;
  }
}

/** What made that fight hard, when there's something specific to know. */
export function knockDetail(r: KnockReason): string | null {
  if (r.cause === "elite") return ELITE_TIP[r.trait ?? "swarm"];
  if (r.cause === "crowd") return "Everyone still standing bites: clear them faster, or have the HP to outlast them.";
  return null;
}

/** What the fix does, in words ("more damage", "more HP"). */
export function fixKind(id: UpgradeId): "damage" | "HP" {
  return id === "scales" ? "HP" : "damage";
}

const ELITE_NAME: Record<EliteTrait, string> = { swarm: "Swarm", armored: "Armored", swift: "Swift", shielded: "Shielded", giant: "Giant" };
const ELITE_TIP: Record<EliteTrait, string> = {
  swarm: `A Swarm: ${IDLE_CONFIG.elites.swarmSize} enemies at once. Tail Swipe and Breath hit several.`,
  armored: "Armored: Claws do half damage. Tail Swipe and Breath do full.",
  swift: "Swift: they bite twice as hard. More HP buys time.",
  shielded: "Shielded: Claws and spirits do nothing until a Breath or Tail Swipe breaks the shield.",
  giant: "A Giant has the whole wave's HP and bite."
};
