// The opening: a title screen, then a three-panel origin comic, full screen,
// each panel drifting (a slow pan and zoom) while its lines fade in one by
// one, with Kindle stepping in on the last two. Shown once per device before
// the egg is chosen (prefs.introSeen); Settings can replay the comic. Tap to
// show the rest of a panel's lines, tap again for the next; Skip any time.

import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, SafeAreaView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { uiTheme } from "../../constants/theme";
import Kindle, { type KindleMood } from "./Kindle";
import KindleSays from "./KindleSays";

// Each panel drifts from one framing to another: scale and a pan (fractions of the screen).
type Drift = { from: [number, number, number]; to: [number, number, number] };
type Panel = { image: ImageSourcePropType; lines: string[]; kindle?: { mood: KindleMood; line: string }; drift: Drift };

// The title key art (MIDJOURNEY_PROMPTS §9): the egg on its pedestal sits in the
// middle, so the logo goes at the top and the buttons at the bottom.
const TITLE_ART: ImageSourcePropType = require("../../../assets/title/title-art.webp");

const PANELS: Panel[] = [
  {
    image: require("../../../assets/comic/ComicIntroPanel1.png"),
    lines: ["In your world, your story ended.", "The last thing you felt was the dark, and falling..."],
    drift: { from: [1.25, 0, -0.04], to: [1.1, 0, 0.04] }
  },
  {
    image: require("../../../assets/comic/ComicIntroPanel3.webp"),
    lines: ["...into the sealed dark of the Warden's Vault,", "where the Elder Wyrm hid her last eggs."],
    kindle: { mood: "surprised", line: "Oh! A soul! You actually came! I'm Kindle, her last spark. I watch over the eggs." },
    drift: { from: [1.15, 0, -0.06], to: [1.25, 0, -0.1] }
  },
  {
    image: require("../../../assets/comic/ComicIntroPanel4.webp"),
    lines: ["You won't wake as a hero.", "You'll wake as a dragon."],
    kindle: { mood: "excited", line: "Shadow Minions are gathering, but we'll get you strong first. Come on, pick your egg!" },
    drift: { from: [1.15, 0.06, 0], to: [1.15, -0.06, 0] }
  }
];

const DRIFT_MS = 9000;
const LINE_MS = 1100;

export default function IntroFlow({ onDone, comicOnly = false }: { onDone: (signIn?: boolean) => void; comicOnly?: boolean }) {
  // -1 = title screen, 0..2 = comic panels.
  const [step, setStep] = useState(comicOnly ? 0 : -1);
  return step === -1 ? <Title onBegin={() => setStep(0)} onSignIn={() => onDone(true)} /> : <Comic key={step} step={step} onNext={() => (step >= PANELS.length - 1 ? onDone() : setStep(step + 1))} onSkip={() => onDone()} last={step === PANELS.length - 1} comicOnly={comicOnly} />;
}

function Title({ onBegin, onSignIn }: { onBegin: () => void; onSignIn: () => void }) {
  const { width, height } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    const d = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 14000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 14000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    d.start();
    b.start();
    return () => {
      d.stop();
      b.stop();
    };
  }, [fade, drift, bob]);
  const w = Math.min(width, 560);
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <Animated.Image
        source={TITLE_ART}
        resizeMode="cover"
        style={[{ position: "absolute", left: 0, top: 0, width, height }, { opacity: fade, transform: [{ scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1.12] }) }] }]}
      />
      <LinearGradient colors={["rgba(7,5,13,0.85)", "rgba(7,5,13,0.15)", "rgba(7,5,13,0)", "rgba(7,5,13,0.35)", "rgba(7,5,13,0.92)"]} locations={[0, 0.28, 0.5, 0.72, 1]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.titleWrap, { width: w, opacity: fade }]}>
        <View style={styles.logoBlock}>
          <Text style={styles.kicker}>A SOUL. AN EGG. A NEW WORLD.</Text>
          <Text style={styles.logo}>Reborn</Text>
          <Text style={[styles.logo, styles.logo2]}>as a Dragon</Text>
        </View>
        <Animated.View style={{ alignSelf: "flex-start", marginBottom: 6, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
          <Kindle size={64} mood="happy" />
        </Animated.View>
        <Pressable onPress={onBegin} style={styles.primary} accessibilityRole="button">
          <Text style={styles.primaryText}>Begin</Text>
        </Pressable>
        <Pressable onPress={onSignIn} style={styles.secondary} accessibilityRole="button">
          <Text style={styles.secondaryText}>I already have a dragon</Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

function Comic({ step, onNext, onSkip, last, comicOnly }: { step: number; onNext: () => void; onSkip: () => void; last: boolean; comicOnly: boolean }) {
  const { width, height } = useWindowDimensions();
  const panel = PANELS[step];
  const parts = panel.lines.length + (panel.kindle ? 1 : 0);
  const [shown, setShown] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const lineFades = useRef(Array.from({ length: parts }, () => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    Animated.timing(drift, { toValue: 1, duration: DRIFT_MS, easing: Easing.out(Easing.sin), useNativeDriver: true }).start();
    // The lines come in one by one.
    const timers = lineFades.map((_, i) => setTimeout(() => setShown((n) => Math.max(n, i + 1)), 600 + i * LINE_MS));
    return () => timers.forEach(clearTimeout);
  }, [fade, drift, lineFades]);
  useEffect(() => {
    lineFades.forEach((a, i) => {
      if (i < shown) Animated.timing(a, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    });
  }, [shown, lineFades]);

  const tap = () => (shown < parts ? setShown(parts) : onNext());
  const { from, to } = panel.drift;
  const size = Math.max(width, height);
  const allIn = shown >= parts;
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Pressable style={StyleSheet.absoluteFill} onPress={tap} accessibilityRole="button" accessibilityLabel={allIn ? (last ? "Choose your egg" : "Next panel") : "Show the rest"}>
        <Animated.Image
          source={panel.image}
          resizeMode="cover"
          style={{
            position: "absolute",
            width: size,
            height: size,
            left: (width - size) / 2,
            top: (height - size) / 2,
            opacity: fade,
            transform: [
              { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [from[1] * width, to[1] * width] }) },
              { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [from[2] * height, to[2] * height] }) },
              { scale: drift.interpolate({ inputRange: [0, 1], outputRange: [from[0], to[0]] }) }
            ]
          }}
        />
        <LinearGradient colors={["rgba(7,5,13,0.55)", "rgba(7,5,13,0)", "rgba(7,5,13,0.25)", "rgba(7,5,13,0.96)"]} locations={[0, 0.16, 0.45, 0.82]} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={styles.comicWrap}>
          <View style={styles.topRow}>
            <View style={styles.dots}>
              {PANELS.map((_, i) => (
                <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
              ))}
            </View>
            {!last || comicOnly ? (
              <Pressable onPress={onSkip} hitSlop={12} accessibilityRole="button">
                <Text style={styles.skip}>Skip</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={[styles.textBlock, { maxWidth: 560 }]}>
            {panel.lines.map((line, i) => (
              <Animated.Text key={i} style={[styles.narration, { opacity: lineFades[i], transform: [{ translateY: lineFades[i].interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
                {line}
              </Animated.Text>
            ))}
            {panel.kindle ? (
              <Animated.View style={{ opacity: lineFades[panel.lines.length], transform: [{ translateY: lineFades[panel.lines.length].interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
                <KindleSays mood={panel.kindle.mood}>{panel.kindle.line}</KindleSays>
              </Animated.View>
            ) : null}
            {last && !comicOnly ? (
              <Animated.View style={{ opacity: allIn ? 1 : 0 }} pointerEvents={allIn ? "auto" : "none"}>
                <Pressable onPress={onNext} style={styles.primary} accessibilityRole="button">
                  <Text style={styles.primaryText}>Choose your egg</Text>
                </Pressable>
              </Animated.View>
            ) : (
              <Text style={[styles.tap, !allIn && { opacity: 0 }]}>Tap to continue</Text>
            )}
          </View>
        </SafeAreaView>
      </Pressable>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#07050d", alignItems: "center", overflow: "hidden" },
  titleWrap: { flex: 1, alignItems: "center", padding: 24, paddingBottom: 18 },
  logoBlock: { alignItems: "center", marginTop: 30, marginBottom: "auto" },
  kicker: { color: "#cdb6ff", fontSize: 11, fontWeight: "800", letterSpacing: 3, marginBottom: 10 },
  logo: { color: "#fff", fontSize: 52, fontWeight: "900", letterSpacing: 1, lineHeight: 56, textShadowColor: "#8c5cff", textShadowRadius: 18 },
  logo2: { color: c.gold, textShadowColor: "#ff9a3c" },
  primary: { backgroundColor: "#b98cff", borderRadius: 14, paddingVertical: 14, paddingHorizontal: 40, alignItems: "center", alignSelf: "stretch" },
  primaryText: { color: "#1a1030", fontSize: 17, fontWeight: "900" },
  secondary: { paddingVertical: 14, alignItems: "center", alignSelf: "stretch" },
  secondaryText: { color: "#d9ccff", fontSize: 14, fontWeight: "700", textDecorationLine: "underline" },
  comicWrap: { flex: 1, width: "100%", alignItems: "center" },
  topRow: { flexDirection: "row", alignSelf: "stretch", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 12 },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.25)" },
  dotOn: { backgroundColor: "#b98cff", width: 22 },
  skip: { color: "#e6dcff", fontSize: 14, fontWeight: "800" },
  textBlock: { marginTop: "auto", width: "100%", padding: 18, paddingBottom: 26, gap: 10 },
  narration: { color: "#f3eeff", fontSize: 19, lineHeight: 26, fontStyle: "italic", textAlign: "center", textShadowColor: "#000", textShadowRadius: 8 },
  tap: { color: "rgba(255,255,255,0.55)", fontSize: 12, textAlign: "center", marginTop: 6 }
});
