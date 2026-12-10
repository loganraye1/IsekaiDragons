// A slim banner at the top of the Dragon tab: this month's seasonal event,
// its currency and how long it has left. Tap to open the event.

import { Pressable, StyleSheet, Text, View } from "react-native";
import { currentEvent, eventsUnlocked } from "../idleEvents";
import type { IdleState } from "../idleState";

function left(ms: number) {
  const d = Math.floor(ms / 86400000);
  return d >= 1 ? `${d}d left` : `${Math.max(1, Math.floor(ms / 3600000))}h left`;
}

export default function EventBanner({ state, onOpen }: { state: IdleState; onOpen: () => void }) {
  if (!eventsUnlocked(state)) return null;
  const now = Date.now();
  const cur = currentEvent(now);
  const ev = state.event && state.event.id === cur.id ? state.event : null;
  return (
    <Pressable onPress={onOpen} style={[styles.bar, { borderColor: cur.theme.color }]} accessibilityRole="button" accessibilityLabel={`Open the ${cur.theme.name} event`}>
      <View style={[styles.dot, { backgroundColor: cur.theme.color }]} />
      <Text style={[styles.name, { color: cur.theme.color }]}>{cur.theme.name}</Text>
      <Text style={styles.info} numberOfLines={1}>
        {ev ? `stage ${ev.stage} · ${ev.currency} ${cur.theme.currency}` : "new event!"} · {left(cur.endsAt - now)}
      </Text>
      <Text style={[styles.go, { color: cur.theme.color }]}>Open ›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, marginTop: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, borderWidth: 1, backgroundColor: "rgba(255,255,255,0.05)" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontSize: 13, fontWeight: "900" },
  info: { flex: 1, color: "rgba(255,255,255,0.65)", fontSize: 12 },
  go: { fontSize: 13, fontWeight: "900" }
});
