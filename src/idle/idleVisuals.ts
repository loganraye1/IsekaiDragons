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

export type IdleEnemyLook = { key: EnemyImageKey; name: string; image: ImageSourcePropType; stageEnd: boolean };

const hasImage = (id: string): id is EnemyImageKey => id in enemyImages;

function look(key: EnemyImageKey, stageEnd: boolean): IdleEnemyLook {
  const name = encounters.find((e) => e.id === key)?.name ?? key;
  return { key, name, image: enemyImages[key], stageEnd };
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

/** The enemy for a given stage/kill slot. Deterministic, so it survives re-renders and reloads. */
export function enemyFor(floor: VaultFloor, stage: number, killsInStage: number): IdleEnemyLook {
  if (killsInStage === IDLE_CONFIG.enemy.killsPerStage - 1) {
    return look(FLOOR_STAGE_END_ENEMY[floor], true);
  }
  const pool = FLOOR_POOL[floor];
  return look(pool[(stage * 7 + killsInStage) % pool.length], false);
}
