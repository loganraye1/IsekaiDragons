// New art for the Hoard screen (see docs/ART_NEEDED.md, section 7). Each slot
// starts empty: as a file arrives, put it at the path the list gives and fill
// the line in. Anything missing is drawn in code instead.
import type { ImageSourcePropType } from "react-native";
import type { JewelId } from "../idle/idleConfig";

/** Cut-out gem icons, by jewel. */
export const jewelArt: Partial<Record<JewelId, ImageSourcePropType>> = {
  // ruby: require("../../assets/hoard/jewel-ruby.png"),
};

/** The cave behind the pile. */
export const hoardBackground: ImageSourcePropType | null = null; // require("../../assets/hoard/hoard-cave.png")

/** The gold pile at each size tier (index into IDLE_CONFIG.jewels.pileTiers). */
export const pileArt: Partial<Record<number, ImageSourcePropType>> = {
  // 0: require("../../assets/hoard/pile-0.png"),
};
