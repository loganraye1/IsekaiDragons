// New art for the vertical battle lane and the enemy intros (see
// docs/ART_NEEDED.md). Each map starts empty: as a file arrives, put it at the
// path the list gives and add one line here. Anything missing falls back to
// the current art.
import type { ImageSourcePropType } from "react-native";

/** Enemies walking down the lane toward the camera, by roster key. */
export const laneEnemyArt: Partial<Record<string, ImageSourcePropType>> = {
  // "granite-brute": require("../../assets/enemies/lane/granite-brute.png"),
};

/** Big portraits for the first-meeting intros, by roster key. */
export const introArt: Partial<Record<string, ImageSourcePropType>> = {
  // "granite-brute": require("../../assets/enemies/intro/granite-brute.png"),
};
