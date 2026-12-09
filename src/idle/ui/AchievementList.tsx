// Achievements view (Stats tab): a summary of the gold bonus earned so far,
// then every achievement with a check or a progress bar. Rules in idleAchievements.

import { ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { ACHIEVEMENTS, ACHIEVEMENT_GOLD, achievementDone, achievementProgress, type AchievementDef } from "../idleAchievements";
import { achievementMultiplier, type IdleState } from "../idleState";
import GameIcon from "./GameIcon";
import GoldIcon from "./GoldIcon";
import { formatSeconds } from "./StatsTab";

const pct = (x: number) => `${Math.round(x * 100)}%`;

function formatValue(def: AchievementDef, v: number) {
  if (!Number.isFinite(v)) return "—";
  return def.unit === "seconds" ? formatSeconds(v) : formatNumber(Math.floor(v));
}

export default function AchievementList({ state }: { state: IdleState }) {
  const earned = ACHIEVEMENTS.filter((a) => (state.achievements ?? []).includes(a.id)).length;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.summary}>
        <Text style={styles.summaryCount}>
          {earned} / {ACHIEVEMENTS.length}
        </Text>
        <Text style={styles.summaryLabel}>achievements earned</Text>
        <View style={styles.inline}>
          <GoldIcon size={16} />
          <Text style={styles.summaryBonus}>Gold +{pct(achievementMultiplier(state) - 1)} forever</Text>
        </View>
        <Text style={styles.note}>Each one adds +{pct(ACHIEVEMENT_GOLD)} gold, kept through Evolve and Rebirth.</Text>
      </View>
      {ACHIEVEMENTS.map((a) => (
        <Row key={a.id} def={a} state={state} />
      ))}
    </ScrollView>
  );
}

function Row({ def, state }: { def: AchievementDef; state: IdleState }) {
  const done = (state.achievements ?? []).includes(def.id) || achievementDone(def, state);
  const progress = achievementProgress(def, state);
  return (
    <View style={[styles.row, done && styles.rowDone]}>
      <View style={[styles.icon, done && styles.iconDone]}>
        <GameIcon name={def.icon} size={22} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.name, !done && styles.nameTodo]}>{def.name}</Text>
        <Text style={styles.desc}>{def.desc}</Text>
        {!done ? (
          <View style={styles.progressLine}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progress * 100}%` }]} />
            </View>
            <Text style={styles.progressText}>
              {def.lowerIsBetter
                ? `best ${formatValue(def, def.value(state))}`
                : `${formatValue(def, def.value(state))} / ${formatValue(def, def.target)}`}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.reward, done && styles.rewardDone]}>{done ? "✓ " : ""}+{pct(ACHIEVEMENT_GOLD)}</Text>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  content: { padding: 12, gap: 8, paddingBottom: 24 },
  summary: {
    alignItems: "center",
    gap: 3,
    padding: 12,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: c.gold,
    backgroundColor: "rgba(248,217,135,0.08)"
  },
  summaryCount: { color: c.gold, fontSize: 26, fontWeight: "900" },
  summaryLabel: { color: c.muted, fontSize: 12, fontWeight: "700" },
  summaryBonus: { color: c.text, fontSize: 14, fontWeight: "800" },
  note: { color: c.faint, fontSize: 11, textAlign: "center" },
  inline: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panelRaised
  },
  rowDone: { borderColor: "rgba(248,217,135,0.45)" },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.45
  },
  iconDone: { opacity: 1, borderColor: c.gold },
  body: { flex: 1, gap: 2 },
  name: { color: c.text, fontSize: 14, fontWeight: "800" },
  nameTodo: { color: c.muted },
  desc: { color: c.faint, fontSize: 12 },
  progressLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  fill: { height: "100%", backgroundColor: c.gold },
  progressText: { color: c.muted, fontSize: 11, fontWeight: "700" },
  reward: { color: c.faint, fontSize: 12, fontWeight: "800", minWidth: 44, textAlign: "right" },
  rewardDone: { color: c.gold }
});
