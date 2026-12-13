// The top of a freshly forged piece's card: the piece springs out of a burst
// of light in its rarity's colour, sparks fly, and a grade says how well it
// rolled (playtesters wanted finds to feel different from each other). The
// better the roll, the grander: light rays turning behind it from a Great
// roll, gold rays and more sparks for a Perfect one. An "Upgrade!" badge
// shows when it beats the piece in that slot. Plays once per piece.

import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Path, RadialGradient, Stop } from "react-native-svg";
import GameIcon, { type IconName } from "./GameIcon";
import { SoftGlow } from "./EggHatch";

const RAYS = 10;
const rays = Array.from({ length: RAYS }, (_, i) => {
  const a = (i / RAYS) * Math.PI * 2;
  const w = Math.PI / RAYS / 2.4;
  const p = (r: number, t: number) => `${50 + Math.cos(t) * r} ${50 + Math.sin(t) * r}`;
  return `M50 50 L${p(50, a - w)} L${p(50, a + w)} Z`;
}).join(" ");

export default function ForgeReveal({ icon, title, color, grade, tier, better }: { icon: IconName; title: string; color: string; grade: string; tier: 0 | 1 | 2 | 3; better: boolean }) {
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 1, duration: 900 + tier * 150, easing: Easing.out(Easing.cubic), useNativeDriver: true })
    ]).start();
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 12000, easing: Easing.linear, useNativeDriver: true }));
    if (tier >= 2) loop.start();
    return () => loop.stop();
    // Once per piece (the card is keyed by the piece).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rayColor = tier === 3 ? "#ffd75e" : color;
  const sparks = 6 + tier * 4;
  return (
    <View style={styles.stage}>
      {tier >= 2 ? (
        <Animated.View style={[styles.rays, { opacity: pop.interpolate({ inputRange: [0, 1], outputRange: [0, tier === 3 ? 0.9 : 0.6] }), transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="fr" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0.1" stopColor="#ffffff" stopOpacity={0.6} />
                <Stop offset="0.35" stopColor={rayColor} stopOpacity={0.5} />
                <Stop offset="1" stopColor={rayColor} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Path d={rays} fill="url(#fr)" />
          </Svg>
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.glow, { opacity: burst.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0.55 + tier * 0.12] }), transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.1 + tier * 0.1] }) }] }]}>
        <SoftGlow color={color} size={150} />
      </Animated.View>
      {Array.from({ length: sparks }, (_, i) => {
        const a = (i / sparks) * Math.PI * 2 + 0.4;
        const far = 52 + (i % 3) * 14 + tier * 6;
        return (
          <Animated.View
            key={i}
            style={[
              styles.spark,
              {
                backgroundColor: i % 3 === 0 ? "#ffffff" : tier === 3 && i % 2 ? "#ffd75e" : color,
                opacity: burst.interpolate({ inputRange: [0, 0.05, 0.75, 1], outputRange: [0, 1, 0.6, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * far] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * far * 0.6] }) },
                  { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [1.3, 0.4] }) }
                ]
              }
            ]}
          />
        );
      })}
      <Animated.View style={[styles.iconBox, { borderColor: color, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }]}>
        <GameIcon name={icon} size={34} />
      </Animated.View>
      <Animated.Text style={[styles.title, { color, opacity: pop.interpolate({ inputRange: [0, 0.5], outputRange: [0, 1], extrapolate: "clamp" }) }]}>{title}</Animated.Text>
      <Animated.View style={[styles.chips, { opacity: burst.interpolate({ inputRange: [0, 0.3, 0.5], outputRange: [0, 0, 1], extrapolate: "clamp" }) }]}>
        <View style={[styles.chip, { borderColor: tier === 3 ? "#ffd75e" : color }, tier >= 2 && { backgroundColor: tier === 3 ? "rgba(255,215,94,0.22)" : "rgba(255,255,255,0.08)" }]}>
          <Text style={[styles.chipText, { color: tier === 3 ? "#ffd75e" : tier === 0 ? "rgba(255,255,255,0.6)" : "#fff" }]}>
            {[0, 1, 2].map((k) => (
              <Text key={k} style={{ color: k < tier ? (tier === 3 ? "#ffd75e" : color) : "rgba(255,255,255,0.22)" }}>★</Text>
            ))}
            {"  "}
            {grade}
          </Text>
        </View>
        {better ? (
          <View style={[styles.chip, styles.upgrade]}>
            <Text style={[styles.chipText, styles.upgradeText]}>Upgrade!</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { height: 132, alignItems: "center", justifyContent: "center", overflow: "hidden", marginHorizontal: -12, marginTop: -12, marginBottom: 2, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: "rgba(0,0,0,0.25)" },
  rays: { position: "absolute", width: 320, height: 320, top: -112 },
  glow: { position: "absolute", top: -26 },
  spark: { position: "absolute", top: 40, width: 6, height: 6, borderRadius: 3 },
  iconBox: { width: 56, height: 56, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(10,6,20,0.75)" },
  title: { marginTop: 6, fontSize: 16, fontWeight: "900", textShadowColor: "#000", textShadowRadius: 6 },
  chips: { flexDirection: "row", gap: 6, marginTop: 4 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  chipText: { fontSize: 11, fontWeight: "800" },
  upgrade: { borderColor: "#7dffa8", backgroundColor: "rgba(125,255,168,0.15)" },
  upgradeText: { color: "#7dffa8" }
});
