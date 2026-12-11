// Crowd combat: each wave is a crowd that walks down the path as one clump and
// piles in around the dragon (the first one arriving firstArrive seconds in,
// the rest right behind it, one every gap). Attacks have range: Claw only reaches an enemy that has arrived
// (with nobody there it misses, though it still charges the Breath), Tail Swipe
// also the ones about to arrive (up to tailTargets), Breath is long range but a
// narrow cone aimed at the front enemy (crowdSide; the cone widens with each Evolve);
// companions' magic reaches the front enemy anywhere. Melee enemies bite once
// they've arrived, ranged ones from a little way up the path. A strong dragon
// waits for enemies to walk in, unless its Breath gets them first.
// See IDLE_CONFIG.combat.
// Pure numbers only: idleState builds a Loadout from the game state and calls
// these. Everything is deterministic, so live play, offline catch-up and the
// sim agree exactly.

import { IDLE_CONFIG } from "./idleConfig";
import { TALENT_CONFIG } from "./idleTalents";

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
  cone?: number; // Breath's cone: half its width across the dragon's front (crowdSide units); absent: the Hatchling's
  bite?: number; // damage per second each standing enemy deals to the dragon (0/absent: none)
  shielded?: boolean; // Shielded elite: Claws and companions do nothing until the first Breath / Tail Swipe
  lifesteal?: number; // the dragon heals this share of the damage each attack deals (gear)
  phase?: number; // attacks already charged into the rotation when this wave began (0..rotationLength-1)
  ranged?: number; // bit i set: crowd member i shoots from range (bites before it arrives)
  // Talents (idleTalents.ts); absent = none.
  cleave?: number; // Rend: the next enemy around takes this share of a Claw
  execute?: number; // Execute: extra Claw share on enemies under executeBelow HP
  killHeal?: number; // Bloodlust: HP healed per kill (absolute)
  tailTargets?: number; // how many around the dragon a Tail Swipe reaches (Wide Sweep)
  wall?: number; // Scaled Wall: bite cut for each enemy past wallFree around the dragon
  tailEvery?: number; // Quick Tail
  breathEvery?: number; // Quick Charge
  fury?: number; // Cornered Fury: dragon damage share per enemy around
  burn?: number; // Burning Ground: share of a Breath to everyone around, for a few attacks after one
  aura?: number; // Ember Aura: share of a Claw to everyone around, every attack
  terror?: number; // Dread Roar: bite cut for a few attacks after a Breath
};

type Rotation = Pick<Loadout, "tail" | "breath" | "inferno" | "phase" | "tailEvery" | "breathEvery">;

const EPSILON = 1e-9;
const MAX_WAVE_ATTACKS = 2_000_000;

/** Attacks in one full rotation (Breath charge and Tail Swipe both line up again, with or without the Quick talents). */
export function rotationLength() {
  const { breathEvery, tailEvery } = IDLE_CONFIG.combat;
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  return [breathEvery, tailEvery, TALENT_CONFIG.quickBreathEvery, TALENT_CONFIG.quickTailEvery].reduce((m, n) => (m * n) / gcd(m, n), 1);
}

/** Attacks a Breath takes to charge with this loadout. */
export function breathEveryOf(l: Pick<Loadout, "breathEvery">) {
  return l.breathEvery ?? IDLE_CONFIG.combat.breathEvery;
}

/** Was one of the few attacks just before attack `a` of this wave a Breath? (Burning Ground, Dread Roar) */
export function breathJustFired(l: Rotation, a: number) {
  for (let j = Math.max(1, a - TALENT_CONFIG.afterBreathAttacks); j < a; j += 1) if (attackKind(l, j) === "breath") return true;
  return false;
}

/**
 * How hard the crowd bites in the gap before attack `a`, in enemies' worth:
 * everyone who has arrived plus the ranged ones already in range, the ones
 * past wallFree weaker with Scaled Wall, all weaker just after a Breath with
 * Dread Roar.
 */
export function biters(l: Loadout, a: number, size: number, front: number) {
  // Averaged over the gap: one that arrives (or comes into shooting range) partway through counts for the part it was there.
  const t0 = Math.max(0, a - 1) * l.interval;
  const t1 = a * l.interval;
  const span = Math.max(EPSILON, t1 - t0);
  const { shootRange } = IDLE_CONFIG.combat.crowd;
  let n = 0;
  for (let i = front; i < size; i += 1) {
    const from = arriveTime(i) - (l.ranged && l.ranged & (1 << i) ? shootRange : 0);
    if (from >= t1 - EPSILON) {
      // Arrivals only get later down the crowd; a ranged one further back can still be in range.
      if (!l.ranged || arriveTime(i) - shootRange >= t1) break;
      continue;
    }
    n += from <= t0 ? 1 : (t1 - from) / span;
  }
  const free = TALENT_CONFIG.wallFree;
  const wall = l.wall ?? 0;
  const eff = wall > 0 && n > free ? free + (n - free) * (1 - wall) : n;
  return (l.terror ?? 0) > 0 && breathJustFired(l, a) ? eff * (1 - (l.terror ?? 0)) : eff;
}

/** Seconds into its crowd that member i reaches the dragon. */
export function arriveTime(i: number) {
  const { firstArrive, gap } = IDLE_CONFIG.combat.crowd;
  return firstArrive + i * gap;
}

/** How many of a crowd have reached the dragon `t` seconds in. */
export function arrivedBy(t: number, size: number) {
  const { firstArrive, gap } = IDLE_CONFIG.combat.crowd;
  if (t + EPSILON < firstArrive) return 0;
  return Math.min(size, Math.floor((t - firstArrive) / gap + EPSILON) + 1);
}

/**
 * The end of the stretch attack `a` (counted from 1, attack timer 0 at the
 * crowd's start; it lands a x interval in) can reach: enemies front..end-1
 * have reached the dragon (none of them if end == front). `lead` reaches
 * that many seconds further up the path (Tail Swipe).
 */
export function arrived(l: Pick<Loadout, "interval">, a: number, size: number, front: number, lead = 0): number {
  return Math.max(front, arrivedBy(a * l.interval + lead, size));
}

/** Breath charge (0..breathEvery-1) after `attacks` attacks into the rotation. */
export function breathCharge(attacks: number) {
  return attacks % IDLE_CONFIG.combat.breathEvery;
}

/**
 * Which attack is the a-th of a wave (a counts from 1). The rotation runs
 * across waves (l.phase attacks were already made): Claws charge the Breath,
 * which fires on every breathEvery-th attack, and a Tail Swipe comes on every
 * tailEvery-th, half a cycle off (2nd, 6th, 10th, ...), so the two don't fall
 * on the same attack (with the Quick talents they sometimes do: Breath goes).
 */
export function attackKind(l: Rotation, a: number): AttackKind {
  const breathEvery = l.breathEvery ?? IDLE_CONFIG.combat.breathEvery;
  const tailEvery = l.tailEvery ?? IDLE_CONFIG.combat.tailEvery;
  if (l.inferno) return "breath";
  const n = (l.phase ?? 0) + a;
  if (l.breath > 0 && n % breathEvery === 0) return "breath";
  if (l.tail > 0 && (n + Math.floor(tailEvery / 2)) % tailEvery === 0) return "tail";
  return "claw";
}

/**
 * Land attack number `a` on a wave. `damage[i]` is damage taken by enemy i;
 * enemies before `front` are already dead. Mutates `damage`; returns the new
 * front (enemies fall front to back: the front always takes at least as much
 * as anyone behind it, and all share the same HP).
 */
/**
 * The attack that breaks a Shielded wave's shield: the first Breath or Tail
 * Swipe, or, with neither learned, the shield cracks by itself after a full
 * Breath charge of Claw hits (so a Claw-only dragon is slowed, never stuck).
 */
export function shieldBreakAttack(l: Rotation): number {
  if (l.inferno) return 1;
  const len = rotationLength();
  for (let a = 1; a <= len; a += 1) if (attackKind(l, a) !== "claw") return a;
  return breathEveryOf(l);
}

/** The end of the stretch a Breath on attack `a` reaches (long range: anyone within breathReach of arriving). */
export function breathEnd(l: Pick<Loadout, "interval">, a: number, size: number, front: number) {
  return arrived(l, a, size, front, IDLE_CONFIG.combat.crowd.breathReach);
}

/**
 * Where member i of a crowd stands across the dragon's front: -1 (far left)
 * to 1 (far right). Spread by the golden ratio, so a crowd fills its width
 * evenly; the battle view places everyone by it, so the Breath's cone hits
 * exactly who it looks like it hits.
 */
export function crowdSide(i: number) {
  const u = (i * 0.618034 + 0.31) % 1;
  return u * 2 - 1;
}

/** Breath's cone for a form (tier): narrow as a Hatchling, wider with each Evolve. */
export function breathConeOf(tier: number): number {
  const c = IDLE_CONFIG.combat.breathCones;
  return c[Math.min(Math.max(0, tier), c.length - 1)];
}

/** Is member i inside a Breath aimed at the front enemy (a cone `cone` wide either side)? */
export function inBreathCone(front: number, i: number, cone: number = breathConeOf(0)) {
  return Math.abs(crowdSide(i) - crowdSide(front)) <= cone + EPSILON;
}

/** How many a Breath on attack `a` hits: in range and in the cone. */
export function breathTargets(l: Pick<Loadout, "interval" | "cone">, a: number, size: number, front: number) {
  const end = breathEnd(l, a, size, front);
  let n = 0;
  for (let i = front; i < end; i += 1) if (inBreathCone(front, i, l.cone)) n += 1;
  return n;
}

/** The spirits' shot on attack `a`: the front enemy, once it's within spiritReach of the dragon. */
function spiritAssist(l: Pick<Loadout, "interval" | "assist">, a: number, size: number, front: number) {
  return l.assist > 0 && arrived(l, a, size, front, IDLE_CONFIG.combat.crowd.spiritReach) > front ? l.assist : 0;
}

/** How many a Tail Swipe reaches for a form (tier), before talents: 4 as a Hatchling, one more per Evolve. */
export function tailTargetsOf(tier: number) {
  return IDLE_CONFIG.combat.tailTargets + Math.max(0, tier) * IDLE_CONFIG.combat.tailTargetsPerForm;
}

/** How many a Tail Swipe on attack `a` hits (mid range: around the dragon and about to arrive, up to tailTargets). */
function tailEnd(l: Loadout, a: number, size: number, front: number) {
  return Math.min(arrived(l, a, size, front, IDLE_CONFIG.combat.crowd.tailReach), front + (l.tailTargets ?? IDLE_CONFIG.combat.tailTargets));
}

/** Damage attack `a` deals with `front` the first enemy standing (overkill included), for lifesteal. */
export function attackDealt(l: Loadout, a: number, size: number, front: number): number {
  if (front >= size) return 0;
  const kind = attackKind(l, a);
  const blocked = l.shielded && a < shieldBreakAttack(l);
  const tail = kind === "tail" ? l.tail * (tailEnd(l, a, size, front) - front) : 0;
  const assist = blocked ? 0 : spiritAssist(l, a, size, front);
  if (kind === "breath") return Math.max(l.breath, l.claw) * breathTargets(l, a, size, front) + tail + assist;
  if (kind === "tail") return tail + assist;
  return blocked ? 0 : (arrived(l, a, size, front) > front ? l.claw : 0) + assist;
}

export function strike(l: Loadout, a: number, damage: number[], front: number): number {
  const size = damage.length;
  const kind = attackKind(l, a);
  // Shield still up: Claws and companions bounce off.
  if (l.shielded && a < shieldBreakAttack(l)) return front;
  const reach = arrived(l, a, size, front);
  // Cornered Fury: the dragon hits harder the more enemies are around it.
  const fury = 1 + (l.fury ?? 0) * (reach - front);
  if (kind === "breath") {
    // Each enemy in the cone takes at least a Claw's worth (so learning Breath never weakens the dragon).
    const breath = Math.max(l.breath, l.claw) * fury;
    const end = breathEnd(l, a, size, front);
    for (let i = front; i < end; i += 1) if (inBreathCone(front, i, l.cone)) damage[i] += breath;
  }
  if (kind === "tail") {
    const end = tailEnd(l, a, size, front);
    for (let i = front; i < end; i += 1) damage[i] += l.tail * fury;
  }
  if (kind === "claw") {
    // Only an enemy that has reached the dragon can be clawed (otherwise a miss).
    // Execute: a low enemy takes more; Rend: the next one around takes a share.
    if (front < reach) {
      const low = (l.execute ?? 0) > 0 && l.hp - damage[front] <= l.hp * TALENT_CONFIG.executeBelow;
      damage[front] += l.claw * fury * (low ? 1 + (l.execute ?? 0) : 1);
      if ((l.cleave ?? 0) > 0 && front + 1 < reach) damage[front + 1] += l.claw * fury * (l.cleave ?? 0);
    }
  }
  // Burning Ground (just after a Breath) and Ember Aura (always) hit everyone around.
  const around = ((l.burn ?? 0) > 0 && l.breath > 0 && breathJustFired(l, a) ? l.breath * fury * (l.burn ?? 0) : 0) + l.claw * (l.aura ?? 0);
  if (around > 0) for (let i = front; i < reach; i += 1) damage[i] += around;
  damage[front] += spiritAssist(l, a, size, front);
  const dead = l.hp - EPSILON * Math.max(1, l.hp);
  let f = front;
  while (f < size && damage[f] >= dead) f += 1;
  // Enemies fall front to back: one further back that the Breath's cone has
  // finished (with the ones ahead of it still up) hangs on at a sliver of HP
  // and falls once it's at the front.
  if (kind === "breath") for (let i = f + 1; i < size; i += 1) if (damage[i] >= dead) damage[i] = l.hp * (1 - 1e-6);
  return f;
}

// Fresh-wave results are asked for often (every frame live, every option in
// the sim's buyer), so keep a small cache keyed by the loadout.
// For each, the attacks it takes and the "enemy-seconds" endured: the sum over
// the gaps before each attack of enemies standing x attacks (multiply by the
// interval and the bite for the damage the dragon takes).
// With lifesteal the dragon heals as it attacks, so its worst moment (peak)
// is no longer the end of the wave: then the run also tracks the peak damage,
// which needs the bite and interval in the key.
const waveCache = new Map<string, { attacks: number; standing: number; peak: number; end: number }>();

function freshWaveRun(l: Loadout, size: number) {
  const steal = l.lifesteal ?? 0;
  const killHeal = l.killHeal ?? 0;
  const healing = steal > 0 || killHeal > 0;
  const perGap = healing ? (l.bite ?? 0) * l.interval : 0;
  const key = [l.claw, l.tail, l.breath, l.assist, l.hp, size, l.inferno ? 1 : 0, l.cone ?? 0, l.shielded ? 1 : 0, steal, perGap, l.phase ?? 0, l.interval,
    l.ranged ?? 0, l.cleave ?? 0, l.execute ?? 0, killHeal, l.tailTargets ?? 0, l.wall ?? 0, l.tailEvery ?? 0, l.breathEvery ?? 0, l.fury ?? 0, l.burn ?? 0, l.aura ?? 0, l.terror ?? 0].join("|");
  const hit = waveCache.get(key);
  if (hit !== undefined) return hit;
  const damage = new Array<number>(size).fill(0);
  let front = 0;
  let a = 0;
  let standing = 0;
  let hurt = 0;
  let peak = 0;
  while (front < size && a < MAX_WAVE_ATTACKS) {
    const near = biters(l, a + 1, size, front);
    standing += near;
    a += 1;
    if (healing) {
      hurt += near * perGap;
      peak = Math.max(peak, hurt);
      const before = steal > 0 ? sumOf(damage) : 0;
      const next = strike(l, a, damage, front);
      hurt = Math.max(0, hurt - (steal > 0 ? steal * (sumOf(damage) - before) : 0) - (next - front) * killHeal);
      front = next;
    } else front = strike(l, a, damage, front);
  }
  const result = front < size ? { attacks: Infinity, standing: Infinity, peak: Infinity, end: Infinity } : { attacks: a, standing, peak, end: hurt };
  if (waveCache.size > 4000) waveCache.clear();
  waveCache.set(key, result);
  return result;
}

/** Damage dealt so far to a wave (overkill included): lifesteal heals off what each attack adds. */
export function sumOf(damage: number[]) {
  let s = 0;
  for (const x of damage) s += x;
  return s;
}

/** Attacks needed to clear a fresh wave of `size` enemies (Infinity if hopeless). */
export function waveAttacks(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  return freshWaveRun(l, size).attacks;
}

/**
 * A cheap floor on waveHurt: everyone who has arrived stands at least until the
 * front one falls, which takes at least hp / (the most any attack does to it)
 * attacks. Lets hopeless waves be ruled out without stepping through them.
 */
export function waveHurtFloor(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  const bite = l.bite ?? 0;
  if (bite <= 0) return 0;
  // Upper bounds on what one attack can do (talents at their strongest).
  const furyMax = 1 + (l.fury ?? 0) * size;
  const breathHit = Math.max(l.breath, l.claw) * furyMax;
  const clawHit = l.claw * furyMax * (1 + (l.execute ?? 0));
  const aroundHit = l.breath * furyMax * (l.burn ?? 0) + l.claw * (l.aura ?? 0);
  const best = Math.max(clawHit, l.tail * furyMax, breathHit) + aroundHit + l.assist;
  if (best <= 0 || (l.shielded && !Number.isFinite(shieldBreakAttack(l)))) return Infinity;
  // Until the front enemy falls everyone who has arrived stands (nobody falls
  // before the front one, so no Bloodlust either); each attack heals at most
  // lifesteal x the most one attack can deal.
  const targets = Math.min(l.tailTargets ?? IDLE_CONFIG.combat.tailTargets, size);
  const maxHeal = (l.lifesteal ?? 0) * (Math.max(clawHit * (1 + (l.cleave ?? 0)), l.tail * furyMax * targets, breathHit * size) + aroundHit * size + l.assist);
  const k = Math.ceil(l.hp / best - EPSILON);
  // Bites at their weakest (Scaled Wall, and Dread Roar as if always on).
  const free = TALENT_CONFIG.wallFree;
  const weakest = (n: number) => (n > free ? free + (n - free) * (1 - (l.wall ?? 0)) : n) * (1 - (l.terror ?? 0));
  // Attacks until the whole crowd has arrived; after that all of it stands.
  const full = Math.min(k, Math.ceil(arriveTime(size - 1) / l.interval) + 1, 100_000);
  let sum = 0;
  for (let a = 1; a <= full; a += 1) sum += weakest(arrivedBy((a - 1) * l.interval, size)) * bite * l.interval - maxHeal;
  sum += Math.max(0, k - full) * (weakest(size) * bite * l.interval - maxHeal);
  return sum <= 0 ? 0 : sum;
}

/** The most damage the dragon has taken at any moment clearing a fresh wave (attack timer starting at 0). */
export function waveHurt(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  const bite = l.bite ?? 0;
  if (bite <= 0) return 0;
  // Without healing damage only grows, so the peak is the total.
  if (!(l.lifesteal ?? 0) && !(l.killHeal ?? 0)) return freshWaveRun(l, size).standing * l.interval * bite;
  return freshWaveRun(l, size).peak;
}

/**
 * Damage the dragon is left with after clearing a fresh wave from full HP (no
 * healing: everything it took; with lifesteal, what's left once it's healed).
 * Carried into the next wave of the stage: it heals only when the stage ends.
 */
export function waveHurtEnd(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize): number {
  const bite = l.bite ?? 0;
  if (bite <= 0) return 0;
  if (!(l.lifesteal ?? 0) && !(l.killHeal ?? 0)) return freshWaveRun(l, size).standing * l.interval * bite;
  return freshWaveRun(l, size).end;
}

/** Seconds to clear a fresh wave. */
export function waveSeconds(l: Loadout, size: number = IDLE_CONFIG.combat.waveSize) {
  return waveAttacks(l, size) * l.interval;
}
