// Daily gift card, on top of the Bounties view: the 7-day calendar, today's
// gift and its Claim button. Rules in idleDaily.

import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import { dailyIndex, dailyReady, dailyReward, dayKey, type DailyGift } from "../idleDaily";
import { formatNumber } from "../formatNumber";
import type { IdleState } from "../idleState";
import GameIcon from "./GameIcon";
import GoldIcon from "./GoldIcon";

const c = uiTheme.colors;

function giftShort(g: DailyGift) {
  const parts: string[] = [];
  if (g.goldSeconds > 0) parts.push(`${Math.round(g.goldSeconds / 60)}m gold`);
  if (g.recharge) parts.push("Recharge");
  if (g.starscale > 0) parts.push(`${g.starscale} starscale`);
  return parts.join(" + ");
}

export default function DailyCard({ state, onClaim }: { state: IdleState; onClaim: () => void }) {
  const calendar = IDLE_CONFIG.daily.calendar;
  const next = dailyIndex(state);
  const ready = dailyReady(state, dayKey(Date.now()));
  const r = dailyReward(state);
  const parts: string[] = [];
  if (r.gold > 0) parts.push(`${formatNumber(r.gold)} gold`);
  if (r.recharge) parts.push("all abilities recharged");
  if (r.starscale > 0) parts.push(`${r.starscale} starscale`);
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <GameIcon name="relics" size={16} />
        <Text style={styles.title}>Daily gift</Text>
        <Text style={styles.day}>{ready ? "" : "Tomorrow: "}Day {next + 1} of {calendar.length}</Text>
      </View>
      <View style={styles.days}>
        {calendar.map((g, i) => {
          const done = i < next;
          const today = i === next;
          return (
            <View key={i} style={[styles.tile, done && styles.tileDone, today && (ready ? styles.tileReady : styles.tileNext)]}>
              <Text style={[styles.tileDay, today && ready && styles.tileDayReady]}>{i + 1}</Text>
              {g.starscale > 0 ? <GameIcon name="starscale" size={13} /> : g.recharge ? <GameIcon name="quickening" size={13} /> : <GoldIcon size={13} />}
              {done ? <Text style={styles.check}>✓</Text> : null}
            </View>
          );
        })}
      </View>
      <Text style={styles.note} numberOfLines={2}>
        {ready ? `Today: ${parts.join(" + ")}` : `Claimed for today. Tomorrow: ${giftShort(calendar[next])}.`}
      </Text>
      <Pressable
        onPress={onClaim}
        disabled={!ready}
        style={({ pressed }) => [styles.button, !ready && styles.buttonOff, pressed && ready && styles.pressed]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
      >
        <Text style={[styles.buttonText, !ready && styles.buttonTextOff]}>{ready ? "Claim" : "Come back tomorrow"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginTop: 10, backgroundColor: c.panelRaised, borderColor: c.borderStrong, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 10, gap: 7 },
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { flex: 1, color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  day: { color: c.muted, fontSize: 12, fontWeight: "800" },
  days: { flexDirection: "row", gap: 5 },
  tile: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 5, borderRadius: 9, borderWidth: 1, borderColor: c.border },
  tileDone: { opacity: 0.45 },
  tileReady: { borderColor: c.gold, backgroundColor: "rgba(248,217,135,0.16)" },
  tileNext: { borderColor: c.muted },
  tileDay: { color: c.muted, fontSize: 11, fontWeight: "800" },
  tileDayReady: { color: c.gold },
  check: { position: "absolute", top: 1, right: 4, color: c.green, fontSize: 10, fontWeight: "900" },
  note: { color: c.muted, fontSize: 12 },
  button: { backgroundColor: c.gold, borderRadius: 10, paddingVertical: 8, alignItems: "center" },
  buttonOff: { backgroundColor: "transparent", borderWidth: 1, borderColor: c.border },
  pressed: { opacity: 0.8 },
  buttonText: { color: c.goldDark, fontSize: 14, fontWeight: "900" },
  buttonTextOff: { color: c.faint }
});
