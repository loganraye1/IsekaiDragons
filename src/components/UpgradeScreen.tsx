import { Pressable, StyleSheet, Text, View } from "react-native";
import { getActiveDragonSkill, getUpgradeCost } from "../game";
import type { GameAction, GameState, Stats } from "../types";
import { formatStat, formatStatValue } from "../utils/format";

const combatStatTips: Record<keyof Stats, string> = {
  attack: "Bigger hits",
  health: "More HP",
  defense: "Less damage taken",
  speed: "Tempo + dodge",
  block: "Chance to reduce hits",
  dodge: "Chance to avoid hits",
  critChance: "CRIT frequency",
  critDamage: "Crit DMG burst"
};

function FocusedTrainingPanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const priorityStats: Array<keyof Stats> = ["attack", "defense", "critChance", "speed"];
  const selectedSkill = getActiveDragonSkill(state);

  return (
    <View style={styles.focusedTrainingPanel}>
      <Text style={styles.sectionTitle}>Train for next fight</Text>
      <Text style={styles.bodyText} numberOfLines={1}>Pick one impactful combat upgrade, then test it on the route.</Text>
      <View style={styles.focusedTrainingGrid}>
        {priorityStats.map((stat) => {
          const cost = getUpgradeCost(state, stat);
          return (
            <Pressable
              key={stat}
              onPress={() => dispatch({ type: "buyUpgrade", stat })}
              disabled={state.player.gold < cost}
              style={[styles.focusedTrainingStatCard, state.player.gold < cost && styles.disabledButton]}
            >
              <Text style={styles.statValue}>{formatStatValue(stat, state.dragon.stats[stat])}</Text>
              <Text style={styles.statLabel}>{formatStat(stat)}</Text>
              <Text style={styles.statHint} numberOfLines={1}>{combatStatTips[stat]}</Text>
              <Text style={styles.buyButtonText}>{cost}g</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.focusedTrainingSkillRow}>
        <View style={styles.focusedTrainingSkillCopy}>
          <Text style={styles.skillDraftArchetype}>ACTIVE SKILL</Text>
          <Text style={styles.skillDraftName} numberOfLines={1}>{selectedSkill ? selectedSkill.name : "Path default active skill"}</Text>
          <Text style={styles.skillDraftHooks} numberOfLines={1}>{selectedSkill ? selectedSkill.effect : "Choose a path to unlock a skill."}</Text>
        </View>
      </View>
    </View>
  );
}

export default function UpgradeScreen({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  return <FocusedTrainingPanel state={state} dispatch={dispatch} />;
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: "#fff8ef",
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 8
  },
  bodyText: {
    color: "#d8cfef",
    fontSize: 14,
    lineHeight: 21
  },
  disabledButton: {
    opacity: 0.45
  },
  statValue: {
    color: "#fff8ef",
    fontSize: 20,
    fontWeight: "900"
  },
  statLabel: {
    color: "#a99bd9",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 2
  },
  statHint: {
    color: "#f8d987",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 4,
    textTransform: "uppercase",
    letterSpacing: 0.3
  },
  buyButtonText: {
    color: "#160c2f",
    fontWeight: "900"
  },
  focusedTrainingPanel: {
    gap: 8,
    height: "100%",
    padding: 10
  },
  focusedTrainingGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  focusedTrainingStatCard: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderColor: "rgba(248,217,135,0.16)",
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: "47%",
    flexGrow: 1,
    padding: 10
  },
  focusedTrainingSkillRow: {
    backgroundColor: "rgba(248,217,135,0.1)",
    borderColor: "rgba(248,217,135,0.24)",
    borderRadius: 16,
    borderWidth: 1,
    padding: 10
  },
  focusedTrainingSkillCopy: {
    gap: 2
  },
  skillDraftArchetype: {
    color: "#f8d987",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.1
  },
  skillDraftName: {
    color: "#fff8ef",
    fontSize: 15,
    fontWeight: "900",
    marginTop: 3
  },
  skillDraftHooks: {
    color: "#f8d987",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    marginTop: 8,
    textTransform: "uppercase"
  }
});
