// Kindle speaking: its portrait beside a speech bubble. Used on the egg
// screen, in the intro and for in-game tips.

import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { uiTheme } from "../../constants/theme";
import Kindle, { KINDLE_COLOR, type KindleMood } from "./Kindle";

export default function KindleSays({
  children,
  mood = "happy",
  color = KINDLE_COLOR,
  size = 58,
  name = true,
  style
}: {
  children: ReactNode;
  mood?: KindleMood;
  color?: string;
  size?: number;
  name?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  // Pop in again whenever the line changes.
  const key = typeof children === "string" ? children : mood;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }).start();
  }, [key, pop]);
  return (
    <View style={[styles.row, style]}>
      {size > 0 ? <Kindle size={size} mood={mood} color={color} /> : null}
      <Animated.View style={[styles.bubble, { borderColor: color, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
        {size > 0 ? <View style={[styles.tail, { borderRightColor: color }]} /> : null}
        {name ? <Text style={[styles.name, { color }]}>Kindle</Text> : null}
        {typeof children === "string" ? <Text style={styles.text}>{children}</Text> : children}
      </Animated.View>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  bubble: { flex: 1, backgroundColor: "rgba(20,14,36,0.95)", borderWidth: 1.5, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 12, gap: 2 },
  tail: { position: "absolute", left: -9, top: "50%", marginTop: -7, width: 0, height: 0, borderTopWidth: 7, borderBottomWidth: 7, borderRightWidth: 9, borderTopColor: "transparent", borderBottomColor: "transparent" },
  name: { fontSize: 11, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase" },
  text: { color: c.text, fontSize: 13.5, lineHeight: 19 }
});
