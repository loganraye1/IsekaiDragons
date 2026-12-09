// Zones: each Vault floor is split into named zones of IDLE_CONFIG.zones.every
// stages. The last stage of a zone is its Zone Guardian (one huge enemy);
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

/** Zone index (from 0) of a stage. */
export function zoneOf(stage: number) {
  return Math.floor((Math.max(1, stage) - 1) / IDLE_CONFIG.zones.every);
}

/** Is this stage a zone's last (its Zone Guardian)? */
export function isGuardianStage(stage: number) {
  return stage > 0 && stage % IDLE_CONFIG.zones.every === 0;
}

export function zoneName(floor: VaultFloor, zone: number) {
  const names = ZONE_NAMES[floor];
  const cycle = Math.floor(zone / names.length);
  const base = names[zone % names.length];
  if (cycle < CYCLE_PREFIX.length) return `${CYCLE_PREFIX[cycle]}${base}`;
  return `${CYCLE_PREFIX[CYCLE_PREFIX.length - 1]}${base} ${cycle - CYCLE_PREFIX.length + 2}`;
}

/** First stage and guardian stage of a zone. */
export function zoneStages(zone: number) {
  const every = IDLE_CONFIG.zones.every;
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
