// The Evolve, played full screen (players asked for a proper moment, "like
// Pokemon"): the old form glows and turns to a white shape, light rising
// round it; the shape then flickers between the old form and the new one,
// faster and faster; a flash and rings burst out, and the new form springs
// in in colour, light rays turning behind it, with its name. About six
// seconds; tap to skip. Drawn in code over the forms' own art.

import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Defs, Path, RadialGradient, Stop } from "react-native-svg";
import DragonImage from "../../components/DragonImage";
import type { IdleElement } from "../idleConfig";
import { currentFormName } from "../idleForms";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import { cue } from "../feedback";
import { SoftGlow } from "./EggHatch";

export type EvolveForm = { element: IdleElement | null; tier: number; evolvePath?: number[] };

// The flicker between the two shapes: how long each one shows (ms), quicker and quicker.
const FLICKER = [420, 360, 300, 250, 210, 175, 145, 120, 100, 85, 72, 62, 54, 48];
const MOTES = 14;
const RAYS = 12;

function Form({ form, size, white }: { form: EvolveForm; size: number; white?: boolean }) {
  const look = dragonLook(form);
  return (
    <DragonImage
      element={dragonElement(form.element)}
      stage={tierArt(form.tier).stage}
      dragonClass={look.dragonClass}
      path={look.path}
      size={size}
      style={white ? { tintColor: "#ffffff" } : undefined}
    />
  );
}

export default function EvolveCeremony({ from, to, color, onDone }: { from: EvolveForm; to: EvolveForm; color: string; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(280, width * 0.7);
  const shade = useRef(new Animated.Value(0)).current; // backdrop in
  const charge = useRef(new Animated.Value(0)).current; // old form whitening, glow building
  const swap = useRef(new Animated.Value(0)).current; // 0: old shape, 1: new shape
  const flash = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current; // rings and sparks
  const reveal = useRef(new Animated.Value(0)).current; // new form, in colour
  const spin = useRef(new Animated.Value(0)).current; // the rays
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    const flicker = FLICKER.map((ms, i) => Animated.timing(swap, { toValue: i % 2 === 0 ? 1 : 0, duration: Math.min(40, ms / 3), useNativeDriver: true })).flatMap((a, i) => [a, Animated.delay(FLICKER[i])]);
    Animated.sequence([
      Animated.timing(shade, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.timing(charge, { toValue: 1, duration: 1100, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ...flicker,
      // It settles on the new shape.
      Animated.timing(swap, { toValue: 1, duration: 40, useNativeDriver: true })
    ]).start(({ finished }) => {
      if (!finished) return;
      cue("hatch");
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })).start();
      Animated.parallel([
        Animated.sequence([
          Animated.timing(flash, { toValue: 1, duration: 110, useNativeDriver: true }),
          Animated.timing(flash, { toValue: 0, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: true })
        ]),
        Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([Animated.delay(80), Animated.spring(reveal, { toValue: 1, friction: 5, tension: 55, useNativeDriver: true })])
      ]).start();
    });
    const total = 350 + 1100 + FLICKER.reduce((a, b) => a + b + Math.min(40, b / 3), 0) + 2600;
    const t = setTimeout(finish, total);
    return () => clearTimeout(t);
    // One run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromName = currentFormName(from);
  const toName = currentFormName(to);
  const cx = width / 2;
  const cy = height * 0.44;
  const box = { position: "absolute" as const, left: cx - size / 2, top: cy - size / 2, width: size, height: size };

  // Before the reveal: the old form in colour, whitening as it charges; then the two white shapes trading places.
  const oldColour = Animated.multiply(shade, charge.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const oldWhite = Animated.multiply(charge, swap.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const newWhite = Animated.multiply(swap, reveal.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" }));
  const pulse = charge.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const newScale = swap.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] });
  const gone = burst.interpolate({ inputRange: [0, 0.02], outputRange: [1, 0], extrapolate: "clamp" });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const raysPath = Array.from({ length: RAYS }, (_, i) => {
    const a = (i / RAYS) * Math.PI * 2;
    const w = Math.PI / RAYS / 2.2;
    const p = (r: number, t: number) => `${50 + Math.cos(t) * r} ${50 + Math.sin(t) * r}`;
    return `M50 50 L${p(50, a - w)} L${p(50, a + w)} Z`;
  }).join(" ");

  return (
    <Pressable onPress={finish} style={[StyleSheet.absoluteFill, styles.top]} accessibilityRole="button" accessibilityLabel="Skip">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#07040f", opacity: Animated.multiply(shade, 0.92) }]} />

      {/* The glow building behind, then the light it bursts into. */}
      <Animated.View style={[styles.abs, { left: cx - 170, top: cy - 170, opacity: Animated.multiply(gone, charge), transform: [{ scale: charge.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.35] }) }] }]}>
        <SoftGlow color={color} size={340} />
      </Animated.View>
      <Animated.View style={[styles.abs, { left: cx - width * 0.7, top: cy - width * 0.7, width: width * 1.4, height: width * 1.4, opacity: reveal.interpolate({ inputRange: [0, 0.3], outputRange: [0, 0.75], extrapolate: "clamp" }), transform: [{ rotate }] }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="rays" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0.1" stopColor="#ffffff" stopOpacity={0.7} />
              <Stop offset="0.3" stopColor={color} stopOpacity={0.55} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Path d={raysPath} fill="url(#rays)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.abs, { left: cx - 170, top: cy - 170, opacity: burst.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0.55] }), transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.6] }) }] }]}>
        <SoftGlow color={color} size={340} />
      </Animated.View>

      {/* Motes of light rising round it while it charges. */}
      {Array.from({ length: MOTES }, (_, i) => {
        const x = cx + Math.sin(i * 2.4) * size * 0.55;
        const y0 = cy + size * 0.4 + (i % 4) * 12;
        const lo = (i % 5) * 0.12;
        return (
          <Animated.View
            key={i}
            style={[
              styles.mote,
              {
                left: x - 4,
                top: y0,
                backgroundColor: i % 2 ? "#ffffff" : color,
                opacity: Animated.multiply(gone, charge.interpolate({ inputRange: [0, lo, Math.min(0.99, lo + 0.35), 1], outputRange: [0, 0, 1, 0.6] })),
                transform: [{ translateY: charge.interpolate({ inputRange: [0, 1], outputRange: [0, -size * (0.7 + (i % 3) * 0.2)] }) }]
              }
            ]}
          />
        );
      })}

      {/* The old form, whitening; the two white shapes flickering. */}
      <Animated.View style={[box, { opacity: Animated.multiply(gone, oldColour), transform: [{ scale: pulse }] }]}>
        <Form form={from} size={size} />
      </Animated.View>
      <Animated.View style={[box, { opacity: Animated.multiply(gone, oldWhite), transform: [{ scale: pulse }] }]}>
        <Form form={from} size={size} white />
      </Animated.View>
      <Animated.View style={[box, { opacity: newWhite, transform: [{ scale: Animated.add(newScale, reveal.interpolate({ inputRange: [0, 1], outputRange: [0, -0.08] })) }] }]}>
        <Form form={to} size={size} white />
      </Animated.View>

      {/* Rings punching out at the burst. */}
      {[0, 1].map((k) => (
        <Animated.View
          key={`r${k}`}
          style={[
            styles.ring,
            {
              left: cx - size * 0.5,
              top: cy - size * 0.5,
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: k ? "#ffffff" : color,
              opacity: burst.interpolate({ inputRange: [0, 0.05 + k * 0.1, 0.8, 1], outputRange: [0, 1, 0.1, 0], extrapolate: "clamp" }),
              transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.2 + k * 0.6] }) }]
            }
          ]}
        />
      ))}

      {/* The new form, in colour. */}
      <Animated.View style={[box, { opacity: reveal.interpolate({ inputRange: [0, 0.25], outputRange: [0, 1], extrapolate: "clamp" }), transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
        <Form form={to} size={size} />
      </Animated.View>

      {/* Words: evolving, then the new name. */}
      <Animated.View style={[styles.words, { top: cy + size * 0.55, opacity: Animated.multiply(shade, gone) }]}>
        <Text style={styles.small}>{fromName} is evolving...</Text>
      </Animated.View>
      <Animated.View style={[styles.words, { top: cy + size * 0.55, opacity: reveal.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: "clamp" }), transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
        <Text style={styles.small}>It evolved into</Text>
        <Text style={[styles.name, { color }]}>{toName}!</Text>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#fffdf2", opacity: flash }]} />
      <View style={styles.skipBox} pointerEvents="none">
        <Text style={styles.skip}>Tap to skip</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { zIndex: 50, elevation: 50 },
  abs: { position: "absolute" },
  mote: { position: "absolute", width: 8, height: 8, borderRadius: 4 },
  ring: { position: "absolute", borderWidth: 4 },
  words: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  small: { color: "#ece6ff", fontSize: 16, fontWeight: "700", textShadowColor: "#000", textShadowRadius: 6 },
  name: { fontSize: 30, fontWeight: "900", marginTop: 2, textShadowColor: "#000", textShadowRadius: 10 },
  skipBox: { position: "absolute", bottom: 28, left: 0, right: 0, alignItems: "center" },
  skip: { color: "rgba(255,255,255,0.5)", fontSize: 12 }
});
