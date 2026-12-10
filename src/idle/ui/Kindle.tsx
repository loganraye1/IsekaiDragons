// Kindle: the game's guide. A tiny wisp, the last spark of the Elder Wyrm's
// essence, left in the Warden's Vault to watch over the egg. Drawn in vector
// (original art), it bobs and flickers, and its face shows a mood. Its glow
// takes the color of the player's egg once one is chosen.

import { useEffect, useRef } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg";

export type KindleMood = "happy" | "excited" | "surprised" | "thinking" | "wink" | "calm";

export const KINDLE_COLOR = "#b98cff"; // before an egg is chosen: the Elder Wyrm's violet

/** Mix a hex color toward white (0..1). */
function lighten(hex: string, t: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const m = (v: number) => Math.round(v + (255 - v) * t);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

function Face({ mood }: { mood: KindleMood }) {
  const eye = "#1b1030";
  // Eyes: big and round; closed arcs for "happy"/"excited", a wink, wide for "surprised".
  const leftEye =
    mood === "happy" || mood === "excited" ? (
      <Path d="M36 58 Q42 51 48 58" stroke={eye} strokeWidth={4} fill="none" strokeLinecap="round" />
    ) : (
      <G>
        <Ellipse cx={42} cy={57} rx={mood === "surprised" ? 6.5 : 5.5} ry={mood === "surprised" ? 8 : 7} fill={eye} />
        <Circle cx={44} cy={54} r={2} fill="#fff" />
      </G>
    );
  const rightEye =
    mood === "happy" || mood === "excited" ? (
      <Path d="M60 58 Q66 51 72 58" stroke={eye} strokeWidth={4} fill="none" strokeLinecap="round" />
    ) : mood === "wink" ? (
      <Path d="M60 57 Q66 61 72 57" stroke={eye} strokeWidth={4} fill="none" strokeLinecap="round" />
    ) : (
      <G>
        <Ellipse cx={66} cy={57} rx={mood === "surprised" ? 6.5 : 5.5} ry={mood === "surprised" ? 8 : 7} fill={eye} />
        <Circle cx={68} cy={54} r={2} fill="#fff" />
      </G>
    );
  const mouth =
    mood === "surprised" ? (
      <Ellipse cx={54} cy={72} rx={4} ry={5} fill={eye} />
    ) : mood === "thinking" ? (
      <Path d="M48 72 Q54 70 60 73" stroke={eye} strokeWidth={3} fill="none" strokeLinecap="round" />
    ) : mood === "excited" ? (
      <Path d="M45 68 Q54 82 63 68 Z" fill={eye} />
    ) : mood === "calm" ? (
      <Path d="M49 70 Q54 74 59 70" stroke={eye} strokeWidth={3} fill="none" strokeLinecap="round" />
    ) : (
      <Path d="M46 68 Q54 78 62 68" stroke={eye} strokeWidth={3.5} fill="none" strokeLinecap="round" />
    );
  return (
    <G>
      {leftEye}
      {rightEye}
      {mouth}
      {/* Blush */}
      <Ellipse cx={34} cy={67} rx={5} ry={3} fill="#ff7aa8" opacity={0.45} />
      <Ellipse cx={74} cy={67} rx={5} ry={3} fill="#ff7aa8" opacity={0.45} />
    </G>
  );
}

export default function Kindle({ size = 72, mood = "happy", color = KINDLE_COLOR, still = false, style }: { size?: number; mood?: KindleMood; color?: string; still?: boolean; style?: StyleProp<ViewStyle> }) {
  const bob = useRef(new Animated.Value(0)).current;
  const flicker = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (still) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    const f = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
      ])
    );
    a.start();
    f.start();
    return () => {
      a.stop();
      f.stop();
    };
  }, [still, bob, flicker]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] });
  const scaleY = flicker.interpolate({ inputRange: [0, 1], outputRange: [1, mood === "excited" ? 1.06 : 1.03] });
  const core = lighten(color, 0.55);
  const glow = lighten(color, 0.2);
  return (
    <Animated.View style={[{ width: size, height: size, transform: [{ translateY }, { scaleY }] }, style]} pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 108 108">
        <Defs>
          <RadialGradient id="kAura" cx="50%" cy="58%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="kBody" cx="48%" cy="62%" r="62%">
            <Stop offset="0" stopColor={core} />
            <Stop offset="0.55" stopColor={glow} />
            <Stop offset="1" stopColor={color} />
          </RadialGradient>
        </Defs>
        {/* Soft aura */}
        <Circle cx={54} cy={62} r={50} fill="url(#kAura)" />
        {/* Flame wisps on top (the flickering tail) */}
        <Path d="M54 6 C60 18 70 22 66 34 C64 26 58 24 54 30 C50 24 44 26 42 34 C38 22 48 18 54 6 Z" fill={glow} opacity={0.9} />
        <Path d="M30 22 C34 30 40 32 38 40 C34 36 30 34 28 38 C26 32 28 26 30 22 Z" fill={color} opacity={0.7} />
        <Path d="M80 20 C80 28 86 30 82 40 C80 34 76 34 74 38 C74 30 78 26 80 20 Z" fill={color} opacity={0.7} />
        {/* Body: a round flame */}
        <Path d="M54 22 C76 30 90 48 88 66 C86 86 72 98 54 98 C36 98 22 86 20 66 C18 48 32 30 54 22 Z" fill="url(#kBody)" />
        {/* Shine */}
        <Ellipse cx={40} cy={42} rx={9} ry={5} fill="#fff" opacity={0.45} transform="rotate(-30 40 42)" />
        <Face mood={mood} />
        {/* Little arms */}
        <Path d="M22 70 Q12 66 14 58" stroke={glow} strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d={mood === "excited" ? "M86 66 Q98 56 94 46" : "M86 70 Q96 66 94 58"} stroke={glow} strokeWidth={5} fill="none" strokeLinecap="round" />
        {/* Sparkles when excited */}
        {mood === "excited" ? (
          <G fill="#fff">
            <Path d="M16 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
            <Path d="M94 26 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" />
          </G>
        ) : null}
      </Svg>
    </Animated.View>
  );
}

/** Kindle's portrait in a round frame, for speech bubbles. */
export function KindlePortrait({ size = 52, mood = "happy", color = KINDLE_COLOR }: { size?: number; mood?: KindleMood; color?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "rgba(0,0,0,0.35)", borderWidth: 1.5, borderColor: color, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <Kindle size={size * 1.05} mood={mood} color={color} />
    </View>
  );
}
