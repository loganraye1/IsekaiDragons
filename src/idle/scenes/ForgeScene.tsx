// Forge scene (Gear tab): a furnace and anvil. Forge a piece with three timed
// hammer strikes: a marker sweeps the heat bar, tap when it's in the glow.
// Perfect / Good / Miss set the strike quality, which raises the piece's
// stat rolls (never its rarity; see idleGear.strikeQuality). The piece then
// rises off the anvil in its rarity's color, and the Gear tab below asks
// Equip or Salvage.

import { memo, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { sceneImages } from "../../constants/assets";
import { uiTheme } from "../../constants/theme";
import { cue } from "../feedback";
import { IDLE_CONFIG } from "../idleConfig";
import { canForge, forgeCost, forgeLevel, strikeQuality } from "../idleGear";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "../ui/GameIcon";
import { SLOT_ICON, rarityColor, rarityName } from "../ui/GearTab";
import { SceneFrame } from "./SceneParts";

const c = uiTheme.colors;
type Strike = "perfect" | "good" | "miss";
type Phase = { kind: "idle" } | { kind: "strike"; index: number; start: number; center: number; strikes: Strike[] } | { kind: "reveal" };

// Marker speed per strike (ms for one sweep across), faster each time.
const SWEEP_MS = [1250, 1050, 900];
const PERFECT = 0.075; // half-widths of the zones on a 0..1 bar
const GOOD = 0.19;
// Pause between strikes (the marker waits, taps are ignored).
const BETWEEN_MS = 320;

/** Marker position 0..1 at time t: bounces end to end. */
function markerAt(start: number, sweep: number, t: number) {
  const x = ((t - start) / sweep) % 2;
  return x <= 1 ? x : 2 - x;
}

export default function ForgeScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [last, setLast] = useState<{ id: number; strike: Strike } | null>(null);
  const marker = useRef(new Animated.Value(0)).current;
  const hammer = useRef(new Animated.Value(0)).current;
  const sparks = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  // Furnace flicker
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

  // The sweeping marker: one linear 0 -> 2 run per there-and-back (drawn as a
  // bounce), on the native thread so a busy frame can't stutter it. Scoring
  // reads the clock from the moment this animation starts (startRef), so what
  // you see is what's scored.
  const startRef = useRef(0);
  const busyRef = useRef(false);
  useEffect(() => {
    if (phase.kind !== "strike") return;
    const sweep = SWEEP_MS[phase.index] ?? SWEEP_MS[SWEEP_MS.length - 1];
    marker.setValue(0);
    const loop = Animated.loop(Animated.timing(marker, { toValue: 2, duration: sweep * 2, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    startRef.current = Date.now();
    busyRef.current = false;
    return () => loop.stop();
    // Restart only for a new strike (its glow position), not when the pips update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.kind, phase.kind === "strike" ? phase.center : -1, marker]);

  const offer = state.forge.offer;
  const ready = canForge(state);

  function begin() {
    if (!ready || phase.kind !== "idle") return;
    setPhase({ kind: "strike", index: 0, start: Date.now(), center: 0.3 + Math.random() * 0.4, strikes: [] });
  }

  function strike() {
    if (phase.kind !== "strike" || busyRef.current) return;
    busyRef.current = true;
    const sweep = SWEEP_MS[phase.index] ?? SWEEP_MS[SWEEP_MS.length - 1];
    const pos = markerAt(startRef.current, sweep, Date.now());
    const off = Math.abs(pos - phase.center);
    const s: Strike = off <= PERFECT ? "perfect" : off <= GOOD ? "good" : "miss";
    cue(s === "perfect" ? "strikePerfect" : s === "good" ? "strikeGood" : "strikeMiss");
    setLast({ id: Date.now(), strike: s });
    hammer.setValue(0);
    Animated.sequence([
      Animated.timing(hammer, { toValue: 1, duration: 90, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(hammer, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true })
    ]).start();
    if (s !== "miss") {
      sparks.setValue(0);
      Animated.timing(sparks, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    }
    const strikes = [...phase.strikes, s];
    if (strikes.length < IDLE_CONFIG.gear.strikes.count) {
      // Show the strike just made (pips), then start the next sweep after a short pause.
      setPhase({ ...phase, strikes });
      setTimeout(() => setPhase({ kind: "strike", index: phase.index + 1, start: Date.now(), center: 0.25 + Math.random() * 0.5, strikes }), BETWEEN_MS);
      return;
    }
    // Done: forge with this quality, then show the piece rising.
    setPhase({ kind: "reveal" });
    setTimeout(() => {
      idle.forgeGear(strikeQuality(strikes));
      cue("forgeReveal");
      reveal.setValue(0);
      Animated.spring(reveal, { toValue: 1, friction: 5, tension: 50, useNativeDriver: true }).start();
      setTimeout(() => setPhase({ kind: "idle" }), 900);
    }, 380);
  }

  const anvilW = Math.min(width * 0.62, 280);
  const anvilH = anvilW * 0.55;
  const anvilLeft = (width - anvilW) / 2;
  const anvilBottom = height * 0.12;
  const barW = Math.min(width * 0.8, 320);
  const quality = phase.kind === "strike" ? phase.strikes : [];
  const hammerRot = hammer.interpolate({ inputRange: [0, 1], outputRange: ["-38deg", "8deg"] });

  return (
    <SceneFrame width={width} height={height} background={sceneImages.camp} shade={0.62} title="The Forge" subtitle={`Lv ${forgeLevel(state)} · ${Math.floor(state.forge.ore)} Ore`} state={state} onBattle={onBattle}>
      <Pressable style={StyleSheet.absoluteFill} onPressIn={phase.kind === "strike" ? strike : undefined} disabled={phase.kind !== "strike"} accessibilityLabel="Strike">
        {/* Furnace glow behind the anvil */}
        <Animated.View pointerEvents="none" style={[styles.furnace, { width: width * 0.9, height: height * 0.7, left: width * 0.05, bottom: height * 0.05, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] }) }]}>
          <FurnaceArt />
        </Animated.View>

        {/* Anvil */}
        <View pointerEvents="none" style={{ position: "absolute", left: anvilLeft, bottom: anvilBottom, width: anvilW, height: anvilH }}>
          <AnvilArt width={anvilW} height={anvilH} />
          {/* The forged piece, rising in its rarity's color */}
          {offer ? (
            <Animated.View
              style={[
                styles.piece,
                { left: anvilW / 2 - 34, top: -60, borderColor: rarityColor(offer.rarity), shadowColor: rarityColor(offer.rarity) },
                { opacity: reveal.interpolate({ inputRange: [0, 0.2, 1], outputRange: [phase.kind === "idle" ? 1 : 0, 1, 1] }), transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }, { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }
              ]}
            >
              <View style={[styles.pieceGlow, { backgroundColor: rarityColor(offer.rarity) }]} />
              <GameIcon name={SLOT_ICON[offer.slot]} size={36} />
            </Animated.View>
          ) : null}
        </View>

        {/* Hammer */}
        <Animated.View pointerEvents="none" style={[styles.hammer, { left: anvilLeft + anvilW * 0.55, bottom: anvilBottom + anvilH * 0.75 }, { transform: [{ translateX: 30 }, { translateY: 40 }, { rotate: hammerRot }, { translateX: -30 }, { translateY: -40 }] }]}>
          <Svg width={90} height={90} viewBox="0 0 90 90">
            <Rect x="40" y="22" width="9" height="64" rx="4" fill="#8a5a33" stroke="#1e1235" strokeWidth={2.5} />
            <Rect x="18" y="8" width="54" height="22" rx="5" fill="#9b96b8" stroke="#1e1235" strokeWidth={3} />
            <Rect x="22" y="11" width="46" height="5" rx="2" fill="#d6d0ee" opacity={0.7} />
          </Svg>
        </Animated.View>

        {/* Sparks */}
        {[...Array(9)].map((_, i) => {
          const a = (Math.PI * (0.15 + (0.7 * i) / 8));
          const dx = Math.cos(a) * 70 * (i % 2 ? 1 : 0.7);
          const dy = -Math.sin(a) * 60 * (i % 3 ? 1 : 0.6);
          return (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                styles.spark,
                { left: width / 2 - 3, bottom: anvilBottom + anvilH * 0.9 },
                { opacity: sparks.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }), transform: [{ translateX: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) }, { translateY: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) }] }
              ]}
            />
          );
        })}

        {/* Heat bar */}
        {phase.kind === "strike" ? (
          <View pointerEvents="none" style={[styles.barWrap, { width: barW, left: (width - barW) / 2, top: height * 0.31 }]}>
            <Text style={styles.prompt}>Strike {phase.index + 1} of {IDLE_CONFIG.gear.strikes.count}: tap in the glow!</Text>
            <View style={styles.bar}>
              <View style={[styles.goodZone, { left: `${(phase.center - GOOD) * 100}%`, width: `${GOOD * 200}%` }]} />
              <View style={[styles.perfectZone, { left: `${(phase.center - PERFECT) * 100}%`, width: `${PERFECT * 200}%` }]} />
              <Animated.View style={[styles.marker, { transform: [{ translateX: marker.interpolate({ inputRange: [0, 1, 2], outputRange: [0, barW - 6, 0] }) }] }]} />
            </View>
            <View style={styles.pips}>
              {[...Array(IDLE_CONFIG.gear.strikes.count)].map((_, i) => (
                <View key={i} style={[styles.pip, quality[i] === "perfect" && styles.pipPerfect, quality[i] === "good" && styles.pipGood, quality[i] === "miss" && styles.pipMiss]} />
              ))}
            </View>
          </View>
        ) : null}

        {/* Strike result word */}
        {last ? <StrikeWord key={last.id} strike={last.strike} top={height * 0.42} /> : null}

        {/* Start / status */}
        {phase.kind === "idle" ? (
          <View style={[styles.footer, { bottom: 10 }]} pointerEvents="box-none">
            {offer ? (
              <Text style={[styles.status, { color: rarityColor(offer.rarity) }]}>
                {rarityName(offer.rarity)} {IDLE_CONFIG.gear.slots[offer.slot].name}! Equip, keep or salvage it below.
              </Text>
            ) : (
              <Pressable onPress={begin} disabled={!ready} style={({ pressed }) => [styles.start, !ready && styles.startOff, pressed && { opacity: 0.8 }]} accessibilityRole="button">
                <Text style={[styles.startText, !ready && styles.startTextOff]}>{ready ? `Forge · ${forgeCost()} Ore` : `Need ${forgeCost()} Ore`}</Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </Pressable>
    </SceneFrame>
  );
}

// Static art, drawn once (the scene re-renders on every game tick).
const FurnaceArt = memo(function FurnaceArt() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id="fire" cx="50%" cy="70%" r="55%">
          <Stop offset="0" stopColor="#ff9a3c" stopOpacity="0.75" />
          <Stop offset="0.5" stopColor="#ff5a1f" stopOpacity="0.25" />
          <Stop offset="1" stopColor="#ff5a1f" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#fire)" />
    </Svg>
  );
});

const AnvilArt = memo(function AnvilArt({ width: anvilW, height: anvilH }: { width: number; height: number }) {
  return (
    <Svg width={anvilW} height={anvilH} viewBox="0 0 200 110">
      <Defs>
        <LinearGradient id="iron" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8d88a8" />
          <Stop offset="1" stopColor="#3d3852" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="100" cy="104" rx="80" ry="6" fill="#000" opacity={0.45} />
      <Path d="M10 18 H150 C150 34 172 40 196 40 L190 50 C168 50 152 46 146 42 L146 58 C146 70 156 78 168 82 V100 H40 V82 C52 78 62 70 62 58 V44 C34 44 16 34 10 18 Z" fill="url(#iron)" stroke="#1e1235" strokeWidth={3} strokeLinejoin="round" />
      <Path d="M16 22 H146" stroke="#c9c3e6" strokeWidth={2.5} strokeLinecap="round" opacity={0.7} />
    </Svg>
  );
});

function StrikeWord({ strike, top }: { strike: Strike; top: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  const color = strike === "perfect" ? "#ffe14d" : strike === "good" ? "#9be7ff" : "#a59cc4";
  return (
    <Animated.Text
      pointerEvents="none"
      style={[styles.word, { top, color }, { opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) }, { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.15, 1] }) }] }]}
    >
      {strike === "perfect" ? "Perfect!" : strike === "good" ? "Good" : "Miss"}
    </Animated.Text>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };
const styles = StyleSheet.create({
  furnace: { position: "absolute" },
  hammer: { position: "absolute", width: 90, height: 90 },
  piece: { position: "absolute", width: 68, height: 68, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(10,7,21,0.85)", shadowOpacity: 0.9, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
  pieceGlow: { position: "absolute", width: 68, height: 68, borderRadius: 16, opacity: 0.22 },
  spark: { position: "absolute", width: 6, height: 6, borderRadius: 3, backgroundColor: "#ffd25e" },
  barWrap: { position: "absolute", alignItems: "center", gap: 6 },
  prompt: { color: c.text, fontSize: 13, fontWeight: "800", ...shadow },
  bar: { width: "100%", height: 20, borderRadius: 10, backgroundColor: "rgba(10,7,21,0.85)", borderWidth: 1.5, borderColor: "#5a4a7a", overflow: "hidden" },
  goodZone: { position: "absolute", top: 0, bottom: 0, backgroundColor: "rgba(255,150,60,0.45)" },
  perfectZone: { position: "absolute", top: 0, bottom: 0, backgroundColor: "#ffd25e" },
  marker: { position: "absolute", top: -2, bottom: -2, width: 6, borderRadius: 3, backgroundColor: "#fff", borderWidth: 1, borderColor: "#1e1235" },
  pips: { flexDirection: "row", gap: 6 },
  pip: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: c.muted },
  pipPerfect: { backgroundColor: "#ffe14d", borderColor: "#ffe14d" },
  pipGood: { backgroundColor: "#9be7ff", borderColor: "#9be7ff" },
  pipMiss: { backgroundColor: "#5a4a7a", borderColor: "#5a4a7a" },
  word: { position: "absolute", alignSelf: "center", fontSize: 30, fontWeight: "900", ...shadow },
  footer: { position: "absolute", left: 12, right: 12, alignItems: "center" },
  status: { fontSize: 14, fontWeight: "900", textAlign: "center", ...shadow },
  start: { backgroundColor: c.gold, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 28 },
  startOff: { backgroundColor: "rgba(10,7,21,0.8)", borderWidth: 1, borderColor: c.border },
  startText: { color: c.goldDark, fontSize: 16, fontWeight: "900" },
  startTextOff: { color: c.faint }
});
