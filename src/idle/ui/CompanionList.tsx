// Companions tab list: the player's four clutch-mates, in unlock order. Each row
// shows the hatchling, its assist damage per attack, the next x2 milestone and
// its bond perk. Locked slots say which stage they join at. Rules live in idleState.

import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { IDLE_CONFIG, type IdleElement, type RelicStat } from "../idleConfig";
import {
  clutchMates,
  companionBonded,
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
import GoldIcon from "./GoldIcon";
import { FLOOR_COLOR } from "./relicUi";

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function perkText(stat: RelicStat | FormStat, amount: number) {
  switch (stat) {
    case "damage":
      return `+${pct(amount)} damage`;
    case "speed":
      return `+${pct(amount)} attack speed`;
    case "gold":
      return `+${pct(amount)} gold per kill`;
    case "bossGold":
      return `Stage-end kills pay +${pct(amount)} gold`;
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
        Your clutch-mates fight beside you, adding their damage to every attack. Levels reset when you Evolve.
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
  const canBuy = mode === "max" ? affordableMax > 0 : state.gold >= cost;
  const milestone = nextCompanionMilestone(level);
  const bonded = companionBonded(state, element);
  const color = FLOOR_COLOR[element];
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
          {level > 0 ? `+${formatNumber(companionDamage(state, element))} damage per attack` : "Not fighting yet: buy a level"}
          {milestone ? ` · ×2 at Lv ${milestone}` : ""}
        </Text>
        <Text style={[styles.perk, bonded ? { color } : null]}>
          {bonded ? "Bonded: " : `Bond at Lv ${IDLE_CONFIG.companions.bondLevel}: `}
          {perkText(info.stat, info.amount)}
        </Text>
      </View>
      <Pressable disabled={!canBuy} onPress={onBuy} style={[rowStyles.costButton, !canBuy && rowStyles.costButtonDisabled]}>
        <Text style={rowStyles.costCount}>{mode === "max" ? `Max ${affordableMax}` : `x${count}`}</Text>
        <View style={styles.inline}>
          <GoldIcon size={12} />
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
          Bond at Lv {IDLE_CONFIG.companions.bondLevel}: {perkText(info.stat, info.amount)}
        </Text>
      </View>
    </View>
  );
}

/** A companion at its current growth stage. */
export function CompanionArt({ element, depth, size }: { element: IdleElement; depth: number; size: number }) {
  const look = IDLE_CONFIG.companions.roster[element].look;
  return <DragonImage element={element} stage={companionGrowth(depth).stage} dragonClass={look.dragonClass} path={look.path} size={size} />;
}

/** "Drake · damage x2. Grows into a Young dragon at depth 3." */
function GrowthLine({ depth }: { depth: number }) {
  const growth = companionGrowth(depth);
  const next = IDLE_CONFIG.companions.growth.find((g) => g.minDepth > depth);
  return (
    <Text style={styles.growth}>
      {growth.name}
      {growth.damageMultiplier > 1 ? ` · damage ×${growth.damageMultiplier}` : ""}
      {next ? `. They grow into ${next.name === "Drake" ? "drakes" : "young dragons"} at depth ${next.minDepth} (Rebirth).` : ". Fully grown."}
    </Text>
  );
}

const styles = StyleSheet.create({
  growth: { color: "#9fdcff", fontSize: 12, fontWeight: "700", paddingHorizontal: 2 },
  intro: { color: "rgba(255,255,255,0.55)", fontSize: 12, paddingHorizontal: 2 },
  perk: { color: "rgba(255,255,255,0.45)", fontSize: 11, fontWeight: "700" },
  inline: { flexDirection: "row", alignItems: "center", gap: 5 },
  locked: { opacity: 0.6 },
  silhouette: { opacity: 0.25 },
  lock: { position: "absolute", right: 2, bottom: 2 }
});
