// A small "how does this feel?" card over the bottom of the fight: a question
// (idleFeedback.ts), a few one-tap answers, then an optional note. Never
// blocks play: the fight keeps going, and ✕ skips the question for good.

import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { feedbackContext, type FeedbackPrompt as Prompt } from "../idleFeedback";
import type { IdleState } from "../idleState";
import { sendFeedback } from "../feedbackSend";

export default function FeedbackPrompt({ prompt, state, bottom, onDone }: { prompt: Prompt; state: IdleState; bottom: number; onDone: () => void }) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const send = (withNote: boolean) => {
    void sendFeedback({ prompt: prompt.id, answer: answer ?? "", note: withNote ? note : "", context: feedbackContext(state) });
    onDone();
  };

  return (
    <View style={[styles.card, { bottom }]} accessibilityRole="summary">
      <View style={styles.head}>
        <Text style={styles.kicker}>QUICK QUESTION</Text>
        <Pressable onPress={answer ? () => send(false) : onDone} hitSlop={10} accessibilityRole="button" accessibilityLabel={answer ? "Send without a note" : "Skip this question"}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>
      {answer === null ? (
        <>
          <Text style={styles.question}>{prompt.question}</Text>
          <View style={styles.answers}>
            {prompt.answers.map((a) => (
              <Pressable key={a} onPress={() => setAnswer(a)} style={({ pressed }) => [styles.chip, pressed && styles.chipOn]} accessibilityRole="button">
                <Text style={styles.chipText}>{a}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          <Text style={styles.question}>Thanks! Anything to add? (optional)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="What would make it better?"
            placeholderTextColor={c.faint}
            style={styles.input}
            maxLength={500}
            multiline
            accessibilityLabel="Your note"
          />
          <View style={styles.answers}>
            <Pressable onPress={() => send(true)} style={[styles.chip, styles.send]} accessibilityRole="button">
              <Text style={styles.sendText}>{note.trim() ? "Send" : "Done"}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  card: {
    position: "absolute",
    left: 10,
    right: 10,
    padding: 12,
    gap: 8,
    borderRadius: uiTheme.radius.sm,
    backgroundColor: c.panelStrong,
    borderWidth: 1,
    borderColor: c.borderStrong,
    zIndex: 15,
    ...uiTheme.shadow
  },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  kicker: { color: c.gold, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  close: { color: c.muted, fontSize: 16, fontWeight: "900" },
  question: { color: c.text, fontSize: 15, fontWeight: "800" },
  answers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.panelRaised },
  chipOn: { borderColor: c.gold },
  chipText: { color: c.text, fontSize: 13, fontWeight: "800" },
  input: { minHeight: 56, maxHeight: 110, color: c.text, fontSize: 14, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(255,255,255,0.05)", textAlignVertical: "top" },
  send: { backgroundColor: c.gold, borderColor: c.gold },
  sendText: { color: c.goldDark, fontSize: 13, fontWeight: "900" }
});
