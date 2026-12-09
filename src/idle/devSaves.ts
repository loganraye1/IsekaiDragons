// Dev-only test saves, loaded from the Settings tab in development builds.
// Each one looks like a first life played through: four Evolves' worth of
// soulfire and relics, upgrades bought to fit the stage. Keeps the player's egg.

import { MAX_TIER } from "./idleConfig";
import { createIdleState, type IdleState } from "./idleState";

export type DevSaveId = "ancientReady" | "ancientNear";

export const DEV_SAVES: Array<{ id: DevSaveId; label: string; note: string }> = [
  { id: "ancientReady", label: "Ancient, Rebirth ready", note: "Stage 40: Rebirth is available now." },
  { id: "ancientNear", label: "Ancient, stage 36", note: "A few stages short: watch Rebirth unlock." }
];

export function buildDevSave(id: DevSaveId, current: IdleState): IdleState {
  const now = Date.now();
  return {
    ...createIdleState(now),
    phase: "fight",
    element: current.element ?? "fire",
    essenceEarned: Math.max(current.essenceEarned, 600),
    eggBoosts: current.eggBoosts,
    tier: MAX_TIER,
    soulfire: 4,
    stage: id === "ancientReady" ? 40 : 36,
    upgrades: { claws: 24, quickening: 30, plunder: 24 },
    gold: 3_200_000,
    goldEarnedThisRun: 80_000_000,
    relics: { wardensCoin: 2, sunstoneFang: 1, graniteHeart: 1, coralLedger: 1 },
    equippedRelics: ["wardensCoin", "sunstoneFang", "graniteHeart"],
    relicOffer: null,
    depth: 0,
    starscale: 0,
    lastSeenAt: now,
    // Keep the real record; a test save shouldn't rewrite history.
    stats: current.stats
  };
}
