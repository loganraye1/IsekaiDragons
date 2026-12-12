// Egg stats, after the hatch: a card in the Dragon tab (essence left to spend)
// that opens the five stats. They open at egg.statsOpenStage, so a new player
// meets them once the fight makes sense; the essence waits until then. Undo is
// free. The rules are in idleState.ts (buyEggBoost, resetEggBoosts).

import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { elementTheme } from "../../content";
import { IDLE_CONFIG } from "../idleConfig";
import { eggBoostCost, eggEssenceLeft, eggSpent, type IdleState } from "../idleState";
import type { IdleLoop } from "../useIdleLoop";
import KindleSays from "./KindleSays";

const c = uiTheme.colors;
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** Something to spend: the cheapest level that's still open fits in what's left. */
export function eggStatsToSpend(state: IdleState) {
  const left = eggEssenceLeft(state);
  return IDLE_CONFIG.egg.boostOrder.some((id) => {
    const cost = eggBoostCost(id, state.eggBoosts[id]);
    return cost !== null && cost <= left;
  });
}

export function EggStatsCard({ state, onOpen }: { state: IdleState; onOpen: () => void }) {
  const ready = eggStatsToSpend(state);
  const color = state.element ? elementTheme[state.element].primary : c.gold;
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Egg stats: ${eggEssenceLeft(state)} essence to spend`} style={[styles.card, ready && { borderColor: color, backgroundColor: `${color}1a` }]}>
      <View style={[styles.badge, { borderColor: color }]}>
        <Text style={[styles.badgeText, { color }]}>✦</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.cardTitle}>Egg stats</Text>
        <Text style={styles.note}>{ready ? `${eggEssenceLeft(state)} egg essence to spend · lasts the whole game` : "Shaped for good · undo is free"}</Text>
      </View>
      {ready ? (
        <View style={[styles.pill, { backgroundColor: color }]}>
          <Text style={styles.pillText}>Spend</Text>
        </View>
      ) : (
        <Text style={styles.open}>Open ›</Text>
      )}
    </Pressable>
  );
}

export function EggStatsModal({ idle, visible, onClose }: { idle: IdleLoop; visible: boolean; onClose: () => void }) {
  const { state } = idle;
  const cfg = IDLE_CONFIG.egg;
  const color = state.element ? elementTheme[state.element].primary : c.gold;
  const left = eggEssenceLeft(state);
  const spent = eggSpent(state.eggBoosts);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Egg stats</Text>
            <Text style={styles.subtitle}>
              {left} / {cfg.budget} egg essence left
            </Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close egg stats" style={styles.close}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <KindleSays mood={spent === 0 ? "excited" : left < cfg.levelCosts[0] ? "happy" : "thinking"} color={color}>
            {spent === 0
              ? `Your egg left you ${cfg.budget} essence! Spend it on egg stats: they last your whole game, every life. There isn't enough to max them all, so pick a focus.`
              : left < cfg.levelCosts[0]
                ? "All spent, nice! Changed your mind? Undo is free, any time."
                : `${left} essence left. Undo is free, so try things out.`}
          </KindleSays>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(left / cfg.budget) * 100}%`, backgroundColor: color }]} />
          </View>
          <Text style={styles.note}>3 levels per stat at {cfg.levelCosts.join(" / ")} essence.</Text>
          {cfg.boostOrder.map((id) => {
            const b = cfg.boosts[id];
            const level = state.eggBoosts[id];
            const cost = eggBoostCost(id, level);
            const canBuy = cost !== null && left >= cost;
            return (
              <View key={id} style={styles.stat}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.line}>
                    {b.name} <Text style={styles.muted}>· +{pct(b.effectPerLevel)} {b.blurb} per level</Text>
                  </Text>
                  <View style={styles.pips}>
                    {cfg.levelCosts.map((_, i) => (
                      <View key={i} style={[styles.pip, i < level && { backgroundColor: color, borderColor: color }]} />
                    ))}
                    <Text style={styles.muted}>{level > 0 ? ` +${pct(level * b.effectPerLevel)} ${b.blurb}` : " not taken"}</Text>
                  </View>
                </View>
                <Pressable disabled={!canBuy} onPress={() => idle.buyEggBoost(id)} style={[styles.buy, !canBuy && styles.dim, canBuy && { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={`Raise ${b.name}`}>
                  <Text style={styles.buyText}>{cost === null ? "Max" : `${cost}`}</Text>
                </Pressable>
              </View>
            );
          })}
          {spent > 0 ? (
            <Pressable onPress={idle.resetEggBoosts} style={styles.linkButton} accessibilityRole="button">
              <Text style={styles.link}>Undo all ({spent} essence back)</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: uiTheme.radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.panelRaised },
  badge: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.35)" },
  badgeText: { fontSize: 22, fontWeight: "900" },
  cardTitle: { color: c.text, fontSize: 15, fontWeight: "800" },
  note: { color: c.faint, fontSize: 11 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  pillText: { color: c.goldDark, fontSize: 12, fontWeight: "900" },
  open: { color: c.muted, fontSize: 13, fontWeight: "800" },
  screen: { flex: 1, backgroundColor: c.ink },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 18, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: c.panel },
  title: { color: c.text, fontSize: 22, fontWeight: "900" },
  subtitle: { color: c.muted, fontSize: 12, fontWeight: "700" },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.panelRaised },
  closeText: { color: c.text, fontSize: 16, fontWeight: "900" },
  content: { padding: 16, gap: 10, paddingBottom: 30 },
  track: { height: 14, borderRadius: 7, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  fill: { height: "100%" },
  line: { color: c.text, fontSize: 15, fontWeight: "600" },
  muted: { color: c.muted, fontSize: 13 },
  stat: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 12, backgroundColor: c.panelRaised, borderWidth: 1, borderColor: c.border },
  pips: { flexDirection: "row", alignItems: "center", gap: 5 },
  pip: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: c.borderStrong },
  buy: { minWidth: 62, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  buyText: { color: c.goldDark, fontWeight: "800" },
  dim: { opacity: 0.35 },
  linkButton: { alignItems: "center", paddingVertical: 8 },
  link: { color: c.muted, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" }
});
