// Keeps a code error from closing the game. In a store/TestFlight build an
// uncaught error shuts the app at once (and Sentry's report goes to a dashboard
// testers can't see), so a crash on the phone said nothing about its cause
// (17 Dec 2026: "crashes when trying to collect"). Here a drawing error is
// caught and shown on screen with its message, and so is an error thrown
// anywhere else (a tap, a timer). "Keep playing" draws the game again; the
// save is untouched. The last message is also kept in storage, so it shows at
// the next launch if the app was shut anyway. An app shut by iOS for memory
// shows nothing here: that is how the two are told apart.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Component, type ReactNode, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../constants/theme";
import { reportError } from "../services/crash";

const KEY = "isekai-dragons/last-error";

type Caught = { message: string; where: string; at: number };

const listeners = new Set<(c: Caught) => void>();

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

function record(error: unknown, where: string) {
  const caught: Caught = { message: describe(error), where: where.trim().split("\n").slice(0, 6).join("\n"), at: Date.now() };
  void AsyncStorage.setItem(KEY, JSON.stringify(caught)).catch(() => undefined);
  reportError(error);
  listeners.forEach((l) => l(caught));
}

type ErrorUtilsShape = {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

/** Errors outside drawing (taps, timers): shown instead of closing the game. Development keeps the red screen. */
export function installErrorCatcher() {
  const utils = (globalThis as { ErrorUtils?: ErrorUtilsShape }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    if (__DEV__) {
      previous(error, isFatal);
      return;
    }
    record(error, error instanceof Error ? error.stack ?? "" : "");
  });
}

type Props = { children: ReactNode };

class Boundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown, info: { componentStack?: string | null }) {
    record(error, info.componentStack ?? "");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function CrashGuard({ children }: Props) {
  const [caught, setCaught] = useState<Caught | null>(null);
  const [earlier, setEarlier] = useState<Caught | null>(null);
  // Bumped to draw the game afresh after an error.
  const [round, setRound] = useState(0);
  useEffect(() => {
    listeners.add(setCaught);
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        setEarlier(JSON.parse(raw) as Caught);
        void AsyncStorage.removeItem(KEY);
      })
      .catch(() => undefined);
    return () => void listeners.delete(setCaught);
  }, []);
  const shown = caught ?? earlier;
  if (shown) {
    return (
      <View style={styles.root}>
        <Text style={styles.title}>{caught ? "Something went wrong" : "The game closed last time"}</Text>
        <Text style={styles.body}>Your save is safe. A screenshot of this helps fix it.</Text>
        <ScrollView style={styles.box}>
          <Text style={styles.code}>{shown.message}</Text>
          {shown.where ? <Text style={styles.code}>{shown.where}</Text> : null}
          <Text style={styles.code}>{new Date(shown.at).toLocaleString()}</Text>
        </ScrollView>
        <Pressable
          style={styles.button}
          accessibilityRole="button"
          onPress={() => {
            setCaught(null);
            setEarlier(null);
            void AsyncStorage.removeItem(KEY).catch(() => undefined);
            setRound((r) => r + 1);
          }}
        >
          <Text style={styles.buttonText}>Keep playing</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Boundary key={round}>
      {children}
    </Boundary>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink, padding: 24, paddingTop: 80, gap: 14 },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  body: { color: "#ccc", fontSize: 15 },
  box: { maxHeight: 320, backgroundColor: "#0006", borderRadius: 10, padding: 12 },
  code: { color: "#f6c", fontSize: 12, fontFamily: "Courier", marginBottom: 8 },
  button: { alignSelf: "flex-start", backgroundColor: "#d9a33b", borderRadius: 10, paddingVertical: 12, paddingHorizontal: 22 },
  buttonText: { color: "#1a1206", fontSize: 16, fontWeight: "800" }
});
