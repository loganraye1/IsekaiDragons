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
  bite?: number; // damage per second each standing enemy deals to the dragon (0/absent: none)
  shielded?: boolean; // Shielded elite: Claws and companions do nothing until the first Breath / Tail Swipe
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
/** The attack that breaks a Shielded wave's shield (the first Breath or Tail Swipe), Infinity if none comes. */
export function shieldBreakAttack(l: Pick<Loadout, "tail" | "breath" | "inferno">): number {
  if (l.inferno || l.breath > 0) return 1;
  if (l.tail > 0) return IDLE_CONFIG.combat.tailEvery;
  return Infinity;
}

export function strike(l: Loadout, a: number, damage: number[], front: number): number {
  const size = damage.length;
  const kind = attackKind(l, a);
  // Shield still up: Claws and companions bounce off.
  if (l.shielded && a < shieldBreakAttack(l)) return front;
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
// For each, the attacks it takes and the "enemy-seconds" endured: the sum over
// the gaps before each attack of enemies standing x attacks (multiply by the
// interval and the bite for the damage the dragon takes).
const waveCache = new Map<string, { attacks: number; standing: number }>();

function freshWaveRun(l: Loadout, size: number) {
  const key = `${l.claw}|${l.tail}|${l.breath}|${l.assist}|${l.hp}|${size}|${l.inferno ? 1 : 0}|${l.shielded ? 1 : 0}`;
  const hit = waveCache.get(key);
  if (hit !== undefined) return hit;
  const damage = new Array<number>(size).fill(0);
  let front = 0;
  let a = 0;
  let standing = 0;
  while (front < size && a < MAX_WAVE_ATTACKS) {
    standing += size - front;
    a += 1;
    front = strike(l, a, damage, front);
  }
  const result = front < size ? { attacks: Infinity, standing: Infinity } : { attacks: a, standing };
  if (waveCache.size > 4000) waveCache.clear();
  waveCache.set(key, result);
  return result;
}

/** Attacks needed to clear a fresh wave of `size` enemies (Infinity if hopeless). */
export function waveAttacks(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  return freshWaveRun(l, size).attacks;
}

/**
 * A cheap floor on waveHurt: all enemies stand at least until the front one
 * falls, which takes at least hp / (the most any attack does to it) attacks.
 * Lets hopeless waves be ruled out without stepping through them.
 */
export function waveHurtFloor(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  const bite = l.bite ?? 0;
  if (bite <= 0) return 0;
  const best = Math.max(l.claw, l.tail, l.inferno ? Math.max(l.breath, l.claw) : l.breath) + l.assist;
  if (best <= 0 || (l.shielded && !Number.isFinite(shieldBreakAttack(l)))) return Infinity;
  return size * bite * l.interval * Math.ceil(l.hp / best - EPSILON);
}

/** Damage the dragon takes clearing a fresh wave (attack timer starting at 0). */
export function waveHurt(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  const bite = l.bite ?? 0;
  if (bite <= 0) return 0;
  return freshWaveRun(l, size).standing * l.interval * bite;
}

/** Seconds to clear a fresh wave. */
export function waveSeconds(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize) {
  return waveAttacks(l, size) * l.interval;
}
