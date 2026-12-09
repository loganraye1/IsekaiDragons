// Gold coin from the game icon set. Kept as its own component because gold
// appears everywhere.

import GameIcon from "./GameIcon";

export default function GoldIcon({ size = 14 }: { size?: number }) {
  return <GameIcon name="coin" size={size} />;
}
