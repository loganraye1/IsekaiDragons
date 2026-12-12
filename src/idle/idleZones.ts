// Zones: each run is split into named zones of zoneLength(tier) stages, one per
// landmark on the floor's horizon. The last stage of a zone is its Zone Guardian (one huge enemy);
// beating a floor's guardian for the first time pays Ore and Shards. Names
// only here (no art, so the rules and tests can use it); backgrounds and
// guardian looks are in idleVisuals.

import { IDLE_CONFIG, type VaultFloor } from "./idleConfig";

const ZONE_NAMES: Record<VaultFloor, string[]> = {
  light: ["Sunlit Meadow", "Dawn Ruins", "Glimmer Wood", "Radiant Shrine", "Prism Falls", "Halo Spire"],
  water: ["Tide Pools", "Coral Reach", "Sunken Halls", "Kelp Labyrinth", "Pearl Grotto", "Abyssal Trench"],
  earth: ["Mossy Hollow", "Granite Pass", "Crystal Caves", "Root Warrens", "Quarry of Giants", "Heartstone Deep"],
  fire: ["Ember Fields", "Cinder Wastes", "Magma Rivers", "Ashen Forge", "Phoenix Roost", "Caldera Throne"],
  dark: ["Gloom Marsh", "Shade Woods", "Wraith Halls", "Void Rift", "Umbral Keep", "Night's End"]
};
// After a floor's names run out they come round again, deeper.
const CYCLE_PREFIX = ["", "Deep ", "Ancient ", "Primeval "];

/** Stages in each zone for a form (tier): the walk to one landmark. */
export function zoneLength(tier = 0) {
  const list = IDLE_CONFIG.zones.stagesByTier;
  return list[Math.min(Math.max(0, tier), list.length - 1)];
}

/** The stage whose guardian is the floor's last landmark: beating it unlocks Evolve (Rebirth for the Ancient). */
export function landmarkGoal(tier = 0) {
  return IDLE_CONFIG.zones.landmarks * zoneLength(tier);
}

/** Zone index (from 0) of a stage. */
export function zoneOf(stage: number, tier = 0) {
  return Math.floor((Math.max(1, stage) - 1) / zoneLength(tier));
}

/** Is this stage a zone's last (its Zone Guardian)? */
export function isGuardianStage(stage: number, tier = 0) {
  return stage > 0 && stage % zoneLength(tier) === 0;
}

export function zoneName(floor: VaultFloor, zone: number) {
  const names = ZONE_NAMES[floor];
  const cycle = Math.floor(zone / names.length);
  const base = names[zone % names.length];
  if (cycle < CYCLE_PREFIX.length) return `${CYCLE_PREFIX[cycle]}${base}`;
  return `${CYCLE_PREFIX[CYCLE_PREFIX.length - 1]}${base} ${cycle - CYCLE_PREFIX.length + 2}`;
}

/** First stage and guardian stage of a zone. */
export function zoneStages(zone: number, tier = 0) {
  const every = zoneLength(tier);
  return { first: zone * every + 1, guardian: (zone + 1) * every };
}

/** Codex / first-clear key of a floor's zone. */
export function zoneKey(floor: VaultFloor, zone: number) {
  return `${floor}:${zone}`;
}

/** Ore and Shards for beating a zone's guardian the first time. */
export function guardianReward(zone: number) {
  const r = IDLE_CONFIG.zones.reward;
  return { ore: r.ore + r.orePerZone * zone, shards: r.shards + r.shardsPerZone * zone };
}
