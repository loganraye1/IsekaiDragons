// New art for the vertical battle lane and the enemy intros (see
// docs/ART_NEEDED.md). Each map starts empty: as a file arrives, put it at the
// path the list gives and add one line here. Anything missing falls back to
// the current art.
import type { ImageSourcePropType } from "react-native";

/** Enemies walking down the lane toward the camera, by roster key. */
export const laneEnemyArt: Partial<Record<string, ImageSourcePropType>> = {
  "cute-earth-critter": require("../../assets/enemies/lane/cute-earth-critter.png"),
  "cute-earth-boss": require("../../assets/enemies/lane/cute-earth-boss.png"),
  "cute-light-glimmer-bunny": require("../../assets/enemies/lane/cute-light-glimmer-bunny.png"),
  "cute-light-sunpuff-chick": require("../../assets/enemies/lane/cute-light-sunpuff-chick.png"),
  "cute-water-bubble-tadpole": require("../../assets/enemies/lane/cute-water-bubble-tadpole.png"),
  "cute-water-puddle-crab": require("../../assets/enemies/lane/cute-water-puddle-crab.png"),
  "cute-earth-acorn-sprout": require("../../assets/enemies/lane/cute-earth-acorn-sprout.png"),
  "cute-earth-pebble-bug": require("../../assets/enemies/lane/cute-earth-pebble-bug.png"),
  "cute-fire-ember-bat": require("../../assets/enemies/lane/cute-fire-ember-bat.png"),
  "cute-fire-coal-mouse": require("../../assets/enemies/lane/cute-fire-coal-mouse.png"),
  "cute-dark-shadow-kit": require("../../assets/enemies/lane/cute-dark-shadow-kit.png"),
  "cute-dark-gloom-cap": require("../../assets/enemies/lane/cute-dark-gloom-cap.png"),
  "cute-light-critter": require("../../assets/enemies/lane/cute-light-critter.png"),
  "cute-fire-critter": require("../../assets/enemies/lane/cute-fire-critter.png"),
  "cute-light-boss": require("../../assets/enemies/lane/cute-light-boss.png"),
  "cute-fire-boss": require("../../assets/enemies/lane/cute-fire-boss.png"),
  "cute-water-critter": require("../../assets/enemies/lane/cute-water-critter.png"),
  "cute-dark-critter": require("../../assets/enemies/lane/cute-dark-critter.png"),
  "quartz-stag": require("../../assets/enemies/lane/quartz-stag.png"),
  "granite-brute": require("../../assets/enemies/lane/granite-brute.png"),
  "aurora-warden": require("../../assets/enemies/lane/aurora-warden.png"),
  "coral-golem": require("../../assets/enemies/lane/coral-golem.png"),
  "magma-colossus": require("../../assets/enemies/lane/magma-colossus.png"),
  "shadow-demon-lord": require("../../assets/enemies/lane/shadow-demon-lord.png"),
  "cute-water-boss": require("../../assets/enemies/lane/cute-water-boss.png"),
  "cute-dark-boss": require("../../assets/enemies/lane/cute-dark-boss.png"),
  "bouncy-slime": require("../../assets/enemies/lane/bouncy-slime.png"),
  "sky-manta": require("../../assets/enemies/lane/sky-manta.png"),
  "tidecaller-serpent": require("../../assets/enemies/lane/tidecaller-serpent.png"),
  "deepmaw-angler": require("../../assets/enemies/lane/deepmaw-angler.png"),
  "shellsnap-crab": require("../../assets/enemies/lane/shellsnap-crab.png"),
  "bubble-jelly": require("../../assets/enemies/lane/bubble-jelly.png"),
  "thornback-beetle": require("../../assets/enemies/lane/thornback-beetle.png"),
  "mudhide-mole": require("../../assets/enemies/lane/mudhide-mole.png"),
  "spore-puffer": require("../../assets/enemies/lane/spore-puffer.png"),
  "ember-imp": require("../../assets/enemies/lane/ember-imp.png"),
  "basalt-salamander": require("../../assets/enemies/lane/basalt-salamander.png"),
  "lava-toad": require("../../assets/enemies/lane/lava-toad.png"),
  "meadowhorn-ram": require("../../assets/enemies/lane/meadowhorn-ram.png"),
  "lantern-owl": require("../../assets/enemies/lane/lantern-owl.png"),
  "gilded-beetle-knight": require("../../assets/enemies/lane/gilded-beetle-knight.png"),
  "sunflare-gryphon": require("../../assets/enemies/lane/sunflare-gryphon.png"),
  "halo-colossus": require("../../assets/enemies/lane/halo-colossus.png"),
  "seraph-warden": require("../../assets/enemies/lane/seraph-warden.png"),
  "shellback-king": require("../../assets/enemies/lane/shellback-king.png"),
  "tideglass-queen": require("../../assets/enemies/lane/tideglass-queen.png"),
  "coral-hydra": require("../../assets/enemies/lane/coral-hydra.png"),
  "storm-eel": require("../../assets/enemies/lane/storm-eel.png"),
  "abyss-kraken": require("../../assets/enemies/lane/abyss-kraken.png"),
  "drowned-titan": require("../../assets/enemies/lane/drowned-titan.png"),
  "mossback-troll": require("../../assets/enemies/lane/mossback-troll.png"),
  "thornmaw": require("../../assets/enemies/lane/thornmaw.png"),
  "ironhide-rhino": require("../../assets/enemies/lane/ironhide-rhino.png"),
  "crystal-basilisk": require("../../assets/enemies/lane/crystal-basilisk.png"),
  "rootwyrm": require("../../assets/enemies/lane/rootwyrm.png"),
  "mountain-heart": require("../../assets/enemies/lane/mountain-heart.png"),
  "cinder-ogre": require("../../assets/enemies/lane/cinder-ogre.png"),
  "ash-wyvern": require("../../assets/enemies/lane/ash-wyvern.png"),
  "salamander-queen": require("../../assets/enemies/lane/salamander-queen.png"),
  "obsidian-minotaur": require("../../assets/enemies/lane/obsidian-minotaur.png"),
  "flame-djinn": require("../../assets/enemies/lane/flame-djinn.png"),
  "ember-tyrant": require("../../assets/enemies/lane/ember-tyrant.png"),
  "bone-gargoyle": require("../../assets/enemies/lane/bone-gargoyle.png"),
  "shadow-weaver": require("../../assets/enemies/lane/shadow-weaver.png"),
  "wraith-lich": require("../../assets/enemies/lane/wraith-lich.png"),
  "ruin-knight": require("../../assets/enemies/lane/ruin-knight.png"),
  "nightmare-mare": require("../../assets/enemies/lane/nightmare-mare.png"),
  "void-behemoth": require("../../assets/enemies/lane/void-behemoth.png"),
  "hollow-king": require("../../assets/enemies/lane/hollow-king.png"),
};

/** Big portraits for the first-meeting intros, by roster key. */
export const introArt: Partial<Record<string, ImageSourcePropType>> = {
  // "granite-brute": require("../../assets/enemies/intro/granite-brute.png"),
};

/** The dragon seen from behind, facing up the lane, by "<element>-<stage>" (stage: hatchling, drake, young), or "<element>-<stage>-<form>" for one form's own ("<element>-young-<physical|elemental>-<form>" for the Young forms). */
export const laneDragonArt: Partial<Record<string, ImageSourcePropType>> = {
  "fire-hatchling": require("../../assets/dragons/lane/fire-hatchling.png"),
  "water-hatchling": require("../../assets/dragons/lane/water-hatchling.png"),
  "earth-hatchling": require("../../assets/dragons/lane/earth-hatchling.png"),
  "light-hatchling": require("../../assets/dragons/lane/light-hatchling.png"),
  "dark-hatchling": require("../../assets/dragons/lane/dark-hatchling.png"),
  "fire-drake": require("../../assets/dragons/lane/fire-drake.png"),
  "water-drake": require("../../assets/dragons/lane/water-drake.png"),
  // Per form (guardian, raider, mystic); a form without one uses its stage's.
  "fire-drake-guardian": require("../../assets/dragons/lane/fire-drake-guardian.png"),
  "fire-drake-raider": require("../../assets/dragons/lane/fire-drake-raider.png"),
  "fire-drake-mystic": require("../../assets/dragons/lane/fire-drake-mystic.png"),
  "dark-drake-guardian": require("../../assets/dragons/lane/dark-drake-guardian.png"),
  "dark-drake-raider": require("../../assets/dragons/lane/dark-drake-raider.png"),
  "dark-drake-mystic": require("../../assets/dragons/lane/dark-drake-mystic.png"),
  "earth-drake-guardian": require("../../assets/dragons/lane/earth-drake-guardian.png"),
  "earth-drake-raider": require("../../assets/dragons/lane/earth-drake-raider.png"),
  "earth-drake-mystic": require("../../assets/dragons/lane/earth-drake-mystic.png"),
  "light-drake-guardian": require("../../assets/dragons/lane/light-drake-guardian.png"),
  "light-drake-raider": require("../../assets/dragons/lane/light-drake-raider.png"),
  "light-drake-mystic": require("../../assets/dragons/lane/light-drake-mystic.png"),
  // Young forms: physical or elemental, then the form.
  "water-young-physical-guardian": require("../../assets/dragons/lane/water-young-physical-guardian.png"),
  "water-young-physical-raider": require("../../assets/dragons/lane/water-young-physical-raider.png"),
  "water-young-physical-mystic": require("../../assets/dragons/lane/water-young-physical-mystic.png"),
  "water-young-elemental-guardian": require("../../assets/dragons/lane/water-young-elemental-guardian.png"),
  "water-young-elemental-raider": require("../../assets/dragons/lane/water-young-elemental-raider.png"),
  "water-young-elemental-mystic": require("../../assets/dragons/lane/water-young-elemental-mystic.png")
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
  light: { image: require("../../assets/backgrounds/scroll/light-ground.png"), fill: "#4e724b", horizon: require("../../assets/backgrounds/scroll/light-horizon.jpg") },
  water: { image: require("../../assets/backgrounds/scroll/water-ground.png"), fill: "#6b5236", horizon: require("../../assets/backgrounds/scroll/water-horizon.jpg") },
  earth: { image: require("../../assets/backgrounds/scroll/earth-ground.png"), fill: "#3d5a2a", horizon: require("../../assets/backgrounds/scroll/earth-horizon.jpg") },
  fire: { image: require("../../assets/backgrounds/scroll/fire-ground.png"), fill: "#33221d", horizon: require("../../assets/backgrounds/scroll/fire-horizon.jpg") },
  dark: { image: require("../../assets/backgrounds/scroll/dark-ground.png"), fill: "#1b1429", horizon: require("../../assets/backgrounds/scroll/dark-horizon.jpg") }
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
    sky: require("../../assets/backgrounds/scenery/light-sky.jpg"),
    skyAspect: 1.784,
    skyHorizon: 0.81,
    landmarks: [
      require("../../assets/backgrounds/scenery/light-landmark-1.png"),
      require("../../assets/backgrounds/scenery/light-landmark-2.png"),
      require("../../assets/backgrounds/scenery/light-landmark-3.png"),
      require("../../assets/backgrounds/scenery/light-landmark-4.png"),
      require("../../assets/backgrounds/scenery/light-landmark-5.png"),
      require("../../assets/backgrounds/scenery/light-landmark-6.png")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/light-flanks.png"), aspect: 2.6 }
  },
  earth: {
    sky: require("../../assets/backgrounds/scenery/earth-sky.jpg"),
    skyAspect: 1.784,
    skyHorizon: 0.82,
    landmarks: [
      require("../../assets/backgrounds/scenery/earth-landmark-1.png"),
      require("../../assets/backgrounds/scenery/earth-landmark-2.png"),
      require("../../assets/backgrounds/scenery/earth-landmark-3.png"),
      require("../../assets/backgrounds/scenery/earth-landmark-4.png"),
      require("../../assets/backgrounds/scenery/earth-landmark-5.png"),
      require("../../assets/backgrounds/scenery/earth-landmark-6.png")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/earth-flanks.png"), aspect: 2.6 }
  },
  fire: {
    sky: require("../../assets/backgrounds/scenery/fire-sky.jpg"),
    skyAspect: 1.784,
    skyHorizon: 0.86,
    landmarks: [
      require("../../assets/backgrounds/scenery/fire-landmark-1.png"),
      require("../../assets/backgrounds/scenery/fire-landmark-2.png"),
      require("../../assets/backgrounds/scenery/fire-landmark-3.png"),
      require("../../assets/backgrounds/scenery/fire-landmark-4.png"),
      require("../../assets/backgrounds/scenery/fire-landmark-5.png"),
      require("../../assets/backgrounds/scenery/fire-landmark-6.png")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/fire-flanks.png"), aspect: 2.6 }
  },
  water: {
    sky: require("../../assets/backgrounds/scenery/water-sky.jpg"),
    skyAspect: 1.784,
    skyHorizon: 0.8,
    landmarks: [
      require("../../assets/backgrounds/scenery/water-landmark-1.png"),
      require("../../assets/backgrounds/scenery/water-landmark-2.png"),
      require("../../assets/backgrounds/scenery/water-landmark-3.png"),
      require("../../assets/backgrounds/scenery/water-landmark-4.png"),
      require("../../assets/backgrounds/scenery/water-landmark-5.png"),
      require("../../assets/backgrounds/scenery/water-landmark-6.png")
    ],
    flanks: { image: require("../../assets/backgrounds/scenery/water-flanks.png"), aspect: 2.6 }
  }
};
