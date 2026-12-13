// Settings > Cloud save: backup status, adding an email + password to keep the
// save safe, signing in on another device, and deleting the account (Apple
// requires that in the app: it deletes the cloud save and starts over here).

import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import type { IdleLoop } from "../useIdleLoop";

const c = uiTheme.colors;

function ago(ms: number) {
  if (!ms) return "never";
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

export default function CloudSaveCard({ cloud }: { cloud: IdleLoop["cloud"] }) {
  const [mode, setMode] = useState<"none" | "add" | "signIn">("none");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { status } = cloud;

  if (!cloud.available) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Cloud save</Text>
        <Text style={styles.muted}>Not connected to a server in this build, so your save lives only on this device. Use the save code below to move it.</Text>
      </View>
    );
  }

  const submit = async () => {
    setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg("Enter an email address");
    if (password.length < 6) return setMsg("Password: at least 6 characters");
    if (mode === "add" && password !== password2) return setMsg("The passwords don't match");
    const err = mode === "add" ? await cloud.addEmail(email, password) : await cloud.signIn(email, password);
    if (err) setMsg(err);
    else {
      setMsg(mode === "add" ? "Saved! Sign in with this email on any device to get your dragon back." : "Signed in.");
      setMode("none");
      setPassword("");
      setPassword2("");
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Cloud save</Text>
      <View style={styles.row}>
        <Text style={styles.muted}>Backed up {ago(status.lastBackupAt)}</Text>
        <Pressable style={styles.small} onPress={() => void cloud.backupNow()} disabled={status.busy} accessibilityRole="button">
          {status.busy ? <ActivityIndicator size="small" color={c.gold} /> : <Text style={styles.smallText}>Back up now</Text>}
        </Pressable>
      </View>
      {status.error ? <Text style={styles.error}>{status.error}</Text> : null}

      {status.email ? (
        <Text style={styles.ok}>Signed in as {status.email}. Sign in with it on any device to play the same dragon.</Text>
      ) : (
        <Text style={styles.warn}>You're playing as a guest: your save is tied to this device. Add an email and password so you can get it back on a new phone or browser.</Text>
      )}

      {mode === "none" ? (
        <View style={styles.buttons}>
          {!status.email ? (
            <Pressable style={[styles.button, styles.primary]} onPress={() => setMode("add")} accessibilityRole="button">
              <Text style={styles.primaryText}>Add email & password</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.button} onPress={() => setMode("signIn")} accessibilityRole="button">
            <Text style={styles.buttonText}>{status.email ? "Sign in to another account" : "I already have an account"}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.form}>
          <Text style={styles.formTitle}>{mode === "add" ? "Add an email and password" : "Sign in"}</Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor="rgba(255,255,255,0.35)" autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={styles.input} accessibilityLabel="Email" />
          <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="rgba(255,255,255,0.35)" secureTextEntry autoComplete={mode === "add" ? "new-password" : "current-password"} style={styles.input} accessibilityLabel="Password" />
          {mode === "add" ? (
            <TextInput value={password2} onChangeText={setPassword2} placeholder="Password again" placeholderTextColor="rgba(255,255,255,0.35)" secureTextEntry autoComplete="new-password" style={styles.input} accessibilityLabel="Password again" />
          ) : (
            <Text style={styles.hint}>If that account has a save, you'll choose which one to keep.</Text>
          )}
          <View style={styles.buttons}>
            <Pressable style={[styles.button, styles.primary]} onPress={() => void submit()} disabled={status.busy} accessibilityRole="button">
              {status.busy ? <ActivityIndicator size="small" color="#1a1030" /> : <Text style={styles.primaryText}>{mode === "add" ? "Save" : "Sign in"}</Text>}
            </Pressable>
            <Pressable style={styles.button} onPress={() => { setMode("none"); setMsg(null); }} accessibilityRole="button">
              <Text style={styles.buttonText}>Cancel</Text>
            </Pressable>
          </View>
          {mode === "add" ? <Text style={styles.hint}>Keep the password somewhere safe: it can't be reset by email yet.</Text> : null}
        </View>
      )}
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      {deleting ? (
        <View style={styles.danger}>
          <Text style={styles.dangerTitle}>Delete your account?</Text>
          <Text style={styles.muted}>
            This deletes your account{status.email ? ` (${status.email})` : ""} and your cloud save from our server, and starts a new game on this device. It can't be undone. Purchases stay with your Apple ID: "Restore Purchases" below brings back the one-time ones.
          </Text>
          <View style={styles.buttons}>
            <Pressable
              style={[styles.button, styles.dangerButton]}
              disabled={status.busy}
              accessibilityRole="button"
              onPress={async () => {
                setMsg(null);
                const err = await cloud.deleteAccount();
                setDeleting(false);
                setMsg(err ?? "Your account and cloud save were deleted. You're starting fresh.");
              }}
            >
              {status.busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.buttonText}>Delete everything</Text>}
            </Pressable>
            <Pressable style={styles.button} onPress={() => setDeleting(false)} accessibilityRole="button">
              <Text style={styles.buttonText}>Keep my account</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable onPress={() => { setDeleting(true); setMode("none"); setMsg(null); }} accessibilityRole="button" style={styles.deleteLink}>
          <Text style={styles.deleteText}>Delete account</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 14, gap: 8 },
  title: { color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  muted: { color: c.muted, fontSize: 13, flexShrink: 1 },
  ok: { color: "#7dffa8", fontSize: 13 },
  warn: { color: "#ffd25e", fontSize: 13 },
  error: { color: "#ff8f9c", fontSize: 12 },
  msg: { color: c.text, fontSize: 12 },
  hint: { color: c.faint, fontSize: 11 },
  small: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: c.borderStrong, minWidth: 96, alignItems: "center" },
  smallText: { color: c.text, fontSize: 12, fontWeight: "800" },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: { flexGrow: 1, borderWidth: 1, borderColor: c.borderStrong, borderRadius: uiTheme.radius.sm, paddingVertical: 10, paddingHorizontal: 12, alignItems: "center" },
  buttonText: { color: c.text, fontWeight: "800" },
  primary: { backgroundColor: c.gold, borderColor: c.gold },
  primaryText: { color: "#1a1030", fontWeight: "900" },
  form: { gap: 8 },
  danger: { gap: 8, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 10 },
  dangerTitle: { color: "#ff8f9c", fontSize: 15, fontWeight: "800" },
  dangerButton: { backgroundColor: c.danger, borderColor: c.danger },
  deleteLink: { alignSelf: "flex-start", paddingVertical: 4 },
  deleteText: { color: "#ff8f9c", fontSize: 12, fontWeight: "700", textDecorationLine: "underline" },
  formTitle: { color: c.text, fontSize: 15, fontWeight: "800" },
  input: { color: c.text, fontSize: 15, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.35)", borderWidth: 1, borderColor: c.border }
});
