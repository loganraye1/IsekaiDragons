// Crash reports through Sentry, so testers' and players' crashes reach us with
// a stack trace. Off until EXPO_PUBLIC_SENTRY_DSN is set; no personal data sent.
import * as Sentry from "@sentry/react-native";
import { inOwnBuild } from "./runtime";

let on = false;

export function initCrashReports() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (on || !dsn || !inOwnBuild) return;
  Sentry.init({ dsn, sendDefaultPii: false, enabled: !__DEV__, tracesSampleRate: 0 });
  on = true;
}

export function reportError(error: unknown) {
  if (on) Sentry.captureException(error);
}
