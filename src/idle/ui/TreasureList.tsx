// Treasure pile view (top of the Hoard screen): the gold heaped up this life
// and every jewel kind with its count, bonus and where it drops. Rules in
// idleTreasure; the pile itself is drawn by HoardScene.

import { StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG, type JewelId, type RelicStat } from "../idleConfig";
import type { IdleState } from "../idleState";
import { jewelCount, jewelEffect, pileTier, totalJewels } from "../idleTreasure";
import GoldIcon from "./GoldIcon";
import JewelIcon from "./JewelIcon";
import { FLOOR_COLOR, FLOOR_NAME } from "./relicUi";

const STAT_LABEL: Partial<Record<RelicStat, string>> = {
  damage: "damage",
  gold: "gold",
  hp: "dragon HP",
  offline: "time-away speed",
  critDamage: "crit damage",
  bossDamage: "damage to bosses"
};

const pct = (x: number) => `${x >= 0.1 ? Math.round(x * 100) : (x * 100).toFixed(1).replace(/\.0$/, "")}%`;

/** "+12% damage" for a jewel kind at a count. */
export function jewelEffectText(id: JewelId, count: number) {
  return `+${pct(jewelEffect(id, count))} ${STAT_LABEL[IDLE_CONFIG.jewels.list[id].stat] ?? IDLE_CONFIG.jewels.list[id].stat}`;
}

/** Where a jewel kind drops. */
export function jewelSource(id: JewelId) {
  const floor = IDLE_CONFIG.jewels.list[id].floor;
  return floor ? `${FLOOR_NAME[floor]} floors: stage bosses and elite waves` : "Zone Guardians (3 on a first win)";
}

export default function TreasureList({ state }: { state: IdleState }) {
  const t = state.treasure;
  const gold = t?.gold ?? 0;
  const tiers = IDLE_CONFIG.jewels.pileTiers;
  const tier = pileTier(gold);
  const next = tiers[tier + 1];
  return (
    <>
      <View style={styles.card}>
        <Text style={styles.tierName}>{tiers[tier].name}</Text>
        <View style={styles.inline}>
          <GoldIcon size={22} />
          <Text style={styles.gold}>{formatNumber(gold)}</Text>
          <Text style={styles.goldLabel}>gold heaped this life</Text>
        </View>
        <Text style={styles.note}>
          {next ? `Grows into a ${next.name} at ${formatNumber(next.gold)} gold. ` : "The biggest hoard there is. "}
          Rebirth starts the gold over; jewels stay forever.
        </Text>
      </View>
      <Text style={styles.heading}>
        Jewels <Text style={styles.count}>{formatNumber(totalJewels(t))} found</Text>
      </Text>
      {IDLE_CONFIG.jewels.order.map((id) => {
        const n = jewelCount(t, id);
        const def = IDLE_CONFIG.jewels.list[id];
        return (
          <View key={id} style={[styles.row, n > 0 && { borderColor: def.color + "88" }]}>
            <View style={styles.icon}>
              <JewelIcon id={id} size={30} dim={n === 0} />
            </View>
            <View style={styles.body}>
              <Text style={styles.name}>
                {def.name} <Text style={styles.level}>×{formatNumber(n)}</Text>
              </Text>
              <Text style={styles.effect}>{n > 0 ? jewelEffectText(id, n) : "None yet"}</Text>
              <Text style={[styles.source, def.floor ? { color: FLOOR_COLOR[def.floor] } : null]}>{jewelSource(id)}</Text>
            </View>
          </View>
        );
      })}
      <Text style={styles.hint}>Each jewel adds less than the one before. Farming after a knock-back finds none.</Text>
    </>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  card: {
    padding: 12,
    gap: 6,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: "rgba(255,201,60,0.5)",
    backgroundColor: "rgba(255,201,60,0.08)",
    alignItems: "center"
  },
  tierName: { color: c.gold, fontSize: 18, fontWeight: "900" },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  gold: { color: c.text, fontSize: 22, fontWeight: "900" },
  goldLabel: { color: c.muted, fontSize: 13, fontWeight: "700" },
  note: { color: c.faint, fontSize: 11, textAlign: "center" },
  heading: { color: c.text, fontSize: 16, fontWeight: "900", marginTop: 4 },
  count: { color: c.muted, fontSize: 13, fontWeight: "700" },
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
  icon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center"
  },
  body: { flex: 1, gap: 2 },
  name: { color: c.text, fontSize: 15, fontWeight: "800" },
  level: { color: c.muted, fontSize: 13, fontWeight: "800" },
  effect: { color: c.text, fontSize: 12 },
  source: { color: c.faint, fontSize: 11, fontWeight: "700" },
  hint: { color: c.faint, fontSize: 11, textAlign: "center" }
});
