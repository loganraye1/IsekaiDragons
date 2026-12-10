// A jewel: the painted icon once it exists (constants/hoardArt), otherwise a
// faceted gem drawn in its color. Diamonds are cut round; the rest are cushions.

import { Image } from "react-native";
import Svg, { Defs, LinearGradient, Path, Polygon, Stop } from "react-native-svg";
import { jewelArt } from "../../constants/hoardArt";
import { IDLE_CONFIG, type JewelId } from "../idleConfig";

/** A color mixed toward white (t > 0) or black (t < 0). */
export function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export default function JewelIcon({ id, size = 24, dim = false }: { id: JewelId; size?: number; dim?: boolean }) {
  const art = jewelArt[id];
  if (art) return <Image source={art} style={{ width: size, height: size, opacity: dim ? 0.3 : 1 }} resizeMode="contain" />;
  const color = IDLE_CONFIG.jewels.list[id].color;
  const light = shade(color, 0.55);
  const dark = shade(color, -0.45);
  const g = `jg-${id}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" opacity={dim ? 0.3 : 1}>
      <Defs>
        <LinearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.5" stopColor={color} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      {id === "diamond" ? (
        <>
          <Polygon points="20,36 34,18 66,18 80,36 50,90" fill={`url(#${g})`} stroke={shade(color, -0.6)} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M20 36 H80 M34 18 L42 36 L50 18 L58 36 L66 18 M42 36 L50 90 L58 36" stroke={shade(color, -0.35)} strokeWidth={2.5} fill="none" />
          <Polygon points="34,18 50,18 42,36" fill="#ffffff" opacity={0.7} />
        </>
      ) : (
        <>
          <Polygon points="30,12 70,12 90,38 90,62 70,88 30,88 10,62 10,38" fill={`url(#${g})`} stroke={dark} strokeWidth={4} strokeLinejoin="round" />
          <Polygon points="36,30 64,30 72,44 72,56 64,70 36,70 28,56 28,44" fill={color} stroke={shade(color, 0.25)} strokeWidth={2} />
          <Path d="M30 12 L36 30 M70 12 L64 30 M90 38 L72 44 M90 62 L72 56 M70 88 L64 70 M30 88 L36 70 M10 62 L28 56 M10 38 L28 44" stroke={shade(color, -0.25)} strokeWidth={2} />
          <Polygon points="36,30 52,30 32,50 28,44" fill="#ffffff" opacity={0.55} />
        </>
      )}
    </Svg>
  );
}
