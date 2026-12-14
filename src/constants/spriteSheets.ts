// Frame-by-frame animation for the battle lane (docs/ART_NEEDED.md, "Sprite
// sheets"). A sheet is one image (WebP; its PNG master sits beside it, see
// scripts/sheets-webp.js) holding square frames in a grid, left to right
// then top to bottom (made with scripts/pack-sheet.js, which prints the line to
// add here). Each animation is a run of frames in it. Anything without a
// sheet keeps its still image (moved by the game's hops and sways).
import type { ImageSourcePropType } from "react-native";

/** A run of frames: `from` (0 = top-left), `count` frames, played at `fps`. */
export type SheetAnim = { from: number; count: number; fps: number };

export type SpriteSheetSpec = {
  image: ImageSourcePropType;
  cols: number;
  rows: number;
  // Enemies: walk (on the path), attack (hopping at the dragon; plays over and over).
  // The dragon: idle (looping), claw, tail, breath (each played once per attack).
  anims: Partial<Record<"idle" | "walk" | "attack" | "claw" | "tail" | "breath", SheetAnim>>;
};

/** Enemies, by roster key (as in laneEnemyArt). */
export const enemySheets: Partial<Record<string, SpriteSheetSpec>> = {
  // From image-to-video clips (scripts/video-frames.js, one loop each), 12 frames.
  "mudhide-mole": { image: require("../../assets/enemies/sheets/mudhide-mole.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "lava-toad": { image: require("../../assets/enemies/sheets/lava-toad.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 13 } } },
  "ember-imp": { image: require("../../assets/enemies/sheets/ember-imp.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-light-critter": { image: require("../../assets/enemies/sheets/cute-light-critter.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-critter": { image: require("../../assets/enemies/sheets/cute-water-critter.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 10 } } },
  "cute-earth-critter": { image: require("../../assets/enemies/sheets/cute-earth-critter.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-earth-boss": { image: require("../../assets/enemies/sheets/cute-earth-boss.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-fire-critter": { image: require("../../assets/enemies/sheets/cute-fire-critter.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-fire-boss": { image: require("../../assets/enemies/sheets/cute-fire-boss.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 10 } } },
  "cute-dark-critter": { image: require("../../assets/enemies/sheets/cute-dark-critter.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-dark-boss": { image: require("../../assets/enemies/sheets/cute-dark-boss.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-light-boss": { image: require("../../assets/enemies/sheets/cute-light-boss.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-boss": { image: require("../../assets/enemies/sheets/cute-water-boss.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-bubble-tadpole": { image: require("../../assets/enemies/sheets/cute-water-bubble-tadpole.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-earth-acorn-sprout": { image: require("../../assets/enemies/sheets/cute-earth-acorn-sprout.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "cute-earth-pebble-bug": { image: require("../../assets/enemies/sheets/cute-earth-pebble-bug.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-fire-ember-bat": { image: require("../../assets/enemies/sheets/cute-fire-ember-bat.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "cute-fire-coal-mouse": { image: require("../../assets/enemies/sheets/cute-fire-coal-mouse.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-dark-shadow-kit": { image: require("../../assets/enemies/sheets/cute-dark-shadow-kit.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-puddle-crab": { image: require("../../assets/enemies/sheets/cute-water-puddle-crab.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-dark-gloom-cap": { image: require("../../assets/enemies/sheets/cute-dark-gloom-cap.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-light-glimmer-bunny": { image: require("../../assets/enemies/sheets/cute-light-glimmer-bunny.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-light-sunpuff-chick": { image: require("../../assets/enemies/sheets/cute-light-sunpuff-chick.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "gleam-moth": { image: require("../../assets/enemies/sheets/gleam-moth.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "dawn-sentinel": { image: require("../../assets/enemies/sheets/dawn-sentinel.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "sunmane-lion": { image: require("../../assets/enemies/sheets/sunmane-lion.webp"), cols: 4, rows: 6, anims: { walk: { from: 0, count: 24, fps: 7 } } },
  "willow-wisp": { image: require("../../assets/enemies/sheets/willow-wisp.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "tidecaller-serpent": { image: require("../../assets/enemies/sheets/tidecaller-serpent.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "deepmaw-angler": { image: require("../../assets/enemies/sheets/deepmaw-angler.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "bouncy-slime": { image: require("../../assets/enemies/sheets/bouncy-slime.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "ashwing-phoenix": { image: require("../../assets/enemies/sheets/ashwing-phoenix.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cinder-hound": { image: require("../../assets/enemies/sheets/cinder-hound.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "spore-puffer": { image: require("../../assets/enemies/sheets/spore-puffer.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "thornback-beetle": { image: require("../../assets/enemies/sheets/thornback-beetle.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "briar-boar": { image: require("../../assets/enemies/sheets/briar-boar.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "quartz-stag": { image: require("../../assets/enemies/sheets/quartz-stag.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 10 } } },
  "crag-tortoise": { image: require("../../assets/enemies/sheets/crag-tortoise.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "bubble-jelly": { image: require("../../assets/enemies/sheets/bubble-jelly.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "shellsnap-crab": { image: require("../../assets/enemies/sheets/shellsnap-crab.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "sky-manta": { image: require("../../assets/enemies/sheets/sky-manta.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "lantern-owl": { image: require("../../assets/enemies/sheets/lantern-owl.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 12 } } },
  "meadowhorn-ram": { image: require("../../assets/enemies/sheets/meadowhorn-ram.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "shadow-demon-lord": { image: require("../../assets/enemies/sheets/shadow-demon-lord.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "magma-colossus": { image: require("../../assets/enemies/sheets/magma-colossus.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "granite-brute": { image: require("../../assets/enemies/sheets/granite-brute.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "coral-golem": { image: require("../../assets/enemies/sheets/coral-golem.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "aurora-warden": { image: require("../../assets/enemies/sheets/aurora-warden.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "hollow-shade": { image: require("../../assets/enemies/sheets/hollow-shade.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "creeping-shade": { image: require("../../assets/enemies/sheets/creeping-shade.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "gloom-hound": { image: require("../../assets/enemies/sheets/gloom-hound.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "void-wretch": { image: require("../../assets/enemies/sheets/void-wretch.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "basalt-salamander": { image: require("../../assets/enemies/sheets/basalt-salamander.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "rift-chimera": { image: require("../../assets/enemies/sheets/rift-chimera.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 13 } } },
  "rootwyrm": { image: require("../../assets/enemies/sheets/rootwyrm.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "ironhide-rhino": { image: require("../../assets/enemies/sheets/ironhide-rhino.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 12 } } },
  "thornmaw": { image: require("../../assets/enemies/sheets/thornmaw.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 12 } } },
  "mossback-troll": { image: require("../../assets/enemies/sheets/mossback-troll.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "drowned-titan": { image: require("../../assets/enemies/sheets/drowned-titan.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "abyss-kraken": { image: require("../../assets/enemies/sheets/abyss-kraken.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "storm-eel": { image: require("../../assets/enemies/sheets/storm-eel.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "coral-hydra": { image: require("../../assets/enemies/sheets/coral-hydra.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "shellback-king": { image: require("../../assets/enemies/sheets/shellback-king.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "seraph-warden": { image: require("../../assets/enemies/sheets/seraph-warden.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "sunflare-gryphon": { image: require("../../assets/enemies/sheets/sunflare-gryphon.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "gilded-beetle-knight": { image: require("../../assets/enemies/sheets/gilded-beetle-knight.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "ash-wyvern": { image: require("../../assets/enemies/sheets/ash-wyvern.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 13 } } },
  "cinder-ogre": { image: require("../../assets/enemies/sheets/cinder-ogre.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "ember-tyrant": { image: require("../../assets/enemies/sheets/ember-tyrant.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "flame-djinn": { image: require("../../assets/enemies/sheets/flame-djinn.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "obsidian-minotaur": { image: require("../../assets/enemies/sheets/obsidian-minotaur.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "mountain-heart": { image: require("../../assets/enemies/sheets/mountain-heart.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "bone-gargoyle": { image: require("../../assets/enemies/sheets/bone-gargoyle.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "hollow-king": { image: require("../../assets/enemies/sheets/hollow-king.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "nightmare-mare": { image: require("../../assets/enemies/sheets/nightmare-mare.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "shadow-weaver": { image: require("../../assets/enemies/sheets/shadow-weaver.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "void-behemoth": { image: require("../../assets/enemies/sheets/void-behemoth.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "wraith-lich": { image: require("../../assets/enemies/sheets/wraith-lich.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "tideglass-queen": { image: require("../../assets/enemies/sheets/tideglass-queen.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "shade-wisp": { image: require("../../assets/enemies/sheets/shade-wisp.webp"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 13 } } },
  "wraith-knight": { image: require("../../assets/enemies/sheets/wraith-knight.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 12 } } },
  "salamander-queen": { image: require("../../assets/enemies/sheets/salamander-queen.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "halo-colossus": { image: require("../../assets/enemies/sheets/halo-colossus.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "ruin-knight": { image: require("../../assets/enemies/sheets/ruin-knight.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "crystal-basilisk": { image: require("../../assets/enemies/sheets/crystal-basilisk.webp"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } }
};

/**
 * The dragon from behind, by the laneDragonArt key of the picture it animates
 * ("<element>-<stage>", "-<form>", "-<physical|elemental>-<form>"). Its idle is
 * a walk in place, looping all the time (scripts/animate-enemy.js --dragon).
 */
export const dragonSheets: Partial<Record<string, SpriteSheetSpec>> = {
  // From image-to-video clips (scripts/animate-enemy.js), one loop each.
  "fire-hatchling": { image: require("../../assets/dragons/sheets/fire-hatchling.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 14 } } },
  "earth-hatchling": { image: require("../../assets/dragons/sheets/earth-hatchling.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 7 } } },
  "dark-hatchling": { image: require("../../assets/dragons/sheets/dark-hatchling.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 8 } } },
  "water-hatchling": { image: require("../../assets/dragons/sheets/water-hatchling.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 9 } } },
  "light-hatchling": { image: require("../../assets/dragons/sheets/light-hatchling.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 8 } } },
  "light-drake-mystic": { image: require("../../assets/dragons/sheets/light-drake-mystic.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 8 } } },
  "earth-drake-mystic": { image: require("../../assets/dragons/sheets/earth-drake-mystic.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 11 } } },
  "earth-drake-raider": { image: require("../../assets/dragons/sheets/earth-drake-raider.webp"), cols: 4, rows: 3, anims: { idle: { from: 0, count: 12, fps: 12 } } },
  "fire-drake-mystic": { image: require("../../assets/dragons/sheets/fire-drake-mystic.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 10 } } },
  "light-drake-guardian": { image: require("../../assets/dragons/sheets/light-drake-guardian.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 10 } } },
  "light-drake-raider": { image: require("../../assets/dragons/sheets/light-drake-raider.webp"), cols: 4, rows: 3, anims: { idle: { from: 0, count: 12, fps: 14 } } },
  "water-drake-guardian": { image: require("../../assets/dragons/sheets/water-drake-guardian.webp"), cols: 4, rows: 4, anims: { idle: { from: 0, count: 16, fps: 7 } } },
  "water-drake-mystic": { image: require("../../assets/dragons/sheets/water-drake-mystic.webp"), cols: 4, rows: 3, anims: { idle: { from: 0, count: 12, fps: 14 } } }
};
