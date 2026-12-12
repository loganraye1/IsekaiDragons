// Isekai Dragons icon set: original vector icons drawn for the game, in its
// palette (gold / ember / violet on dark ink outlines). One 24x24 grid, so
// every icon lines up at any size.
//
//   <GameIcon name="claws" size={24} />
//
// Add an icon: add its name to IconName and a case in renderIcon.

import { Platform } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

export type IconName =
  | "claws"
  | "tail"
  | "breath"
  | "quickening"
  | "ferocity"
  | "plunder"
  | "coin"
  | "soulfire"
  | "evolve"
  | "skull"
  | "lock"
  | "companions"
  | "relics"
  | "stats"
  | "settings"
  | "defeated"
  | "hourglass"
  | "starscale"
  | "eye"
  | "scales"
  | "heart"
  | "anvil"
  | "essence"
  | "arena"
  | "dragonstone"
  | "dungeon"
  | "key";

// Icons are decorative (labels carry the meaning), so hide them from screen
// readers. These props are native-only: react-native-svg passes them straight
// to the DOM on web, where React warns about them.
const DECORATIVE = Platform.OS === "web" ? {} : { accessibilityElementsHidden: true, importantForAccessibility: "no" as const };

const INK = "#1e1235";
const STROKE = 1.3;

export default function GameIcon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...DECORATIVE}>
      {renderIcon(name)}
    </Svg>
  );
}

// Gear outline with `teeth` square-ish teeth, centred on 12,12.
function gearPath(teeth: number, outer: number, inner: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    const corners: Array<[number, number]> = [
      [a - step * 0.5, inner],
      [a - step * 0.22, inner],
      [a - step * 0.16, outer],
      [a + step * 0.16, outer],
      [a + step * 0.22, inner]
    ];
    for (const [ang, r] of corners) {
      pts.push(`${(12 + Math.cos(ang) * r).toFixed(2)} ${(12 + Math.sin(ang) * r).toFixed(2)}`);
    }
  }
  return `M${pts.join(" L")} Z`;
}
const GEAR = gearPath(8, 10.2, 7.6);

function renderIcon(name: IconName) {
  switch (name) {
    // Three curved dragon-claw slashes.
    case "claws":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-claw" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ffffff" />
              <Stop offset="0.6" stopColor="#e4def7" />
              <Stop offset="1" stopColor="#f8c24a" />
            </LinearGradient>
          </Defs>
          {/* Fill set per path: a gradient fill inherited from a <G> doesn't render on web. */}
          {/* Crescents ~3.5 units wide so the outline doesn't swallow them at small sizes. */}
          {[
            "M3 3 C7.5 6.5 9.5 12.5 7.6 21 C13.4 14.6 13 7.2 3 3 Z",
            "M8.6 1.8 C13 5.8 15 12.4 12.8 21.6 C19 14.4 18.6 6.6 8.6 1.8 Z",
            "M14.4 3.2 C18.4 6.8 20 12 18.2 19.8 C23 13.8 22.8 7.4 14.4 3.2 Z"
          ].map((d) => (
            <Path key={d} d={d} fill="url(#gi-claw)" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
          ))}
        </>
      );

    // Lightning bolt with a swept wing edge.
    case "scales":
      // Three overlapping scales, like armor.
      return (
        <>
          <Path d="M3 9 C3 4.5 8.5 3 10 7.5 C11.5 3 17 4.5 17 9 C17 13 10 16 10 16 C10 16 3 13 3 9 Z" fill="#4fc3a1" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M7 14.5 C7 10.5 12.2 9.4 13.5 13 C14.8 9.4 20 10.5 20 14.5 C20 18 13.5 21.5 13.5 21.5 C13.5 21.5 7 18 7 14.5 Z" fill="#7be0c0" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M10.5 14.2 C11.5 13 12.6 13.4 13.5 14.6" fill="none" stroke="#f3fff9" strokeWidth={1} strokeLinecap="round" opacity={0.8} />
        </>
      );
    case "anvil":
      // An anvil with a spark (the Forge).
      return (
        <>
          <Path d="M3 7.5 H17.5 C17.5 10 19.5 11 21.5 11 L20.5 12.8 C17.5 12.8 16 12 15.5 11.5 L15.5 13.5 C15.5 15 16.5 16 18 16.5 L18 19.5 H6 V16.5 C7.5 16 8.5 15 8.5 13.5 V11.5 C6 11.5 4 10 3 7.5 Z" fill="#8f86b3" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M4.5 8.6 H16.5" stroke="#d6d0ee" strokeWidth={1.1} strokeLinecap="round" />
          <Path d="M12 2 L12.9 4.2 L15 4.6 L13.3 5.6 L12 7 L10.7 5.6 L9 4.6 L11.1 4.2 Z" fill="#ffd25e" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
        </>
      );
    case "heart":
      // A rounded heart (dragon HP).
      return (
        <Path d="M12 20.5 C12 20.5 3 15 3 8.8 C3 5.6 5.4 3.6 8 3.6 C9.8 3.6 11.2 4.6 12 6 C12.8 4.6 14.2 3.6 16 3.6 C18.6 3.6 21 5.6 21 8.8 C21 15 12 20.5 12 20.5 Z" fill="#ff6b7d" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
      );
    case "tail":
      // A curling tail with a spade tip and a swipe line.
      return (
        <>
          <Path d="M2.5 9.5 C5 15 9 17.5 13.5 17" fill="none" stroke="#f3eaff" strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
          <Path d="M3.5 20 C9 22.5 17 20.5 18.6 13.2 C19.4 9.6 17.6 7 14.6 6.6" fill="none" stroke={INK} strokeWidth={5.4} strokeLinecap="round" />
          <Path d="M3.5 20 C9 22.5 17 20.5 18.6 13.2 C19.4 9.6 17.6 7 14.6 6.6" fill="none" stroke="#a98bff" strokeWidth={3.2} strokeLinecap="round" />
          <Path d="M14.8 1.6 L10.4 6.4 L14.4 10.2 L18.4 5.6 Z" fill="#ffd25e" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
        </>
      );
    case "breath":
      // A jet of breath fanning out to the right.
      return (
        <>
          <Defs>
            <LinearGradient id="gi-breath" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#fff3b0" />
              <Stop offset="0.45" stopColor="#ffb13b" />
              <Stop offset="1" stopColor="#ff5a2e" />
            </LinearGradient>
          </Defs>
          <Path
            d="M2 12 C6 10 9 8.6 12.5 7.4 C15.6 6.3 18.8 4.4 22 2.8 C21 6.8 21 9.6 22 12 C21 14.4 21 17.2 22 21.2 C18.8 19.6 15.6 17.7 12.5 16.6 C9 15.4 6 14 2 12 Z"
            fill="url(#gi-breath)"
            stroke={INK}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <Path d="M4.5 12 C8 11 11 10.4 15 10.6 C13.6 11.6 13.6 12.4 15 13.4 C11 13.6 8 13 4.5 12 Z" fill="#fffbe0" />
        </>
      );
    case "quickening":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-bolt" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#e9feff" />
              <Stop offset="1" stopColor="#4fd6ff" />
            </LinearGradient>
          </Defs>
          <Path d="M13.6 1.8 L3.6 13.6 H10.6 L8.8 22.2 L20.6 9.4 H13.4 L15.6 1.8 Z" fill="url(#gi-bolt)" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M12.4 4.6 L7.4 11.4" stroke="#ffffff" strokeWidth={1.1} strokeLinecap="round" opacity={0.8} />
        </>
      );

    // Ferocity: three red claw slashes.
    case "ferocity":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-fero" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#ffd0b8" />
              <Stop offset="1" stopColor="#ff3b2f" />
            </LinearGradient>
          </Defs>
          <Path d="M5 3.5 C8.5 8 10.5 13 10.8 20.5 L8.6 20.8 C8 14 6.6 9 3.4 4.6 Z" fill="url(#gi-fero)" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M10.4 2.2 C13.6 7 15 12.6 15 20 L12.8 20.2 C12.6 13.4 11.4 8 8.8 3.2 Z" fill="url(#gi-fero)" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M15.8 3.4 C18.8 8 20 13 19.8 19.4 L17.6 19.4 C17.6 13.2 16.6 8.6 14.2 4.4 Z" fill="url(#gi-fero)" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
        </>
      );

    // Loot sack tied with a gold band, a coin on the front.
    case "plunder":
      return (
        <>
          <Path d="M8.2 7.2 C4.2 10.2 3.2 15 5 18.2 C6.9 21.4 17.1 21.4 19 18.2 C20.8 15 19.8 10.2 15.8 7.2 Z" fill="#b97b3e" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M9 7.2 L7.4 3.6 C9.4 4.6 10.5 3 12 3.8 C13.5 3 14.6 4.6 16.6 3.6 L15 7.2 Z" fill="#d89a55" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Rect x="8.2" y="6.4" width="7.6" height="1.9" rx="0.9" fill="#f8c24a" stroke={INK} strokeWidth={1} />
          <Circle cx="12" cy="14.6" r="3.1" fill="#f8c24a" stroke="#8a5a12" strokeWidth={1.1} />
          <Path d="M12 12.8 L13.3 14.6 L12 16.4 L10.7 14.6 Z" fill="#d9962f" />
          <Path d="M6.6 11.6 C6.1 13 6.1 14.4 6.6 15.6" stroke="#e0a868" strokeWidth={1.1} strokeLinecap="round" fill="none" />
        </>
      );

    // Gold coin with a dragon-scale diamond and a shine.
    case "coin":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-coin" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#ffe38a" />
              <Stop offset="1" stopColor="#e9a72f" />
            </LinearGradient>
          </Defs>
          <Circle cx="12" cy="12" r="10" fill="url(#gi-coin)" stroke="#8a5a12" strokeWidth={1.6} />
          <Circle cx="12" cy="12" r="6.9" fill="none" stroke="#c98a22" strokeWidth={1.3} />
          <Path d="M12 8.2 L14.6 12 L12 15.8 L9.4 12 Z" fill="#c98a22" />
          <Path d="M6.9 9.6 A5.6 5.6 0 0 1 10 6.4" stroke="#fff3c4" strokeWidth={1.7} strokeLinecap="round" fill="none" />
        </>
      );

    // Soul flame: ember outer, violet core, pale heart.
    case "soulfire":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-soul" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#ff6b3d" />
              <Stop offset="1" stopColor="#c04dff" />
            </LinearGradient>
          </Defs>
          <Path
            d="M12 1.8 C13 5.8 17.4 8 17.4 13.2 C17.4 17.8 15 21.4 12 21.4 C9 21.4 6.6 17.8 6.6 13.6 C6.6 10.6 8.5 9 9.3 6.4 C10.3 8.4 10.7 9.6 11.4 10 C12.3 7.4 12.5 4.8 12 1.8 Z"
            fill="url(#gi-soul)"
            stroke={INK}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <Path d="M12 11 C13.6 13 14.7 14.6 14.7 16.6 C14.7 18.5 13.5 19.7 12 19.7 C10.5 19.7 9.3 18.5 9.3 16.7 C9.3 15 10.4 14.2 11 13 C11.5 13.9 12 12.6 12 11 Z" fill="#ffe6a8" />
        </>
      );

    // Four-point sparkle with a small companion star.
    case "evolve":
      return (
        <>
          <Path d="M10.5 2 L12.4 9.1 L19.5 11 L12.4 12.9 L10.5 20 L8.6 12.9 L1.5 11 L8.6 9.1 Z" fill="#8fffd2" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M18.5 14.5 L19.4 17.1 L22 18 L19.4 18.9 L18.5 21.5 L17.6 18.9 L15 18 L17.6 17.1 Z" fill="#fff8ef" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
        </>
      );

    // Horned skull: the stage-end enemy marker.
    case "skull":
      return (
        <>
          <Path d="M6.2 6.4 L3 2.6 L8 4.6 Z M17.8 6.4 L21 2.6 L16 4.6 Z" fill="#ff8fa3" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
          <Path
            d="M12 3.4 C7.7 3.4 4.6 6.5 4.6 10.5 C4.6 13 5.9 14.7 7.6 15.7 V18.6 C7.6 19.4 8.3 20.1 9.1 20.1 H14.9 C15.7 20.1 16.4 19.4 16.4 18.6 V15.7 C18.1 14.7 19.4 13 19.4 10.5 C19.4 6.5 16.3 3.4 12 3.4 Z"
            fill="#f4efe6"
            stroke={INK}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <Circle cx="9" cy="11" r="2.1" fill={INK} />
          <Circle cx="15" cy="11" r="2.1" fill={INK} />
          <Path d="M12 13.4 L10.9 15.4 H13.1 Z" fill={INK} />
          <Path d="M10.2 17.2 V20 M12 17.2 V20 M13.8 17.2 V20" stroke={INK} strokeWidth={1} />
        </>
      );

    case "lock":
      return (
        <>
          <Path d="M8 11 V8 A4 4 0 0 1 16 8 V11" stroke="#c9c2e6" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <Rect x="4.8" y="10.6" width="14.4" height="10.6" rx="2.2" fill="#f8c24a" stroke="#8a5a12" strokeWidth={1.3} />
          <Circle cx="12" cy="15" r="1.5" fill="#6b4512" />
          <Rect x="11.35" y="15.2" width="1.3" height="3.2" rx="0.6" fill="#6b4512" />
        </>
      );

    // A faceted ember gem with a dragon's slit eye: Dragonstones, the shop currency.
    case "dragonstone":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-dstone" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#ffd36b" />
              <Stop offset="0.45" stopColor="#ff6a3d" />
              <Stop offset="1" stopColor="#b3164a" />
            </LinearGradient>
          </Defs>
          <Path d="M12 2.2 L19.6 7.2 L19.6 16.4 L12 21.8 L4.4 16.4 L4.4 7.2 Z" fill="url(#gi-dstone)" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M4.4 7.2 L12 10.2 L19.6 7.2 M12 10.2 L12 21.8" fill="none" stroke={INK} strokeWidth={0.7} strokeOpacity={0.45} />
          <Path d="M12 9.6 C13.6 11.6 13.6 15 12 17.2 C10.4 15 10.4 11.6 12 9.6 Z" fill={INK} />
          <Path d="M7.2 6.4 L10.4 4.6" stroke="#fff6d6" strokeWidth={1.1} strokeLinecap="round" />
        </>
      );

    // A dragon scale holding a star: Starscale, the Rebirth currency.
    case "starscale":
      return (
        <>
          <Defs>
            <LinearGradient id="gi-star" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#e9f6ff" />
              <Stop offset="0.5" stopColor="#8fd8ff" />
              <Stop offset="1" stopColor="#7a5cff" />
            </LinearGradient>
          </Defs>
          <Path
            d="M12 1.8 C16.6 4.4 19.6 8.4 19.6 13 C19.6 18 16 21.6 12 22.2 C8 21.6 4.4 18 4.4 13 C4.4 8.4 7.4 4.4 12 1.8 Z"
            fill="url(#gi-star)"
            stroke={INK}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <Path
            d="M12 7 L13.4 11.6 L18 13 L13.4 14.4 L12 19 L10.6 14.4 L6 13 L10.6 11.6 Z"
            fill="#ffffff"
            stroke={INK}
            strokeWidth={0.8}
            strokeLinejoin="round"
          />
        </>
      );

    // Violet slit-pupil eye: the Dark floor's Umbral Eye.
    case "dungeon":
      // A stone archway with a dark door.
      return (
        <>
          <Path d="M3 21 L3 10 A9 9 0 0 1 21 10 L21 21 Z" fill="#8f8aa6" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M7 21 L7 11.5 A5 5 0 0 1 17 11.5 L17 21 Z" fill="#2a1d45" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M6 6.2 L7.4 7.6 M12 3.4 L12 5.2 M18 6.2 L16.6 7.6" stroke={INK} strokeWidth={1.1} strokeLinecap="round" />
          <Circle cx="14.6" cy="16" r="0.9" fill="#ffd25e" />
        </>
      );
    case "key":
      // An old gold key.
      return (
        <>
          <Circle cx="7.5" cy="8.5" r="4.6" fill="#f2c14e" stroke={INK} strokeWidth={STROKE} />
          <Circle cx="7.5" cy="8.5" r="1.8" fill="#1e1235" />
          <Path d="M10.6 11.6 L20 21 M15.6 16.6 L17.6 14.6 M18 19 L20 17" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
          <Path d="M10.6 11.6 L20 21 M15.6 16.6 L17.6 14.6 M18 19 L20 17" stroke="#f2c14e" strokeWidth={1.6} strokeLinecap="round" />
        </>
      );
    case "arena":
      // Crossed swords.
      return (
        <>
          <Path d="M4 3 L6.5 3 L16 12.5 L14.5 14 L5 4.5 Z" fill="#dfe6f5" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M20 3 L17.5 3 L8 12.5 L9.5 14 L19 4.5 Z" fill="#dfe6f5" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M12.6 15.6 L16.4 11.8 M11.4 15.6 L7.6 11.8" stroke="#d7a640" strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M15.4 15.4 L19.8 19.8 M8.6 15.4 L4.2 19.8" stroke="#7a4a22" strokeWidth={2.6} strokeLinecap="round" />
          <Circle cx="20.2" cy="20.2" r="1.5" fill="#d7a640" stroke={INK} strokeWidth={1} />
          <Circle cx="3.8" cy="20.2" r="1.5" fill="#d7a640" stroke={INK} strokeWidth={1} />
        </>
      );
    case "essence":
      // Spirit essence: a glowing teal droplet with a bright core.
      return (
        <>
          <Path d="M12 2.4 C16 8 18.6 11.4 18.6 14.6 C18.6 18.4 15.6 21.4 12 21.4 C8.4 21.4 5.4 18.4 5.4 14.6 C5.4 11.4 8 8 12 2.4 Z" fill="#5fe0d0" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M12 9 C14 11.8 15.2 13.4 15.2 15 C15.2 16.8 13.8 18.2 12 18.2 C10.2 18.2 8.8 16.8 8.8 15 C8.8 13.4 10 11.8 12 9 Z" fill="#e8fffb" />
          <Circle cx="9.6" cy="13" r="1" fill="#ffffff" />
        </>
      );
    case "eye":
      return (
        <>
          <Path
            d="M1.8 12 C5 6.4 8.4 4.6 12 4.6 C15.6 4.6 19 6.4 22.2 12 C19 17.6 15.6 19.4 12 19.4 C8.4 19.4 5 17.6 1.8 12 Z"
            fill="#2a1450"
            stroke={INK}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <Circle cx="12" cy="12" r="5.6" fill="#b884ff" stroke={INK} strokeWidth={1} />
          <Path d="M12 7.2 C13.2 9.4 13.2 14.6 12 16.8 C10.8 14.6 10.8 9.4 12 7.2 Z" fill="#14082b" />
          <Circle cx="14.2" cy="9.8" r="1.1" fill="#ffffff" />
        </>
      );

    // Hourglass with blue sand: time away (offline speed).
    case "hourglass":
      return (
        <>
          <Path
            d="M7 5.1 H17 C17 9 14 10.6 12.9 12 C14 13.4 17 15 17 18.9 H7 C7 15 10 13.4 11.1 12 C10 10.6 7 9 7 5.1 Z"
            fill="#bfe9ff"
            fillOpacity={0.3}
            stroke={INK}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <Path d="M9.2 7.6 H14.8 C14.2 9.2 12.8 10.3 12 11.3 C11.2 10.3 9.8 9.2 9.2 7.6 Z" fill="#6fd3ff" />
          <Path d="M8.4 18.7 C8.8 16.4 10.8 15.2 12 14.8 C13.2 15.2 15.2 16.4 15.6 18.7 Z" fill="#6fd3ff" />
          <Path d="M12 11.4 V14.8" stroke="#6fd3ff" strokeWidth={0.9} />
          <Rect x="4.8" y="2.4" width="14.4" height="2.8" rx="1.3" fill="#f8c24a" stroke="#8a5a12" strokeWidth={1.1} />
          <Rect x="4.8" y="18.8" width="14.4" height="2.8" rx="1.3" fill="#f8c24a" stroke="#8a5a12" strokeWidth={1.1} />
        </>
      );

    // Two horned figures: a small party.
    case "companions":
      return (
        <G stroke={INK} strokeWidth={STROKE} strokeLinejoin="round">
          <Circle cx="15.6" cy="8" r="3.2" fill="#8f86b8" />
          <Path d="M10 20.4 C10 15.9 12.6 13.2 15.6 13.2 C18.6 13.2 21.2 15.9 21.2 20.4 Z" fill="#8f86b8" />
          <Path d="M6.8 6.6 L6 4 L8.2 5.6 Z M11.4 6.6 L12.2 4 L10 5.6 Z" fill="#f8c24a" strokeWidth={0.9} />
          <Circle cx="9.1" cy="9.4" r="3.7" fill="#d9d2f5" />
          <Path d="M2.6 21 C2.6 16.2 5.6 14 9.1 14 C12.6 14 15.6 16.2 15.6 21 Z" fill="#d9d2f5" />
        </G>
      );

    // Faceted relic gem.
    case "relics":
      return (
        <>
          <Path d="M7 3.2 H17 L21.2 9 L12 21.2 L2.8 9 Z" fill="#a46cff" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d="M7 3.2 L9.6 9 H14.4 L17 3.2 Z" fill="#d4b4ff" />
          <Path d="M2.8 9 H21.2 M9.6 9 L12 21.2 L14.4 9" stroke="#e8d6ff" strokeWidth={0.9} fill="none" />
          <Path d="M7 3.2 H17 L21.2 9 L12 21.2 L2.8 9 Z" fill="none" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
        </>
      );

    // Rising bars.
    case "stats":
      return (
        <>
          <Rect x="3.4" y="13" width="4.6" height="8" rx="1.2" fill="#8fffd2" stroke={INK} strokeWidth={1.1} />
          <Rect x="9.7" y="8.4" width="4.6" height="12.6" rx="1.2" fill="#8ff7ff" stroke={INK} strokeWidth={1.1} />
          <Rect x="16" y="3.8" width="4.6" height="17.2" rx="1.2" fill="#f8d987" stroke={INK} strokeWidth={1.1} />
        </>
      );

    case "settings":
      return (
        <>
          <Path d={GEAR} fill="#b9aee3" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />
          <Circle cx="12" cy="12" r="3.2" fill={INK} />
          <Circle cx="12" cy="12" r="1.4" fill="#7f73ad" />
        </>
      );

    // Impact burst: "enemies defeated".
    case "defeated":
      return (
        <>
          <Path d="M12 3 L13.6 8.4 L19 6.6 L15.6 11 L20.6 13.6 L14.8 14.2 L15.6 19.6 L12 15.6 L8.4 19.6 L9.2 14.2 L3.4 13.6 L8.4 11 L5 6.6 L10.4 8.4 Z" fill="#ff784f" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
          <Path d="M12 7.4 L12.9 10.4 L16 11.6 L12.9 12.8 L12 15.8 L11.1 12.8 L8 11.6 L11.1 10.4 Z" fill="#ffe6a8" />
        </>
      );
  }
}
