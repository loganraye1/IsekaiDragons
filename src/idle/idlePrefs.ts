// Player preferences (sound, music, haptics). Stored apart from the game save, so
// "Reset all progress" keeps them.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { setFeedbackPrefs } from "./feedback";
import { setMusicOn } from "./music";

const PREFS_KEY = "isekai-dragons-idle-prefs-v1";

// introSeen: the title screen and opening comic have been shown on this device.
// feedbackPrompts: the in-game "how does this feel?" questions are on;
// feedbackAsked / feedbackLastAt: which were asked, and when the last was (ms).
export type IdlePrefs = { sound: boolean; music: boolean; haptics: boolean; introSeen: boolean; feedbackPrompts: boolean; feedbackAsked: string[]; feedbackLastAt: number };
const DEFAULT_PREFS: IdlePrefs = { sound: true, music: true, haptics: true, introSeen: false, feedbackPrompts: true, feedbackAsked: [], feedbackLastAt: 0 };

export function useIdlePrefs() {
  const [prefs, setPrefs] = useState<IdlePrefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        if (cancelled) return;
        setLoaded(true);
        if (!raw) return;
        const loaded = { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<IdlePrefs>) };
        setPrefs(loaded);
      })
      .catch(() => setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the feedback module in step with whatever is shown.
  useEffect(() => {
    setFeedbackPrefs(prefs);
    setMusicOn(prefs.music);
  }, [prefs]);

  const update = useCallback((patch: Partial<IdlePrefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      void AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  return { prefs, update, loaded };
}
