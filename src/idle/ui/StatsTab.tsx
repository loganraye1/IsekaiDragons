// Stats tab: a Bounties | Stats | Awards (achievements) | Codex switch. Codex is in CodexList. Bounties is in BountyList. Stats shows the current life,
// all-time totals, records and time from state.stats (kept through Evolve and
// Rebirth; only a full reset clears it). Achievements is in AchievementList.

import type React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { lifeSeconds, type IdleState } from "../idleState";
import { FORMS_PER_ELEMENT, currentFormName, formBonuses, shownPath, type FormStat } from "../idleForms";
import { perkText } from "./CompanionList";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";
import AchievementList from "./AchievementList";
import BountyList from "./BountyList";
import CodexList from "./CodexList";
import JournalList from "./JournalList";
import type { ChapterId } from "../idleStory";
import DailyCard from "./DailyCard";
import { dailiesOpen } from "../idleUnlocks";

export type StatsView = "bounties" | "stats" | "achievements" | "codex" | "journal";

const VIEW_LABEL: Record<StatsView, string> = { bounties: "Bounties", stats: "Stats", achievements: "Awards", codex: "Codex", journal: "Journal" };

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

export default function StatsTab({
  state,
  view,
  onView,
  onClaim,
  onClaimDaily,
  onRead
}: {
  state: IdleState;
  view: StatsView;
  onView: (v: StatsView) => void;
  onClaim: (index: number) => void;
  onClaimDaily: () => void;
  onRead: (id: ChapterId) => void;
}) {
  return (
    <View style={styles.root}>
      <View style={styles.switch}>
        {(["bounties", "journal", "achievements", "codex", "stats"] as const).map((v) => (
          <Pressable key={v} onPress={() => onView(v)} style={[styles.switchButton, view === v && styles.switchActive]} accessibilityRole="tab" accessibilityState={{ selected: view === v }}>
            <Text style={[styles.switchText, view === v && styles.switchTextActive]}>{VIEW_LABEL[v]}</Text>
          </Pressable>
        ))}
      </View>
      {view === "journal" ? <JournalList state={state} onRead={onRead} /> : view === "codex" ? <CodexList state={state} /> : view === "achievements" ? <AchievementList state={state} /> : view === "bounties" ? (
        dailiesOpen(state) ? (
          <View style={styles.root}>
            <DailyCard state={state} onClaim={onClaimDaily} />
            <BountyList state={state} onClaim={onClaim} />
          </View>
        ) : (
          <View style={styles.content}>
            <View style={styles.card}>
              <View style={styles.row}>
                <GameIcon name="lock" size={16} />
                <Text style={styles.label}>Bounties and the daily gift open when your dragon first evolves.</Text>
              </View>
            </View>
          </View>
        )
      ) : <StatsView state={state} />}
    </View>
  );
}

/** The form path's bonuses, added up per stat. */
function formTotals(state: IdleState) {
  const totals = new Map<FormStat, number>();
  for (const b of formBonuses(state.element, shownPath(state))) totals.set(b.stat, (totals.get(b.stat) ?? 0) + b.amount);
  return [...totals].map(([stat, amount]) => ({ stat, amount }));
}

function StatsView({ state }: { state: IdleState }) {
  const s = state.stats;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card title="This life">
        <Stat icon="evolve" label="Form" value={currentFormName(state)} />
        {formTotals(state).map((b, i) => (
          <Stat key={b.stat} icon="evolve" label={i === 0 ? "Form bonuses" : ""} value={perkText(b.stat, b.amount)} />
        ))}
        <Stat icon="starscale" label="Depth" value={String(state.depth)} />
        <Stat icon="skull" label="Stage" value={String(state.stage)} />
        <Stat icon="hourglass" label="Time this life" value={formatSeconds(lifeSeconds(state))} />
      </Card>

      <Card title="All time">
        <Stat iconNode={<GoldIcon size={18} />} label="Gold earned" value={formatNumber(s.goldEarned)} />
        <Stat icon="defeated" label="Enemies defeated" value={formatNumber(s.kills)} />
        <Stat icon="skull" label="Stages cleared" value={formatNumber(s.stagesCleared)} />
        <Stat icon="evolve" label="Evolves" value={formatNumber(s.evolves)} />
        <Stat icon="eye" label="Forms discovered" value={`${(s.formsSeen ?? []).length} / ${FORMS_PER_ELEMENT}`} />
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
  root: { flex: 1 },
  switch: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingTop: 10 },
  switchButton: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  switchActive: { backgroundColor: c.gold, borderColor: c.gold },
  switchText: { color: c.muted, fontSize: 13, fontWeight: "800" },
  switchTextActive: { color: c.goldDark },
  content: { padding: 12, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 7 },
  cardTitle: { color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBox: { width: 20, alignItems: "center" },
  label: { flex: 1, color: c.muted, fontSize: 14 },
  value: { color: c.text, fontSize: 14, fontWeight: "800" },
  note: { color: c.faint, fontSize: 11, marginTop: 2 }
});
