// Stats tab: the current life, all-time totals, records and time. Reads
// state.stats (kept through Evolve and Rebirth; only a full reset clears it).

import type React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { lifeSeconds, tierName, type IdleState } from "../idleState";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";

/** 1h 05m / 12m 30s / 45s */
export function formatSeconds(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${s}s`;
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function StatsTab({ state }: { state: IdleState }) {
  const s = state.stats;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card title="This life">
        <Stat icon="evolve" label="Tier" value={tierName(state.tier)} />
        <Stat icon="starscale" label="Depth" value={String(state.depth)} />
        <Stat icon="skull" label="Stage" value={String(state.stage)} />
        <Stat icon="hourglass" label="Time this life" value={formatSeconds(lifeSeconds(state))} />
      </Card>

      <Card title="All time">
        <Stat iconNode={<GoldIcon size={18} />} label="Gold earned" value={formatNumber(s.goldEarned)} />
        <Stat icon="defeated" label="Enemies defeated" value={formatNumber(s.kills)} />
        <Stat icon="skull" label="Stages cleared" value={formatNumber(s.stagesCleared)} />
        <Stat icon="evolve" label="Evolves" value={formatNumber(s.evolves)} />
        <Stat icon="starscale" label="Rebirths" value={formatNumber(s.rebirths)} />
        <Stat icon="relics" label="Relics found" value={formatNumber(s.relicsFound)} />
        <Stat icon="starscale" label="Starscale earned" value={formatNumber(s.starscaleEarned)} />
        <Stat icon="claws" label="Egg taps" value={formatNumber(s.eggTaps)} />
      </Card>

      <Card title="Records">
        <Stat icon="stats" label="Highest stage" value={formatNumber(s.bestStage)} />
        <Stat icon="soulfire" label="Highest Ancient stage" value={s.bestAncientStage > 0 ? formatNumber(s.bestAncientStage) : "—"} />
        <Stat icon="eye" label="Deepest depth" value={String(s.deepestDepth)} />
        <Stat icon="quickening" label="Fastest life" value={s.fastestLifeSeconds == null ? "—" : formatSeconds(s.fastestLifeSeconds)} />
      </Card>

      <Card title="Time">
        <Stat icon="claws" label="Time fighting" value={formatSeconds(s.fightSeconds)} />
        <Stat icon="hourglass" label="Time away (counted)" value={formatSeconds(s.awayMs / 1000)} />
        <Stat icon="stats" label="Tracking since" value={formatDate(s.startedAt)} />
        <Text style={styles.note}>Time fighting includes time away, at the offline speed.</Text>
      </Card>
    </ScrollView>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Stat({ icon, iconNode, label, value }: { icon?: IconName; iconNode?: React.ReactNode; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.iconBox}>{iconNode ?? (icon ? <GameIcon name={icon} size={18} /> : null)}</View>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  content: { padding: 12, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 7 },
  cardTitle: { color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBox: { width: 20, alignItems: "center" },
  label: { flex: 1, color: c.muted, fontSize: 14 },
  value: { color: c.text, fontSize: 14, fontWeight: "800" },
  note: { color: c.faint, fontSize: 11, marginTop: 2 }
});
