// Wave combat: enemies charge in as a wave and the dragon works through them
// with a fixed attack rotation (Breath, Tail Swipe, Claw; see IDLE_CONFIG.combat).
// Pure numbers only: idleState builds a Loadout from the game state and calls
// these. Everything is deterministic, so live play, offline catch-up and the
// sim agree exactly.

import { IDLE_CONFIG } from "./idleConfig";

export type AttackKind = "claw" | "tail" | "breath";

/** Damage numbers for one wave at one stage. Tail/breath 0 = not learned yet. */
export type Loadout = {
  claw: number; // damage to the front enemy on a Claw
  tail: number; // damage to each of the front enemies on a Tail Swipe
  breath: number; // damage to every enemy on a Breath
  assist: number; // companions: extra damage to the front enemy on every attack
  hp: number; // HP of each enemy in the wave
  interval: number; // seconds between attacks
  inferno?: boolean; // Inferno ability: every attack is a Breath, at least as strong as a Claw
};

const EPSILON = 1e-9;
const MAX_WAVE_ATTACKS = 2_000_000;

/** Which attack is the a-th of a wave (a counts from 1). */
export function attackKind(l: Pick<Loadout, "tail" | "breath" | "inferno">, a: number): AttackKind {
  const { breathEvery, tailEvery } = IDLE_CONFIG.combat;
  if (l.inferno) return "breath";
  if (l.breath > 0 && (a - 1) % breathEvery === 0) return "breath";
  if (l.tail > 0 && a % tailEvery === 0) return "tail";
  return "claw";
}

/**
 * Land attack number `a` on a wave. `damage[i]` is damage taken by enemy i;
 * enemies before `front` are already dead. Mutates `damage`; returns the new
 * front (enemies fall front to back: the front always takes at least as much
 * as anyone behind it, and all share the same HP).
 */
export function strike(l: Loadout, a: number, damage: number[], front: number): number {
  const size = damage.length;
  const kind = attackKind(l, a);
  if (kind === "breath") {
    const breath = l.inferno ? Math.max(l.breath, l.claw) : l.breath;
    for (let i = front; i < size; i += 1) damage[i] += breath;
  } else if (kind === "tail") {
    const end = Math.min(size, front + IDLE_CONFIG.combat.tailTargets);
    for (let i = front; i < end; i += 1) damage[i] += l.tail;
  } else {
    damage[front] += l.claw;
  }
  damage[front] += l.assist;
  let f = front;
  while (f < size && damage[f] >= l.hp - EPSILON * Math.max(1, l.hp)) f += 1;
  return f;
}

// Fresh-wave results are asked for often (every frame live, every option in
// the sim's buyer), so keep a small cache keyed by the loadout.
const waveCache = new Map<string, number>();

/** Attacks needed to clear a fresh wave of `size` enemies (Infinity if hopeless). */
export function waveAttacks(l: Loadout, size = IDLE_CONFIG.combat.waveSize): number {
  const key = `${l.claw}|${l.tail}|${l.breath}|${l.assist}|${l.hp}|${size}|${l.inferno ? 1 : 0}`;
  const hit = waveCache.get(key);
  if (hit !== undefined) return hit;
  const damage = new Array<number>(size).fill(0);
  let front = 0;
  let a = 0;
  while (front < size && a < MAX_WAVE_ATTACKS) {
    a += 1;
    front = strike(l, a, damage, front);
  }
  const result = front < size ? Infinity : a;
  if (waveCache.size > 4000) waveCache.clear();
  waveCache.set(key, result);
  return result;
}

/** Seconds to clear a fresh wave. */
export function waveSeconds(l: Loadout, size = IDLE_CONFIG.combat.waveSize) {
  return waveAttacks(l, size) * l.interval;
}
