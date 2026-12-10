// An elemental spirit: a glowing wisp in its element's colour, with a soft
// halo, a bright core, two eyes and a flickering tail. Drawn in code (SVG).
// `growth` (0 hatchling, 1 drake, 2 young) makes it brighter and adds sparks.

import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";
import type { IdleElement } from "../idleConfig";

export const SPIRIT_COLORS: Record<IdleElement, { glow: string; core: string; deep: string }> = {
  fire: { glow: "#ff8a3c", core: "#fff1c2", deep: "#c2361a" },
  water: { glow: "#5fc8ff", core: "#e8fbff", deep: "#1d5fb8" },
  earth: { glow: "#9bd45a", core: "#f2ffd8", deep: "#3f7a24" },
  light: { glow: "#ffe27a", core: "#fffdf0", deep: "#c99a1e" },
  dark: { glow: "#b07cff", core: "#f3e8ff", deep: "#4a2390" }
};

// Tail shapes per element: flame, droplet, leaf, star point, wisp curl.
const TAIL: Record<IdleElement, string> = {
  fire: "M50 62 C40 74 44 86 36 96 C52 90 58 80 56 66 Z",
  water: "M50 64 C44 76 46 88 50 96 C54 88 56 76 50 64 Z",
  earth: "M48 64 C36 72 34 86 40 94 C50 88 56 76 52 64 Z",
  light: "M50 62 L44 80 L50 96 L56 80 Z",
  dark: "M52 62 C62 72 58 84 46 90 C40 93 36 90 38 86 C48 84 52 76 48 66 Z"
};

export default function SpiritWisp({
  element,
  size,
  growth = 0,
  animate = true,
  dim = false
}: {
  element: IdleElement;
  size: number;
  growth?: number;
  animate?: boolean;
  dim?: boolean;
}) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animate, pulse]);
  const c = SPIRIT_COLORS[element];
  const id = `w-${element}`;
  const halo = 0.45 + growth * 0.15;
  return (
    <View style={{ width: size, height: size, opacity: dim ? 0.35 : 1 }}>
      {/* Halo pulses behind the body */}
      <Animated.View
        style={{
          position: "absolute",
          width: size,
          height: size,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [halo * 0.7, halo] }),
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }]
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`${id}-halo`} cx="50%" cy="48%" r="50%">
              <Stop offset="0" stopColor={c.glow} stopOpacity="0.9" />
              <Stop offset="1" stopColor={c.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="48" r="48" fill={`url(#${id}-halo)`} />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
        <Defs>
          <RadialGradient id={`${id}-body`} cx="45%" cy="40%" r="60%">
            <Stop offset="0" stopColor={c.core} />
            <Stop offset="0.45" stopColor={c.glow} />
            <Stop offset="1" stopColor={c.deep} />
          </RadialGradient>
        </Defs>
        <Path d={TAIL[element]} fill={c.glow} opacity={0.85} />
        <Circle cx="50" cy="46" r="20" fill={`url(#${id}-body)`} />
        <Ellipse cx="44" cy="38" rx="6" ry="4" fill="#fff" opacity={0.55} />
        {/* Eyes */}
        <Ellipse cx="43" cy="47" rx="3" ry="4.2" fill="#1a1030" />
        <Ellipse cx="57" cy="47" rx="3" ry="4.2" fill="#1a1030" />
        <Circle cx="44" cy="45.5" r="1.2" fill="#fff" />
        <Circle cx="58" cy="45.5" r="1.2" fill="#fff" />
        {/* Sparks once grown */}
        {growth >= 1 ? (
          <>
            <Circle cx="24" cy="30" r="2.4" fill={c.core} />
            <Circle cx="78" cy="58" r="2" fill={c.core} />
          </>
        ) : null}
        {growth >= 2 ? (
          <>
            <Circle cx="76" cy="24" r="2.6" fill={c.core} />
            <Circle cx="22" cy="64" r="2" fill={c.core} />
            <Circle cx="50" cy="14" r="1.8" fill={c.core} />
          </>
        ) : null}
      </Svg>
    </View>
  );
}
