// Kindle's pointer: a pulsing gold ring around the thing to tap and a bouncing
// arrow beside it. Wrap the target; `on` switches it on (the rules for what to
// point at are in idleCoach.ts and idleHints.ts). Never catches taps.

import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

const GOLD = "#ffd25e";

export default function CoachMark({ on, children, from = "left", radius = 12, style }: { on: boolean; children: ReactNode; from?: "left" | "above" | "right"; radius?: number; style?: StyleProp<ViewStyle> }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    t.setValue(0);
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [on, t]);
  if (!on) return <View style={style}>{children}</View>;
  const wave = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] });
  const nudge = wave.interpolate({ inputRange: [0, 1], outputRange: [0, 7] });
  const arrowMove =
    from === "left" ? { transform: [{ translateX: nudge }] } : from === "right" ? { transform: [{ translateX: Animated.multiply(nudge, -1) }] } : { transform: [{ translateY: nudge }] };
  const arrowPlace: ViewStyle =
    from === "left" ? { left: -30, top: "50%", marginTop: -12 } : from === "right" ? { right: -30, top: "50%", marginTop: -12 } : { top: -30, left: "50%", marginLeft: -12 };
  const rotate = from === "left" ? "0deg" : from === "right" ? "180deg" : "90deg";
  return (
    <View style={style}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, borderWidth: 2.5, borderColor: GOLD, opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }
        ]}
      />
      <Animated.View pointerEvents="none" style={[styles.arrow, arrowPlace, arrowMove]}>
        <Svg width={24} height={24} viewBox="0 0 24 24" style={{ transform: [{ rotate }] }}>
          <Path d="M3 8 L13 8 L13 3 L22 12 L13 21 L13 16 L3 16 Z" fill={GOLD} stroke="#1e1235" strokeWidth={1.6} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  arrow: { position: "absolute", width: 24, height: 24, zIndex: 5 }
});
