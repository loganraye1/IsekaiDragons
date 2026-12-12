// The egg, tapped open and hatching, all drawn over the egg's own picture so
// it never swaps to a different painting: glowing cracks that spread with
// each tap (EggCracks), then the hatch (EggHatch): the egg shakes harder and
// glows, a flash, shell pieces fly, and the hatchling pops out with its name.

import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import DragonImage from "../../components/DragonImage";
import type { IdleElement } from "../idleConfig";
import { currentFormName } from "../idleForms";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import { cue } from "../feedback";

// Cracks in a 100x100 box over the egg's middle; each stage adds the next ones.
const CRACKS: string[][] = [
  [],
  ["M50 37 L48 41 L50 44 L46 48 L49 52 L47 56"],
  ["M50 37 L48 41 L50 44 L46 48 L49 52 L47 56 L49 60", "M49 52 L54 54 L56 58 L60 60", "M46 48 L42 49 L40 53"],
  ["M50 37 L48 41 L50 44 L46 48 L49 52 L47 56 L49 60 L47 65", "M49 52 L54 54 L56 58 L60 60 L63 64", "M46 48 L42 49 L40 53 L37 56", "M50 37 L53 34 L56 35 L58 32", "M49 60 L44 62 L42 66", "M56 58 L58 54"]
];

/** A soft round glow (fades to nothing at the edge), sized to its box. */
export function SoftGlow({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="g" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity={0.95} />
          <Stop offset="0.45" stopColor={color} stopOpacity={0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="50" r="50" fill="url(#g)" />
    </Svg>
  );
}

export function EggCracks({ stage, color, size }: { stage: number; color: string; size: number }) {
  const paths = CRACKS[Math.max(0, Math.min(3, stage))];
  if (!paths.length) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill} pointerEvents="none">
      {paths.map((d, i) => (
        <Path key={`g${i}`} d={d} stroke={color} strokeOpacity={0.5} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {paths.map((d, i) => (
        <Path key={`c${i}`} d={d} stroke="#ffe9a8" strokeWidth={0.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

const SHARDS = 9;

export function EggHatch({ element, egg, color, onDone }: { element: IdleElement; egg: ImageSourcePropType; color: string; onDone: () => void }) {
  const shake = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    // Shakes that get faster and wider, with the glow building.
    const wobble = (ms: number) =>
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: ms, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: ms * 2, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: ms, useNativeDriver: true })
      ]);
    Animated.parallel([
      Animated.sequence([wobble(90), Animated.delay(160), wobble(70), Animated.delay(90), wobble(50), wobble(40), wobble(35)]),
      Animated.timing(glow, { toValue: 1, duration: 1250, easing: Easing.in(Easing.quad), useNativeDriver: true })
    ]).start(() => {
      cue("hatch");
      Animated.parallel([
        Animated.sequence([
          Animated.timing(flash, { toValue: 1, duration: 120, useNativeDriver: true }),
          Animated.timing(flash, { toValue: 0, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true })
        ]),
        Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([Animated.delay(150), Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true })])
      ]).start();
    });
    const t = setTimeout(finish, 4200);
    return () => clearTimeout(t);
    // One run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const look = dragonLook({ element, tier: 0, evolvePath: [] });
  const name = currentFormName({ element, tier: 0, evolvePath: [] });
  const amp = glow.interpolate({ inputRange: [0, 1], outputRange: [5, 14] });
  const rotate = Animated.multiply(shake, amp).interpolate({ inputRange: [-14, 14], outputRange: ["-14deg", "14deg"] });
  const eggGone = burst.interpolate({ inputRange: [0, 0.05], outputRange: [1, 0], extrapolate: "clamp" });

  return (
    <Pressable onPress={finish} style={styles.stage} accessibilityRole="button" accessibilityLabel="Skip">
      {/* The glow behind the egg, then the light it bursts into. */}
      <Animated.View style={[styles.glow, { opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.5] }) }] }]}>
        <SoftGlow color={color} size={300} />
      </Animated.View>
      <Animated.View style={[styles.glow, { opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0.45] }), transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }] }]}>
        <SoftGlow color={color} size={300} />
      </Animated.View>

      <Animated.View style={{ opacity: eggGone, transform: [{ rotate }] }}>
        <View style={styles.eggBox}>
          <Image source={egg} resizeMode="contain" style={styles.egg} />
          <EggCracks stage={3} color={color} size={230} />
        </View>
      </Animated.View>

      {/* Shell pieces flying out. */}
      {Array.from({ length: SHARDS }, (_, i) => {
        const a = (i / SHARDS) * Math.PI * 2 + 0.3;
        const dist = 150 + (i % 3) * 40;
        return (
          <Animated.View
            key={i}
            style={[
              styles.shard,
              {
                backgroundColor: i % 2 ? color : "#f6ead2",
                opacity: burst.interpolate({ inputRange: [0, 0.05, 0.8, 1], outputRange: [0, 1, 0.8, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * dist] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * dist + 60] }) },
                  { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${(i % 2 ? 1 : -1) * (200 + i * 40)}deg`] }) }
                ]
              }
            ]}
          />
        );
      })}

      {/* The hatchling. */}
      <Animated.View style={[styles.baby, { opacity: pop.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: "clamp" }), transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]}>
        <DragonImage element={dragonElement(element)} stage={tierArt(0).stage} dragonClass={look.dragonClass} path={look.path} size={250} />
        <Text style={[styles.name, { color }]}>{name}</Text>
        <Text style={styles.sub}>It hatched!</Text>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fffdf2", opacity: flash }]} />
      <Text style={styles.skip}>Tap to skip</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { height: 560, alignItems: "center", justifyContent: "center" },
  glow: { position: "absolute", width: 300, height: 300 },
  eggBox: { width: 230, height: 230 },
  egg: { width: 230, height: 230 },
  shard: { position: "absolute", width: 18, height: 12, borderTopLeftRadius: 9, borderBottomRightRadius: 9 },
  baby: { position: "absolute", alignItems: "center" },
  name: { fontSize: 26, fontWeight: "900", marginTop: -6, textShadowColor: "#000", textShadowRadius: 8 },
  sub: { color: "#ece6ff", fontSize: 14, fontWeight: "700" },
  skip: { position: "absolute", bottom: 8, color: "rgba(255,255,255,0.5)", fontSize: 12 }
});
