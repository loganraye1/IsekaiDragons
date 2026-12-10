// "Already have a dragon? Sign in": on the first screen, so a returning player
// on a new phone or browser can bring their dragon back before starting over.

import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import type { IdleLoop } from "../useIdleLoop";

const c = uiTheme.colors;

export default function SignInPrompt({ idle, startOpen = false }: { idle: IdleLoop; startOpen?: boolean }) {
  const { cloud } = idle;
  const [open, setOpen] = useState(startOpen);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (!cloud.available || cloud.status.email) return null;

  const submit = async () => {
    setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg("Enter your email address");
    if (!password) return setMsg("Enter your password");
    const err = await cloud.signIn(email, password);
    if (err) setMsg(err);
    else setOpen(false);
  };

  if (!open) {
    return (
      <Pressable style={styles.bar} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Sign in to load your dragon">
        <Text style={styles.barText}>Already have a dragon?</Text>
        <Text style={styles.barLink}>Sign in</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Welcome back</Text>
      <Text style={styles.muted}>Sign in with the email and password you added in Settings to load your dragon.</Text>
      <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor="rgba(255,255,255,0.35)" autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={styles.input} accessibilityLabel="Email" />
      <TextInput value={password} onChangeText={setPassword} onSubmitEditing={() => void submit()} placeholder="Password" placeholderTextColor="rgba(255,255,255,0.35)" secureTextEntry autoComplete="current-password" style={styles.input} accessibilityLabel="Password" />
      {msg ? <Text style={styles.error}>{msg}</Text> : null}
      <View style={styles.row}>
        <Pressable style={[styles.button, styles.primary]} onPress={() => void submit()} disabled={cloud.status.busy} accessibilityRole="button">
          {cloud.status.busy ? <ActivityIndicator size="small" color="#1a1030" /> : <Text style={styles.primaryText}>Sign in</Text>}
        </Pressable>
        <Pressable style={styles.button} onPress={() => { setOpen(false); setMsg(null); }} accessibilityRole="button">
          <Text style={styles.buttonText}>Start a new dragon</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: "rgba(255,255,255,0.04)" },
  barText: { color: c.muted, fontSize: 14 },
  barLink: { color: c.gold, fontSize: 14, fontWeight: "900" },
  card: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.gold, backgroundColor: c.panelRaised, gap: 8 },
  title: { color: c.gold, fontSize: 18, fontWeight: "900" },
  muted: { color: c.muted, fontSize: 13 },
  error: { color: "#ff8f9c", fontSize: 12 },
  input: { color: c.text, fontSize: 15, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.35)", borderWidth: 1, borderColor: c.border },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: { flexGrow: 1, borderWidth: 1, borderColor: c.borderStrong, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, alignItems: "center" },
  buttonText: { color: c.text, fontWeight: "800" },
  primary: { backgroundColor: c.gold, borderColor: c.gold },
  primaryText: { color: "#1a1030", fontWeight: "900" }
});
