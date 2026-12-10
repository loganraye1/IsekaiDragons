// Forge scene (Gear tab): your dragon heats a pile of ore with its breath.
// Three heats: hold to breathe, the ore glows from dull red to white-hot and
// the heat gauge climbs (faster each time), let go inside the gold band.
// Perfect / Good / Too cold / Too hot set the heat quality, which raises the
// piece's stat rolls (never its rarity, which comes from the story; see
// idleGear.strikeQuality). The piece then rises from the pile in its rarity's
// color, and the Gear tab below asks Equip, Keep or Salvage.

import { memo, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { elementTheme } from "../../content";
import DragonImage from "../../components/DragonImage";
import { sceneImages } from "../../constants/assets";
import { uiTheme } from "../../constants/theme";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG } from "../idleConfig";
import { canForge, forgeCost, forgeRarity, strikeQuality, totalGearScore } from "../idleGear";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "../ui/GameIcon";
import { SLOT_ICON, rarityColor, rarityName } from "../ui/GearTab";
import { SceneFrame } from "./SceneParts";

const c = uiTheme.colors;
type Heat = "perfect" | "good" | "miss";
type Result = "perfect" | "good" | "cold" | "hot";
type Phase = { kind: "idle" } | { kind: "heat"; index: number; center: number; heats: Heat[]; holding: boolean } | { kind: "reveal" };

// Time for the gauge to go from cold to overheated, per heat (faster each time).
const FILL_MS = [1700, 1450, 1250];
const PERFECT = 0.045; // half-widths of the bands on the 0..1 gauge
const GOOD = 0.11;
const BETWEEN_MS = 450;

// The gauge climbs slowly, then faster (t^2): easy to start, tense near the top.
const heatAt = (elapsed: number, fill: number) => Math.min(1, Math.pow(Math.max(0, elapsed) / fill, 2));

export default function ForgeScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [last, setLast] = useState<{ id: number; result: Result } | null>(null);
  const heat = useRef(new Animated.Value(0)).current; // 0 cold .. 1 overheated
  const flame = useRef(new Animated.Value(0)).current; // breath flicker
  const breathOn = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const pressAt = useRef(0);
  const overheatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doneRef = useRef(false);
  // The current phase for timers (an overheat fires after the render that started the breath).
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  // Embers pulse
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [glow]);

  useEffect(
    () => () => {
      if (overheatTimer.current) clearTimeout(overheatTimer.current);
    },
    []
  );

  const offer = state.forge.offer;
  const ready = canForge(state);
  const rarity = forgeRarity(state);

  function begin() {
    if (!ready || phase.kind !== "idle") return;
    heat.setValue(0);
    setPhase({ kind: "heat", index: 0, center: 0.62 + Math.random() * 0.24, heats: [], holding: false });
  }

  function startBreath() {
    const p = phaseRef.current;
    if (p.kind !== "heat" || p.holding) return;
    const fill = FILL_MS[p.index] ?? FILL_MS[FILL_MS.length - 1];
    doneRef.current = false;
    pressAt.current = Date.now();
    cue("forgeBreath");
    heat.setValue(0);
    Animated.timing(heat, { toValue: 1, duration: fill, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
    breathOn.setValue(1);
    Animated.loop(
      Animated.sequence([
        Animated.timing(flame, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(flame, { toValue: 0, duration: 140, useNativeDriver: true })
      ])
    ).start();
    const next = { ...p, holding: true };
    phaseRef.current = next;
    setPhase(next);
    // Holding too long overheats the ore.
    overheatTimer.current = setTimeout(() => finishHeat(true), fill);
  }

  function finishHeat(overheated: boolean) {
    const p = phaseRef.current;
    if (p.kind !== "heat" || !p.holding || doneRef.current) return;
    doneRef.current = true;
    if (overheatTimer.current) clearTimeout(overheatTimer.current);
    const fill = FILL_MS[p.index] ?? FILL_MS[FILL_MS.length - 1];
    const h = overheated ? 1 : heatAt(Date.now() - pressAt.current, fill);
    heat.stopAnimation();
    heat.setValue(h);
    flame.stopAnimation();
    breathOn.setValue(0);
    const off = h - p.center;
    const result: Result = overheated || off > GOOD ? "hot" : Math.abs(off) <= PERFECT ? "perfect" : Math.abs(off) <= GOOD ? "good" : "cold";
    const scored: Heat = result === "perfect" ? "perfect" : result === "good" ? "good" : "miss";
    cue(scored === "perfect" ? "strikePerfect" : scored === "good" ? "strikeGood" : "strikeMiss");
    setLast({ id: Date.now(), result });
    const heats = [...p.heats, scored];
    if (heats.length < IDLE_CONFIG.gear.strikes.count) {
      const between = { ...p, heats, holding: false };
      phaseRef.current = between;
      setPhase(between);
      setTimeout(() => {
        Animated.timing(heat, { toValue: 0, duration: 300, useNativeDriver: true }).start();
        setPhase({ kind: "heat", index: p.index + 1, center: 0.6 + Math.random() * 0.28, heats, holding: false });
      }, BETWEEN_MS);
      return;
    }
    setPhase({ kind: "reveal" });
    setTimeout(() => {
      idle.forgeGear(strikeQuality(heats));
      cue("forgeReveal");
      heat.setValue(0);
      reveal.setValue(0);
      Animated.spring(reveal, { toValue: 1, friction: 5, tension: 50, useNativeDriver: true }).start();
      setTimeout(() => setPhase({ kind: "idle" }), 900);
    }, 420);
  }

  // Layout: dragon bottom-left facing right, ore pile bottom-right, gauge on the right edge.
  const ground = height * 0.1;
  const dragonSize = Math.min(height * 0.5, width * 0.42) * tierArt(state.tier).scale;
  const pileW = Math.min(width * 0.36, 170);
  const pileH = pileW * 0.62;
  const pileLeft = width * 0.56;
  const mouthX = width * 0.04 + dragonSize * 0.74;
  const mouthY = ground + dragonSize * 0.64;
  const breathW = Math.max(40, pileLeft + pileW * 0.35 - mouthX);
  const gaugeH = height * 0.5;
  const gaugeTop = height * 0.22;
  const look = dragonLook(state);
  const breathColor = state.element ? elementTheme[state.element].primary : "#ff8a3c";
  const heats = phase.kind === "heat" ? phase.heats : [];
  const center = phase.kind === "heat" ? phase.center : 0.75;
  const flameScale = flame.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] });

  return (
    <SceneFrame width={width} height={height} background={sceneImages.camp} shade={0.62} title="The Forge" subtitle={`${rarityName(rarity)} · ${Math.floor(state.forge.ore)} Ore · GS ${formatNumber(totalGearScore(state))}`} state={state} onBattle={onBattle}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={phase.kind === "heat" ? startBreath : undefined}
        onPressOut={phase.kind === "heat" ? () => finishHeat(false) : undefined}
        disabled={phase.kind !== "heat"}
        accessibilityLabel="Hold to breathe on the ore"
      >
        {/* Ember glow over the ground */}
        <Animated.View pointerEvents="none" style={[styles.embers, { width: width * 0.8, height: height * 0.55, left: width * 0.2, bottom: 0, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.7] }) }]}>
          <EmberArt />
        </Animated.View>

        {/* The dragon */}
        <View pointerEvents="none" style={{ position: "absolute", left: width * 0.04, bottom: ground, width: dragonSize, height: dragonSize }}>
          <DragonImage element={dragonElement(state.element)} stage={tierArt(state.tier).stage} dragonClass={look.dragonClass} path={look.path} size={dragonSize} style={styles.faceRight} />
        </View>

        {/* Breath stream from the mouth to the pile */}
        <Animated.View pointerEvents="none" style={[styles.breath, { left: mouthX, bottom: mouthY - dragonSize * 0.2, width: breathW, height: dragonSize * 0.4 }, { opacity: breathOn, transform: [{ scaleY: flameScale }] }]}>
          <BreathArt width={breathW} height={dragonSize * 0.4} color={breathColor} />
        </Animated.View>

        {/* Ore pile: dark rock, hot copies fading in, and a heat glow that brightens */}
        <View pointerEvents="none" style={{ position: "absolute", left: pileLeft, bottom: ground - 6, width: pileW, height: pileH }}>
          <Animated.View style={[styles.pileGlow, { width: pileW * 1.5, height: pileW * 1.1, left: -pileW * 0.25, top: -pileW * 0.45 }, { opacity: heat.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.35, 0.95] }), transform: [{ scale: heat.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }] }]}>
            <PileGlowArt />
          </Animated.View>
          <OreArt width={pileW} height={pileH} hot={false} />
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: heat.interpolate({ inputRange: [0, 0.25, 0.6], outputRange: [0, 0.6, 1] }) }]}>
            <OreArt width={pileW} height={pileH} hot="red" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: heat.interpolate({ inputRange: [0.45, 0.75, 0.95], outputRange: [0, 0.85, 1] }) }]}>
            <OreArt width={pileW} height={pileH} hot="white" />
          </Animated.View>
          {/* The forged piece, rising from the pile */}
          {offer ? (
            <Animated.View
              style={[
                styles.piece,
                { left: pileW / 2 - 34, top: -78, borderColor: rarityColor(offer.rarity), shadowColor: rarityColor(offer.rarity) },
                { opacity: reveal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [phase.kind === "idle" ? 1 : 0, 1, 1] }), transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }
              ]}
            >
              <View style={[styles.pieceGlow, { backgroundColor: rarityColor(offer.rarity) }]} />
              <GameIcon name={SLOT_ICON[offer.slot]} size={36} />
            </Animated.View>
          ) : null}
        </View>

        {/* Heat gauge */}
        {phase.kind === "heat" ? (
          <>
            <View pointerEvents="none" style={[styles.gauge, { right: 14, top: gaugeTop, height: gaugeH }]}>
              <View style={[styles.goodBand, { bottom: `${(center - GOOD) * 100}%`, height: `${GOOD * 200}%` }]} />
              <View style={[styles.perfectBand, { bottom: `${(center - PERFECT) * 100}%`, height: `${PERFECT * 200}%` }]} />
              <Animated.View style={[styles.gaugeFill, { height: gaugeH, transform: [{ translateY: heat.interpolate({ inputRange: [0, 1], outputRange: [gaugeH, 0] }) }] }]} />
              <View style={styles.tooHot} />
            </View>
            <View pointerEvents="none" style={[styles.prompt, { top: height * 0.27, right: 44, left: 12 }]}>
              <Text style={styles.promptText}>
                Heat {phase.index + 1} of {IDLE_CONFIG.gear.strikes.count}: {phase.holding ? "let go in the gold!" : "hold to breathe on the ore"}
              </Text>
              <View style={styles.pips}>
                {[...Array(IDLE_CONFIG.gear.strikes.count)].map((_, i) => (
                  <View key={i} style={[styles.pip, heats[i] === "perfect" && styles.pipPerfect, heats[i] === "good" && styles.pipGood, heats[i] === "miss" && styles.pipMiss]} />
                ))}
              </View>
            </View>
          </>
        ) : null}

        {last ? <ResultWord key={last.id} result={last.result} top={height * 0.4} /> : null}

        {/* Start / status */}
        {phase.kind === "idle" ? (
          <View style={[styles.footer, { bottom: 10 }]} pointerEvents="box-none">
            {offer ? (
              <Text style={[styles.status, { color: rarityColor(offer.rarity) }]}>
                {rarityName(offer.rarity)} {IDLE_CONFIG.gear.slots[offer.slot].name}! Equip, keep or salvage it below.
              </Text>
            ) : (
              <Pressable onPress={begin} disabled={!ready} style={({ pressed }) => [styles.start, !ready && styles.startOff, pressed && { opacity: 0.8 }]} accessibilityRole="button">
                <Text style={[styles.startText, !ready && styles.startTextOff]}>{ready ? `Heat the ore · ${forgeCost()} Ore` : `Need ${forgeCost()} Ore`}</Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </Pressable>
    </SceneFrame>
  );
}

// Static art, drawn once (the scene re-renders on every game tick).
const EmberArt = memo(function EmberArt() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id="emb" cx="55%" cy="85%" r="60%">
          <Stop offset="0" stopColor="#ff9a3c" stopOpacity="0.55" />
          <Stop offset="0.6" stopColor="#ff5a1f" stopOpacity="0.15" />
          <Stop offset="1" stopColor="#ff5a1f" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#emb)" />
    </Svg>
  );
});

// A cone of breath from the mouth (left) to the ore (right): element-colored, white-hot in the core.
const BreathArt = memo(function BreathArt({ width: w, height: h, color }: { width: number; height: number; color: string }) {
  return (
    <Svg width={w} height={h} viewBox="0 0 200 80" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="br" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff8e0" stopOpacity="0.95" />
          <Stop offset="0.35" stopColor={color} stopOpacity="0.9" />
          <Stop offset="1" stopColor={color} stopOpacity="0.35" />
        </LinearGradient>
        <LinearGradient id="brc" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <Stop offset="1" stopColor="#ffe9a8" stopOpacity="0.2" />
        </LinearGradient>
      </Defs>
      <Path d="M0 36 C40 26 90 6 140 4 C170 2 192 18 200 40 C192 62 170 78 140 76 C90 74 40 54 0 44 Z" fill="url(#br)" />
      <Path d="M0 38 C50 32 100 22 150 24 C170 26 180 34 184 40 C180 46 170 54 150 56 C100 58 50 48 0 42 Z" fill="url(#brc)" />
      <Path d="M30 30 C60 18 80 14 96 20 M60 58 C90 66 110 66 128 58 M120 12 C140 8 160 12 170 22" stroke="#fff6d0" strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.6} />
    </Svg>
  );
});

const PileGlowArt = memo(function PileGlowArt() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id="pg" cx="50%" cy="65%" r="50%">
          <Stop offset="0" stopColor="#fff2c4" stopOpacity="0.95" />
          <Stop offset="0.35" stopColor="#ffb23d" stopOpacity="0.6" />
          <Stop offset="0.7" stopColor="#ff4a1f" stopOpacity="0.25" />
          <Stop offset="1" stopColor="#ff4a1f" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#pg)" />
    </Svg>
  );
});

// A heap of ore lumps. hot: false = raw rock, "red" = glowing, "white" = white-hot.
const OreArt = memo(function OreArt({ width: w, height: h, hot }: { width: number; height: number; hot: false | "red" | "white" }) {
  const fill = hot === "white" ? "#fff1c9" : hot === "red" ? "#e2541f" : "#4a4258";
  const edge = hot === "white" ? "#ffd36b" : hot === "red" ? "#8a1f0f" : "#1e1235";
  const vein = hot ? (hot === "white" ? "#ffffff" : "#ffb23d") : "#b8a2e0";
  const lumps = [
    "M8 92 L20 66 L44 60 L58 74 L54 96 Z",
    "M48 96 L56 64 L84 50 L106 62 L110 96 Z",
    "M100 96 L108 70 L134 62 L152 80 L150 98 Z",
    "M34 70 L46 40 L74 32 L90 52 L78 70 L52 74 Z",
    "M78 60 L92 30 L118 26 L130 48 L118 66 L92 66 Z",
    "M60 40 L76 14 L100 12 L108 30 L94 42 L72 44 Z"
  ];
  return (
    <Svg width={w} height={h} viewBox="0 0 160 100">
      <Ellipse cx="80" cy="96" rx="76" ry="5" fill="#000" opacity={hot ? 0 : 0.5} />
      {lumps.map((d, i) => (
        <Path key={i} d={d} fill={fill} stroke={edge} strokeWidth={2.5} strokeLinejoin="round" />
      ))}
      <Path d="M24 80 L36 72 M66 80 L80 68 L92 72 M116 84 L130 74 M56 56 L68 46 M96 46 L108 38 M80 28 L92 22" stroke={vein} strokeWidth={2} strokeLinecap="round" opacity={hot ? 0.9 : 0.6} />
    </Svg>
  );
});

function ResultWord({ result, top }: { result: Result; top: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 750, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  const color = result === "perfect" ? "#ffe14d" : result === "good" ? "#ffb23d" : result === "hot" ? "#ff5a5a" : "#9be7ff";
  const word = result === "perfect" ? "Perfect heat!" : result === "good" ? "Good" : result === "hot" ? "Too hot!" : "Too cold";
  return (
    <Animated.Text
      pointerEvents="none"
      style={[styles.word, { top, color }, { opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) }, { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.15, 1] }) }] }]}
    >
      {word}
    </Animated.Text>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };
const styles = StyleSheet.create({
  embers: { position: "absolute" },
  faceRight: { transform: [{ scaleX: -1 }] },
  breath: { position: "absolute" },
  pileGlow: { position: "absolute" },
  piece: { position: "absolute", width: 68, height: 68, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(10,7,21,0.85)", shadowOpacity: 0.9, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  pieceGlow: { position: "absolute", width: 68, height: 68, borderRadius: 16, opacity: 0.22 },
  gauge: { position: "absolute", width: 20, borderRadius: 10, backgroundColor: "rgba(10,7,21,0.85)", borderWidth: 1.5, borderColor: "#5a4a7a", overflow: "hidden" },
  goodBand: { position: "absolute", left: 0, right: 0, backgroundColor: "rgba(255,178,61,0.45)" },
  perfectBand: { position: "absolute", left: 0, right: 0, backgroundColor: "#ffd25e" },
  gaugeFill: { position: "absolute", left: 3, right: 3, bottom: 0, borderRadius: 7, backgroundColor: "rgba(255,90,40,0.75)" },
  tooHot: { position: "absolute", left: 0, right: 0, top: 0, height: 4, backgroundColor: "#ff3b3b" },
  prompt: { position: "absolute", alignItems: "center", gap: 6 },
  promptText: { color: c.text, fontSize: 13, fontWeight: "800", textAlign: "center", ...shadow },
  pips: { flexDirection: "row", gap: 6 },
  pip: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: c.muted },
  pipPerfect: { backgroundColor: "#ffe14d", borderColor: "#ffe14d" },
  pipGood: { backgroundColor: "#ffb23d", borderColor: "#ffb23d" },
  pipMiss: { backgroundColor: "#5a4a7a", borderColor: "#5a4a7a" },
  word: { position: "absolute", alignSelf: "center", fontSize: 28, fontWeight: "900", ...shadow },
  footer: { position: "absolute", left: 12, right: 12, alignItems: "center" },
  status: { fontSize: 14, fontWeight: "900", textAlign: "center", ...shadow },
  start: { backgroundColor: c.gold, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 28 },
  startOff: { backgroundColor: "rgba(10,7,21,0.8)", borderWidth: 1, borderColor: c.border },
  startText: { color: c.goldDark, fontSize: 16, fontWeight: "900" },
  startTextOff: { color: c.faint }
});
