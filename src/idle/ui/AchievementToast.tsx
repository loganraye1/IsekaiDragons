// Small "Achievement earned" toast over the battle scene (IdleScreen places it). Shows
// each newly earned achievement for a few seconds, one after another; no tap
// needed (tapping skips to the next). Never covers the enemy's health bar.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { ACHIEVEMENT_GOLD, achievementById } from "../idleAchievements";
import type { AchievementBatch } from "../useIdleLoop";
import GameIcon from "./GameIcon";

const SHOW_MS = 2800;

export default function AchievementToast({ batch, top }: { batch: AchievementBatch | null; top: number }) {
  const [queue, setQueue] = useState<string[]>([]);
  const anim = useRef(new Animated.Value(0)).current;

  // New batch: add its ids to the queue.
  useEffect(() => {
    if (batch) setQueue((q) => [...q, ...batch.ids]);
  }, [batch?.id]);

  const current = queue[0] ?? null;
  useEffect(() => {
    if (!current) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setQueue((q) => q.slice(1)));
    }, SHOW_MS);
    return () => clearTimeout(t);
  }, [current, anim]);

  const def = current ? achievementById(current) : null;
  if (!def) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { top },
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }
      ]}
    >
      <Pressable onPress={() => setQueue((q) => q.slice(1))} style={styles.toast} accessibilityRole="alert" accessibilityLabel={`Achievement earned: ${def.name}`}>
        <View style={styles.icon}>
          <GameIcon name={def.icon} size={20} />
        </View>
        <View style={styles.body}>
          <Text style={styles.kicker}>ACHIEVEMENT{queue.length > 1 ? `  ·  ${queue.length - 1} more` : ""}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {def.name}
          </Text>
        </View>
        <Text style={styles.reward}>+{Math.round(ACHIEVEMENT_GOLD * 100)}% gold</Text>
      </Pressable>
    </Animated.View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 25 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.gold,
    backgroundColor: "rgba(16,12,28,0.92)",
    maxWidth: "92%"
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.gold,
    backgroundColor: "rgba(248,217,135,0.12)",
    alignItems: "center",
    justifyContent: "center"
  },
  body: { flexShrink: 1 },
  kicker: { color: c.gold, fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  name: { color: c.text, fontSize: 14, fontWeight: "800" },
  reward: { color: c.gold, fontSize: 12, fontWeight: "800" }
});
