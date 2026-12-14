// Frame-by-frame animation for the battle lane (docs/ART_NEEDED.md, "Sprite
// sheets"). A sheet is one PNG holding square frames in a grid, left to right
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
  "mudhide-mole": { image: require("../../assets/enemies/sheets/mudhide-mole.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "lava-toad": { image: require("../../assets/enemies/sheets/lava-toad.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 13 } } },
  "ember-imp": { image: require("../../assets/enemies/sheets/ember-imp.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-light-critter": { image: require("../../assets/enemies/sheets/cute-light-critter.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-critter": { image: require("../../assets/enemies/sheets/cute-water-critter.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 10 } } },
  "cute-earth-critter": { image: require("../../assets/enemies/sheets/cute-earth-critter.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-earth-boss": { image: require("../../assets/enemies/sheets/cute-earth-boss.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-fire-critter": { image: require("../../assets/enemies/sheets/cute-fire-critter.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-fire-boss": { image: require("../../assets/enemies/sheets/cute-fire-boss.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 10 } } },
  "cute-dark-critter": { image: require("../../assets/enemies/sheets/cute-dark-critter.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-dark-boss": { image: require("../../assets/enemies/sheets/cute-dark-boss.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-light-boss": { image: require("../../assets/enemies/sheets/cute-light-boss.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-boss": { image: require("../../assets/enemies/sheets/cute-water-boss.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-bubble-tadpole": { image: require("../../assets/enemies/sheets/cute-water-bubble-tadpole.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cute-earth-acorn-sprout": { image: require("../../assets/enemies/sheets/cute-earth-acorn-sprout.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "cute-earth-pebble-bug": { image: require("../../assets/enemies/sheets/cute-earth-pebble-bug.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-fire-ember-bat": { image: require("../../assets/enemies/sheets/cute-fire-ember-bat.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "cute-fire-coal-mouse": { image: require("../../assets/enemies/sheets/cute-fire-coal-mouse.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-dark-shadow-kit": { image: require("../../assets/enemies/sheets/cute-dark-shadow-kit.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-water-puddle-crab": { image: require("../../assets/enemies/sheets/cute-water-puddle-crab.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-dark-gloom-cap": { image: require("../../assets/enemies/sheets/cute-dark-gloom-cap.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "cute-light-glimmer-bunny": { image: require("../../assets/enemies/sheets/cute-light-glimmer-bunny.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "cute-light-sunpuff-chick": { image: require("../../assets/enemies/sheets/cute-light-sunpuff-chick.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "gleam-moth": { image: require("../../assets/enemies/sheets/gleam-moth.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "dawn-sentinel": { image: require("../../assets/enemies/sheets/dawn-sentinel.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "sunmane-lion": { image: require("../../assets/enemies/sheets/sunmane-lion.png"), cols: 4, rows: 6, anims: { walk: { from: 0, count: 24, fps: 7 } } },
  "willow-wisp": { image: require("../../assets/enemies/sheets/willow-wisp.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "tidecaller-serpent": { image: require("../../assets/enemies/sheets/tidecaller-serpent.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "deepmaw-angler": { image: require("../../assets/enemies/sheets/deepmaw-angler.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "bouncy-slime": { image: require("../../assets/enemies/sheets/bouncy-slime.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "ashwing-phoenix": { image: require("../../assets/enemies/sheets/ashwing-phoenix.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "cinder-hound": { image: require("../../assets/enemies/sheets/cinder-hound.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 14 } } },
  "spore-puffer": { image: require("../../assets/enemies/sheets/spore-puffer.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "thornback-beetle": { image: require("../../assets/enemies/sheets/thornback-beetle.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "briar-boar": { image: require("../../assets/enemies/sheets/briar-boar.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "quartz-stag": { image: require("../../assets/enemies/sheets/quartz-stag.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 10 } } },
  "crag-tortoise": { image: require("../../assets/enemies/sheets/crag-tortoise.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "bubble-jelly": { image: require("../../assets/enemies/sheets/bubble-jelly.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "shellsnap-crab": { image: require("../../assets/enemies/sheets/shellsnap-crab.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "sky-manta": { image: require("../../assets/enemies/sheets/sky-manta.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "lantern-owl": { image: require("../../assets/enemies/sheets/lantern-owl.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 12 } } },
  "meadowhorn-ram": { image: require("../../assets/enemies/sheets/meadowhorn-ram.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "shadow-demon-lord": { image: require("../../assets/enemies/sheets/shadow-demon-lord.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "magma-colossus": { image: require("../../assets/enemies/sheets/magma-colossus.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "granite-brute": { image: require("../../assets/enemies/sheets/granite-brute.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "coral-golem": { image: require("../../assets/enemies/sheets/coral-golem.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "aurora-warden": { image: require("../../assets/enemies/sheets/aurora-warden.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "hollow-shade": { image: require("../../assets/enemies/sheets/hollow-shade.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "creeping-shade": { image: require("../../assets/enemies/sheets/creeping-shade.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "gloom-hound": { image: require("../../assets/enemies/sheets/gloom-hound.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "void-wretch": { image: require("../../assets/enemies/sheets/void-wretch.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "basalt-salamander": { image: require("../../assets/enemies/sheets/basalt-salamander.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "rift-chimera": { image: require("../../assets/enemies/sheets/rift-chimera.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 13 } } },
  "rootwyrm": { image: require("../../assets/enemies/sheets/rootwyrm.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "ironhide-rhino": { image: require("../../assets/enemies/sheets/ironhide-rhino.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 12 } } },
  "thornmaw": { image: require("../../assets/enemies/sheets/thornmaw.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 12 } } },
  "mossback-troll": { image: require("../../assets/enemies/sheets/mossback-troll.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 11 } } },
  "drowned-titan": { image: require("../../assets/enemies/sheets/drowned-titan.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "abyss-kraken": { image: require("../../assets/enemies/sheets/abyss-kraken.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "storm-eel": { image: require("../../assets/enemies/sheets/storm-eel.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "coral-hydra": { image: require("../../assets/enemies/sheets/coral-hydra.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "shellback-king": { image: require("../../assets/enemies/sheets/shellback-king.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "seraph-warden": { image: require("../../assets/enemies/sheets/seraph-warden.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "sunflare-gryphon": { image: require("../../assets/enemies/sheets/sunflare-gryphon.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "gilded-beetle-knight": { image: require("../../assets/enemies/sheets/gilded-beetle-knight.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "ash-wyvern": { image: require("../../assets/enemies/sheets/ash-wyvern.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 13 } } },
  "cinder-ogre": { image: require("../../assets/enemies/sheets/cinder-ogre.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "ember-tyrant": { image: require("../../assets/enemies/sheets/ember-tyrant.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "flame-djinn": { image: require("../../assets/enemies/sheets/flame-djinn.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "obsidian-minotaur": { image: require("../../assets/enemies/sheets/obsidian-minotaur.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "mountain-heart": { image: require("../../assets/enemies/sheets/mountain-heart.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "bone-gargoyle": { image: require("../../assets/enemies/sheets/bone-gargoyle.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "hollow-king": { image: require("../../assets/enemies/sheets/hollow-king.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "nightmare-mare": { image: require("../../assets/enemies/sheets/nightmare-mare.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "shadow-weaver": { image: require("../../assets/enemies/sheets/shadow-weaver.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "void-behemoth": { image: require("../../assets/enemies/sheets/void-behemoth.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "wraith-lich": { image: require("../../assets/enemies/sheets/wraith-lich.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "tideglass-queen": { image: require("../../assets/enemies/sheets/tideglass-queen.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 7 } } },
  "shade-wisp": { image: require("../../assets/enemies/sheets/shade-wisp.png"), cols: 4, rows: 3, anims: { walk: { from: 0, count: 12, fps: 13 } } },
  "wraith-knight": { image: require("../../assets/enemies/sheets/wraith-knight.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 12 } } },
  "salamander-queen": { image: require("../../assets/enemies/sheets/salamander-queen.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 9 } } },
  "halo-colossus": { image: require("../../assets/enemies/sheets/halo-colossus.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 14 } } },
  "ruin-knight": { image: require("../../assets/enemies/sheets/ruin-knight.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } },
  "crystal-basilisk": { image: require("../../assets/enemies/sheets/crystal-basilisk.png"), cols: 4, rows: 4, anims: { walk: { from: 0, count: 16, fps: 8 } } }
};

/** The dragon from behind, by "<element>-<stage>" (as in laneDragonArt). */
export const dragonSheets: Partial<Record<string, SpriteSheetSpec>> = {};
