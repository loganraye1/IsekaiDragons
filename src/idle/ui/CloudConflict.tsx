// "Which save do you want to keep?": shown when this device and the cloud both
// have progress the other doesn't (played on two devices, or signing in to an
// account that already has a save).

import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { summarize, type CloudSummary } from "../cloudSave";
import { formatNumber } from "../formatNumber";
import { SIGNATURE } from "../idleElements";
import type { IdleLoop } from "../useIdleLoop";

const c = uiTheme.colors;

function when(ms: number) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hours ago`;
  return `${Math.round(s / 86400)} days ago`;
}

export default function CloudConflict({ idle }: { idle: IdleLoop }) {
  const conflict = idle.cloud.conflict;
  const [armed, setArmed] = useState<"cloud" | "device" | null>(null);
  if (!conflict) return null;
  const device = summarize(idle.state);
  const cloud = conflict.cloud.summary;
  const intro =
    conflict.reason === "signIn"
      ? "This account already has a saved dragon. Which one do you want to play? The other is replaced."
      : "Your dragon was played somewhere else too. Which save do you want to keep? The other is replaced.";

  const pick = (k: "cloud" | "device") => {
    if (armed !== k) return setArmed(k);
    setArmed(null);
    void idle.cloud.resolve(k);
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.box}>
        <Text style={styles.title}>Which save?</Text>
        <Text style={styles.intro}>{intro}</Text>
        <SaveCard label="This device" s={device} armed={armed === "device"} onPick={() => pick("device")} />
        <SaveCard label={conflict.reason === "signIn" ? "The account's cloud save" : `Cloud save${conflict.cloud.device ? ` (${conflict.cloud.device})` : ""}`} s={cloud} armed={armed === "cloud"} onPick={() => pick("cloud")} />
        <Text style={styles.hint}>Tap a save, then tap again to confirm.</Text>
      </View>
    </View>
  );
}

function SaveCard({ label, s, armed, onPick }: { label: string; s: CloudSummary; armed: boolean; onPick: () => void }) {
  const color = s.element ? SIGNATURE[s.element as keyof typeof SIGNATURE]?.color ?? c.text : c.text;
  return (
    <Pressable style={[styles.card, armed && styles.cardArmed]} onPress={onPick} accessibilityRole="button" accessibilityLabel={`Keep ${label}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.form, { color }]}>{s.form}</Text>
      <Text style={styles.line}>
        Stage {formatNumber(s.stage)} (best {formatNumber(s.bestStage)}){s.depth > 0 ? ` · ${s.depth} Rebirth${s.depth > 1 ? "s" : ""}` : ""}
      </Text>
      <Text style={styles.line}>{formatNumber(s.goldEarned)} gold earned in all · played {when(s.lastSeenAt)}</Text>
      <Text style={[styles.keep, armed && styles.keepArmed]}>{armed ? "Tap again to keep this one" : "Keep this one"}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(4,2,12,0.82)", justifyContent: "center", padding: 18, zIndex: 50 },
  box: { backgroundColor: c.panelRaised, borderRadius: 18, borderWidth: 1, borderColor: c.borderStrong, padding: 16, gap: 10 },
  title: { color: c.gold, fontSize: 22, fontWeight: "900" },
  intro: { color: c.text, fontSize: 13 },
  card: { borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(0,0,0,0.3)", padding: 12, gap: 3 },
  cardArmed: { borderColor: c.gold, backgroundColor: "rgba(255,210,94,0.12)" },
  label: { color: c.faint, fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
  form: { fontSize: 17, fontWeight: "900" },
  line: { color: c.muted, fontSize: 12 },
  keep: { color: c.text, fontSize: 13, fontWeight: "800", marginTop: 4 },
  keepArmed: { color: c.gold },
  hint: { color: c.faint, fontSize: 11, textAlign: "center" }
});
