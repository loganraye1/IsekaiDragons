// Settings card: back up the save as a code (copy or share it), and load one.
// Loading shows what's in the code and asks before replacing progress.

import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { type IdleState } from "../idleState";
import { currentFormName } from "../idleForms";
import { decodeSave, encodeSave } from "../saveCode";

export default function SaveBackupCard({ state, onImport }: { state: IdleState; onImport: (s: IdleState) => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<IdleState | null>(null);
  const [loaded, setLoaded] = useState(false);

  const makeCode = () => {
    setCode(encodeSave(state));
    setCopied(false);
  };
  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setCopied(true);
  };
  const share = async () => {
    if (!code) return;
    try {
      await Share.share({ message: code });
    } catch {
      // Share sheet unavailable or dismissed: the code is still on screen to copy.
    }
  };
  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    setInput(text);
    setError(null);
    setPending(null);
  };
  const check = () => {
    const result = decodeSave(input);
    setLoaded(false);
    if (result.ok) {
      setPending(result.state);
      setError(null);
    } else {
      setPending(null);
      setError(result.error);
    }
  };
  const confirm = () => {
    if (!pending) return;
    onImport(pending);
    setPending(null);
    setInput("");
    setCode(null);
    setLoaded(true);
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Save backup</Text>
      <Text style={styles.muted}>
        Your progress lives on this phone. Keep a save code somewhere safe (notes, a message to yourself) to restore it or move to
        another phone.
      </Text>

      {code ? (
        <>
          <Text style={styles.code} selectable numberOfLines={3}>
            {code}
          </Text>
          <View style={styles.buttons}>
            <Pressable onPress={copy} style={[styles.button, styles.primary]}>
              <Text style={styles.primaryText}>{copied ? "Copied ✓" : "Copy code"}</Text>
            </Pressable>
            {Platform.OS !== "web" ? (
              <Pressable onPress={share} style={styles.button}>
                <Text style={styles.buttonText}>Share…</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.hint}>This code is a snapshot: make a new one later to back up newer progress.</Text>
        </>
      ) : (
        <Pressable onPress={makeCode} style={[styles.single, styles.primary]}>
          <Text style={styles.primaryText}>Make save code</Text>
        </Pressable>
      )}

      <View style={styles.divider} />
      <Text style={styles.subTitle}>Load a save code</Text>
      <TextInput
        value={input}
        onChangeText={(t) => {
          setInput(t);
          setError(null);
          setPending(null);
          setLoaded(false);
        }}
        placeholder="Paste a save code here"
        placeholderTextColor={c.faint}
        style={styles.input}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
      />
      <View style={styles.buttons}>
        <Pressable onPress={paste} style={styles.button}>
          <Text style={styles.buttonText}>Paste</Text>
        </Pressable>
        <Pressable onPress={check} disabled={!input.trim()} style={[styles.button, !input.trim() && styles.disabled]}>
          <Text style={styles.buttonText}>Check code</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loaded ? <Text style={styles.ok}>Save loaded.</Text> : null}
      {pending ? (
        <View style={styles.preview}>
          <Text style={styles.previewTitle}>This code holds:</Text>
          <Text style={styles.previewText}>
            {pending.phase === "egg"
              ? "A game still at egg selection."
              : `${currentFormName(pending)}, stage ${pending.stage}${pending.depth > 0 ? `, depth ${pending.depth}` : ""}. ${formatNumber(pending.stats.kills)} enemies defeated, ${pending.achievements.length} achievements.`}
          </Text>
          <Text style={styles.warn}>Loading it replaces everything on this phone.</Text>
          <Pressable onPress={confirm} style={[styles.single, styles.danger]}>
            <Text style={styles.primaryText}>Replace my progress</Text>
          </Pressable>
          <Pressable onPress={() => setPending(null)} style={styles.cancel}>
            <Text style={styles.muted}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 14, gap: 8 },
  cardTitle: { color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  subTitle: { color: c.text, fontSize: 14, fontWeight: "800" },
  muted: { color: c.muted, fontSize: 13 },
  hint: { color: c.faint, fontSize: 11 },
  code: {
    color: c.text,
    fontSize: 11,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 8,
    padding: 8
  },
  buttons: { flexDirection: "row", gap: 8 },
  button: {
    flex: 1,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: uiTheme.radius.sm,
    paddingVertical: 10,
    alignItems: "center"
  },
  // A button on its own line (no flex: 1, which squashes it in a column).
  single: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: uiTheme.radius.sm, paddingVertical: 10, alignItems: "center" },
  buttonText: { color: c.text, fontWeight: "800" },
  primary: { backgroundColor: c.gold, borderColor: c.gold },
  primaryText: { color: c.goldDark, fontWeight: "900" },
  danger: { backgroundColor: c.danger, borderColor: c.danger },
  disabled: { opacity: 0.4 },
  divider: { height: 1, backgroundColor: c.border, marginVertical: 4 },
  input: {
    minHeight: 64,
    color: c.text,
    fontSize: 12,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    padding: 8,
    textAlignVertical: "top",
    backgroundColor: "rgba(0,0,0,0.25)"
  },
  error: { color: "#ff8a7a", fontSize: 12, fontWeight: "700" },
  ok: { color: c.green, fontSize: 12, fontWeight: "700" },
  preview: { gap: 6, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: c.danger, backgroundColor: "rgba(255,90,90,0.08)" },
  previewTitle: { color: c.text, fontSize: 13, fontWeight: "800" },
  previewText: { color: c.muted, fontSize: 13 },
  warn: { color: "#ff8a7a", fontSize: 12, fontWeight: "700" },
  cancel: { alignItems: "center", paddingVertical: 4 }
});
