// New art for the vertical battle lane and the enemy intros (see
// docs/ART_NEEDED.md). Each map starts empty: as a file arrives, put it at the
// path the list gives and add one line here. Anything missing falls back to
// the current art.
import type { ImageSourcePropType } from "react-native";

/** Enemies walking down the lane toward the camera, by roster key. */
export const laneEnemyArt: Partial<Record<string, ImageSourcePropType>> = {
  "cute-earth-critter": require("../../assets/enemies/lane/cute-earth-critter.png"),
  "cute-earth-boss": require("../../assets/enemies/lane/cute-earth-boss.png"),
  "cute-light-critter": require("../../assets/enemies/lane/cute-light-critter.png"),
  "cute-fire-critter": require("../../assets/enemies/lane/cute-fire-critter.png"),
  "cute-light-boss": require("../../assets/enemies/lane/cute-light-boss.png"),
  "cute-fire-boss": require("../../assets/enemies/lane/cute-fire-boss.png"),
  "cute-water-critter": require("../../assets/enemies/lane/cute-water-critter.png"),
  "cute-dark-critter": require("../../assets/enemies/lane/cute-dark-critter.png"),
  "quartz-stag": require("../../assets/enemies/lane/quartz-stag.png"),
  "granite-brute": require("../../assets/enemies/lane/granite-brute.png"),
};

/** Big portraits for the first-meeting intros, by roster key. */
export const introArt: Partial<Record<string, ImageSourcePropType>> = {
  // "granite-brute": require("../../assets/enemies/intro/granite-brute.png"),
};

/** The dragon seen from behind, facing up the lane, by "<element>-<stage>" (stage: hatchling, drake, young). */
export const laneDragonArt: Partial<Record<string, ImageSourcePropType>> = {
  "fire-hatchling": require("../../assets/dragons/lane/fire-hatchling.png"),
  "fire-drake": require("../../assets/dragons/lane/fire-drake.png")
};
