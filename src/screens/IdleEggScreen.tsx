// Egg phase of the idle core, shown once at the start of a game:
// 1. pick one of five eggs (look only),
// 2. tap it open (egg.hatchTaps taps, through the crack stages),
// 3. hatch -> existing hatch animation -> the fight starts.
// Egg stats come later (Dragon tab, ui/EggStats.tsx) and the temperament at
// the first Evolve, so a new player is fighting within seconds.
// Kindle guides each step.
// Reuses the existing egg art, crack stages, hatch animations, names and colors.

import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, PanResponder, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { eggImages } from "../constants/assets";
import { uiTheme } from "../constants/theme";
import { dragonForms, elementTheme } from "../content";
import { IDLE_CONFIG, type IdleElement, type TemperamentId } from "../idle/idleConfig";
import { SIGNATURE } from "../idle/idleElements";
import { currentFormName } from "../idle/idleForms";
import { eggBoostCost, eggSpent } from "../idle/idleState";
import { formatNumber } from "../idle/formatNumber";
import type { IdleLoop } from "../idle/useIdleLoop";
import { cue } from "../idle/feedback";
import { SafeExpoImage } from "../ui/SafeMedia";
import type { KindleMood } from "../idle/ui/Kindle";
import SignInPrompt from "../idle/ui/SignInPrompt";
import KindleSays from "../idle/ui/KindleSays";
import { EggCracks, EggHatch, SoftGlow } from "../idle/ui/EggHatch";

const CHAMBER = require("../../assets/title/title-art.webp");
const eggForm = (element: IdleElement) => dragonForms.find((f) => f.stage === "egg" && f.element === element);


export default function IdleEggScreen({ idle, signInOpen = false }: { idle: IdleLoop; signInOpen?: boolean }) {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      {/* The title's egg chamber behind it all, blurred and dimmed so the egg on show stands out. */}
      <Image source={CHAMBER} blurRadius={8} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim]} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>REBORN AS A DRAGON</Text>
        <SignInPrompt idle={idle} startOpen={signInOpen} />
        {idle.state.element ? <Incubate idle={idle} element={idle.state.element} /> : <PickEgg onPick={idle.pickEgg} />}
        <DevReset onReset={idle.resetSave} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------- 1. Pick ----------

// What each egg grows into and how it plays (the numbers come from the config).
const PLAYSTYLE: Record<IdleElement, string> = {
  fire: "Plays as: burst damage. Leans on Breath and Tail Swipe to push stages fast.",
  water: "Plays as: control. Takes less damage, so it climbs steadily and safely, even while you're away.",
  earth: "Plays as: a brawler. Breaks through Armored elites that stall other dragons.",
  light: "Plays as: crits and healing. Outlasts enemies in long, hard fights.",
  dark: "Plays as: boss slayer. Strongest against each stage's boss, elite or guardian wave."
};

// Kindle's take on each egg.
const KINDLE_EGG: Record<IdleElement, { mood: KindleMood; line: string }> = {
  fire: { mood: "excited", line: "Ooh, toasty! Ember dragons hit hard and push fast. Perfect if you love big numbers." },
  water: { mood: "calm", line: "The Tide Egg is calm and steady. Frozen enemies bite softer, so it climbs safely, even while you're away." },
  earth: { mood: "happy", line: "Sturdy! Moss dragons smash right through the armored foes that stall everyone else." },
  light: { mood: "excited", line: "So shiny! Light dragons land crits and heal as they fight: great in long, tough battles." },
  dark: { mood: "wink", line: "Spooky... I like it. Umbral poison builds up and is deadliest against bosses." }
};

const ELEMENT_NAME: Record<IdleElement, string> = { fire: "Fire", water: "Water", earth: "Earth", light: "Light", dark: "Dark" };

// A clock that runs for days and wraps 0..1 every `ms` (Animated.loop stalls
// on the web after a lap: see ui/SpriteSheet.tsx).
function useForever(ms: number) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(v, { toValue: 100000, duration: ms * 100000, easing: Easing.linear, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [v, ms]);
  return useMemo(() => Animated.modulo(v, 1), [v]);
}

// Sparks drifting up off the egg, in its colour: [x offset, start phase, size].
const SPARKS: Array<[number, number, number]> = [[-70, 0, 6], [-38, 0.55, 4], [-8, 0.25, 5], [26, 0.8, 4], [52, 0.4, 6], [78, 0.1, 3], [-92, 0.68, 3]];

function PickEgg({ onPick }: { onPick: (element: IdleElement) => void }) {
  const eggs = IDLE_CONFIG.egg.elements;
  const [index, setIndex] = useState(0);
  const [from, setFrom] = useState(0); // which side the new egg slides in from (-1, 0, 1)
  const [browsed, setBrowsed] = useState(false);
  const element = eggs[index];
  const theme = elementTheme[element];
  const form = eggForm(element);
  const sig = SIGNATURE[element];
  const beats = IDLE_CONFIG.spirits.beats[element];
  const weakTo = (Object.keys(IDLE_CONFIG.spirits.beats) as IdleElement[]).find((e) => IDLE_CONFIG.spirits.beats[e] === element);
  const forms = [0, 1, 2].map((tier) => currentFormName({ element, tier, evolvePath: tier > 0 ? [0] : [] }));

  const float = useForever(3200);
  const sparkClock = useForever(2600);
  const enter = useRef(new Animated.Value(1)).current;

  function show(next: number, side: number) {
    const i = (next + eggs.length) % eggs.length;
    if (i === index) return;
    cue("eggPick");
    setFrom(side);
    setIndex(i);
    setBrowsed(true);
    enter.setValue(0);
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }).start();
  }

  // Swipe the stage left or right for the next egg.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (g.dx < -40) show(index + 1, 1);
          else if (g.dx > 40) show(index - 1, -1);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index]
  );

  const bob = float.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -9, -14, -9, 0] });
  const shadowScale = float.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.82, 1] });
  const glowPulse = float.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.55, 0.85, 0.55] });
  const slideX = enter.interpolate({ inputRange: [0, 1], outputRange: [from * 70, 0] });
  const pop = enter.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });
  const say = browsed ? KINDLE_EGG[element] : { mood: "happy" as KindleMood, line: "Five eggs, five elements. Whichever you take gives your dragon its signature power for the whole game. Swipe, or tap the eggs below, to meet them all!" };

  return (
    <>
      <Text style={styles.title}>Choose your egg</Text>
      <KindleSays mood={say.mood} color={browsed ? theme.primary : undefined}>
        {say.line}
      </KindleSays>

      <View style={styles.showStage} {...pan.panHandlers}>
        <Animated.View pointerEvents="none" style={[styles.showGlow, { opacity: glowPulse }]}>
          <SoftGlow color={theme.primary} size={320} />
        </Animated.View>
        {SPARKS.map(([x, phase, size], k) => {
          const t = Animated.modulo(Animated.add(sparkClock, phase), 1);
          return (
            <Animated.View
              key={k}
              pointerEvents="none"
              style={[
                styles.spark,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  backgroundColor: theme.primary,
                  shadowColor: theme.primary,
                  opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 0.95, 0.5, 0] }),
                  transform: [{ translateX: x }, { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -190] }) }]
                }
              ]}
            />
          );
        })}
        {/* The pedestal: a dark stone disc with a rim lit in the egg's colour. */}
        <View pointerEvents="none" style={styles.pedestalWrap}>
          {/* Ovals: circles squashed flat, so they read as a round stone seen from the side. */}
          <View style={[styles.pedestalGlow, { backgroundColor: theme.primary }]} />
          <View style={[styles.pedestalSide, { backgroundColor: `${theme.primary}40` }]} />
          <View style={[styles.pedestal, { borderColor: theme.primary, shadowColor: theme.primary }]} />
          <Animated.View style={[styles.eggShadow, { transform: [{ scaleY: 0.2 }, { scaleX: shadowScale }] }]} />
        </View>
        <Animated.View pointerEvents="none" style={[styles.showEgg, { opacity: enter, transform: [{ translateX: slideX }, { translateY: bob }, { scale: pop }] }]}>
          <Image source={eggImages[element]} resizeMode="contain" style={styles.showEggImg} />
        </Animated.View>
        <Pressable style={[styles.arrow, { left: 0 }]} onPress={() => show(index - 1, -1)} accessibilityRole="button" accessibilityLabel="Previous egg" hitSlop={10}>
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Pressable style={[styles.arrow, { right: 0 }]} onPress={() => show(index + 1, 1)} accessibilityRole="button" accessibilityLabel="Next egg" hitSlop={10}>
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>

      <Animated.View style={[styles.showInfo, { opacity: enter }]}>
        <Text style={[styles.showName, { color: theme.primary, textShadowColor: theme.primary }]}>{form?.name ?? element}</Text>
        <Text style={[styles.showSig, { color: sig.color }]}>{sig.name.toUpperCase()}</Text>
        <Text style={styles.showDesc}>{form?.description ?? ""}</Text>
        <Text style={styles.showPlay}>{PLAYSTYLE[element]}</Text>
        <Text style={styles.showPlay}>{sig.short}</Text>
        <View style={styles.showFacts}>
          <Text style={styles.fact}>
            Strong vs <Text style={{ color: elementTheme[beats].primary, fontWeight: "900" }}>{ELEMENT_NAME[beats]}</Text>
          </Text>
          {weakTo ? (
            <Text style={styles.fact}>
              Weak to <Text style={{ color: elementTheme[weakTo].primary, fontWeight: "900" }}>{ELEMENT_NAME[weakTo]}</Text>
            </Text>
          ) : null}
        </View>
        <Text style={[styles.faint, styles.center]}>Grows into {forms.join(" → ")} → and more forms you choose.</Text>
      </Animated.View>

      <View style={styles.thumbRow}>
        {eggs.map((e, i) => {
          const on = i === index;
          return (
            <Pressable
              key={e}
              onPress={() => show(i, i > index ? 1 : -1)}
              style={[styles.thumb, on && { transform: [{ scale: 1.18 }] }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${eggForm(e)?.name ?? e}: ${SIGNATURE[e].name}`}
            >
              <Image source={eggImages[e]} resizeMode="contain" style={[styles.thumbImg, !on && { opacity: 0.4 }]} />
              <View style={[styles.thumbDot, { backgroundColor: on ? elementTheme[e].primary : "transparent" }]} />
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => onPick(element)} style={[styles.button, styles.takeButton, { backgroundColor: theme.primary, shadowColor: theme.primary }]} accessibilityRole="button">
        <Text style={[styles.buttonText, styles.takeText]}>Take the {form?.name ?? element}</Text>
      </Pressable>
    </>
  );
}

// ---------- 2. Tap the egg open, 3. Hatch ----------

// What Kindle says as the shell gives way (by crack stage, 0-3).
const CRACK_LINES: Array<{ mood: KindleMood; line: string }> = [
  { mood: "excited", line: "It's yours! Something's moving in there... tap the egg to help it out!" },
  { mood: "surprised", line: "A crack! Keep going!" },
  { mood: "excited", line: "It's coming! I can hear it!" },
  { mood: "excited", line: "One more!" }
];

function Incubate({ idle, element }: { idle: IdleLoop; element: IdleElement }) {
  const theme = elementTheme[element];
  const form = eggForm(element);
  const need = IDLE_CONFIG.egg.hatchTaps;
  const wobble = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const [taps, setTaps] = useState(0);
  const [hatching, setHatching] = useState(false);
  const [confirmSwap, setConfirmSwap] = useState(false);
  // Cracks from the first tap: three stages over the taps.
  const crackStage = Math.min(3, Math.ceil((taps / need) * 3));

  // A soft pulse, so the egg reads as something to tap.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [glow]);

  function onTap() {
    if (hatching) return;
    idle.tapEgg();
    const next = taps + 1;
    setTaps(next);
    wobble.setValue(0);
    Animated.timing(wobble, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    if (next >= need) setTimeout(() => setHatching(true), 280);
  }

  const rotate = wobble.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ["0deg", "-9deg", "8deg", "-4deg", "0deg"] });
  const squash = wobble.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 0.92, 1] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] });
  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.3 + (taps / need) * 0.3, 0.55 + (taps / need) * 0.45] });

  if (hatching) return <EggHatch element={element} egg={eggImages[element]} color={theme.primary} onDone={idle.hatch} />;
  const say = CRACK_LINES[crackStage];

  return (
    <>
      <Text style={[styles.title, { color: theme.primary }]}>{form?.name ?? element}</Text>
      <KindleSays mood={say.mood} color={theme.primary}>
        {say.line}
      </KindleSays>
      <Pressable onPress={onTap} style={styles.eggStage} accessibilityRole="button" accessibilityLabel={`Tap the egg (${need - taps} more)`}>
        <Animated.View pointerEvents="none" style={[styles.eggGlow, { opacity: glowOpacity, transform: [{ scale: glowScale }] }]}>
          <SoftGlow color={theme.primary} size={280} />
        </Animated.View>
        <Animated.View style={[styles.eggBig, { transform: [{ rotate }, { scale: squash }] }]}>
          <Image source={eggImages[element]} resizeMode="contain" style={styles.eggFill} />
          <EggCracks stage={crackStage} color={theme.primary} size={230} />
        </Animated.View>
        <Text style={styles.tapHint}>{taps === 0 ? "Tap the egg" : `${need - taps} more`}</Text>
      </Pressable>
      <View style={styles.tapPips}>
        {Array.from({ length: need }, (_, i) => (
          <View key={i} style={[styles.tapPip, i < taps && { backgroundColor: theme.primary, borderColor: theme.primary }]} />
        ))}
      </View>
      {taps === 0 ? (
        <Pressable
          onPress={() => {
            if (confirmSwap) idle.unpickEgg();
            else setConfirmSwap(true);
          }}
          style={styles.linkButton}
          accessibilityRole="button"
        >
          <Text style={styles.link}>{confirmSwap ? "Tap again to put this egg back" : "Choose a different egg"}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

function pct(x: number) {
  return `${Math.round(x * 1000) / 10}%`;
}

/** The five temperaments (also used after a Rebirth). */
export function TemperamentChoices({ value, color, onPick }: { value: TemperamentId | null; color: string; onPick: (id: TemperamentId) => void }) {
  return (
    <View style={styles.tempGrid}>
      {IDLE_CONFIG.egg.temperamentOrder.map((id) => {
        const t = IDLE_CONFIG.egg.temperaments[id];
        const on = value === id;
        return (
          <Pressable key={id} onPress={() => onPick(id)} style={[styles.tempCard, on && { borderColor: color, backgroundColor: `${color}22` }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
            <Text style={[styles.tempName, on && { color }]}>{t.name}</Text>
            <Text style={styles.tempRole}>{t.role}</Text>
            <Text style={styles.tempText}>{t.blurb}</Text>
            <Text style={[styles.tempBonus, { color }]}>{temperamentText(id)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const BONUS_NAME: Record<string, string> = { damage: "damage", hp: "HP", gold: "gold", speed: "attack speed", critChance: "crit chance", dodge: "dodge", doubleStrike: "combo", element: "signature power" };

export function temperamentText(id: TemperamentId) {
  const t = IDLE_CONFIG.egg.temperaments[id] as { bonuses: Record<string, number>; ore?: number };
  const parts = Object.entries(t.bonuses).map(([k, v]) => `+${pct(v)} ${BONUS_NAME[k] ?? k}`);
  if (t.ore) parts.push(`+${pct(t.ore)} Ore`);
  return parts.join(" · ");
}

function DevReset({ onReset }: { onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  if (!__DEV__) return null;
  return (
    <Pressable
      onPress={() => {
        if (confirm) {
          onReset();
          setConfirm(false);
        } else setConfirm(true);
      }}
      style={styles.resetButton}
    >
      <Text style={styles.muted}>{confirm ? "Tap again to wipe the idle save" : "Dev: reset idle save"}</Text>
    </Pressable>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink },
  dim: { backgroundColor: "rgba(10,6,20,0.62)" },
  showStage: { height: 280, alignItems: "center", justifyContent: "flex-end" },
  showGlow: { position: "absolute", top: 0, alignSelf: "center" },
  spark: { position: "absolute", bottom: 70, alignSelf: "center", shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  pedestalWrap: { position: "absolute", bottom: 0, width: 260, height: 90, alignItems: "center", justifyContent: "center" },
  pedestalSide: { position: "absolute", top: 50, width: 200, height: 200, borderRadius: 100, marginTop: -100, transform: [{ scaleY: 0.2 }] },
  pedestalGlow: { position: "absolute", width: 260, height: 260, borderRadius: 130, opacity: 0.18, transform: [{ scaleY: 0.3 }] },
  pedestal: { position: "absolute", top: 45, marginTop: -100, width: 200, height: 200, borderRadius: 100, backgroundColor: "#211833", borderWidth: 3, shadowOpacity: 0.8, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, transform: [{ scaleY: 0.2 }] },
  eggShadow: { position: "absolute", top: 45, marginTop: -60, width: 130, height: 120, borderRadius: 65, backgroundColor: "rgba(0,0,0,0.6)" },
  showEgg: { width: 210, height: 230, marginBottom: 40 },
  showEggImg: { width: "100%", height: "100%" },
  arrow: { position: "absolute", top: 100, width: 40, height: 64, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: "rgba(255,255,255,0.06)" },
  arrowText: { color: c.text, fontSize: 34, fontWeight: "300", marginTop: -4 },
  showInfo: { alignItems: "center", gap: 3, paddingHorizontal: 6 },
  showName: { fontSize: 30, fontWeight: "900", textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  showSig: { fontSize: 12, fontWeight: "900", letterSpacing: 2.5 },
  showDesc: { color: c.text, fontSize: 14, fontStyle: "italic", textAlign: "center", marginTop: 2 },
  showPlay: { color: c.muted, fontSize: 13, textAlign: "center" },
  showFacts: { flexDirection: "row", gap: 16, marginVertical: 2 },
  thumbRow: { flexDirection: "row", justifyContent: "center", gap: 14, marginTop: 8 },
  thumb: { alignItems: "center", gap: 4 },
  thumbImg: { width: 46, height: 54 },
  thumbDot: { width: 6, height: 6, borderRadius: 3 },
  takeButton: { paddingVertical: 15, marginTop: 6, borderRadius: 14, shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  takeText: { fontSize: 17, color: "#140b06" },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  kicker: { color: c.faint, fontSize: 11, letterSpacing: 2, marginTop: 8 },
  title: { color: c.text, fontSize: 26, fontWeight: "800" },
  section: { color: c.text, fontSize: 17, fontWeight: "800", marginTop: 6 },
  line: { color: c.text, fontSize: 15, fontWeight: "600" },
  muted: { color: c.muted, fontSize: 13 },
  center: { textAlign: "center" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 6 },
  banner: { backgroundColor: "rgba(143,255,210,0.12)", borderColor: c.green, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 4 },
  eggStage: { height: 300, alignItems: "center", justifyContent: "center" },
  eggGlow: { position: "absolute", width: 280, height: 280 },
  eggBig: { width: 230, height: 230 },
  eggFill: { width: 230, height: 230 },
  tapHint: { position: "absolute", bottom: 0, color: c.faint, fontSize: 12 },
  tapFloat: { position: "absolute", top: 40, fontSize: 22, fontWeight: "900", textShadowColor: "#000", textShadowRadius: 4 },
  barTrack: { height: 14, borderRadius: 7, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  barFill: { height: "100%" },
  button: { backgroundColor: c.gold, borderRadius: uiTheme.radius.sm, paddingVertical: 10, alignItems: "center" },
  buttonDisabled: { opacity: 0.35 },
  buttonText: { color: c.goldDark, fontWeight: "800" },
  hatchButton: { paddingVertical: 16, marginTop: 6 },
  hatchStage: { height: 520, alignItems: "center", justifyContent: "center", gap: 10 },
  hatchAnim: { width: "100%", height: 460 },
  resetButton: { alignItems: "center", paddingVertical: 12 },
  faint: { color: c.faint, fontSize: 11 },
  factRow: { flexDirection: "row", gap: 14, flexWrap: "wrap" },
  fact: { color: c.text, fontSize: 12 },
  eggStageSmall: { height: 170, alignItems: "center", justifyContent: "center" },
  eggMid: { width: 150, height: 150 },
  statCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.panelRaised, borderWidth: 1, borderColor: c.border },
  pips: { flexDirection: "row", alignItems: "center", gap: 5 },
  pip: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: c.borderStrong },
  smallButton: { minWidth: 62, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  tapPips: { flexDirection: "row", justifyContent: "center", gap: 8 },
  tapPip: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: c.borderStrong },
  linkButton: { alignItems: "center", paddingVertical: 8 },
  link: { color: c.muted, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" },
  tempGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tempCard: { width: "48.5%", padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.panelRaised, gap: 2 },
  tempName: { color: c.text, fontSize: 15, fontWeight: "900" },
  tempRole: { color: c.faint, fontSize: 10, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  tempText: { color: c.muted, fontSize: 11 },
  tempBonus: { fontSize: 11, fontWeight: "800", marginTop: 2 }
});
