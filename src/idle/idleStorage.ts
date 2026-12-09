import AsyncStorage from "@react-native-async-storage/async-storage";
import { createIdleState, type IdleState } from "./idleState";

// Separate key from the roguelite save (isekai-dragons-save-v1), which is left untouched.
const IDLE_SAVE_KEY = "isekai-dragons-idle-v1";

/**
 * v1 saves had a fighting Egg tier (0 = Egg ... 5 = Ancient). v2 picks and hatches
 * the egg up front, so tiers shift down by one. A v1 save still on the Egg tier
 * starts over at egg selection; anything past it keeps its run as a fire dragon
 * (the only look v1 had).
 */
function migrate(raw: Record<string, unknown>): Partial<IdleState> | null {
  if (raw.version === 2) return raw as Partial<IdleState>;
  if (raw.version === 1) {
    const oldTier = typeof raw.tier === "number" ? raw.tier : 0;
    if (oldTier <= 0) return { soulfire: (raw.soulfire as number) ?? 0 };
    return {
      ...(raw as Partial<IdleState>),
      version: 2,
      phase: "fight",
      element: "fire",
      tier: oldTier - 1
    };
  }
  return null;
}

export async function loadIdleState(): Promise<IdleState | null> {
  try {
    const raw = await AsyncStorage.getItem(IDLE_SAVE_KEY);
    if (!raw) return null;
    const parsed = migrate(JSON.parse(raw));
    if (!parsed) return null;
    // Fill any fields added after the save was written.
    const fresh = createIdleState(parsed.lastSeenAt ?? Date.now());
    return {
      ...fresh,
      ...parsed,
      version: 2,
      upgrades: { ...fresh.upgrades, ...parsed.upgrades },
      eggBoosts: { ...fresh.eggBoosts, ...parsed.eggBoosts }
    } as IdleState;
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
