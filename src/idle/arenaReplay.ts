// The fight being shown in the Arena scene, shared by the scene (top) and the
// Arena tab (bottom). A tiny store: set it, and both re-render.

import { useSyncExternalStore } from "react";
import type { ImageSourcePropType } from "react-native";
import type { BattleResult, DragonSnapshot } from "./idlePvp";

export type ArenaReplay = {
  key: number;
  me: DragonSnapshot; // shown on the left
  foe: DragonSnapshot; // shown on the right
  meSide: 0 | 1; // which side of the battle "me" is (1 when replaying a defense)
  result: BattleResult;
  outcome: string; // e.g. "+16 trophies · +10 glory" or "Practice"
  done: boolean;
  startHp?: [number, number]; // by battle side, when a side starts hurt (a dungeon run)
  foeImage?: ImageSourcePropType; // draw the foe from this (a dungeon monster) instead of as a dragon
};

let current: ArenaReplay | null = null;
const listeners = new Set<() => void>();

export function setReplay(r: ArenaReplay | null) {
  current = r;
  listeners.forEach((l) => l());
}

export function finishReplay(key: number) {
  if (current && current.key === key && !current.done) setReplay({ ...current, done: true });
}

export function useReplay() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current
  );
}
