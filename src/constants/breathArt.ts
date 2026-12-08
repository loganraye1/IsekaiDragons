import type { ImageSourcePropType } from "react-native";
import type { DragonElement } from "../types";

// Metro requires static require() strings — only list elements whose cutout PNG exists.
// Adding a new element: drop the PNG in assets/effects/breath/ then add one require() line here.
const BREATH_ART: Partial<Record<DragonElement, ImageSourcePropType>> = {
  fire: require("../../assets/effects/breath/fire.png"),
  // water/earth/dark/light: add when their cutout PNGs exist
};

export function getBreathArt(element: DragonElement | null | undefined): ImageSourcePropType | undefined {
  if (!element) return undefined;
  return BREATH_ART[element];
}
