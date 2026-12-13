// Journal (Stats tab): the story so far. Every chapter played or passed can
// be read again; the next one shows what unlocks it. The destiny chosen in
// "Two Offers" is shown on top. Story beats played (idleBeats) are listed
// under the chapter they follow.

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import { CHAPTERS, storyOf } from "../idleStory";
import { BEATS } from "../idleBeats";
import type { IdleState } from "../idleState";
import { KindlePortrait } from "./Kindle";
import { elementTheme } from "../../content";

const c = uiTheme.colors;

export default function JournalList({ state, onRead }: { state: IdleState; onRead: (id: string) => void }) {
  const story = storyOf(state);
  const read = CHAPTERS.filter((ch) => story.seen.includes(ch.id)).length;
  const nextIndex = CHAPTERS.findIndex((ch) => !story.seen.includes(ch.id));
  const d = story.destiny ? IDLE_CONFIG.story.destinies[story.destiny] : null;
  const color = state.element ? elementTheme[state.element].primary : undefined;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <KindlePortrait size={44} mood="calm" color={color} />
        <Text style={styles.summary}>
          {read} / {CHAPTERS.length} chapters. Kindle keeps them all here: tap one to read it again.
        </Text>
      </View>
      {d ? (
        <View style={[styles.card, { borderColor: d.color }]}>
          <Text style={[styles.destiny, { color: d.color }]}>Destiny: {d.name}</Text>
          <Text style={styles.muted}>
            {Object.entries(d.bonuses)
              .map(([k, v]) => `+${Math.round((v as number) * 100)}% ${BONUS_NAME[k] ?? k}`)
              .join(" · ")}
            {"  "}· Title "{d.title}"
          </Text>
          <Text style={styles.faint}>You can switch when you choose your temperament at the start of each new life.</Text>
        </View>
      ) : null}
      {CHAPTERS.map((ch, i) => {
        const unlocked = story.seen.includes(ch.id);
        const isNext = i === nextIndex;
        if (!unlocked && !isNext) {
          return (
            <View key={ch.id} style={[styles.row, styles.locked]}>
              <Text style={styles.num}>{i + 1}</Text>
              <Text style={styles.faint}>???</Text>
            </View>
          );
        }
        const beats = unlocked ? BEATS.filter((b) => b.after === ch.id && (story.beats ?? []).includes(b.id)) : [];
        return (
          <View key={ch.id} style={{ gap: 6 }}>
          <Pressable disabled={!unlocked} onPress={() => onRead(ch.id)} style={[styles.row, !unlocked && styles.locked]} accessibilityRole="button" accessibilityLabel={unlocked ? `Read chapter ${i + 1}: ${ch.title}` : `Next chapter: ${ch.goal}`}>
            <Text style={[styles.num, unlocked && { color: c.gold }]}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={unlocked ? styles.title : styles.faint}>{unlocked ? ch.title : "Next chapter"}</Text>
              {!unlocked ? <Text style={styles.muted}>{ch.goal}</Text> : null}
            </View>
            {unlocked ? <Text style={styles.read}>Read ›</Text> : null}
          </Pressable>
          {beats.map((b) => (
            <Pressable key={b.id} onPress={() => onRead(b.id)} style={styles.beat} accessibilityRole="button" accessibilityLabel={`Read: ${b.title}`}>
              <Text style={styles.beatDot}>•</Text>
              <Text style={styles.beatTitle}>{b.title}</Text>
              <Text style={styles.beatRead}>Read ›</Text>
            </Pressable>
          ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

const BONUS_NAME: Record<string, string> = { hp: "HP", dodge: "dodge", gold: "gold", damage: "damage", critChance: "crit chance" };

const styles = StyleSheet.create({
  content: { padding: 12, gap: 8, paddingBottom: 24 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  summary: { flex: 1, color: c.muted, fontSize: 12 },
  card: { backgroundColor: c.panelRaised, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 4 },
  destiny: { fontSize: 15, fontWeight: "900" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12 },
  locked: { opacity: 0.6 },
  beat: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: 34, paddingVertical: 6, paddingHorizontal: 10, borderRadius: uiTheme.radius.sm, backgroundColor: "rgba(255,255,255,0.03)" },
  beatDot: { color: c.faint, fontSize: 12 },
  beatTitle: { flex: 1, color: c.muted, fontSize: 13, fontWeight: "700" },
  beatRead: { color: c.gold, fontSize: 12, fontWeight: "800", opacity: 0.85 },
  num: { width: 22, color: c.faint, fontSize: 16, fontWeight: "900", textAlign: "center" },
  title: { color: c.text, fontSize: 14, fontWeight: "800" },
  read: { color: c.gold, fontSize: 13, fontWeight: "800" },
  muted: { color: c.muted, fontSize: 12 },
  faint: { color: c.faint, fontSize: 12 }
});
