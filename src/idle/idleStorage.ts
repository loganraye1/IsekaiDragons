import AsyncStorage from "@react-native-async-storage/async-storage";
import { createIdleState, type IdleState } from "./idleState";

// Separate key from the roguelite save (isekai-dragons-save-v1), which is left untouched.
const IDLE_SAVE_KEY = "isekai-dragons-idle-v1";

export async function loadIdleState(): Promise<IdleState | null> {
  try {
    const raw = await AsyncStorage.getItem(IDLE_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IdleState>;
    if (parsed?.version !== 1) return null;
    // Fill any fields added after the save was written.
    const fresh = createIdleState(parsed.lastSeenAt ?? Date.now());
    return { ...fresh, ...parsed, upgrades: { ...fresh.upgrades, ...parsed.upgrades } } as IdleState;
  } catch {
    return null;
  }
}

export async function saveIdleState(state: IdleState) {
  try {
    await AsyncStorage.setItem(IDLE_SAVE_KEY, JSON.stringify(state));
  } catch {
    // A failed save only costs progress since the last one; never crash the loop.
  }
}

export async function clearIdleState() {
  await AsyncStorage.removeItem(IDLE_SAVE_KEY);
}
