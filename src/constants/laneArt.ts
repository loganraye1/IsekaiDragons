// New art for the vertical battle lane and the enemy intros (see
// docs/ART_NEEDED.md). Each map starts empty: as a file arrives, put it at the
// path the list gives and add one line here. Anything missing falls back to
// the current art.
import type { ImageSourcePropType } from "react-native";

/** Enemies walking down the lane toward the camera, by roster key. */
export const laneEnemyArt: Partial<Record<string, ImageSourcePropType>> = {
  "cute-earth-critter": require("../../assets/enemies/lane/cute-earth-critter.webp"),
  "cute-earth-boss": require("../../assets/enemies/lane/cute-earth-boss.webp"),
  "cute-light-glimmer-bunny": require("../../assets/enemies/lane/cute-light-glimmer-bunny.webp"),
  "cute-light-sunpuff-chick": require("../../assets/enemies/lane/cute-light-sunpuff-chick.webp"),
  "cute-water-bubble-tadpole": require("../../assets/enemies/lane/cute-water-bubble-tadpole.webp"),
  "cute-water-puddle-crab": require("../../assets/enemies/lane/cute-water-puddle-crab.webp"),
  "cute-earth-acorn-sprout": require("../../assets/enemies/lane/cute-earth-acorn-sprout.webp"),
  "cute-earth-pebble-bug": require("../../assets/enemies/lane/cute-earth-pebble-bug.webp"),
  "cute-fire-ember-bat": require("../../assets/enemies/lane/cute-fire-ember-bat.webp"),
  "cute-fire-coal-mouse": require("../../assets/enemies/lane/cute-fire-coal-mouse.webp"),
  "cute-dark-shadow-kit": require("../../assets/enemies/lane/cute-dark-shadow-kit.webp"),
  "cute-dark-gloom-cap": require("../../assets/enemies/lane/cute-dark-gloom-cap.webp"),
  "cute-light-critter": require("../../assets/enemies/lane/cute-light-critter.webp"),
  "cute-fire-critter": require("../../assets/enemies/lane/cute-fire-critter.webp"),
  "cute-light-boss": require("../../assets/enemies/lane/cute-light-boss.webp"),
  "cute-fire-boss": require("../../assets/enemies/lane/cute-fire-boss.webp"),
  "cute-water-critter": require("../../assets/enemies/lane/cute-water-critter.webp"),
  "cute-dark-critter": require("../../assets/enemies/lane/cute-dark-critter.webp"),
  "quartz-stag": require("../../assets/enemies/lane/quartz-stag.webp"),
  "granite-brute": require("../../assets/enemies/lane/granite-brute.webp"),
  "aurora-warden": require("../../assets/enemies/lane/aurora-warden.webp"),
  "coral-golem": require("../../assets/enemies/lane/coral-golem.webp"),
  "magma-colossus": require("../../assets/enemies/lane/magma-colossus.webp"),
  "shadow-demon-lord": require("../../assets/enemies/lane/shadow-demon-lord.webp"),
  "cute-water-boss": require("../../assets/enemies/lane/cute-water-boss.webp"),
  "cute-dark-boss": require("../../assets/enemies/lane/cute-dark-boss.webp"),
  "bouncy-slime": require("../../assets/enemies/lane/bouncy-slime.webp"),
  "sky-manta": require("../../assets/enemies/lane/sky-manta.webp"),
  "tidecaller-serpent": require("../../assets/enemies/lane/tidecaller-serpent.webp"),
  "deepmaw-angler": require("../../assets/enemies/lane/deepmaw-angler.webp"),
  "shellsnap-crab": require("../../assets/enemies/lane/shellsnap-crab.webp"),
  "bubble-jelly": require("../../assets/enemies/lane/bubble-jelly.webp"),
  "thornback-beetle": require("../../assets/enemies/lane/thornback-beetle.webp"),
  "mudhide-mole": require("../../assets/enemies/lane/mudhide-mole.webp"),
  "spore-puffer": require("../../assets/enemies/lane/spore-puffer.webp"),
  "ember-imp": require("../../assets/enemies/lane/ember-imp.webp"),
  "basalt-salamander": require("../../assets/enemies/lane/basalt-salamander.webp"),
  "lava-toad": require("../../assets/enemies/lane/lava-toad.webp"),
  "meadowhorn-ram": require("../../assets/enemies/lane/meadowhorn-ram.webp"),
  "lantern-owl": require("../../assets/enemies/lane/lantern-owl.webp"),
  "gilded-beetle-knight": require("../../assets/enemies/lane/gilded-beetle-knight.webp"),
  "sunflare-gryphon": require("../../assets/enemies/lane/sunflare-gryphon.webp"),
  "halo-colossus": require("../../assets/enemies/lane/halo-colossus.webp"),
  "seraph-warden": require("../../assets/enemies/lane/seraph-warden.webp"),
  "shellback-king": require("../../assets/enemies/lane/shellback-king.webp"),
  "tideglass-queen": require("../../assets/enemies/lane/tideglass-queen.webp"),
  "coral-hydra": require("../../assets/enemies/lane/coral-hydra.webp"),
  "storm-eel": require("../../assets/enemies/lane/storm-eel.webp"),
  "abyss-kraken": require("../../assets/enemies/lane/abyss-kraken.webp"),
  "drowned-titan": require("../../assets/enemies/lane/drowned-titan.webp"),
  "mossback-troll": require("../../assets/enemies/lane/mossback-troll.webp"),
  "thornmaw": require("../../assets/enemies/lane/thornmaw.webp"),
  "ironhide-rhino": require("../../assets/enemies/lane/ironhide-rhino.webp"),
  "crystal-basilisk": require("../../assets/enemies/lane/crystal-basilisk.webp"),
  "rootwyrm": require("../../assets/enemies/lane/rootwyrm.webp"),
  "mountain-heart": require("../../assets/enemies/lane/mountain-heart.webp"),
  "cinder-ogre": require("../../assets/enemies/lane/cinder-ogre.webp"),
  "ash-wyvern": require("../../assets/enemies/lane/ash-wyvern.webp"),
  "salamander-queen": require("../../assets/enemies/lane/salamander-queen.webp"),
  "obsidian-minotaur": require("../../assets/enemies/lane/obsidian-minotaur.webp"),
  "flame-djinn": require("../../assets/enemies/lane/flame-djinn.webp"),
  "ember-tyrant": require("../../assets/enemies/lane/ember-tyrant.webp"),
  "bone-gargoyle": require("../../assets/enemies/lane/bone-gargoyle.webp"),
  "shadow-weaver": require("../../assets/enemies/lane/shadow-weaver.webp"),
  "wraith-lich": require("../../assets/enemies/lane/wraith-lich.webp"),
  "ruin-knight": require("../../assets/enemies/lane/ruin-knight.webp"),
  "nightmare-mare": require("../../assets/enemies/lane/nightmare-mare.webp"),
  "void-behemoth": require("../../assets/enemies/lane/void-behemoth.webp"),
  "hollow-king": require("../../assets/enemies/lane/hollow-king.webp"),
};

/** Big portraits for the first-meeting intros, by roster key. */
export const introArt: Partial<Record<string, ImageSourcePropType>> = {
  // "granite-brute": require("../../assets/enemies/intro/granite-brute.png"),
};

/** The dragon seen from behind, facing up the lane, by "<element>-<stage>" (stage: hatchling, drake, young), or "<element>-<stage>-<form>" for one form's own ("<element>-young-<physical|elemental>-<form>" for the Young forms). */
export const laneDragonArt: Partial<Record<string, ImageSourcePropType>> = {
  "fire-hatchling": require("../../assets/dragons/lane/fire-hatchling.webp"),
  "water-hatchling": require("../../assets/dragons/lane/water-hatchling.webp"),
  "earth-hatchling": require("../../assets/dragons/lane/earth-hatchling.webp"),
  "light-hatchling": require("../../assets/dragons/lane/light-hatchling.webp"),
  "dark-hatchling": require("../../assets/dragons/lane/dark-hatchling.webp"),
  "fire-drake": require("../../assets/dragons/lane/fire-drake.webp"),
  "water-drake": require("../../assets/dragons/lane/water-drake.webp"),
  "water-drake-guardian": require("../../assets/dragons/lane/water-drake-guardian.webp"),
  "water-drake-raider": require("../../assets/dragons/lane/water-drake-raider.webp"),
  "water-drake-mystic": require("../../assets/dragons/lane/water-drake-mystic.webp"),
  // Per form (guardian, raider, mystic); a form without one uses its stage's.
  "fire-drake-guardian": require("../../assets/dragons/lane/fire-drake-guardian.webp"),
  "fire-drake-raider": require("../../assets/dragons/lane/fire-drake-raider.webp"),
  "fire-drake-mystic": require("../../assets/dragons/lane/fire-drake-mystic.webp"),
  "dark-drake-guardian": require("../../assets/dragons/lane/dark-drake-guardian.webp"),
  "dark-drake-raider": require("../../assets/dragons/lane/dark-drake-raider.webp"),
  "dark-drake-mystic": require("../../assets/dragons/lane/dark-drake-mystic.webp"),
  "earth-drake-guardian": require("../../assets/dragons/lane/earth-drake-guardian.webp"),
  "earth-drake-raider": require("../../assets/dragons/lane/earth-drake-raider.webp"),
  "earth-drake-mystic": require("../../assets/dragons/lane/earth-drake-mystic.webp"),
  "light-drake-guardian": require("../../assets/dragons/lane/light-drake-guardian.webp"),
  "light-drake-raider": require("../../assets/dragons/lane/light-drake-raider.webp"),
  "light-drake-mystic": require("../../assets/dragons/lane/light-drake-mystic.webp"),
  // Young forms: physical or elemental, then the form.
  "water-young-physical-guardian": require("../../assets/dragons/lane/water-young-physical-guardian.webp"),
  "water-young-physical-raider": require("../../assets/dragons/lane/water-young-physical-raider.webp"),
  "water-young-physical-mystic": require("../../assets/dragons/lane/water-young-physical-mystic.webp"),
  "water-young-elemental-guardian": require("../../assets/dragons/lane/water-young-elemental-guardian.webp"),
  "water-young-elemental-raider": require("../../assets/dragons/lane/water-young-elemental-raider.webp"),
  "water-young-elemental-mystic": require("../../assets/dragons/lane/water-young-elemental-mystic.webp")
};

/**
 * The scrolling path under the lane, by floor (docs/ART_NEEDED.md 4b): a flat,
 * top-down strip that repeats top to bottom (made with scripts/ground-fit.js),
 * and the ground color round it. The game tilts it into perspective and scrolls
 * it when the dragon walks on to the next stage. A floor without one keeps its
 * still background, which zooms instead. full: the strip has scenery right to
 * both edges and tiles side to side too, so it's repeated across the whole
 * width; otherwise only the strip is drawn, its edges fading out. horizon: the
 * far end of the path (assets/backgrounds/scroll/<floor>-horizon.jpg, about 3:2, the path's far end at the bottom middle), drawn
 * behind the whole fight (over the zone's own painting), so the scenery beside the
 * path matches; without one, the zone painting shows round the path. wide: the image is that many strips wide (the path's
 * strip in the middle, its scenery carried out each side by ground-fit.js
 * --wide), so the distance shows one path in a wide field, not a row of paths.
 * props: landmarks standing beside the path (rocks, trees: cut-out PNGs), set
 * out along both sides; they pass by as the dragon flies on. size: its height
 * in strip widths.
 */
export type LaneProp = { image: ImageSourcePropType; size: number; aspect: number };
export const laneGroundArt: Partial<Record<"light" | "water" | "earth" | "fire" | "dark", { image: ImageSourcePropType; fill: string; full?: boolean; wide?: number; horizon?: ImageSourcePropType; props?: LaneProp[] }>> = {
  light: { image: require("../../assets/backgrounds/scroll/light-ground.webp"), fill: "#4e724b", horizon: require("../../assets/backgrounds/scroll/light-horizon.webp") },
  water: { image: require("../../assets/backgrounds/scroll/water-ground.webp"), fill: "#6b5236", horizon: require("../../assets/backgrounds/scroll/water-horizon.webp") },
  earth: { image: require("../../assets/backgrounds/scroll/earth-ground.webp"), fill: "#3d5a2a", horizon: require("../../assets/backgrounds/scroll/earth-horizon.webp") },
  fire: { image: require("../../assets/backgrounds/scroll/fire-ground.webp"), fill: "#33221d", horizon: require("../../assets/backgrounds/scroll/fire-horizon.webp") },
  dark: { image: require("../../assets/backgrounds/scroll/dark-ground.webp"), fill: "#1b1429", horizon: require("../../assets/backgrounds/scroll/dark-horizon.webp") }
};

/**
 * Parallax scenery round the lane (src/idle/ui/LaneScenery.tsx), per floor. All optional:
 * sky: the far backdrop (about 16:9, opaque, no landmark in the middle: assets/backgrounds/scenery/<floor>-sky.jpg);
 *   without it the floor's horizon painting stands in. skyAspect: its width / height;
 *   skyHorizon: how far down the picture its horizon line is (0..1), lined up with the far end of the path.
 * landmarks: one per zone, in zone order, repeating (cut-out squares, the base near the
 *   bottom: assets/backgrounds/scenery/<floor>-landmark-<n>.png). The dragon walks toward it
 *   through the zone and reaches it at the Zone Guardian.
 * flanks: hills and trees on both sides with an empty middle for the path (a wide cut-out PNG,
 *   aspect = width / height), passing by on every stage.
 */
export const laneSceneryArt: Partial<Record<"light" | "water" | "earth" | "fire" | "dark", {
  sky?: ImageSourcePropType;
  /** The sky picture's width / height, and how far down it its horizon line is (0..1). */
  skyAspect?: number;
  skyHorizon?: number;
  landmarks?: Array<ImageSourcePropType | null>;
  flanks?: { image: ImageSourcePropType; aspect: number };
}>> = {
  light: {
    sky: require("../../assets/backgrounds/scenery/light-sky.webp"),
    skyAspect: 1.784,
    skyHorizon: 0.81,
    landmarks: [
      require("../../assets/backgrounds/scenery/light-landmark-1.webp"),
      require("../../assets/backgrounds/scenery/light-landmark-2.webp"),
      require("../../assets/backgrounds/scenery/light-landmark-3.webp"),
      require("../../assets/backgrounds/scenery/light-landmark-4.webp"),
      require("../../assets/backgrounds/scenery/light-landmark-5.webp"),
      require("../../assets/backgrounds/scenery/light-landmark-6.webp")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/light-flanks.webp"), aspect: 2.6 }
  },
  earth: {
    sky: require("../../assets/backgrounds/scenery/earth-sky.webp"),
    skyAspect: 1.784,
    skyHorizon: 0.82,
    landmarks: [
      require("../../assets/backgrounds/scenery/earth-landmark-1.webp"),
      require("../../assets/backgrounds/scenery/earth-landmark-2.webp"),
      require("../../assets/backgrounds/scenery/earth-landmark-3.webp"),
      require("../../assets/backgrounds/scenery/earth-landmark-4.webp"),
      require("../../assets/backgrounds/scenery/earth-landmark-5.webp"),
      require("../../assets/backgrounds/scenery/earth-landmark-6.webp")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/earth-flanks.webp"), aspect: 2.6 }
  },
  fire: {
    sky: require("../../assets/backgrounds/scenery/fire-sky.webp"),
    skyAspect: 1.784,
    skyHorizon: 0.86,
    landmarks: [
      require("../../assets/backgrounds/scenery/fire-landmark-1.webp"),
      require("../../assets/backgrounds/scenery/fire-landmark-2.webp"),
      require("../../assets/backgrounds/scenery/fire-landmark-3.webp"),
      require("../../assets/backgrounds/scenery/fire-landmark-4.webp"),
      require("../../assets/backgrounds/scenery/fire-landmark-5.webp"),
      require("../../assets/backgrounds/scenery/fire-landmark-6.webp")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/fire-flanks.webp"), aspect: 2.6 }
  },
  water: {
    sky: require("../../assets/backgrounds/scenery/water-sky.webp"),
    skyAspect: 1.784,
    skyHorizon: 0.8,
    landmarks: [
      require("../../assets/backgrounds/scenery/water-landmark-1.webp"),
      require("../../assets/backgrounds/scenery/water-landmark-2.webp"),
      require("../../assets/backgrounds/scenery/water-landmark-3.webp"),
      require("../../assets/backgrounds/scenery/water-landmark-4.webp"),
      require("../../assets/backgrounds/scenery/water-landmark-5.webp"),
      require("../../assets/backgrounds/scenery/water-landmark-6.webp")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/water-flanks.webp"), aspect: 2.6 }
  }
};
