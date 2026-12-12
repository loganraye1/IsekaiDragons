// "Choose a temperament": shown in the fight when the dragon has none, from
// the first Evolve on: right after it, after each Rebirth (a new life, a new
// role), and once for saves from before temperaments existed. A Hatchling has
// none yet. Waits for the relic pick if one is up.

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { elementTheme } from "../../content";
import { IDLE_CONFIG, type DestinyId, type TemperamentId } from "../idleConfig";
import { canChooseDestiny, chooseDestiny, dueChapter, storyOf } from "../idleStory";
import { temperamentDue } from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import { TemperamentChoices } from "../../screens/IdleEggScreen";
import KindleSays from "./KindleSays";

export default function TemperamentPrompt({ idle }: { idle: IdleLoop }) {
  const { state } = idle;
  const [pick, setPick] = useState<TemperamentId | null>(null);
  if (!temperamentDue(state) || (state.relicOffer?.length ?? 0) > 0 || dueChapter(state)) return null;
  // A new life is also when the destiny can be switched.
  const destiny = storyOf(state).destiny;
  const showDestiny = destiny !== null && canChooseDestiny(state);
  const color = elementTheme[state.element ?? "fire"].primary;
  const reborn = state.depth > 0;
  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          <Text style={styles.title}>Choose a temperament</Text>
          <KindleSays mood="thinking" color={color}>
            {`${reborn && (state.stats.rebirths ?? 0) > 0 && state.tier === 0 ? "A new life, a new role! " : state.tier === 1 && state.depth === 0 ? "Your dragon's grown up enough to choose who it is! " : "Something new: "}pick a temperament, a role that shapes how your dragon fights. It stays through every Evolve, and you can pick again after each Rebirth.`}
          </KindleSays>
          <TemperamentChoices value={pick} color={color} onPick={setPick} />
          {showDestiny ? (
            <View style={{ gap: 6 }}>
              <Text style={styles.section}>Destiny</Text>
              <View style={styles.destinyRow}>
                {(Object.keys(IDLE_CONFIG.story.destinies) as DestinyId[]).map((id) => {
                  const d = IDLE_CONFIG.story.destinies[id];
                  const on = destiny === id;
                  return (
                    <Pressable key={id} onPress={() => idle.updateArena((s) => chooseDestiny(s, id, Date.now()))} style={[styles.destiny, on && { borderColor: d.color, backgroundColor: `${d.color}22` }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                      <Text style={[styles.destinyName, on && { color: d.color }]}>{d.name}</Text>
                      <Text style={styles.destinyText}>{on ? "Your road" : "Switch to this road"}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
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
  section: { color: c.text, fontSize: 14, fontWeight: "900" },
  destinyRow: { flexDirection: "row", gap: 8 },
  destiny: { flex: 1, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10, gap: 2 },
  destinyName: { color: c.text, fontSize: 14, fontWeight: "900" },
  destinyText: { color: c.muted, fontSize: 11 },
  button: { borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  off: { opacity: 0.45 },
  buttonText: { color: "#1a1030", fontSize: 15, fontWeight: "900" }
});
