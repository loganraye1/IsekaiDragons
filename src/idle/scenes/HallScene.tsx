// Hall scene (Stats tab): a trophy hall. Banners hang for the latest awards
// earned, and plaques show the records: best stage, Evolves, Rebirths and
// guardians beaten. Tap a banner to read it.

import { useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { sceneImages } from "../../constants/assets";
import { uiTheme } from "../../constants/theme";
import { cue } from "../feedback";
import { formatNumber } from "../formatNumber";
import { ACHIEVEMENTS, achievementById } from "../idleAchievements";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "../ui/GameIcon";
import { Bubble, SceneFrame, useBob } from "./SceneParts";

const c = uiTheme.colors;
const BANNER_COLORS = ["#b8433a", "#3a6db8", "#3a9a5c", "#8a4ab8", "#b8873a"];

export default function HallScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const earned = state.achievements ?? [];
  const recent = earned.slice(-5).map((id) => achievementById(id)).filter((a): a is NonNullable<typeof a> => !!a);
  const [said, setSaid] = useState<{ key: number; text: string; x: number } | null>(null);
  const n = Math.max(recent.length, 1);
  const bannerW = Math.min((width - 24) / Math.max(n, 3) - 8, 74);
  const records: Array<{ label: string; value: string }> = [
    { label: "Best stage", value: formatNumber(state.stats.bestStage) },
    { label: "Evolves", value: formatNumber(state.stats.evolves ?? 0) },
    { label: "Guardians", value: formatNumber((state.stats.guardiansBeaten ?? []).length) },
    { label: "Rebirths", value: formatNumber(state.stats.rebirths ?? 0) }
  ];
  return (
    <SceneFrame width={width} height={height} background={sceneImages.shrine} shade={0.55} title="The Hall" subtitle={`${earned.length}/${ACHIEVEMENTS.length} awards`} state={state} onBattle={onBattle}>
      <View style={[styles.banners, { top: height * 0.2 }]}>
        {recent.length === 0 ? <Text style={styles.note}>Earn awards to hang banners here.</Text> : null}
        {recent.map((a, i) => (
          <Banner
            key={a.id}
            index={i}
            width={bannerW}
            color={BANNER_COLORS[i % BANNER_COLORS.length]}
            icon={a.icon}
            onPress={(x) => {
              cue("equip");
              setSaid({ key: Date.now(), text: `${a.name}\n${a.desc}`, x: Math.max(6, Math.min(width - 176, x - 85)) });
            }}
          />
        ))}
      </View>
      <View style={[styles.plaques, { bottom: 10 }]}>
        {records.map((r) => (
          <View key={r.label} style={styles.plaque}>
            <Text style={styles.plaqueValue}>{r.value}</Text>
            <Text style={styles.plaqueLabel}>{r.label}</Text>
          </View>
        ))}
      </View>
      {said ? <Bubble key={said.key} text={said.text} left={said.x} bottom={height * 0.3} /> : null}
    </SceneFrame>
  );
}

function Banner({ index, width, color, icon, onPress }: { index: number; width: number; color: string; icon: Parameters<typeof GameIcon>[0]["name"]; onPress: (centerX: number) => void }) {
  const sway = useBob(3200 + index * 300, index * 250);
  const [x, setX] = useState(0);
  const h = width * 1.7;
  return (
    <Pressable onLayout={(e) => setX(e.nativeEvent.layout.x + width / 2 + 12)} onPress={() => onPress(x)} accessibilityRole="button" style={{ width, height: h + 6 }}>
      <View style={styles.rod} />
      <AnimatedSway value={sway}>
        <Svg width={width} height={h} viewBox="0 0 60 100">
          <Path d="M2 0 H58 V92 L30 76 L2 92 Z" fill={color} stroke="#1e1235" strokeWidth={3} strokeLinejoin="round" />
          <Path d="M8 6 H52" stroke="#ffd25e" strokeWidth={2.5} opacity={0.8} />
        </Svg>
        <View style={[styles.bannerIcon, { top: h * 0.22, width }]}>
          <GameIcon name={icon} size={width * 0.5} />
        </View>
      </AnimatedSway>
    </Pressable>
  );
}

function AnimatedSway({ value, children }: { value: Animated.Value; children: React.ReactNode }) {
  return <Animated.View style={{ transform: [{ rotate: value.interpolate({ inputRange: [0, 1], outputRange: ["-2.5deg", "2.5deg"] }) }] }}>{children}</Animated.View>;
}

const shadow = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const styles = StyleSheet.create({
  banners: { position: "absolute", left: 12, right: 12, flexDirection: "row", justifyContent: "center", gap: 8 },
  rod: { height: 5, borderRadius: 3, backgroundColor: "#8a5a33", marginHorizontal: -4, borderWidth: 1, borderColor: "#1e1235" },
  bannerIcon: { position: "absolute", left: 0, alignItems: "center" },
  plaques: { position: "absolute", left: 10, right: 10, flexDirection: "row", gap: 6 },
  plaque: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 10, backgroundColor: "rgba(40,28,14,0.85)", borderWidth: 1.5, borderColor: "#b8873a" },
  plaqueValue: { color: c.gold, fontSize: 16, fontWeight: "900", ...shadow },
  plaqueLabel: { color: "#e8d9b8", fontSize: 10, fontWeight: "800" },
  note: { color: "#e8e2ff", fontSize: 13, fontWeight: "800", ...shadow }
});
