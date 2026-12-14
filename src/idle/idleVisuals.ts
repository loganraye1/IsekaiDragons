// Which existing art the idle fight shows. No game math here: this only maps
// tiers and Vault floors onto the art already in the repo.

import type { ImageSourcePropType } from "react-native";
import { enemyImages, sceneImages, type EnemyImageKey } from "../constants/assets";
import { getBreathArt } from "../constants/breathArt";
import { laneDragonArt, laneEnemyArt } from "../constants/laneArt";
import { dragonSheets, type SpriteSheetSpec } from "../constants/spriteSheets";
import type { DragonElement, DragonStage } from "../constants/dragonArt";
import { IDLE_CONFIG, type IdleElement, type VaultFloor } from "./idleConfig";
import { formLook, shownPath } from "./idleForms";
import { zoneOf } from "./idleZones";
import { CUTE_NAMES, FLOOR_GUARDIANS, cuteCritters, cuteFloor, cuteKey, floorRosterKeys, monsterName, rosterEnemyFor, type RosterEnemy } from "./idleRoster";

// Element comes from the egg the player picked; class and path from the evolution form (idleForms).
/** Art class, path and aura color of the dragon's current evolution form. */
export function dragonLook(s: { element: IdleElement | null; tier: number; evolvePath?: number[] }) {
  return formLook(s.element, shownPath(s));
}

/**
 * The dragon seen from behind for the lane, if that art exists, most specific
 * first: "<element>-<stage>-<physical|elemental>-<form>" (the Young forms),
 * "<element>-<stage>-<guardian|raider|mystic>", then the stage's shared one.
 */
export function dragonBackArt(element: IdleElement | null, tier: number, form?: string, path?: string): ImageSourcePropType | undefined {
  const key = dragonBackKey(element, tier, form, path);
  return key ? laneDragonArt[key] : undefined;
}

/** Which laneDragonArt key dragonBackArt shows (the most specific that exists). */
export function dragonBackKey(element: IdleElement | null, tier: number, form?: string, path?: string): string | undefined {
  const key = `${dragonElement(element)}-${tierArt(tier).stage}`;
  const keys = [form && path ? `${key}-${path}-${form}` : "", form ? `${key}-${form}` : "", key];
  return keys.find((k) => k && laneDragonArt[k]);
}

/**
 * The dragon-from-behind sprite sheet (its walk in place), if one has been made
 * for the very picture dragonBackArt shows (src/constants/spriteSheets.ts): a
 * form with its own picture but no sheet yet keeps its still picture rather
 * than borrowing the stage's shared animation.
 */
export function dragonSheet(element: IdleElement | null, tier: number, form?: string, path?: string): SpriteSheetSpec | undefined {
  const key = dragonBackKey(element, tier, form, path);
  return key ? dragonSheets[key] : undefined;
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
export function zoneBackground(floor: VaultFloor, stage: number, tier: number): { image: ImageSourcePropType; shade: number } {
  const list = ZONE_BACKGROUNDS[floor];
  const zone = zoneOf(stage, tier);
  return { image: sceneImages[list[zone % list.length]], shade: Math.min(0.35, Math.floor(zone / list.length) * 0.12) };
}

// Who stands where is decided in idleRoster (pure); this adds the art.
export type IdleEnemyLook = RosterEnemy & { image: ImageSourcePropType };

type CuteEnemy = { key: string; name: string; image: ImageSourcePropType };
// Floor 1 critters: the art is in assets/enemies/cute/; the slime stand-ins
// come from scripts/gen-cute-placeholders.js.
const CUTE_ART: Record<VaultFloor, { critter: ImageSourcePropType; boss: ImageSourcePropType }> = {
  light: { critter: require("../../assets/enemies/cute/light-critter.webp"), boss: require("../../assets/enemies/cute/light-boss.webp") },
  water: { critter: require("../../assets/enemies/cute/water-critter.webp"), boss: require("../../assets/enemies/cute/water-boss.webp") },
  earth: { critter: require("../../assets/enemies/cute/earth-critter.webp"), boss: require("../../assets/enemies/cute/earth-boss.webp") },
  fire: { critter: require("../../assets/enemies/cute/fire-critter.webp"), boss: require("../../assets/enemies/cute/fire-boss.webp") },
  dark: { critter: require("../../assets/enemies/cute/dark-critter.webp"), boss: require("../../assets/enemies/cute/dark-boss.webp") }
};
export const CUTE_ENEMIES: Record<VaultFloor, { critters: CuteEnemy[]; boss: CuteEnemy }> = Object.fromEntries(
  IDLE_CONFIG.floors.map((f: VaultFloor) => [
    f,
    {
      critters: cuteCritters(f).map((c) => ({ ...c, image: enemyImage(c.key) })),
      boss: { key: cuteKey(f, true), name: CUTE_NAMES[f].boss, image: CUTE_ART[f].boss }
    }
  ])
) as Record<VaultFloor, { critters: CuteEnemy[]; boss: CuteEnemy }>;

/** The art for a roster enemy. */
export function enemyImage(key: string): ImageSourcePropType {
  const lane = laneEnemyArt[key];
  if (lane) return lane;
  if (key.startsWith("cute-")) {
    const [, floor, role] = key.split("-");
    const art = CUTE_ART[floor as VaultFloor];
    if (art) return role === "boss" ? art.boss : art.critter;
  }
  return enemyImages[key as EnemyImageKey] ?? enemyImages["bouncy-slime"];
}

export function withArt(e: RosterEnemy): IdleEnemyLook {
  return { ...e, image: enemyImage(e.key) };
}

/** Every enemy of a floor, for the codex: Floor 1's critters and boss, or the monsters and stage-end boss. */
export function floorRoster(floor: VaultFloor, cute: boolean): IdleEnemyLook[] {
  return floorRosterKeys(floor, cute).map(withArt);
}

export { cuteFloor };

/** The enemy for a given stage/kill slot. Deterministic, so it survives re-renders and reloads. */
export function enemyFor(floor: VaultFloor, stage: number, killsInStage: number, tier = 1, isStageEnd?: boolean, depth = 0): IdleEnemyLook {
  return withArt(rosterEnemyFor(floor, stage, killsInStage, tier, isStageEnd, depth));
}

/** Every regular enemy, stage-end boss and guardian of a floor's non-cute zones (for the codex). */
export function floorGuardians(floor: VaultFloor): IdleEnemyLook[] {
  return FLOOR_GUARDIANS[floor].map((k) => withArt({ key: k, name: monsterName(k), stageEnd: true, cute: false }));
}
