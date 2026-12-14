import type { ImageSourcePropType } from "react-native";
import type { AdventureNode, DragonElement, DragonStage } from "../types";

export type ArtValidationBackgroundKey = "mysticMeadow" | "emberWoods" | "tideCavern" | "stonebackHills";
export type EnemyImageKey =
  | "gleam-moth" | "dawn-sentinel" | "sunmane-lion" | "aurora-warden"
  | "tidecaller-serpent" | "deepmaw-angler" | "coral-golem"
  | "crag-tortoise" | "quartz-stag" | "granite-brute"
  | "cinder-hound" | "ashwing-phoenix" | "magma-colossus"
  | "void-wretch" | "gloom-hound" | "wraith-knight" | "shadow-demon-lord"
  | "shade-wisp" | "creeping-shade" | "hollow-shade"
  | "bouncy-slime" | "briar-boar" | "rift-chimera" | "ruin-knight" | "sky-manta" | "willow-wisp";

export const eggImages: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/dragons/fire/egg.webp"),
  water: require("../../assets/dragons/water/egg.webp"),
  earth: require("../../assets/dragons/earth/egg.webp"),
  light: require("../../assets/dragons/light/egg.webp"),
  dark: require("../../assets/dragons/dark/egg.webp")
};

export const eggHatchAnimations: Partial<Record<DragonElement, { source: ImageSourcePropType; durationMs: number }>> = {
  fire: { source: require("../../assets/dragons/fire/egg-hatch.webp"), durationMs: 5300 },
  water: { source: require("../../assets/dragons/water/egg-hatch.webp"), durationMs: 5300 },
  earth: { source: require("../../assets/dragons/earth/egg-hatch.webp"), durationMs: 5300 },
  light: { source: require("../../assets/dragons/light/egg-hatch.webp"), durationMs: 5300 },
  dark: { source: require("../../assets/dragons/dark/egg-hatch.webp"), durationMs: 5300 },
};

export const eggCrackStageImages: Record<DragonElement, ImageSourcePropType[]> = {
  fire: [
    eggImages.fire,
    require("../../assets/eggs/optimized/fire-dragon-egg-crack-1.webp"),
    require("../../assets/eggs/optimized/fire-dragon-egg-crack-2.webp"),
    require("../../assets/eggs/optimized/fire-dragon-egg-crack-3.webp")
  ],
  water: [
    eggImages.water,
    require("../../assets/eggs/optimized/water-dragon-egg-crack-1.webp"),
    require("../../assets/eggs/optimized/water-dragon-egg-crack-2.webp"),
    require("../../assets/eggs/optimized/water-dragon-egg-crack-3.webp")
  ],
  earth: [
    eggImages.earth,
    require("../../assets/eggs/optimized/earth-dragon-egg-crack-1.webp"),
    require("../../assets/eggs/optimized/earth-dragon-egg-crack-2.webp"),
    require("../../assets/eggs/optimized/earth-dragon-egg-crack-3.webp")
  ],
  light: [
    eggImages.light,
    require("../../assets/eggs/optimized/light-dragon-egg-crack-1.webp"),
    require("../../assets/eggs/optimized/light-dragon-egg-crack-2.webp"),
    require("../../assets/eggs/optimized/light-dragon-egg-crack-3.webp")
  ],
  dark: [
    eggImages.dark,
    eggImages.dark,
    eggImages.dark,
    eggImages.dark
  ]
};

export const sceneImages: Record<AdventureNode["scene"], ImageSourcePropType> = {
  forest: require("../../assets/optimized/battle/forest-path-fast.webp"),
  ruins: require("../../assets/optimized/battle/ruins-cavern-fast.webp"),
  cave: require("../../assets/optimized/battle/ruins-cavern-fast.webp"),
  shrine: require("../../assets/optimized/battle/ancient-shrine-fast.webp"),
  camp: require("../../assets/optimized/battle/dragon-camp-fast.webp"),
  boss: require("../../assets/optimized/battle/rift-boss-fast.webp"),
  vaultStone:    require("../../assets/adventure/chapter-1-vault-stone.webp"),
  lightMeadow:   require("../../assets/adventure/chapter-1-light-meadow.webp"),
  chapter2Light: require("../../assets/adventure/chapter-2-light.webp"),
  chapter3Water: require("../../assets/adventure/chapter-3-water.webp"),
  chapter4Water: require("../../assets/adventure/chapter-4-water.webp"),
  chapter5Earth: require("../../assets/adventure/chapter-5-earth.webp"),
  chapter6Earth: require("../../assets/adventure/chapter-6-earth.webp"),
  chapter7Fire:  require("../../assets/adventure/chapter-7-fire.webp"),
  chapter8Fire:  require("../../assets/adventure/chapter-8-fire.webp"),
  chapter9Dark:  require("../../assets/adventure/chapter-9-dark.webp"),
  chapter10Dark: require("../../assets/adventure/chapter-10-dark.webp"),
};

export const artValidationBackgrounds: Record<ArtValidationBackgroundKey, { label: string; source: ImageSourcePropType }> = {
  mysticMeadow: { label: "Mystic Meadow", source: sceneImages.forest },
  emberWoods: { label: "Ember Woods", source: sceneImages.camp },
  tideCavern: { label: "Tide Cavern", source: sceneImages.cave },
  stonebackHills: { label: "Stoneback Hills", source: sceneImages.ruins }
};

export const elementDenBackgrounds: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/den/fire-hatchling-den-v1.webp"),
  water: require("../../assets/den/water-hatchling-den-v1.webp"),
  earth: require("../../assets/den/earth-hatchling-den-v1.webp"),
  light: require("../../assets/den/light-hatchling-den-v1.webp"),
  dark: require("../../assets/den/dark-hatchling-den-v1.webp"),
};

export const hatchlingImages: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/dragons/fire-hatchling-canon-source/fire-hatchling-idle-no-mouth-flame-cutout-v2.webp"),
  water: require("../../assets/dragons/water-hatchling-cutout.webp"),
  earth: require("../../assets/dragons/earth-hatchling-cutout.webp"),
  light: require("../../assets/dragons/fire-hatchling-cutout.webp"),
  dark: require("../../assets/dragons/fire-hatchling-cutout.webp")
};

export const approvedFireHatchlingSourceImage = require("../../assets/dragons/fire-hatchling-canon-source/fire-hatchling-idle-no-mouth-flame-cutout-v2.webp");
export const battleFireHatchlingImage = require("../../assets/optimized/battle/fire-hatchling-battle-fast.webp");

export const fireHatchlingLayerImages: Record<"body" | "head" | "wingNear" | "wingFar" | "tail", ImageSourcePropType> = {
  body: require("../../assets/dragons/layers/fire-hatchling/manual/body.webp"),
  head: require("../../assets/dragons/layers/fire-hatchling/manual/head.webp"),
  wingNear: require("../../assets/dragons/layers/fire-hatchling/manual/wing-near.webp"),
  wingFar: require("../../assets/dragons/layers/fire-hatchling/manual/wing-far.webp"),
  tail: require("../../assets/dragons/layers/fire-hatchling/manual/tail.webp")
};

export const drakeImages: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/dragons/fire-drake-cutout.webp"),
  water: require("../../assets/dragons/water-drake-cutout.webp"),
  earth: require("../../assets/dragons/earth-drake-cutout.webp"),
  light: require("../../assets/dragons/fire-drake-cutout.webp"),
  dark: require("../../assets/dragons/fire-drake-cutout.webp")
};

export const dragonStageImages: Record<DragonStage, Record<DragonElement, ImageSourcePropType>> = {
  egg: eggImages,
  hatchling: hatchlingImages,
  drake: drakeImages,
  // Placeholder later paths: replace these with dragon/wyrm cutouts as art lands.
  dragon: hatchlingImages,
  wyrm: hatchlingImages
};

export function getDragonStageImage(stage: DragonStage, element: DragonElement) {
  return dragonStageImages[stage]?.[element] ?? hatchlingImages[element];
}

export const drakeConceptImages: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/dragons/concepts/fire_drake_concept.webp"),
  water: require("../../assets/dragons/concepts/water_drake_concept.webp"),
  earth: require("../../assets/dragons/concepts/earth_drake_concept.webp"),
  light: require("../../assets/dragons/concepts/fire_drake_concept.webp"),
  dark: require("../../assets/dragons/concepts/fire_drake_concept.webp")
};

export const auraEffects: Record<DragonElement, any> = {
  fire: require("../../assets/effects/fire_aura.json"),
  water: require("../../assets/effects/water_aura.json"),
  earth: require("../../assets/effects/earth_aura.json"),
  light: require("../../assets/effects/fire_aura.json"),
  dark: require("../../assets/effects/fire_aura.json")
};

export const evolutionBurstEffect = require("../../assets/effects/evolution_burst.json");

export const enemyImages: Record<EnemyImageKey, ImageSourcePropType> = {
  "gleam-moth":          require("../../assets/enemies/gleam-moth-cutout-fast.webp"),
  "dawn-sentinel":       require("../../assets/enemies/dawn-sentinel-cutout-fast.webp"),
  "aurora-warden":       require("../../assets/enemies/dawn-sentinel-cutout-fast.webp"),
  "sunmane-lion":        require("../../assets/enemies/sunmane-lion-cutout-fast.webp"),
  "tidecaller-serpent":  require("../../assets/enemies/tidecaller-serpent-cutout-fast.webp"),
  "deepmaw-angler":      require("../../assets/enemies/deepmaw-angler-cutout-fast.webp"),
  "coral-golem":         require("../../assets/enemies/coral-golem-cutout-fast.webp"),
  "crag-tortoise":       require("../../assets/enemies/crag-tortoise-cutout-fast.webp"),
  "quartz-stag":         require("../../assets/enemies/quartz-stag-cutout-fast.webp"),
  "granite-brute":       require("../../assets/enemies/granite-brute-cutout-fast.webp"),
  "cinder-hound":        require("../../assets/enemies/cinder-hound-cutout-fast.webp"),
  "ashwing-phoenix":     require("../../assets/enemies/ashwing-phoenix-cutout-fast.webp"),
  "magma-colossus":      require("../../assets/enemies/magma-colossus-cutout-fast.webp"),
  "void-wretch":         require("../../assets/enemies/void-wretch-cutout-fast.webp"),
  "gloom-hound":         require("../../assets/enemies/gloom-hound-cutout-fast.webp"),
  "wraith-knight":       require("../../assets/enemies/wraith-knight-cutout-fast.webp"),
  "shadow-demon-lord":   require("../../assets/enemies/shadow-demon-lord-cutout-fast.webp"),
  "shade-wisp":          require("../../assets/enemies/shade-wisp-cutout-fast.webp"),
  "creeping-shade":      require("../../assets/enemies/creeping-shade-cutout-fast.webp"),
  "hollow-shade":        require("../../assets/enemies/hollow-shade-cutout-fast.webp"),
  "bouncy-slime":        require("../../assets/enemies/bouncy-slime-cutout.webp"),
  "briar-boar":          require("../../assets/enemies/briar-boar-cutout.webp"),
  "rift-chimera":        require("../../assets/enemies/rift-chimera-cutout.webp"),
  "ruin-knight":         require("../../assets/enemies/lane/ruin-knight.webp"),
  "sky-manta":           require("../../assets/enemies/sky-manta-cutout.webp"),
  "willow-wisp":         require("../../assets/enemies/willow-wisp-cutout.webp"),
};
