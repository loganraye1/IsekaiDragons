// Which existing art the idle fight shows. No game math here: this only maps
// tiers and Vault floors onto the art already in the repo.

import type { ImageSourcePropType } from "react-native";
import { enemyImages, sceneImages, type EnemyImageKey } from "../constants/assets";
import { getBreathArt } from "../constants/breathArt";
import type { DragonElement, DragonStage } from "../constants/dragonArt";
import { encounters } from "../content";
import { IDLE_CONFIG, type IdleElement, type VaultFloor } from "./idleConfig";
import { formLook, shownPath } from "./idleForms";
import { isGuardianStage, zoneOf } from "./idleZones";

// Element comes from the egg the player picked; class and path from the evolution form (idleForms).
/** Art class, path and aura color of the dragon's current evolution form. */
export function dragonLook(s: { element: IdleElement | null; tier: number; evolvePath?: number[] }) {
  return formLook(s.element, shownPath(s));
}

export function dragonElement(element: IdleElement | null): DragonElement {
  return element ?? "fire";
}

// Tier index -> art stage + on-screen scale. Dragon/Ancient reuse Young art, drawn bigger,
// until higher-tier art exists.
export const TIER_ART: Array<{ stage: DragonStage; scale: number; breathes: boolean }> = [
  { stage: "hatchling", scale: 0.85, breathes: true },
  { stage: "drake", scale: 0.95, breathes: true },
  { stage: "young", scale: 1, breathes: true },
  { stage: "young", scale: 1.1, breathes: true },
  { stage: "young", scale: 1.2, breathes: true }
];

export function tierArt(tier: number) {
  return TIER_ART[Math.min(Math.max(0, tier), TIER_ART.length - 1)];
}

/** Breath art for this element (fire is the painted original; the rest are color-graded from it). */
export function dragonBreathArt(element: IdleElement | null): ImageSourcePropType | undefined {
  return getBreathArt(dragonElement(element));
}

// Floor background, from the existing chapter art.
const FLOOR_BACKGROUND: Record<VaultFloor, keyof typeof sceneImages> = {
  light: "lightMeadow",
  water: "chapter3Water",
  earth: "chapter5Earth",
  fire: "chapter7Fire",
  dark: "chapter9Dark"
};

export function floorBackground(floor: VaultFloor): ImageSourcePropType {
  return sceneImages[FLOOR_BACKGROUND[floor]];
}

// Each zone of a floor gets the next of these (they come round again, darker).
const ZONE_BACKGROUNDS: Record<VaultFloor, Array<keyof typeof sceneImages>> = {
  light: ["lightMeadow", "chapter2Light", "forest", "shrine"],
  water: ["chapter3Water", "chapter4Water", "cave", "shrine"],
  earth: ["chapter5Earth", "chapter6Earth", "ruins", "camp"],
  fire: ["chapter7Fire", "chapter8Fire", "camp", "boss"],
  dark: ["chapter9Dark", "chapter10Dark", "ruins", "boss"]
};

/** Background of the zone a stage is in, and how much darker to draw it (deeper rounds). */
export function zoneBackground(floor: VaultFloor, stage: number): { image: ImageSourcePropType; shade: number } {
  const list = ZONE_BACKGROUNDS[floor];
  const zone = zoneOf(stage);
  return { image: sceneImages[list[zone % list.length]], shade: Math.min(0.35, Math.floor(zone / list.length) * 0.12) };
}

// Zone Guardians: one huge enemy closes each zone. Taken in turn per floor.
const FLOOR_GUARDIANS: Record<VaultFloor, EnemyImageKey[]> = {
  light: ["willow-wisp", "sunmane-lion", "dawn-sentinel"],
  water: ["sky-manta", "deepmaw-angler", "tidecaller-serpent"],
  earth: ["briar-boar", "ruin-knight", "granite-brute"],
  fire: ["rift-chimera", "ashwing-phoenix", "magma-colossus"],
  dark: ["ruin-knight", "rift-chimera", "shadow-demon-lord"]
};

// Display names for art that has no encounter entry.
const EXTRA_NAMES: Partial<Record<EnemyImageKey, string>> = {
  "bouncy-slime": "Bouncy Slime",
  "briar-boar": "Briar Boar",
  "rift-chimera": "Rift Chimera",
  "ruin-knight": "Ruin Knight",
  "sky-manta": "Sky Manta",
  "willow-wisp": "Willow Wisp"
};

// The new art joins the regular mixes too (each zone shows a different slice).
const EXTRA_POOL: Record<VaultFloor, EnemyImageKey[]> = {
  light: ["willow-wisp", "bouncy-slime"],
  water: ["sky-manta", "bouncy-slime"],
  earth: ["briar-boar"],
  fire: ["rift-chimera"],
  dark: ["ruin-knight"]
};

// The enemy that closes each stage (10th kill) on a floor.
const FLOOR_STAGE_END_ENEMY: Record<VaultFloor, EnemyImageKey> = {
  light: "aurora-warden",
  water: "coral-golem",
  earth: "granite-brute",
  fire: "magma-colossus",
  dark: "shadow-demon-lord"
};

export type IdleEnemyLook = { key: string; name: string; image: ImageSourcePropType; stageEnd: boolean; cute: boolean; guardian?: boolean };

const hasImage = (id: string): id is EnemyImageKey => id in enemyImages;

function look(key: EnemyImageKey, stageEnd: boolean): IdleEnemyLook {
  const name = encounters.find((e) => e.id === key)?.name ?? EXTRA_NAMES[key] ?? key;
  return { key, name, image: enemyImages[key], stageEnd, cute: false };
}

// Regular enemy pool per floor, from the existing encounter definitions.
const FLOOR_POOL: Record<VaultFloor, EnemyImageKey[]> = (() => {
  const pools = {} as Record<VaultFloor, EnemyImageKey[]>;
  for (const floor of IDLE_CONFIG.floors) {
    const ids = encounters
      .filter((e) => e.element === floor && hasImage(e.id) && e.id !== FLOOR_STAGE_END_ENEMY[floor])
      .map((e) => e.id as EnemyImageKey);
    pools[floor] = [...(ids.length > 0 ? ids : [FLOOR_STAGE_END_ENEMY[floor]]), ...EXTRA_POOL[floor].filter((k) => !ids.includes(k))];
  }
  return pools;
})();

// Floor 1 of every life (the Hatchling run) is the shallow end of the Vault:
// small, cute critters instead of the fierce painted monsters. Each element
// has critters and a stage-end boss. The art is in assets/enemies/cute/; the
// slime stand-ins come from scripts/gen-cute-placeholders.js.
type CuteEnemy = { key: string; name: string; image: ImageSourcePropType };
export const CUTE_ENEMIES: Record<VaultFloor, { critters: CuteEnemy[]; boss: CuteEnemy }> = {
  light: {
    critters: [{ key: "cute-light-critter", name: "Glow Slime", image: require("../../assets/enemies/cute/light-critter.png") }],
    boss: { key: "cute-light-boss", name: "Big Glow Slime", image: require("../../assets/enemies/cute/light-boss.png") }
  },
  water: {
    critters: [{ key: "cute-water-critter", name: "Drip Slime", image: require("../../assets/enemies/cute/water-critter.png") }],
    boss: { key: "cute-water-boss", name: "Big Drip Slime", image: require("../../assets/enemies/cute/water-boss.png") }
  },
  earth: {
    critters: [{ key: "cute-earth-critter", name: "Moss Slime", image: require("../../assets/enemies/cute/earth-critter.png") }],
    boss: { key: "cute-earth-boss", name: "Big Moss Slime", image: require("../../assets/enemies/cute/earth-boss.png") }
  },
  fire: {
    critters: [{ key: "cute-fire-critter", name: "Ember Slime", image: require("../../assets/enemies/cute/fire-critter.png") }],
    boss: { key: "cute-fire-boss", name: "Big Ember Slime", image: require("../../assets/enemies/cute/fire-boss.png") }
  },
  dark: {
    critters: [{ key: "cute-dark-critter", name: "Gloom Slime", image: require("../../assets/enemies/cute/dark-critter.png") }],
    boss: { key: "cute-dark-boss", name: "Big Gloom Slime", image: require("../../assets/enemies/cute/dark-boss.png") }
  }
};

/** Every enemy of a floor, for the codex: Floor 1's critters and boss, or the monsters and stage-end boss. */
export function floorRoster(floor: VaultFloor, cute: boolean): IdleEnemyLook[] {
  if (cute) {
    const r = CUTE_ENEMIES[floor];
    return [...r.critters.map((e) => ({ ...e, stageEnd: false, cute: true })), { ...r.boss, stageEnd: true, cute: true }];
  }
  return [...FLOOR_POOL[floor].map((k) => look(k, false)), look(FLOOR_STAGE_END_ENEMY[floor], true)];
}

/** True on the floors that use the cute critters (Floor 1, the Hatchling run, of every life). */
export function cuteFloor(tier: number) {
  return tier === 0;
}

/** The enemy for a given stage/kill slot. Deterministic, so it survives re-renders and reloads. */
export function enemyFor(floor: VaultFloor, stage: number, killsInStage: number, tier = 1, isStageEnd?: boolean): IdleEnemyLook {
  // Stages can be longer than killsPerStage (Swarm elites): callers that know pass isStageEnd.
  const stageEnd = isStageEnd ?? killsInStage === IDLE_CONFIG.enemy.killsPerStage - 1;
  const zone = zoneOf(stage);
  const guardian = stageEnd && isGuardianStage(stage);
  if (cuteFloor(tier)) {
    const cute = CUTE_ENEMIES[floor];
    const pick = stageEnd ? cute.boss : cute.critters[(stage * 7 + killsInStage) % cute.critters.length];
    return { ...pick, name: guardian ? `Guardian ${pick.name}` : pick.name, stageEnd, cute: true, guardian };
  }
  if (guardian) {
    const list = FLOOR_GUARDIANS[floor];
    const g = look(list[zone % list.length], true);
    return { ...g, name: `Guardian ${g.name}`, guardian: true };
  }
  if (stageEnd) {
    return look(FLOOR_STAGE_END_ENEMY[floor], true);
  }
  // Each zone fights a slice of the floor's pool: three kinds, shifted by zone.
  const pool = FLOOR_POOL[floor];
  const kinds = Math.min(3, pool.length);
  const k = (stage * 7 + killsInStage) % kinds;
  return look(pool[(zone + k) % pool.length], false);
}

/** Every regular enemy, stage-end boss and guardian of a floor's non-cute zones (for the codex). */
export function floorGuardians(floor: VaultFloor): IdleEnemyLook[] {
  return FLOOR_GUARDIANS[floor].map((k) => look(k, true));
}
