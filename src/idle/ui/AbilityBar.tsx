// Active ability buttons, a column at the right edge of the battle scene: tap a ready ability for a
// short burst. Shows the time left while active and the recharge countdown
// after. Only unlocked abilities appear. Rules are in idleState.

import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { IDLE_CONFIG, type AbilityId } from "../idleConfig";
import { abilityActive, abilityReadyIn, abilityTimeLeft, abilityUnlocked } from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon, { type IconName } from "./GameIcon";
import CoachMark from "./CoachMark";

export const ABILITY_LOOK: Record<AbilityId, { icon: IconName; color: string }> = {
  frenzy: { icon: "quickening", color: "#8ff7ff" },
  inferno: { icon: "breath", color: "#ff8a3d" },
  goldRush: { icon: "coin", color: "#ffd25e" }
};

function clock(seconds: number) {
  const s = Math.ceil(seconds);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function AbilityBar({ idle, top, coach = null }: { idle: IdleLoop; top: number; coach?: AbilityId | null }) {
  const { state } = idle;
  const ids = IDLE_CONFIG.abilities.order.filter((id) => abilityUnlocked(state, id));
  if (state.phase !== "fight" || ids.length === 0) return null;
  return (
    <View style={[styles.bar, { top }]} pointerEvents="box-none">
      {ids.map((id) => (
        <CoachMark key={id} on={coach === id} radius={30}>
        <AbilityButton
          id={id}
          active={abilityActive(state, id)}
          timeLeft={abilityTimeLeft(state, id)}
          readyIn={abilityReadyIn(state, id)}
          onPress={() => idle.triggerAbility(id)}
        />
        </CoachMark>
      ))}
    </View>
  );
}

function AbilityButton({ id, active, timeLeft, readyIn, onPress }: { id: AbilityId; active: boolean; timeLeft: number; readyIn: number; onPress: () => void }) {
  const look = ABILITY_LOOK[id];
  const ready = readyIn <= 0;
  const pulse = useRef(new Animated.Value(0)).current;

  // A soft pulse while ready (inviting a tap) or active (it's running).
  useEffect(() => {
    if (!ready && !active) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: active ? 400 : 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: active ? 400 : 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [ready, active, pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, active ? 1.22 : 1.12] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [active ? 0.7 : 0.35, 0] });
  const name = IDLE_CONFIG.abilities.list[id].name;

  return (
    <Pressable
      onPress={onPress}
      disabled={!ready}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityState={{ disabled: !ready }}
      accessibilityLabel={active ? `${name}, active, ${clock(timeLeft)} left` : ready ? `${name}, ready` : `${name}, recharging, ${clock(readyIn)}`}
    >
      <Animated.View style={[styles.ring, { borderColor: look.color, opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      <View style={[styles.button, { borderColor: look.color }, active && { backgroundColor: look.color + "55" }, !ready && !active && styles.cooling]}>
        <GameIcon name={look.icon} size={22} />
        {!ready && !active ? (
          <View style={styles.coolShade}>
            <Text style={styles.coolText}>{clock(readyIn)}</Text>
          </View>
        ) : null}
      </View>
      {active ? (
        <View style={[styles.pill, { backgroundColor: look.color }]}>
          <Text style={styles.pillText}>{clock(timeLeft)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", right: 8, gap: 8, zIndex: 8 },
  cell: { alignItems: "center", width: 48, height: 48, justifyContent: "center" },
  ring: { position: "absolute", top: 2, width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    backgroundColor: "rgba(10,7,21,0.8)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  cooling: { borderColor: "rgba(255,255,255,0.25)" },
  coolShade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  coolText: { color: "#fff", fontSize: 11, fontWeight: "900" },
  pill: { position: "absolute", bottom: -4, paddingHorizontal: 5, borderRadius: 7, minWidth: 28, alignItems: "center" },
  pillText: { color: "#1e1235", fontSize: 10, fontWeight: "900" }
});
