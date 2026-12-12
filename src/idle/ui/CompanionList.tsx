// Companions tab list: the player's four clutch-mates, in unlock order. Each row
// shows the hatchling, its assist damage per attack, the next x2 milestone and
// its bond perk. Locked slots say which stage they join at. Rules live in idleState.

import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { IDLE_CONFIG, type IdleElement, type RelicStat } from "../idleConfig";
import {
  clutchMates,
  companionBonded,
  enemyElement,
  spiritAdvantage,
  spiritResonance,
  spiritStatBonus,
  companionGrowth,
  companionBulkCost,
  companionDamage,
  companionLevel,
  companionMaxAffordable,
  companionSlot,
  companionUnlocked,
  nextCompanionMilestone,
  type IdleState
} from "../idleState";
import { formatNumber } from "../formatNumber";
import type { IdleLoop } from "../useIdleLoop";
import type { BuyMode } from "./DragonTab";
import type { FormStat } from "../idleForms";
import { rowStyles } from "./rowStyles";
import GameIcon from "./GameIcon";
import SpiritWisp from "./SpiritWisp";
import { SIGNATURE } from "../idleElements";
import GoldIcon from "./GoldIcon";
import { FLOOR_COLOR } from "./relicUi";

// Small amounts keep their decimals ("+0.15%"), larger ones round ("+12%").
const pct = (x: number) => {
  const p = x * 100;
  return `${p > 0 && p < 1 ? Number(p.toPrecision(2)) : p < 10 ? Number(p.toFixed(1)) : Math.round(p)}%`;
};

export function perkText(stat: RelicStat | FormStat, amount: number) {
  switch (stat) {
    case "damage":
      return `+${pct(amount)} damage`;
    case "speed":
      return `+${pct(amount)} attack speed`;
    case "gold":
      return `+${pct(amount)} gold per kill`;
    case "bossGold":
      return `Stage bosses pay +${pct(amount)} of a kill's gold`;
    case "discount":
      return `Upgrades & companions ${pct(amount)} cheaper`;
    case "offline":
      return `Offline earns +${pct(amount)} more`;
    case "hp":
      return `+${pct(amount)} dragon HP`;
    case "claw":
      return `+${pct(amount)} Claw damage`;
    case "tail":
      return `+${pct(amount)} Tail Swipe damage`;
    case "breath":
      return `+${pct(amount)} Breath damage`;
    case "critChance":
      return `+${pct(amount)} crit chance`;
    case "critDamage":
      return `+${pct(amount)} crit damage`;
    case "doubleStrike":
      return `+${pct(amount)} combo`;
    case "lifesteal":
      return `+${pct(amount)} lifesteal`;
    case "dodge":
      return `+${pct(amount)} dodge`;
    case "bossDamage":
      return `+${pct(amount)} last-wave damage`;
    case "element":
      return `+${pct(amount)} signature power`;
    default:
      return "";
  }
}

export default function CompanionList({ idle, mode }: { idle: IdleLoop; mode: BuyMode }) {
  const { state } = idle;
  return (
    <>
      <Text style={styles.intro}>
        Elemental spirits fight beside you. Each level adds {Math.round(IDLE_CONFIG.companions.damageShare * 100)}% of your Claw damage to every attack, plus its element's fight stat, and their average level (resonance) powers your {state.element ? SIGNATURE[state.element].name : "signature effect"}. Levels cost spirit essence and are kept forever.
      </Text>
      <View style={styles.essenceRow}>
        <GameIcon name="essence" size={20} />
        <Text style={styles.essence}>{formatNumber(Math.floor(state.spiritEssence ?? 0))} spirit essence</Text>
        <Text style={styles.essenceHint}>from elite waves ({IDLE_CONFIG.companions.essence.elite}) and Zone Guardians ({IDLE_CONFIG.companions.essence.guardian}, first clear +{IDLE_CONFIG.companions.essence.guardianFirst}); farming them after a knock-back pays {IDLE_CONFIG.companions.essence.farmPerHour} an hour, also while you're away</Text>
      </View>
      <Text style={styles.growth}>
        Resonance +{Math.round(spiritResonance(state) * 100)}% {state.element ? `${SIGNATURE[state.element].name} power` : ""} · foes here are {ELEMENT_NAME[enemyElement(state)]}
      </Text>
      <GrowthLine depth={state.depth} />
      {clutchMates(state.element).map((el) =>
        companionUnlocked(state, el) ? (
          <CompanionRow key={el} element={el} state={state} mode={mode} onBuy={() => idle.buyCompanion(el, mode)} />
        ) : (
          <LockedRow key={el} element={el} state={state} />
        )
      )}
    </>
  );
}

function CompanionRow({ element, state, mode, onBuy }: { element: IdleElement; state: IdleState; mode: BuyMode; onBuy: () => void }) {
  const info = IDLE_CONFIG.companions.roster[element];
  const level = companionLevel(state, element);
  const affordableMax = companionMaxAffordable(state, element);
  const count = mode === "max" ? Math.max(1, affordableMax) : mode;
  const cost = companionBulkCost(state, element, count);
  const canBuy = mode === "max" ? affordableMax > 0 : (state.spiritEssence ?? 0) >= cost; // spirit levels cost essence, not gold
  const bonded = companionBonded(state, element);
  const color = FLOOR_COLOR[element];
  const beats = IDLE_CONFIG.spirits.beats[element];
  const adv = spiritAdvantage(state, beats);
  const strongHere = beats === enemyElement(state);
  return (
    <View style={[rowStyles.row, bonded && { borderColor: color }]}>
      <View style={[rowStyles.iconFrame, { borderColor: color }]}>
        <CompanionArt element={element} depth={state.depth} size={44} />
      </View>
      <View style={rowStyles.rowBody}>
        <Text style={rowStyles.rowName}>
          {info.name} <Text style={rowStyles.rowLevel}>Lv {level}</Text>
        </Text>
        <Text style={rowStyles.rowEffect}>
          {level > 0 ? `+${formatNumber(companionDamage(state, element))} damage per attack (${Math.round(IDLE_CONFIG.companions.damageShare * level * 100)}% of Claws)` : "Not fighting yet: buy a level"}
        </Text>
        <Text style={[styles.perk, { color }]}>
          {perkText(info.stat, spiritStatBonus(state, element))} ({perkText(info.stat, info.amount)} per level)
        </Text>
        <Text style={[styles.perk, strongHere && { color }]}>
          Beats {ELEMENT_NAME[beats]}: +{Math.round(adv.damage * 100)}% damage, {Math.round(adv.bite * 100)}% fewer bites (grows each level)
          {strongHere ? " · Strong here!" : ""}
        </Text>
      </View>
      <Pressable disabled={!canBuy} onPress={onBuy} style={[rowStyles.costButton, !canBuy && rowStyles.costButtonDisabled]}>
        <Text style={rowStyles.costCount}>{mode === "max" ? `Max ${affordableMax}` : `x${count}`}</Text>
        <View style={styles.inline}>
          <GameIcon name="essence" size={13} />
          <Text style={rowStyles.costValue}>{formatNumber(cost)}</Text>
        </View>
      </Pressable>
    </View>
  );
}

function LockedRow({ element, state }: { element: IdleElement; state: IdleState }) {
  const info = IDLE_CONFIG.companions.roster[element];
  const stage = IDLE_CONFIG.companions.slots[companionSlot(state, element)].unlockStage;
  return (
    <View style={[rowStyles.row, styles.locked]}>
      <View style={rowStyles.iconFrame}>
        <View style={styles.silhouette}>
          <CompanionArt element={element} depth={state.depth} size={44} />
        </View>
        <View style={styles.lock}>
          <GameIcon name="lock" size={16} />
        </View>
      </View>
      <View style={rowStyles.rowBody}>
        <Text style={rowStyles.rowName}>{info.name}</Text>
        <Text style={rowStyles.rowEffect}>Joins when you reach stage {stage}</Text>
        <Text style={styles.perk}>
          {perkText(info.stat, info.amount)} per level · beats {ELEMENT_NAME[IDLE_CONFIG.spirits.beats[element]]}
        </Text>
      </View>
    </View>
  );
}

const ELEMENT_NAME: Record<IdleElement, string> = { fire: "Fire", water: "Water", earth: "Earth", light: "Light", dark: "Dark" };

/** A spirit at its current growth stage. */
export function CompanionArt({ element, depth, size }: { element: IdleElement; depth: number; size: number }) {
  const growth = IDLE_CONFIG.companions.growth.findIndex((g) => g.stage === companionGrowth(depth).stage);
  return <SpiritWisp element={element} size={size} growth={growth} animate={false} />;
}

/** "Drake · damage x2. Grows into a Young dragon at depth 3." */
function GrowthLine({ depth }: { depth: number }) {
  const growth = companionGrowth(depth);
  const next = IDLE_CONFIG.companions.growth.find((g) => g.minDepth > depth);
  return (
    <Text style={styles.growth}>
      {growth.name}
      {growth.damageMultiplier > 1 ? ` · damage ×${growth.damageMultiplier}` : ""}
      {next ? `. They grow into ${next.name.toLowerCase()}s at depth ${next.minDepth} (Rebirth).` : ". Fully grown."}
    </Text>
  );
}

const styles = StyleSheet.create({
  growth: { color: "#9fdcff", fontSize: 12, fontWeight: "700", paddingHorizontal: 2 },
  intro: { color: "rgba(255,255,255,0.55)", fontSize: 12, paddingHorizontal: 2 },
  perk: { color: "rgba(255,255,255,0.45)", fontSize: 11, fontWeight: "700" },
  inline: { flexDirection: "row", alignItems: "center", gap: 5 },
  essenceRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, paddingHorizontal: 2 },
  essence: { color: "#5fe0d0", fontSize: 15, fontWeight: "900" },
  essenceHint: { color: "rgba(255,255,255,0.45)", fontSize: 11, flexBasis: "100%" },
  locked: { opacity: 0.6 },
  silhouette: { opacity: 0.25 },
  lock: { position: "absolute", right: 2, bottom: 2 }
});
