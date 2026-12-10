// The opening: a title screen, then the four-panel origin comic, with Kindle
// appearing in the Vault and introducing itself. Shown once per device before
// the egg is chosen (prefs.introSeen); Settings can replay the comic.
// Every step can be skipped.

import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, SafeAreaView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { uiTheme } from "../../constants/theme";
import Kindle, { type KindleMood } from "./Kindle";
import KindleSays from "./KindleSays";

type Panel = { image: ImageSourcePropType; narration: string; kindle?: { mood: KindleMood; line: string } };

const PANELS: Panel[] = [
  {
    image: require("../../../assets/comic/ComicIntroPanel1.png"),
    narration: "In your world, your story ended. The last thing you felt was the dark, and falling."
  },
  {
    image: require("../../../assets/comic/ComicIntroPanel2.png"),
    narration: "But you didn't end. Your soul was pulled across, into a world of magic, down into the sealed dark of the Warden's Vault."
  },
  {
    image: require("../../../assets/comic/ComicIntroPanel3.png"),
    narration: "Before the Elder Wyrm vanished into the Rift, she hid her last eggs here, a nursery, not a prison. And she left one small spark to watch over them.",
    kindle: { mood: "surprised", line: "Oh! Oh! A soul! You actually came!" }
  },
  {
    image: require("../../../assets/comic/ComicIntroPanel4.png"),
    narration: "You won't wake as a hero. You'll wake as a dragon. And out in the dark, Shadow Minions are already gathering to see if you're prey... or heir.",
    kindle: { mood: "thinking", line: "Don't worry about them yet. We'll get you strong first." }
  }
];

export default function IntroFlow({ onDone, comicOnly = false }: { onDone: (signIn?: boolean) => void; comicOnly?: boolean }) {
  // -1 = title screen, 0..3 = comic panels, 4 = Kindle says hello.
  const [step, setStep] = useState(comicOnly ? 0 : -1);
  const { width, height } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 480, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [step, fade]);
  const next = () => (step >= PANELS.length || (comicOnly && step === PANELS.length - 1) ? onDone() : setStep(step + 1));
  const w = Math.min(width, 560);

  if (step === -1) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <Image source={PANELS[1].image} style={[StyleSheet.absoluteFill, { opacity: 0.38 }]} resizeMode="cover" blurRadius={2} />
        <View style={styles.shade} />
        <Animated.View style={[styles.titleWrap, { width: w, opacity: fade }]}>
          <Text style={styles.kicker}>A SOUL. AN EGG. A NEW WORLD.</Text>
          <Text style={styles.logo}>Isekai</Text>
          <Text style={[styles.logo, styles.logo2]}>Dragons</Text>
          <Kindle size={110} mood="happy" style={{ marginVertical: 18 }} />
          <Pressable onPress={() => setStep(0)} style={styles.primary} accessibilityRole="button">
            <Text style={styles.primaryText}>Begin</Text>
          </Pressable>
          <Pressable onPress={() => onDone(true)} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>I already have a dragon</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    );
  }

  if (step >= PANELS.length) {
    return (
      <SafeAreaView style={styles.root}>
        <Pressable style={[styles.meet, { width: w }]} onPress={next} accessibilityRole="button" accessibilityLabel="Continue">
          <Animated.View style={{ opacity: fade, alignItems: "center", gap: 16, width: "100%" }}>
            <Kindle size={150} mood="excited" />
            <KindleSays mood="happy" size={0} style={{ width: "100%" }}>
              {"I'm Kindle, the last spark of the Elder Wyrm's flame! I'll be right beside you the whole way. First things first: five eggs wait in the Vault. Let's choose the one that feels like you!"}
            </KindleSays>
            <View style={styles.primary}>
              <Text style={styles.primaryText}>Let's go!</Text>
            </View>
          </Animated.View>
        </Pressable>
      </SafeAreaView>
    );
  }

  const panel = PANELS[step];
  const imgSize = Math.min(w - 24, height * 0.5);
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <Pressable style={[styles.panelWrap, { width: w }]} onPress={next} accessibilityRole="button" accessibilityLabel="Next panel">
        <View style={styles.topRow}>
          <View style={styles.dots}>
            {PANELS.map((_, i) => (
              <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
            ))}
          </View>
          <Pressable onPress={() => onDone()} hitSlop={12} accessibilityRole="button">
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>
        <Animated.View style={{ opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1] }) }] }}>
          <Image source={panel.image} style={[styles.panel, { width: imgSize, height: imgSize }]} resizeMode="cover" />
        </Animated.View>
        <Animated.View style={{ opacity: fade, gap: 12, width: "100%" }}>
          <Text style={styles.narration}>{panel.narration}</Text>
          {panel.kindle ? <KindleSays mood={panel.kindle.mood}>{panel.kindle.line}</KindleSays> : null}
        </Animated.View>
        <Text style={styles.tap}>Tap to continue</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#07050d", alignItems: "center" },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(7,5,13,0.45)" },
  titleWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  kicker: { color: "#cdb6ff", fontSize: 11, fontWeight: "800", letterSpacing: 3, marginBottom: 10 },
  logo: { color: "#fff", fontSize: 52, fontWeight: "900", letterSpacing: 1, lineHeight: 56, textShadowColor: "#8c5cff", textShadowRadius: 18 },
  logo2: { color: c.gold, textShadowColor: "#ff9a3c" },
  primary: { backgroundColor: "#b98cff", borderRadius: 14, paddingVertical: 14, paddingHorizontal: 40, alignItems: "center", alignSelf: "stretch" },
  primaryText: { color: "#1a1030", fontSize: 17, fontWeight: "900" },
  secondary: { paddingVertical: 14, alignItems: "center", alignSelf: "stretch" },
  secondaryText: { color: "#d9ccff", fontSize: 14, fontWeight: "700", textDecorationLine: "underline" },
  meet: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  panelWrap: { flex: 1, alignItems: "center", padding: 12, gap: 14 },
  topRow: { flexDirection: "row", alignSelf: "stretch", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4 },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.2)" },
  dotOn: { backgroundColor: "#b98cff", width: 22 },
  skip: { color: c.muted, fontSize: 14, fontWeight: "700" },
  panel: { borderRadius: 14, borderWidth: 1, borderColor: "rgba(185,140,255,0.35)" },
  narration: { color: "#ece6ff", fontSize: 16, lineHeight: 23, fontStyle: "italic", textAlign: "center", paddingHorizontal: 6 },
  tap: { color: c.faint, fontSize: 12, marginTop: "auto" }
});
