// Bounties view (Stats tab): the current short goals with progress, a Claim
// button when one is done, and a countdown for slots waiting to refill.
// Rules in idleBounties.

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG } from "../idleConfig";
import { bountyDone, bountyProgress, bountyReward, bountyWait, type BountyKind, type BountySlot } from "../idleBounties";
import type { IdleState } from "../idleState";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";

const KIND_ICON: Record<BountyKind, IconName> = {
  kills: "defeated",
  stages: "skull",
  gold: "coin",
  abilities: "quickening",
  levels: "claws",
  elites: "skull"
};

function title(slot: Extract<BountySlot, { kind: BountyKind }>) {
  switch (slot.kind) {
    case "kills":
      return `Defeat ${formatNumber(slot.target)} enemies`;
    case "stages":
      return `Clear ${slot.target} stages`;
    case "gold":
      return `Earn ${formatNumber(slot.target)} gold`;
    case "abilities":
      return `Use abilities ${slot.target} times`;
    case "levels":
      return `Buy ${slot.target} upgrade or companion levels`;
    case "elites":
      return `Beat ${slot.target} elite waves`;
  }
}

function wait(seconds: number) {
  const s = Math.ceil(seconds);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}

export default function BountyList({ state, onClaim }: { state: IdleState; onClaim: (index: number) => void }) {
  const slots = state.bounties ?? [];
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.intro}>
        Short goals that pay a burst of gold, sized to what you're earning now. A new bounty arrives {Math.round(IDLE_CONFIG.bounties.refreshSeconds / 60)} minutes after
        you claim one, even while you're away.
      </Text>
      {slots.map((slot, i) =>
        slot.kind === null ? (
          <View key={i} style={[styles.row, styles.rowWaiting]}>
            <View style={[styles.icon, styles.iconWaiting]}>
              <GameIcon name="hourglass" size={22} />
            </View>
            <View style={styles.body}>
              <Text style={styles.waitingText}>New bounty in {wait(bountyWait(state, slot))}</Text>
            </View>
          </View>
        ) : (
          <BountyRow key={i} state={state} slot={slot} onClaim={() => onClaim(i)} />
        )
      )}
      <Text style={styles.footer}>Bounties claimed: {formatNumber(state.stats.bountiesClaimed ?? 0)}</Text>
    </ScrollView>
  );
}

function BountyRow({ state, slot, onClaim }: { state: IdleState; slot: Extract<BountySlot, { kind: BountyKind }>; onClaim: () => void }) {
  const done = bountyDone(state, slot);
  const progress = bountyProgress(state, slot);
  return (
    <View style={[styles.row, done && styles.rowDone]}>
      <View style={[styles.icon, done && styles.iconDone]}>
        <GameIcon name={KIND_ICON[slot.kind]} size={22} />
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>{title(slot)}</Text>
        <View style={styles.progressLine}>
          <View style={styles.track}>
            <View style={[styles.fill, done && styles.fillDone, { width: `${(progress / slot.target) * 100}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {formatNumber(Math.floor(progress))} / {formatNumber(slot.target)}
          </Text>
        </View>
      </View>
      <Pressable
        disabled={!done}
        onPress={onClaim}
        style={[styles.claim, !done && styles.claimLocked]}
        accessibilityRole="button"
        accessibilityLabel={done ? `Claim ${formatNumber(bountyReward(state, slot))} gold` : "Not done yet"}
      >
        <Text style={styles.claimLabel}>{done ? "Claim" : "Reward"}</Text>
        <View style={styles.inline}>
          <GoldIcon size={12} />
          <Text style={styles.claimValue}>{formatNumber(bountyReward(state, slot))}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  content: { padding: 12, gap: 8, paddingBottom: 24 },
  intro: { color: c.muted, fontSize: 12, marginBottom: 2 },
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
  rowDone: { borderColor: c.gold, backgroundColor: "rgba(248,217,135,0.1)" },
  rowWaiting: { opacity: 0.7 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center"
  },
  iconDone: { borderColor: c.gold },
  iconWaiting: { opacity: 0.6 },
  body: { flex: 1, gap: 4 },
  name: { color: c.text, fontSize: 14, fontWeight: "800" },
  waitingText: { color: c.muted, fontSize: 13, fontWeight: "700" },
  progressLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  fill: { height: "100%", backgroundColor: c.info },
  fillDone: { backgroundColor: c.gold },
  progressText: { color: c.faint, fontSize: 11, fontWeight: "700", minWidth: 64, textAlign: "right" },
  claim: { minWidth: 78, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  claimLocked: { opacity: 0.35 },
  claimLabel: { color: c.goldDark, fontSize: 11, fontWeight: "800" },
  claimValue: { color: c.goldDark, fontSize: 14, fontWeight: "900" },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  footer: { color: c.faint, fontSize: 11, textAlign: "center", marginTop: 4 }
});
