// Signature effects: every dragon has one from hatching, set by its element.
//
//   Fire  Burn          Every hit burns for extra damage; Breath and Tail Swipe burn twice as hard.
//   Water Freeze        Enemies are frozen part of the time: they bite less and take more damage.
//   Earth Armor Break   Hits crack armor for extra damage, Tail Swipe most; Armored elites lose some armor.
//   Light Radiance      Extra crit chance and healing; Breath and Tail Swipe shine brighter.
//   Dark  Poison        Poison builds up: extra damage, three times as much on the stage's last wave.
//
// Every effect has a strength: signature.base x (1 + element power), where
// element power comes from gear, relics and forms (combat stat "element").
// The fight uses averages (like crits), so these are plain multipliers on the
// loadout and offline time counts them exactly.

import { IDLE_CONFIG, type IdleElement } from "./idleConfig";

export type SignatureInfo = { name: string; color: string; short: string };

export const SIGNATURE: Record<IdleElement, SignatureInfo> = {
  fire: { name: "Burn", color: "#ff8a4a", short: "Hits burn for extra damage; Breath and Tail Swipe burn twice as hard." },
  water: { name: "Freeze", color: "#7fd8ff", short: "Freezes enemies part of the time: they bite less and take more damage." },
  earth: { name: "Armor Break", color: "#b8d46a", short: "Hits crack armor for extra damage, Tail Swipe most. Armored elites lose some armor." },
  light: { name: "Radiance", color: "#ffe28a", short: "Extra crit chance and healing; Breath and Tail Swipe shine brighter." },
  dark: { name: "Poison", color: "#b884ff", short: "Poison builds up for extra damage, three times as much on the stage's last wave." }
};

/** The signature effect's strength (0 before an egg is chosen). */
export function signatureStrength(element: IdleElement | null, elementPower: number) {
  if (!element) return 0;
  return IDLE_CONFIG.signature.base * (1 + Math.max(0, elementPower));
}

export type SignatureMods = {
  claw: number; // multiplier on Claw damage
  tail: number;
  breath: number;
  bite: number; // multiplier on enemy bites
  critChance: number; // added crit chance
  lifesteal: number; // added lifesteal
  armoredClaw: number; // Claws vs Armored elites (replaces elites.armoredClaw)
};

/** The effect's numbers for a wave. `lastWave`: the stage's last wave (boss, elite or guardian). */
export function signatureMods(element: IdleElement | null, s: number, lastWave: boolean): SignatureMods {
  const mods: SignatureMods = { claw: 1, tail: 1, breath: 1, bite: 1, critChance: 0, lifesteal: 0, armoredClaw: IDLE_CONFIG.elites.armoredClaw };
  if (!element || s <= 0) return mods;
  const cfg = IDLE_CONFIG.signature;
  switch (element) {
    case "fire":
      mods.claw = 1 + s;
      mods.tail = mods.breath = 1 + 2 * s;
      break;
    case "water": {
      const frozen = Math.min(cfg.freezeCap, cfg.freezeUptime * s);
      mods.bite = 1 - frozen;
      mods.claw = 1 + frozen * cfg.frozenDamage;
      mods.tail = mods.breath = 1 + frozen * cfg.frozenDamage * 2;
      break;
    }
    case "earth":
      mods.claw = mods.breath = 1 + s;
      mods.tail = 1 + 3 * s;
      mods.armoredClaw = Math.min(1, IDLE_CONFIG.elites.armoredClaw + 2 * s);
      break;
    case "light":
      mods.critChance = s * cfg.radianceCrit;
      mods.lifesteal = s * cfg.radianceHeal;
      mods.tail = mods.breath = 1 + s;
      break;
    case "dark": {
      const p = lastWave ? 3 * s : s;
      mods.claw = mods.tail = mods.breath = 1 + p;
      break;
    }
  }
  return mods;
}

/** One line for the effect at strength s, with numbers. */
export function signatureText(element: IdleElement, s: number) {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const cfg = IDLE_CONFIG.signature;
  switch (element) {
    case "fire":
      return `Hits +${pct(s)} burn damage; Breath and Tail Swipe +${pct(2 * s)}`;
    case "water": {
      const frozen = Math.min(cfg.freezeCap, cfg.freezeUptime * s);
      return `Enemies frozen ${pct(frozen)} of the time: ${pct(frozen)} fewer bites, frozen enemies take +${pct(cfg.frozenDamage)} (Breath and Tail Swipe double that)`;
    }
    case "earth":
      return `Hits +${pct(s)} damage, Tail Swipe +${pct(3 * s)}; Armored elites take ${pct(Math.min(1, IDLE_CONFIG.elites.armoredClaw + 2 * s))} from Claws`;
    case "light":
      return `+${pct(s * cfg.radianceCrit)} crit chance, +${pct(s * cfg.radianceHeal)} lifesteal; Breath and Tail Swipe +${pct(s)}`;
    case "dark":
      return `Hits +${pct(s)} poison damage, +${pct(3 * s)} on the stage's last wave`;
  }
}
