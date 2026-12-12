// Shared pieces for the tab scenes that take the battle's place at the top of
// the screen (Forge, Den, Vault, Hall): the frame with its background and
// title, the "Stage N" chip back to the fight, and a speech bubble.

import type React from "react";
import { useEffect, useRef } from "react";
import { Animated, Easing, ImageBackground, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { uiTheme } from "../../constants/theme";
import { currentFloor, type IdleState } from "../idleState";
import { zoneName, zoneOf } from "../idleZones";
import GameIcon from "../ui/GameIcon";

const c = uiTheme.colors;

export function SceneFrame({
  width,
  height,
  background,
  shade = 0.45,
  title,
  subtitle,
  state,
  onBattle,
  children
}: {
  width: number;
  height: number;
  background?: ImageSourcePropType;
  shade?: number;
  title: string;
  subtitle?: string;
  state: IdleState;
  onBattle: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.scene, { width, height }]}>
      {background ? (
        <ImageBackground source={background} resizeMode="cover" style={StyleSheet.absoluteFill}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(6,4,14,${shade})` }]} />
        </ImageBackground>
      ) : null}
      {children}
      <View style={styles.header} pointerEvents="box-none">
        <StageChip state={state} onPress={onBattle} />
        <View style={styles.titleBox} pointerEvents="none">
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
    </View>
  );
}

/** The fight keeps going on every tab: where it is, and a way back to it. */
export function StageChip({ state, onPress }: { state: IdleState; onPress: () => void }) {
  const floor = currentFloor(state.tier, state.depth);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`Stage ${state.stage}, back to the fight`}>
      <GameIcon name="claws" size={14} />
      <View>
        <Text style={styles.chipStage}>
          Stage {state.stage}
          {state.retreated ? <Text style={styles.chipFarm}> · Farming</Text> : null}
        </Text>
        <Text style={styles.chipZone} numberOfLines={1}>
          {zoneName(floor, zoneOf(state.stage, state.tier))}
        </Text>
      </View>
    </Pressable>
  );
}

/** A small bubble that pops up over something tapped, then fades. Re-key it to show again. */
export function Bubble({ text, left, bottom, width = 170 }: { text: string; left: number; bottom: number; width?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.setValue(0);
    Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: 180, easing: Easing.out(Easing.back(1.5)), useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(t, { toValue: 0, duration: 300, useNativeDriver: true })
    ]).start();
  }, [text, t]);
  return (
    <Animated.View pointerEvents="none" style={[styles.bubble, { left, bottom, width, opacity: t, transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
      <Text style={styles.bubbleText}>{text}</Text>
    </Animated.View>
  );
}

/** A gentle up-and-down loop (0..1..0), for things that idle. */
export function useBob(ms = 2200, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, ms, delay]);
  return v;
}

const shadow = { textShadowColor: "rgba(0,0,0,0.85)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const styles = StyleSheet.create({
  scene: { overflow: "hidden", backgroundColor: c.ink },
  header: { position: "absolute", top: 8, left: 8, right: 8, flexDirection: "row", alignItems: "flex-start", gap: 8, zIndex: 10 },
  titleBox: { flex: 1, alignItems: "flex-end" },
  title: { color: c.gold, fontSize: 18, fontWeight: "900", letterSpacing: 1, ...shadow },
  subtitle: { color: c.muted, fontSize: 11, fontWeight: "700", ...shadow },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 12, backgroundColor: "rgba(10,7,21,0.78)", borderWidth: 1, borderColor: c.border, maxWidth: 170 },
  chipStage: { color: c.text, fontSize: 12, fontWeight: "900" },
  chipFarm: { color: "#7fe0c8", fontWeight: "800" },
  chipZone: { color: c.muted, fontSize: 10, fontWeight: "700" },
  pressed: { opacity: 0.75 },
  bubble: { position: "absolute", padding: 8, borderRadius: 12, backgroundColor: "rgba(18,11,38,0.94)", borderWidth: 1, borderColor: c.borderStrong, zIndex: 12 },
  bubbleText: { color: c.text, fontSize: 12, fontWeight: "700", textAlign: "center" }
});
