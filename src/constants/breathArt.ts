import type { ImageSourcePropType } from "react-native";
import type { DragonElement } from "../types";

// Metro requires static require() strings, one per file.
// fire.png is the original painted breath; the other elements are color-graded
// versions of it (pixel brightness mapped onto an element color ramp, alpha kept).
const BREATH_ART: Partial<Record<DragonElement, ImageSourcePropType>> = {
  fire: require("../../assets/effects/breath/fire.webp"),
  water: require("../../assets/effects/breath/water.webp"),
  earth: require("../../assets/effects/breath/earth.webp"),
  light: require("../../assets/effects/breath/light.webp"),
  dark: require("../../assets/effects/breath/dark.webp")
};

export function getBreathArt(element: DragonElement | null | undefined): ImageSourcePropType | undefined {
  if (!element) return undefined;
  return BREATH_ART[element];
}
