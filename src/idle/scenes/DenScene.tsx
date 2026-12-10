// Spirit circle (Companions tab): the dragon's own element glows in the middle
// with its signature effect and resonance; the four elemental spirits float in
// a circle around it, linked by beams that brighten with resonance. Tap the
// centre or a spirit to read its stats. The spirit that beats the current
// floor's element is ringed and marked "Strong here".

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { elementDenBackgrounds } from "../../constants/assets";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG, type IdleElement } from "../idleConfig";
import { SIGNATURE, signatureText } from "../idleElements";
import {
  clutchMates,
  companionDamage,
  companionGrowth,
  companionLevel,
  companionSlot,
  companionUnlocked,
  enemyElement,
  signaturePower,
  spiritAdvantage,
  spiritResonance,
  spiritStatBonus
} from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import { perkText } from "../ui/CompanionList";
import SpiritWisp, { SPIRIT_COLORS } from "../ui/SpiritWisp";
import { Bubble, SceneFrame, useBob } from "./SceneParts";

const ELEMENT_NAME: Record<IdleElement, string> = { fire: "Fire", water: "Water", earth: "Earth", light: "Light", dark: "Dark" };
const pct = (x: number) => `${Math.round(x * 100)}%`;

export default function DenScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const el = state.element ?? "fire";
  const mates = clutchMates(state.element);
  const growthIndex = IDLE_CONFIG.companions.growth.findIndex((g) => g.stage === companionGrowth(state.depth).stage);
  const [said, setSaid] = useState<{ key: number; text: string; x: number; y: number } | null>(null);
  const cx = width / 2;
  const cy = height * 0.56;
  const radius = Math.min(width * 0.34, height * 0.33);
  const spiritSize = Math.min(72, radius * 0.62);
  const coreSize = Math.min(118, radius * 0.95);
  const resonance = spiritResonance(state);
  const s = signaturePower(state);
  const foe = enemyElement(state);
  const adv = spiritAdvantage(state);
  const sig = SIGNATURE[el];
  // Four spirits at the diagonals, so the centre's label has room below it.
  const angles = [-135, -45, 45, 135].map((d) => (d * Math.PI) / 180);
  const spots = mates.map((m, i) => ({ el: m, x: cx + Math.cos(angles[i]) * radius, y: cy + Math.sin(angles[i]) * radius * 0.82 }));
  const say = (text: string, x: number, y: number) => setSaid({ key: Date.now(), text, x: Math.max(6, Math.min(width - 196, x - 95)), y });
  return (
    <SceneFrame
      width={width}
      height={height}
      background={state.element ? elementDenBackgrounds[state.element] : undefined}
      shade={0.55}
      title="Spirit Circle"
      subtitle={`Resonance +${pct(resonance)} · foes here: ${ELEMENT_NAME[foe]}`}
      state={state}
      onBattle={onBattle}
    >
      {/* Resonance beams from the centre to each spirit */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        {spots.map((p) => {
          const on = companionLevel(state, p.el) > 0;
          return (
            <Line
              key={p.el}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke={SPIRIT_COLORS[p.el].glow}
              strokeWidth={on ? 2 + Math.min(4, resonance * 2) : 1}
              strokeOpacity={on ? 0.75 : 0.18}
              strokeDasharray={on ? undefined : "4 6"}
            />
          );
        })}
      </Svg>

      {/* The dragon's element in the middle */}
      <Core
        element={el}
        size={coreSize}
        left={cx - coreSize / 2}
        top={cy - coreSize / 2}
        onPress={() => {
          cue("equip");
          say(`${sig.name} · strength ${pct(s)}\n${signatureText(el, s)}\nResonance +${pct(resonance)} (spirits' average level)`, cx, height - (cy - coreSize / 2) + 6);
        }}
      />
      <View pointerEvents="none" style={[styles.coreLabel, { top: cy + coreSize / 2 - 4, width: 170, left: cx - 85 }]}>
        <Text style={[styles.coreName, { color: sig.color }]}>
          {ELEMENT_NAME[el]} · {sig.name}
        </Text>
        <Text style={styles.coreStat}>
          {pct(s)} strength · +{pct(resonance)} resonance
        </Text>
      </View>

      {spots.map((p, i) => (
        <Spirit
          key={p.el}
          idle={idle}
          element={p.el}
          index={i}
          x={p.x}
          y={p.y}
          size={spiritSize}
          growth={growthIndex}
          strong={adv.spirit === p.el}
          onSay={(text) => say(text, p.x, height - (p.y - spiritSize / 2) + 4)}
        />
      ))}

      {said ? <Bubble key={said.key} text={said.text} left={(width - 260) / 2} bottom={8} width={260} /> : null}
    </SceneFrame>
  );
}

function Core({ element, size, left, top, onPress }: { element: IdleElement; size: number; left: number; top: number; onPress: () => void }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const c = SPIRIT_COLORS[element];
  return (
    <Pressable onPress={onPress} style={{ position: "absolute", left, top, width: size, height: size }} accessibilityRole="button" accessibilityLabel="Your element">
      <Animated.View
        style={[
          styles.ring,
          { width: size, height: size, borderRadius: size / 2, borderColor: c.glow },
          { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }
        ]}
      />
      <View style={{ position: "absolute", left: size * 0.08, top: size * 0.08 }}>
        <SpiritWisp element={element} size={size * 0.84} growth={2} />
      </View>
    </Pressable>
  );
}

function Spirit({
  idle,
  element,
  index,
  x,
  y,
  size,
  growth,
  strong,
  onSay
}: {
  idle: IdleLoop;
  element: IdleElement;
  index: number;
  x: number;
  y: number;
  size: number;
  growth: number;
  strong: boolean;
  onSay: (text: string) => void;
}) {
  const state = idle.state;
  const bob = useBob(2400 + index * 260, index * 300);
  const info = IDLE_CONFIG.companions.roster[element];
  const level = companionLevel(state, element);
  const unlocked = companionUnlocked(state, element);
  const slot = companionSlot(state, element);
  const unlockStage = slot >= 0 ? IDLE_CONFIG.companions.slots[slot].unlockStage : 0;
  const beats = IDLE_CONFIG.spirits.beats[element];
  const adv = spiritAdvantage(state, beats);
  const tap = () => {
    cue("equip");
    if (!unlocked) return onSay(`${info.name}, ${ELEMENT_NAME[element]} spirit, joins at stage ${unlockStage}.`);
    onSay(
      `${info.name} · ${ELEMENT_NAME[element]} spirit · Lv ${level}\n` +
        `${level > 0 ? `+${formatNumber(companionDamage(state, element))} damage per attack` : "Not hired yet"}\n` +
        `${perkText(info.stat, spiritStatBonus(state, element))}\n` +
        `Beats ${ELEMENT_NAME[beats]}: +${pct(adv.damage)} damage, ${pct(adv.bite)} fewer bites`
    );
  };
  const c = SPIRIT_COLORS[element];
  return (
    <Pressable
      onPress={tap}
      style={{ position: "absolute", left: x - size / 2 - 14, top: y - size / 2, width: size + 28, alignItems: "center" }}
      accessibilityRole="button"
      accessibilityLabel={info.name}
    >
      <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.08] }) }] }}>
        {strong ? <View style={[styles.strongRing, { width: size, height: size, borderRadius: size / 2, borderColor: c.glow }]} /> : null}
        <SpiritWisp element={element} size={size} growth={growth} dim={!unlocked || level === 0} />
      </Animated.View>
      <Text style={styles.name} numberOfLines={1}>
        {unlocked ? info.name : "???"}
        <Text style={styles.level}>{unlocked ? ` Lv ${level}` : ""}</Text>
      </Text>
      <Text style={[styles.stat, { color: c.glow }]} numberOfLines={1}>
        {!unlocked ? `Stage ${unlockStage}` : strong ? "Strong here!" : level > 0 ? perkText(info.stat, spiritStatBonus(state, element)) : "Hire below"}
      </Text>
    </Pressable>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.95)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const styles = StyleSheet.create({
  ring: { position: "absolute", borderWidth: 2, borderStyle: "dashed", opacity: 0.7 },
  strongRing: { position: "absolute", borderWidth: 2.5, opacity: 0.9 },
  coreLabel: { position: "absolute", alignItems: "center" },
  coreName: { fontSize: 13, fontWeight: "900", ...shadow },
  coreStat: { color: "#f1ecff", fontSize: 11, fontWeight: "800", ...shadow },
  name: { color: "#fff", fontSize: 12, fontWeight: "900", ...shadow },
  level: { color: "#ffd25e", fontSize: 11, fontWeight: "800" },
  stat: { fontSize: 10, fontWeight: "800", ...shadow }
});
