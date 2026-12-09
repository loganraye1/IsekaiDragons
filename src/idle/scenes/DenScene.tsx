// Den scene (Companions tab): your dragon and its clutch mates resting at home.
// Each one bobs gently; tap one for a little hop and a line about it. Locked
// mates sit as shadows with the stage they join at.

import { useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { elementDenBackgrounds } from "../../constants/assets";
import { cue } from "../feedback";
import { IDLE_CONFIG, type IdleElement } from "../idleConfig";
import { formatNumber } from "../formatNumber";
import {
  clutchMates,
  companionDamage,
  companionGrowth,
  companionLevel,
  companionSlot,
  companionUnlocked
} from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import { Bubble, SceneFrame, useBob } from "./SceneParts";

const LINES = [
  (name: string) => `${name} stretches and yawns.`,
  (name: string) => `${name} wants a snack.`,
  (name: string) => `${name} is ready for the next fight!`,
  (name: string) => `${name} curls up by the fire.`
];

export default function DenScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const mates = clutchMates(state.element);
  const growth = companionGrowth(state.depth);
  const [said, setSaid] = useState<{ key: number; text: string; x: number } | null>(null);
  const count = mates.length;
  const size = Math.min(width / (count + 0.6), height * 0.42) * Math.min(1.2, growth.scale);
  const floorY = height * 0.1;
  const owned = mates.filter((m) => companionLevel(state, m) > 0).length;
  return (
    <SceneFrame
      width={width}
      height={height}
      background={state.element ? elementDenBackgrounds[state.element] : undefined}
      shade={0.35}
      title="The Den"
      subtitle={`${owned} of ${count} companions with you`}
      state={state}
      onBattle={onBattle}
    >
      {mates.map((el, i) => {
        const x = (width / count) * (i + 0.5) - size / 2;
        const bottom = floorY + (i % 2 ? size * 0.12 : 0);
        return (
          <Mate
            key={el}
            idle={idle}
            element={el}
            index={i}
            left={x}
            bottom={bottom}
            size={size}
            onSay={(text) => setSaid({ key: Date.now(), text, x: Math.max(6, Math.min(width - 176, x + size / 2 - 85)) })}
          />
        );
      })}
      {said ? <Bubble key={said.key} text={said.text} left={said.x} bottom={floorY + size + 6} /> : null}
    </SceneFrame>
  );
}

function Mate({
  idle,
  element,
  index,
  left,
  bottom,
  size,
  onSay
}: {
  idle: IdleLoop;
  element: IdleElement;
  index: number;
  left: number;
  bottom: number;
  size: number;
  onSay: (text: string) => void;
}) {
  const state = idle.state;
  const bob = useBob(2400 + index * 260, index * 300);
  const hop = useRef(new Animated.Value(0)).current;
  const look = IDLE_CONFIG.companions.roster[element];
  const level = companionLevel(state, element);
  const unlocked = companionUnlocked(state, element);
  const slot = companionSlot(state, element);
  const unlockStage = slot >= 0 ? IDLE_CONFIG.companions.slots[slot].unlockStage : 0;
  const growth = companionGrowth(state.depth);
  const tap = () => {
    hop.setValue(0);
    Animated.timing(hop, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    cue("equip");
    if (!unlocked) onSay(`${look.name} joins at stage ${unlockStage}.`);
    else if (level <= 0) onSay(`${look.name} is waiting. Hire them below!`);
    else onSay(`${LINES[Math.floor(Math.random() * LINES.length)](look.name)} Lv ${level} · ${formatNumber(companionDamage(state, element))} dmg`);
  };
  const y = Animated.add(
    bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.03] }),
    hop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -size * 0.22, 0] })
  );
  const asleep = unlocked && level <= 0;
  return (
    <Pressable onPress={tap} style={[styles.mate, { left, bottom, width: size, height: size + 22 }]} accessibilityRole="button" accessibilityLabel={look.name}>
      <Animated.View style={{ transform: [{ translateY: y }], opacity: unlocked ? (asleep ? 0.65 : 1) : 0.25 }}>
        <DragonImage element={element} stage={growth.stage} dragonClass={look.look.dragonClass} path={look.look.path} size={size} style={!unlocked ? styles.shadow : undefined} />
      </Animated.View>
      <View style={styles.tag}>
        <Text style={styles.name} numberOfLines={1}>
          {unlocked ? look.name : "???"}
        </Text>
        <Text style={styles.level}>{!unlocked ? `Stage ${unlockStage}` : level > 0 ? `Lv ${level}` : "Not hired"}</Text>
      </View>
    </Pressable>
  );
}

const shadowText = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const styles = StyleSheet.create({
  mate: { position: "absolute", alignItems: "center" },
  shadow: { tintColor: "#000" },
  tag: { alignItems: "center", marginTop: -8 },
  name: { color: "#fff", fontSize: 12, fontWeight: "900", ...shadowText },
  level: { color: "#ffd25e", fontSize: 10, fontWeight: "800", ...shadowText }
});
