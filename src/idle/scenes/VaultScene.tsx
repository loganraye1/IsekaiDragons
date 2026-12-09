// Vault scene (Relics tab): a treasure room. The equipped relics stand on
// pedestals glowing in their floor's color; empty pedestals wait. Tap a relic
// to see what it does.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { sceneImages } from "../../constants/assets";
import { cue } from "../feedback";
import { IDLE_CONFIG } from "../idleConfig";
import { relicLevel } from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import { FLOOR_COLOR, RelicIcon, relicEffectText } from "../ui/relicUi";
import { Bubble, SceneFrame, useBob } from "./SceneParts";

export default function VaultScene({ idle, width, height, onBattle }: { idle: IdleLoop; width: number; height: number; onBattle: () => void }) {
  const state = idle.state;
  const slots = IDLE_CONFIG.relics.slots;
  const equipped = state.equippedRelics ?? [];
  const ownedCount = Object.keys(state.relics ?? {}).length;
  const [said, setSaid] = useState<{ key: number; text: string; x: number } | null>(null);
  const pedW = Math.min(width / (slots + 0.5), 120);
  const pedH = pedW * 0.7;
  const base = height * 0.1;
  return (
    <SceneFrame width={width} height={height} background={sceneImages.vaultStone} shade={0.5} title="The Vault" subtitle={`${equipped.length}/${slots} relics set · ${ownedCount} found`} state={state} onBattle={onBattle}>
      {Array.from({ length: slots }, (_, i) => {
        const id = equipped[i];
        const left = (width / slots) * (i + 0.5) - pedW / 2;
        const color = id ? FLOOR_COLOR[IDLE_CONFIG.relics.list[id].floor] : "#5a4a7a";
        return (
          <View key={i} style={{ position: "absolute", left, bottom: base, width: pedW, alignItems: "center" }}>
            {id ? (
              <Floating
                index={i}
                color={color}
                size={pedW * 0.6}
                onPress={() => {
                  cue("equip");
                  const r = IDLE_CONFIG.relics.list[id];
                  const lv = relicLevel(state, id);
                  setSaid({ key: Date.now(), text: `${r.name} · Lv ${lv}\n${relicEffectText(id, lv)}`, x: Math.max(6, Math.min(width - 196, left + pedW / 2 - 95)) });
                }}
              >
                <RelicIcon id={id} size={pedW * 0.5} />
              </Floating>
            ) : (
              <View style={{ height: pedW * 0.6 + 10, justifyContent: "flex-end" }}>
                <Text style={styles.empty}>empty</Text>
              </View>
            )}
            <Svg width={pedW} height={pedH} viewBox="0 0 100 70">
              <Defs>
                <LinearGradient id={`stone${i}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#6b6488" />
                  <Stop offset="1" stopColor="#2c2640" />
                </LinearGradient>
              </Defs>
              <Ellipse cx="50" cy="8" rx="38" ry="7" fill={color} opacity={id ? 0.55 : 0.15} />
              <Path d="M14 8 H86 L80 18 H20 Z" fill={`url(#stone${i})`} stroke="#1e1235" strokeWidth={2.5} strokeLinejoin="round" />
              <Rect x="28" y="18" width="44" height="38" fill={`url(#stone${i})`} stroke="#1e1235" strokeWidth={2.5} />
              <Path d="M18 56 H82 L88 68 H12 Z" fill={`url(#stone${i})`} stroke="#1e1235" strokeWidth={2.5} strokeLinejoin="round" />
            </Svg>
          </View>
        );
      })}
      {said ? <Bubble key={said.key} text={said.text} left={said.x} bottom={base + pedH + pedW * 0.75} width={190} /> : null}
      {equipped.length === 0 ? <Text style={[styles.note, { bottom: base + pedH + pedW }]}>Evolve to find relics, then set them here.</Text> : null}
    </SceneFrame>
  );
}

function Floating({ index, color, size, onPress, children }: { index: number; color: string; size: number; onPress: () => void; children: React.ReactNode }) {
  const bob = useBob(2600, index * 400);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400 + index * 200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400 + index * 200, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, index]);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ width: size * 1.6, height: size + 10, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", width: size * 1.6, height: size * 1.6, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }) }}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`aura${index}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity="0.8" />
              <Stop offset="1" stopColor={color} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#aura${index})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] }) }] }}>{children}</Animated.View>
    </Pressable>
  );
}

const shadow = { textShadowColor: "rgba(0,0,0,0.9)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
const styles = StyleSheet.create({
  empty: { color: "#8f86b0", fontSize: 11, fontWeight: "800", fontStyle: "italic", marginBottom: 4, ...shadow },
  note: { position: "absolute", left: 16, right: 16, textAlign: "center", color: "#e8e2ff", fontSize: 13, fontWeight: "800", ...shadow }
});
