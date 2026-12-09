// Player preferences (sound, haptics). Stored apart from the game save, so
// "Reset all progress" keeps them.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { setFeedbackPrefs } from "./feedback";

const PREFS_KEY = "isekai-dragons-idle-prefs-v1";

export type IdlePrefs = { sound: boolean; haptics: boolean };
const DEFAULT_PREFS: IdlePrefs = { sound: true, haptics: true };

export function useIdlePrefs() {
  const [prefs, setPrefs] = useState<IdlePrefs>(DEFAULT_PREFS);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const loaded = { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<IdlePrefs>) };
        setPrefs(loaded);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the feedback module in step with whatever is shown.
  useEffect(() => setFeedbackPrefs(prefs), [prefs]);

  const update = useCallback((patch: Partial<IdlePrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      void AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  return { prefs, update };
}
