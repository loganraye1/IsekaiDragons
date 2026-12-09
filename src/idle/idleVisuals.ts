// Which existing art the idle fight shows. No game math here: this only maps
// tiers and Vault floors onto the art already in the repo.

import type { ImageSourcePropType } from "react-native";
import { enemyImages, sceneImages, type EnemyImageKey } from "../constants/assets";
import { getBreathArt } from "../constants/breathArt";
import type { DragonElement, DragonStage } from "../constants/dragonArt";
import { encounters } from "../content";
import { IDLE_CONFIG, type IdleElement, type VaultFloor } from "./idleConfig";
import { formLook, shownPath } from "./idleForms";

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

// The enemy that closes each stage (10th kill) on a floor.
const FLOOR_STAGE_END_ENEMY: Record<VaultFloor, EnemyImageKey> = {
  light: "aurora-warden",
  water: "coral-golem",
  earth: "granite-brute",
  fire: "magma-colossus",
  dark: "shadow-demon-lord"
};

export type IdleEnemyLook = { key: string; name: string; image: ImageSourcePropType; stageEnd: boolean; cute: boolean };

const hasImage = (id: string): id is EnemyImageKey => id in enemyImages;

function look(key: EnemyImageKey, stageEnd: boolean): IdleEnemyLook {
  const name = encounters.find((e) => e.id === key)?.name ?? key;
  return { key, name, image: enemyImages[key], stageEnd, cute: false };
}

// Regular enemy pool per floor, from the existing encounter definitions.
const FLOOR_POOL: Record<VaultFloor, EnemyImageKey[]> = (() => {
  const pools = {} as Record<VaultFloor, EnemyImageKey[]>;
  for (const floor of IDLE_CONFIG.floors) {
    const ids = encounters
      .filter((e) => e.element === floor && hasImage(e.id) && e.id !== FLOOR_STAGE_END_ENEMY[floor])
      .map((e) => e.id as EnemyImageKey);
    pools[floor] = ids.length > 0 ? ids : [FLOOR_STAGE_END_ENEMY[floor]];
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
  if (cuteFloor(tier)) {
    const cute = CUTE_ENEMIES[floor];
    const pick = stageEnd ? cute.boss : cute.critters[(stage * 7 + killsInStage) % cute.critters.length];
    return { ...pick, stageEnd, cute: true };
  }
  if (stageEnd) {
    return look(FLOOR_STAGE_END_ENEMY[floor], true);
  }
  const pool = FLOOR_POOL[floor];
  return look(pool[(stage * 7 + killsInStage) % pool.length], false);
}
