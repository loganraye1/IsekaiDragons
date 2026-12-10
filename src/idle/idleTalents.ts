// The talent tree. The dragon earns XP from kills and levels up; each level
// past the first is a talent point. Levels and talents reset on Evolve (each
// run builds its tree again). Respec costs gold.
//
// Three branches, one per attack: Fang (Claw), Sweep (Tail Swipe), Flame
// (Breath). Most talents change how the fight against a crowd plays; a few
// plain stat nodes lead into them. A row opens once rowCost x its row number
// points are spent in that branch.
//
// Pure: no React, no idleState (idleState reads talentMods).

export type TalentBranch = "fang" | "sweep" | "flame";

export type TalentId =
  | "sharpClaws"
  | "rend"
  | "thickHide"
  | "execute"
  | "bloodlust"
  | "heavyTail"
  | "wideSweep"
  | "scaledWall"
  | "quickTail"
  | "corneredFury"
  | "hotBreath"
  | "burningGround"
  | "emberAura"
  | "quickCharge"
  | "dreadRoar";

export type TalentDef = {
  name: string;
  branch: TalentBranch;
  row: number; // 0..3; the row opens with rowCost x row points spent in the branch
  max: number;
  per: number; // effect per rank (meaning depends on the talent)
  // What it does at rank r (r >= 1); used for the current and the next rank.
  text: (r: number) => string;
  // A stat node (plain numbers) rather than one that changes the fight.
  stat?: boolean;
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

export const TALENT_CONFIG = {
  // XP to go from level L to L+1: base x growth^(L-1). One XP per kill.
  xpBase: 20,
  xpGrowth: 1.45,
  maxLevel: 40,
  rowCost: 3,
  // Respec: this many kills' worth of gold at the current stage.
  respecKills: 150,
  // Quick Tail / Quick Charge: the attack comes every this-many attacks instead.
  quickTailEvery: 3,
  quickBreathEvery: 6,
  // Execute: Claw hits harder on enemies under this share of their HP.
  executeBelow: 0.3,
  // Scaled Wall: enemies past this many around the dragon bite weaker.
  wallFree: 3,
  // Burning Ground and Dread Roar last this many attacks after a Breath.
  afterBreathAttacks: 3
};

export const BRANCHES: Array<{ id: TalentBranch; name: string; attack: string; color: string }> = [
  { id: "fang", name: "Fang", attack: "Claw", color: "#ff9a7a" },
  { id: "sweep", name: "Sweep", attack: "Tail Swipe", color: "#c9b5ff" },
  { id: "flame", name: "Flame", attack: "Breath", color: "#ffc46b" }
];

export const TALENTS: Record<TalentId, TalentDef> = {
  // ---- Fang: the Claw ----
  sharpClaws: { name: "Sharp Claws", branch: "fang", row: 0, max: 5, per: 0.1, stat: true, text: (r) => `+${pct(0.1 * r)} Claw damage` },
  rend: { name: "Rend", branch: "fang", row: 1, max: 3, per: 0.25, text: (r) => `Claw also slashes the next enemy around the dragon for ${pct(0.25 * r)} of its damage` },
  thickHide: { name: "Thick Hide", branch: "fang", row: 1, max: 5, per: 0.08, stat: true, text: (r) => `+${pct(0.08 * r)} HP` },
  execute: { name: "Execute", branch: "fang", row: 2, max: 3, per: 0.5, text: (r) => `Claw deals +${pct(0.5 * r)} damage to enemies under ${pct(TALENT_CONFIG.executeBelow)} HP` },
  bloodlust: { name: "Bloodlust", branch: "fang", row: 3, max: 3, per: 0.015, text: (r) => `Every kill heals ${(1.5 * r).toFixed(1)}% of the dragon's HP` },
  // ---- Sweep: the Tail Swipe ----
  heavyTail: { name: "Heavy Tail", branch: "sweep", row: 0, max: 5, per: 0.1, stat: true, text: (r) => `+${pct(0.1 * r)} Tail Swipe damage` },
  wideSweep: { name: "Wide Sweep", branch: "sweep", row: 1, max: 2, per: 2, text: (r) => `Tail Swipe reaches ${2 * r} more enemies (the ones shooting from behind the ring too)` },
  scaledWall: { name: "Scaled Wall", branch: "sweep", row: 1, max: 3, per: 0.2, text: (r) => `Past the ${TALENT_CONFIG.wallFree}rd enemy around the dragon, each one bites ${pct(0.2 * r)} weaker` },
  quickTail: { name: "Quick Tail", branch: "sweep", row: 2, max: 1, per: 1, text: () => `Tail Swipe every ${TALENT_CONFIG.quickTailEvery}rd attack instead of every 4th` },
  corneredFury: { name: "Cornered Fury", branch: "sweep", row: 3, max: 3, per: 0.04, text: (r) => `+${pct(0.04 * r)} damage for every enemy around the dragon` },
  // ---- Flame: the Breath ----
  hotBreath: { name: "Hot Breath", branch: "flame", row: 0, max: 5, per: 0.1, stat: true, text: (r) => `+${pct(0.1 * r)} Breath damage` },
  burningGround: { name: "Burning Ground", branch: "flame", row: 1, max: 3, per: 0.15, text: (r) => `After a Breath the ground burns: for ${TALENT_CONFIG.afterBreathAttacks} attacks everyone around the dragon takes ${pct(0.15 * r)} of a Breath` },
  emberAura: { name: "Ember Aura", branch: "flame", row: 1, max: 3, per: 0.06, text: (r) => `Every attack singes everyone around the dragon for ${pct(0.06 * r)} of a Claw` },
  quickCharge: { name: "Quick Charge", branch: "flame", row: 2, max: 1, per: 1, text: () => `Breath charges in ${TALENT_CONFIG.quickBreathEvery} attacks instead of 8` },
  dreadRoar: { name: "Dread Roar", branch: "flame", row: 3, max: 3, per: 0.2, text: (r) => `After a Breath the crowd cowers: ${pct(0.2 * r)} weaker bites for ${TALENT_CONFIG.afterBreathAttacks} attacks` }
};

export const TALENT_ORDER = Object.keys(TALENTS) as TalentId[];

export type Talents = { xp: number; ranks: Partial<Record<TalentId, number>>; respecs?: number };

export function createTalents(): Talents {
  return { xp: 0, ranks: {} };
}

/** XP to go from `level` to the next. */
export function xpToNext(level: number) {
  return Math.round(TALENT_CONFIG.xpBase * Math.pow(TALENT_CONFIG.xpGrowth, level - 1));
}

/** The dragon's level for its XP, and progress into the next one. */
export function levelInfo(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let left = Math.max(0, xp);
  while (level < TALENT_CONFIG.maxLevel) {
    const need = xpToNext(level);
    if (left < need) return { level, into: left, need };
    left -= need;
    level += 1;
  }
  return { level, into: 0, need: 0 };
}

export function dragonLevel(t: Talents | undefined) {
  return levelInfo(t?.xp ?? 0).level;
}

export function rankOf(t: Talents | undefined, id: TalentId) {
  return Math.max(0, Math.min(TALENTS[id].max, Math.floor(t?.ranks[id] ?? 0)));
}

export function pointsSpent(t: Talents | undefined, branch?: TalentBranch) {
  return TALENT_ORDER.reduce((n, id) => n + (branch && TALENTS[id].branch !== branch ? 0 : rankOf(t, id)), 0);
}

export function pointsFree(t: Talents | undefined) {
  return Math.max(0, dragonLevel(t) - 1 - pointsSpent(t));
}

/** Points that must be spent in a branch before its row opens. */
export function rowNeeds(row: number) {
  return row * TALENT_CONFIG.rowCost;
}

export function rowOpen(t: Talents | undefined, branch: TalentBranch, row: number) {
  return pointsSpent(t, branch) >= rowNeeds(row);
}

export function canLearn(t: Talents | undefined, id: TalentId) {
  const def = TALENTS[id];
  return pointsFree(t) > 0 && rankOf(t, id) < def.max && rowOpen(t, def.branch, def.row);
}

export function learn(t: Talents, id: TalentId): Talents {
  if (!canLearn(t, id)) return t;
  return { ...t, ranks: { ...t.ranks, [id]: rankOf(t, id) + 1 } };
}

/** Add kill XP. */
export function addXp(t: Talents | undefined, xp: number): Talents {
  const base = t ?? createTalents();
  return xp > 0 ? { ...base, xp: base.xp + xp } : base;
}

/** Every point back (XP and level kept). */
export function clearTalents(t: Talents): Talents {
  return { ...t, ranks: {}, respecs: (t.respecs ?? 0) + 1 };
}

/** What the talents add to the fight (all neutral when none are learned). */
export type TalentMods = {
  claw: number; // x Claw damage
  tail: number; // x Tail Swipe damage
  breath: number; // x Breath damage
  hp: number; // x max HP
  cleave: number; // Rend: share of a Claw the next enemy takes
  execute: number; // Execute: extra Claw share on low enemies
  killHeal: number; // Bloodlust: share of max HP healed per kill
  tailExtra: number; // Wide Sweep: extra Tail Swipe targets
  wall: number; // Scaled Wall: bite cut past wallFree enemies
  tailEvery?: number; // Quick Tail
  breathEvery?: number; // Quick Charge
  fury: number; // Cornered Fury: damage share per enemy around
  burn: number; // Burning Ground: share of a Breath per attack after one
  aura: number; // Ember Aura: share of a Claw per attack to everyone around
  terror: number; // Dread Roar: bite cut after a Breath
};

export function talentMods(t: Talents | undefined): TalentMods {
  const r = (id: TalentId) => rankOf(t, id) * TALENTS[id].per;
  return {
    claw: 1 + r("sharpClaws"),
    tail: 1 + r("heavyTail"),
    breath: 1 + r("hotBreath"),
    hp: 1 + r("thickHide"),
    cleave: r("rend"),
    execute: r("execute"),
    killHeal: r("bloodlust"),
    tailExtra: r("wideSweep"),
    wall: r("scaledWall"),
    tailEvery: rankOf(t, "quickTail") > 0 ? TALENT_CONFIG.quickTailEvery : undefined,
    breathEvery: rankOf(t, "quickCharge") > 0 ? TALENT_CONFIG.quickBreathEvery : undefined,
    fury: r("corneredFury"),
    burn: r("burningGround"),
    aura: r("emberAura"),
    terror: r("dreadRoar")
  };
}

/** Clean a saved talents block. */
export function cleanTalents(raw: unknown): Talents {
  const t = createTalents();
  if (!raw || typeof raw !== "object") return t;
  const o = raw as Record<string, unknown>;
  t.xp = typeof o.xp === "number" && Number.isFinite(o.xp) && o.xp > 0 ? o.xp : 0;
  t.respecs = typeof o.respecs === "number" && Number.isFinite(o.respecs) && o.respecs > 0 ? Math.floor(o.respecs) : 0;
  const ranks = o.ranks && typeof o.ranks === "object" ? (o.ranks as Record<string, unknown>) : {};
  for (const id of TALENT_ORDER) {
    const v = ranks[id];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) t.ranks[id] = Math.min(TALENTS[id].max, Math.floor(v));
  }
  // More points spent than the level allows (a hand-edited save): start the tree over.
  if (pointsSpent(t) > dragonLevel(t) - 1) t.ranks = {};
  return t;
}
