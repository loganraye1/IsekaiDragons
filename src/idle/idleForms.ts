// Evolution forms: at each Evolve the player chooses what their dragon becomes.
//   Drake:   one of three branches (each leans into one stat)
//   Young:   deepen (more of the branch stat) or broaden (a second stat)
//   Dragon:  Mastery (deepen) or Forbidden (broaden)
//   Ancient: deepen or broaden again
// The path is state.evolvePath (one choice index per Evolve this life); it
// resets on Rebirth. Bonuses add to the same stats as relics (see statBonus).

import { FORM_TREE, type ArtClass, type FormBranch, type FormStat } from "./formTree";
import type { IdleElement } from "./idleConfig";

export type { FormStat };

// One "unit" of each stat. A Drake choice gives 1 unit; Young 1; Dragon 1.5; Ancient 2.
export const FORM_UNIT: Record<FormStat, number> = {
  damage: 0.08,
  speed: 0.04,
  gold: 0.08,
  bossGold: 0.5,
  offline: 0.1,
  discount: 0.04,
  // Attack-focused branches: a bigger bonus, to one attack only.
  claw: 0.1,
  tail: 0.15,
  breath: 0.12,
  // Defense branches: max HP.
  hp: 0.25,
  // Fight stats offered at later Evolves.
  critChance: 0.04,
  element: 0.35,
  doubleStrike: 0.03
};
export const FORM_TIER_WEIGHT = [1, 1, 1.5, 2];

// The "broaden" stat offered at each later Evolve (or a fallback when it's the branch's own).
const BROADEN: Array<[FormStat, FormStat]> = [
  ["element", "speed"], // Young: signature power
  ["critChance", "damage"], // Dragon
  ["doubleStrike", "gold"] // Ancient: combo
];

/** Index of the branch the old fixed look (raider) belongs to: the default for saves from before forms. */
function defaultBranch(element: IdleElement) {
  return Math.max(0, FORM_TREE[element].findIndex((b) => b.artClass === "raider"));
}

/** A full path for a tier, for saves that predate forms (keeps their old look: raider, elemental). */
export function defaultPath(element: IdleElement, tier: number): number[] {
  return Array.from({ length: tier }, (_, i) => (i === 0 ? defaultBranch(element) : 0));
}

function branchOf(element: IdleElement, path: number[]): FormBranch | null {
  return path.length > 0 ? FORM_TREE[element][path[0]] ?? null : null;
}

export type FormOption = {
  index: number;
  name: string; // display name of the form this choice becomes
  stat: FormStat;
  amount: number;
  kind: "branch" | "deepen" | "broaden";
  color: string;
  artClass: ArtClass;
  artPath: "physical" | "elemental";
  idea?: string; // branch flavor (Drake choice only)
};

/** The stat a choice at `level` (0 = Drake) with `index` gives on a branch. */
function choiceStat(branch: FormBranch, level: number, index: number): FormStat {
  if (level === 0 || index === 0) return branch.stat;
  const [first, fallback] = BROADEN[level - 1];
  return first === branch.stat ? fallback : first;
}

function choiceAmount(stat: FormStat, level: number) {
  return FORM_UNIT[stat] * FORM_TIER_WEIGHT[level];
}

/** Display name for a path: "Hatchling", "Flame Drake", "Inferno Young Dragon", "Inferno Sovereign Dragon", "Ancient Inferno Sovereign". */
export function formName(element: IdleElement | null, path: number[]): string {
  const el = element ?? "fire";
  const branch = branchOf(el, path);
  if (!branch) return "Hatchling";
  if (path.length === 1) return `${branch.name} Drake`;
  const young = branch.young[path[1]] ?? branch.young[0];
  if (path.length === 2) return `${young.name} Young Dragon`;
  const mastery = (path[2] ?? 0) === 0;
  const dragon = `${young.name} ${mastery ? young.mastery : young.forbidden}`;
  if (path.length === 3) return `${dragon} Dragon`;
  const deepen = (path[3] ?? 0) === 0;
  const prefix = mastery ? (deepen ? "Ancient" : "Elder") : deepen ? "Doom" : "Primordial";
  return `${prefix} ${dragon}`;
}

/** Art and color for a path. Before the Young choice the art path doesn't matter (Drake art is per class). */
export function formLook(element: IdleElement | null, path: number[]) {
  const el = element ?? "fire";
  const branch = branchOf(el, path) ?? FORM_TREE[el][defaultBranch(el)];
  return {
    dragonClass: branch.artClass,
    path: (path[1] ?? 0) === 0 ? ("elemental" as const) : ("physical" as const),
    color: branch.color
  };
}

/** The choices offered at the next Evolve (tier t chooses level t). */
export function formOptions(element: IdleElement | null, path: number[]): FormOption[] {
  const el = element ?? "fire";
  const level = path.length;
  if (level >= FORM_TIER_WEIGHT.length) return [];
  if (level === 0) {
    return FORM_TREE[el].map((b, index) => {
      const look = formLook(el, [index]);
      return {
        index,
        name: formName(el, [index]),
        stat: b.stat,
        amount: choiceAmount(b.stat, 0),
        kind: "branch",
        color: b.color,
        artClass: look.dragonClass,
        artPath: look.path,
        idea: b.idea
      };
    });
  }
  const branch = branchOf(el, path)!;
  return [0, 1].map((index) => {
    const next = [...path, index];
    const stat = choiceStat(branch, level, index);
    const look = formLook(el, next);
    return {
      index,
      name: formName(el, next),
      stat,
      amount: choiceAmount(stat, level),
      kind: index === 0 ? "deepen" : "broaden",
      color: branch.color,
      artClass: look.dragonClass,
      artPath: look.path
    };
  });
}

/** Every bonus the path gives, in order chosen. */
export function formBonuses(element: IdleElement | null, path: number[]) {
  const el = element ?? "fire";
  const branch = branchOf(el, path);
  if (!branch) return [];
  return path.map((index, level) => {
    const stat = choiceStat(branch, level, index);
    return { stat, amount: choiceAmount(stat, level) };
  });
}

/** Total bonus to one stat from the path (adds to relics and companion perks). */
export function formStatBonus(element: IdleElement | null, path: number[] | undefined, stat: string) {
  let total = 0;
  for (const b of formBonuses(element, path ?? [])) if (b.stat === stat) total += b.amount;
  return total;
}

/** Is `index` a valid choice at the next Evolve? */
export function validFormChoice(element: IdleElement | null, path: number[], index: number) {
  return Number.isInteger(index) && index >= 0 && index < formOptions(element, path).length;
}

/** Stable id of a form (for the "forms discovered" record). */
export function formId(element: IdleElement | null, path: number[]) {
  return `${element ?? "fire"}:${path.join("-")}`;
}

/** Number of distinct forms per element: 3 Drakes + 6 Young + 12 Dragons + 24 Ancients. */
export const FORMS_PER_ELEMENT = 3 + 6 + 12 + 24;

/** The path to show for a state: its own, or the default if it doesn't match the tier (e.g. state from before forms). */
export function shownPath(s: { element: IdleElement | null; tier: number; evolvePath?: number[] }) {
  const path = s.evolvePath ?? [];
  return path.length === s.tier ? path : defaultPath(s.element ?? "fire", s.tier);
}

/** Display name of a state's current form. */
export function currentFormName(s: { element: IdleElement | null; tier: number; evolvePath?: number[] }) {
  return formName(s.element, shownPath(s));
}
