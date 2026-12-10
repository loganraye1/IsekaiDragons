// "Choose a temperament": shown in the fight when the dragon has none, which
// happens after each Rebirth (a new life, a new role) and once for saves from
// before temperaments existed. Waits for the relic pick if one is up.

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { elementTheme } from "../../content";
import type { TemperamentId } from "../idleConfig";
import type { IdleLoop } from "../useIdleLoop";
import { TemperamentChoices } from "../../screens/IdleEggScreen";
import KindleSays from "./KindleSays";

export default function TemperamentPrompt({ idle }: { idle: IdleLoop }) {
  const { state } = idle;
  const [pick, setPick] = useState<TemperamentId | null>(null);
  if (state.phase !== "fight" || state.temperament || (state.relicOffer?.length ?? 0) > 0 || !state.element) return null;
  const color = elementTheme[state.element].primary;
  const reborn = state.depth > 0;
  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          <Text style={styles.title}>Choose a temperament</Text>
          <KindleSays mood="thinking" color={color}>
            {`${reborn && (state.stats.rebirths ?? 0) > 0 && state.tier === 0 ? "A new life, a new role! " : "Something new: "}pick a temperament, a role that shapes how your dragon fights. It stays through every Evolve, and you can pick again after each Rebirth.`}
          </KindleSays>
          <TemperamentChoices value={pick} color={color} onPick={setPick} />
          <Pressable
            disabled={!pick}
            onPress={() => pick && idle.setTemperament(pick)}
            style={[styles.button, { backgroundColor: color }, !pick && styles.off]}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{pick ? "Confirm" : "Tap a temperament"}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(4,3,10,0.8)", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 31 },
  card: { width: "100%", maxWidth: 420, maxHeight: "92%", backgroundColor: c.panel, borderRadius: 16, borderWidth: 1, borderColor: c.borderStrong, padding: 14 },
  title: { color: c.gold, fontSize: 20, fontWeight: "900" },
  subtitle: { color: c.muted, fontSize: 13 },
  button: { borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  off: { opacity: 0.45 },
  buttonText: { color: "#1a1030", fontSize: 15, fontWeight: "900" }
});
