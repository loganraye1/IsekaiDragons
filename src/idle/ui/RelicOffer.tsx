// "Choose a relic" card, shown after each Evolve while state.relicOffer is set.
// The pick is saved in state, so closing the app mid-choice brings it back.
// The fight keeps running underneath.

import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import { currentFloor, relicLevel } from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import { FLOOR_COLOR, FLOOR_NAME, RelicIcon, relicEffectText } from "./relicUi";

export default function RelicOffer({ idle }: { idle: IdleLoop }) {
  const { state } = idle;
  const offer = state.relicOffer;
  if (!offer || offer.length === 0) return null;
  // After an Evolve the offer comes from the run just finished (the previous
  // tier's floor); after a Rebirth (back at tier 0) it comes from every floor.
  const reborn = state.tier === 0;
  const fromFloor = currentFloor(state.tier - 1, state.depth);

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        <Text style={styles.title}>Choose a relic</Text>
        <Text style={styles.subtitle}>
          {reborn ? "Reborn deeper in the Vault, with relics from every floor." : `Found in the ${FLOOR_NAME[fromFloor]} floor.`} Keep one; finding
          it again levels it up.
        </Text>
        {offer.map((id) => {
          const r = IDLE_CONFIG.relics.list[id];
          const owned = relicLevel(state, id);
          const next = owned + 1;
          return (
            <Pressable
              key={id}
              onPress={() => idle.pickRelic(id)}
              style={({ pressed }) => [styles.option, { borderColor: FLOOR_COLOR[r.floor] }, pressed && styles.optionPressed]}
              accessibilityRole="button"
              accessibilityLabel={`${r.name}, ${relicEffectText(id, next)}`}
            >
              <RelicIcon id={id} size={52} />
              <View style={styles.optionBody}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>{r.name}</Text>
                  <Text style={[styles.badge, owned > 0 ? styles.badgeUp : styles.badgeNew]}>
                    {owned > 0 ? `Lv ${owned} → ${next}` : "New"}
                  </Text>
                </View>
                <Text style={styles.effect}>{relicEffectText(id, next)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(4,3,10,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 30
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: c.panel,
    borderRadius: uiTheme.radius.md,
    borderWidth: 1,
    borderColor: c.borderStrong,
    padding: 18,
    gap: 10
  },
  title: { color: c.text, fontSize: 22, fontWeight: "900", textAlign: "center" },
  subtitle: { color: c.muted, fontSize: 13, textAlign: "center", marginBottom: 4 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1.5,
    backgroundColor: c.panelRaised
  },
  optionPressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  optionBody: { flex: 1, gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { color: c.text, fontSize: 16, fontWeight: "800" },
  badge: { fontSize: 11, fontWeight: "900", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: "hidden" },
  badgeNew: { color: c.goldDark, backgroundColor: c.gold },
  badgeUp: { color: "#0b2a1f", backgroundColor: c.green },
  effect: { color: c.muted, fontSize: 13 }
});
