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
  fire: require("../../assets/dragons/fire/egg.png"),
  water: require("../../assets/dragons/water/egg.png"),
  earth: require("../../assets/dragons/earth/egg.png"),
  light: require("../../assets/dragons/light/egg.png"),
  dark: require("../../assets/dragons/dark/egg.png")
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
    require("../../assets/eggs/optimized/fire-dragon-egg-crack-1.png"),
    require("../../assets/eggs/optimized/fire-dragon-egg-crack-2.png"),
    require("../../assets/eggs/optimized/fire-dragon-egg-crack-3.png")
  ],
  water: [
    eggImages.water,
    require("../../assets/eggs/optimized/water-dragon-egg-crack-1.png"),
    require("../../assets/eggs/optimized/water-dragon-egg-crack-2.png"),
    require("../../assets/eggs/optimized/water-dragon-egg-crack-3.png")
  ],
  earth: [
    eggImages.earth,
    require("../../assets/eggs/optimized/earth-dragon-egg-crack-1.png"),
    require("../../assets/eggs/optimized/earth-dragon-egg-crack-2.png"),
    require("../../assets/eggs/optimized/earth-dragon-egg-crack-3.png")
  ],
  light: [
    eggImages.light,
    require("../../assets/eggs/optimized/light-dragon-egg-crack-1.png"),
    require("../../assets/eggs/optimized/light-dragon-egg-crack-2.png"),
    require("../../assets/eggs/optimized/light-dragon-egg-crack-3.png")
  ],
  dark: [
    eggImages.dark,
    eggImages.dark,
    eggImages.dark,
    eggImages.dark
  ]
};

export const sceneImages: Record<AdventureNode["scene"], ImageSourcePropType> = {
  forest: require("../../assets/optimized/battle/forest-path-fast.jpg"),
  ruins: require("../../assets/optimized/battle/ruins-cavern-fast.jpg"),
  cave: require("../../assets/optimized/battle/ruins-cavern-fast.jpg"),
  shrine: require("../../assets/optimized/battle/ancient-shrine-fast.jpg"),
  camp: require("../../assets/optimized/battle/dragon-camp-fast.jpg"),
  boss: require("../../assets/optimized/battle/rift-boss-fast.jpg"),
  vaultStone:    require("../../assets/adventure/chapter-1-vault-stone.jpg"),
  lightMeadow:   require("../../assets/adventure/chapter-1-light-meadow.jpg"),
  chapter2Light: require("../../assets/adventure/chapter-2-light.jpg"),
  chapter3Water: require("../../assets/adventure/chapter-3-water.jpg"),
  chapter4Water: require("../../assets/adventure/chapter-4-water.jpg"),
  chapter5Earth: require("../../assets/adventure/chapter-5-earth.jpg"),
  chapter6Earth: require("../../assets/adventure/chapter-6-earth.jpg"),
  chapter7Fire:  require("../../assets/adventure/chapter-7-fire.jpg"),
  chapter8Fire:  require("../../assets/adventure/chapter-8-fire.jpg"),
  chapter9Dark:  require("../../assets/adventure/chapter-9-dark.jpg"),
  chapter10Dark: require("../../assets/adventure/chapter-10-dark.jpg"),
};

export const artValidationBackgrounds: Record<ArtValidationBackgroundKey, { label: string; source: ImageSourcePropType }> = {
  mysticMeadow: { label: "Mystic Meadow", source: sceneImages.forest },
  emberWoods: { label: "Ember Woods", source: sceneImages.camp },
  tideCavern: { label: "Tide Cavern", source: sceneImages.cave },
  stonebackHills: { label: "Stoneback Hills", source: sceneImages.ruins }
};

export const elementDenBackgrounds: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/den/fire-hatchling-den-v1.jpg"),
  water: require("../../assets/den/water-hatchling-den-v1.jpg"),
  earth: require("../../assets/den/earth-hatchling-den-v1.jpg"),
  light: require("../../assets/den/light-hatchling-den-v1.jpg"),
  dark: require("../../assets/den/dark-hatchling-den-v1.jpg"),
};

export const hatchlingImages: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/dragons/fire-hatchling-canon-source/fire-hatchling-idle-no-mouth-flame-cutout-v2.png"),
  water: require("../../assets/dragons/water-hatchling-cutout.png"),
  earth: require("../../assets/dragons/earth-hatchling-cutout.png"),
  light: require("../../assets/dragons/fire-hatchling-cutout.png"),
  dark: require("../../assets/dragons/fire-hatchling-cutout.png")
};

export const approvedFireHatchlingSourceImage = require("../../assets/dragons/fire-hatchling-canon-source/fire-hatchling-idle-no-mouth-flame-cutout-v2.png");
export const battleFireHatchlingImage = require("../../assets/optimized/battle/fire-hatchling-battle-fast.png");

export const fireHatchlingLayerImages: Record<"body" | "head" | "wingNear" | "wingFar" | "tail", ImageSourcePropType> = {
  body: require("../../assets/dragons/layers/fire-hatchling/manual/body.png"),
  head: require("../../assets/dragons/layers/fire-hatchling/manual/head.png"),
  wingNear: require("../../assets/dragons/layers/fire-hatchling/manual/wing-near.png"),
  wingFar: require("../../assets/dragons/layers/fire-hatchling/manual/wing-far.png"),
  tail: require("../../assets/dragons/layers/fire-hatchling/manual/tail.png")
};

export const drakeImages: Record<DragonElement, ImageSourcePropType> = {
  fire: require("../../assets/dragons/fire-drake-cutout.png"),
  water: require("../../assets/dragons/water-drake-cutout.png"),
  earth: require("../../assets/dragons/earth-drake-cutout.png"),
  light: require("../../assets/dragons/fire-drake-cutout.png"),
  dark: require("../../assets/dragons/fire-drake-cutout.png")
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
  fire: require("../../assets/dragons/concepts/fire_drake_concept.jpg"),
  water: require("../../assets/dragons/concepts/water_drake_concept.jpg"),
  earth: require("../../assets/dragons/concepts/earth_drake_concept.jpg"),
  light: require("../../assets/dragons/concepts/fire_drake_concept.jpg"),
  dark: require("../../assets/dragons/concepts/fire_drake_concept.jpg")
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
  "gleam-moth":          require("../../assets/enemies/gleam-moth-cutout-fast.png"),
  "dawn-sentinel":       require("../../assets/enemies/dawn-sentinel-cutout-fast.png"),
  "aurora-warden":       require("../../assets/enemies/dawn-sentinel-cutout-fast.png"),
  "sunmane-lion":        require("../../assets/enemies/sunmane-lion-cutout-fast.png"),
  "tidecaller-serpent":  require("../../assets/enemies/tidecaller-serpent-cutout-fast.png"),
  "deepmaw-angler":      require("../../assets/enemies/deepmaw-angler-cutout-fast.png"),
  "coral-golem":         require("../../assets/enemies/coral-golem-cutout-fast.png"),
  "crag-tortoise":       require("../../assets/enemies/crag-tortoise-cutout-fast.png"),
  "quartz-stag":         require("../../assets/enemies/quartz-stag-cutout-fast.png"),
  "granite-brute":       require("../../assets/enemies/granite-brute-cutout-fast.png"),
  "cinder-hound":        require("../../assets/enemies/cinder-hound-cutout-fast.png"),
  "ashwing-phoenix":     require("../../assets/enemies/ashwing-phoenix-cutout-fast.png"),
  "magma-colossus":      require("../../assets/enemies/magma-colossus-cutout-fast.png"),
  "void-wretch":         require("../../assets/enemies/void-wretch-cutout-fast.png"),
  "gloom-hound":         require("../../assets/enemies/gloom-hound-cutout-fast.png"),
  "wraith-knight":       require("../../assets/enemies/wraith-knight-cutout-fast.png"),
  "shadow-demon-lord":   require("../../assets/enemies/shadow-demon-lord-cutout-fast.png"),
  "shade-wisp":          require("../../assets/enemies/shade-wisp-cutout-fast.png"),
  "creeping-shade":      require("../../assets/enemies/creeping-shade-cutout-fast.png"),
  "hollow-shade":        require("../../assets/enemies/hollow-shade-cutout-fast.png"),
  "bouncy-slime":        require("../../assets/enemies/bouncy-slime-cutout.png"),
  "briar-boar":          require("../../assets/enemies/briar-boar-cutout.png"),
  "rift-chimera":        require("../../assets/enemies/rift-chimera-cutout.png"),
  "ruin-knight":         require("../../assets/enemies/ruin-knight-cutout.png"),
  "sky-manta":           require("../../assets/enemies/sky-manta-cutout.png"),
  "willow-wisp":         require("../../assets/enemies/willow-wisp-cutout.png"),
};
