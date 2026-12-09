// Dragon tab, below the battle stage: stat strip + buy selector, currency row,
// and the upgrade list (Evolve appears as a highlighted row at the top when
// it's available; at Ancient, Rebirth takes its place). Reads state and calls
// actions only; all math is in idleState.

import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG, MAX_TIER, type UpgradeId } from "../idleConfig";
import {
  attacksPerSecond,
  bulkCost,
  canEvolve,
  canRebirth,
  costDiscount,
  damagePerHit,
  evolveThreshold,
  killReward,
  maxAffordable,
  nextStarscaleStage,
  rebirthMinStage,
  soulfireMultiplier,
  starscaleGain,
  starscaleMultiplier,
  tierName,
  type IdleState
} from "../idleState";
import { formatNumber } from "../formatNumber";
import type { IdleLoop } from "../useIdleLoop";
import { IDLE_DRAGON_LOOK, dragonElement, tierArt } from "../idleVisuals";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";
import CompanionList from "./CompanionList";

export type BuyMode = 1 | 5 | 10 | "max";
const BUY_MODES: BuyMode[] = [1, 5, 10, "max"];

const UPGRADE_ICON: Record<UpgradeId, IconName> = { claws: "claws", quickening: "quickening", plunder: "plunder" };

function upgradeEffect(id: UpgradeId, level: number) {
  const u = IDLE_CONFIG.upgrades[id];
  switch (id) {
    case "claws":
      return `+${formatNumber(level * u.effectPerLevel)} damage per hit`;
    case "quickening":
      return `+${Math.round(level * u.effectPerLevel * 100)}% attack speed`;
    case "plunder":
      return `+${Math.round(level * u.effectPerLevel * 100)}% gold per kill`;
  }
}

export default function DragonTab({
  idle,
  mode,
  onMode,
  view = "upgrades"
}: {
  idle: IdleLoop;
  mode: BuyMode;
  onMode: (m: BuyMode) => void;
  // The Companions tab shares this header (stats, gold, buy mode) and swaps the list.
  view?: "upgrades" | "companions";
}) {
  const { state } = idle;
  const evolveReady = canEvolve(state);
  const rebirthReady = canRebirth(state);

  return (
    <View style={styles.root}>
      {/* 2. Stat strip + buy selector */}
      <View style={styles.statStrip}>
        <View style={styles.stats}>
          <Stat icon={<GameIcon name="claws" size={15} />} value={formatNumber(damagePerHit(state))} label="dmg/hit" />
          <Stat icon={<GameIcon name="quickening" size={15} />} value={attacksPerSecond(state).toFixed(2)} label="atk/s" />
          <Stat icon={<GoldIcon size={15} />} value={formatNumber(killReward(state))} label="gold/kill" />
        </View>
        <View style={styles.modes}>
          {BUY_MODES.map((m) => (
            <Pressable key={String(m)} onPress={() => onMode(m)} style={[styles.mode, mode === m && styles.modeActive]}>
              <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>{m === "max" ? "Max" : `x${m}`}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 3. Currency row */}
      <View style={styles.currency}>
        <View style={styles.inline}>
          <GoldIcon size={22} />
          <Text style={styles.goldAmount} numberOfLines={1}>
            {formatNumber(state.gold)}
          </Text>
        </View>
        <View style={styles.currencyRight}>
          <View style={styles.inline}>
            <GameIcon name="soulfire" size={18} />
            <Text style={styles.soulfire} numberOfLines={1}>
              {state.soulfire} soulfire · gold ×{formatNumber(soulfireMultiplier(state.soulfire))}
            </Text>
          </View>
          {state.starscale > 0 ? (
            <View style={styles.inline}>
              <GameIcon name="starscale" size={16} />
              <Text style={styles.starscale} numberOfLines={1}>
                {state.starscale} starscale · ×{formatNumber(starscaleMultiplier(state.starscale))}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <EvolveProgress state={state} />

      {/* 4. Upgrade list */}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {view === "companions" ? (
          <CompanionList idle={idle} mode={mode} />
        ) : (
          <>
            {evolveReady ? <EvolveRow state={state} onEvolve={idle.evolve} /> : null}
            {rebirthReady ? <RebirthRow state={state} onRebirth={idle.rebirth} /> : null}
            {IDLE_CONFIG.upgradeOrder.map((id) => (
              <UpgradeRow key={id} id={id} state={state} mode={mode} onBuy={() => idle.buy(id, mode)} />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <View style={styles.inline}>
        {icon}
        <Text style={styles.statValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function EvolveProgress({ state }: { state: IdleState }) {
  if (state.tier >= MAX_TIER) {
    // Ancient: the bar now tracks the stage that unlocks Rebirth, then the next Starscale.
    const minStage = rebirthMinStage(state.depth);
    const ready = state.stage >= minStage;
    const target = nextStarscaleStage(state);
    const ratio = ready ? 1 : Math.min(1, state.stage / minStage);
    return (
      <View style={styles.evolveProgress}>
        <View style={styles.evolveTrack}>
          <View style={[styles.evolveFill, styles.rebirthFill, { width: `${ratio * 100}%` }]} />
        </View>
        <Text style={styles.evolveNote}>
          {ready
            ? `Rebirth ready: +${starscaleGain(state)} starscale. Push to stage ${target} for +${starscaleGain(state) + 1}.`
            : `Rebirth unlocks at stage ${minStage}: stage ${state.stage} / ${minStage}`}
        </Text>
      </View>
    );
  }
  const threshold = evolveThreshold(state.tier, state.depth);
  const ratio = Math.min(1, state.goldEarnedThisRun / threshold);
  return (
    <View style={styles.evolveProgress}>
      <View style={styles.evolveTrack}>
        <View style={[styles.evolveFill, { width: `${ratio * 100}%` }]} />
      </View>
      <Text style={styles.evolveNote}>
        Evolve to {tierName(state.tier + 1)}: {formatNumber(state.goldEarnedThisRun)} / {formatNumber(threshold)} gold earned this run
      </Text>
    </View>
  );
}

function EvolveRow({ state, onEvolve }: { state: IdleState; onEvolve: () => void }) {
  const [confirm, setConfirm] = useState(false);
  // The confirm step times out so a stray tap later can't evolve by surprise.
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(t);
  }, [confirm]);
  const next = state.tier + 1;
  return (
    <View style={[styles.row, styles.evolveRow]}>
      <View style={[styles.iconFrame, styles.evolveIconFrame]}>
        <DragonImage
          element={dragonElement(state.element)}
          stage={tierArt(next).stage}
          dragonClass={IDLE_DRAGON_LOOK.dragonClass}
          path={IDLE_DRAGON_LOOK.path}
          size={44}
        />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowName}>Evolve → {tierName(next)}</Text>
        <Text style={styles.rowEffect}>
          +{IDLE_CONFIG.evolve.soulfirePerEvolve} soulfire: gold ×{formatNumber(soulfireMultiplier(state.soulfire))} → ×
          {formatNumber(soulfireMultiplier(state.soulfire + IDLE_CONFIG.evolve.soulfirePerEvolve))}. Choose a relic. Resets gold, upgrades and stage.
        </Text>
      </View>
      <Pressable
        onPress={() => {
          if (confirm) {
            setConfirm(false);
            onEvolve();
          } else setConfirm(true);
        }}
        style={[styles.costButton, styles.evolveButton]}
      >
        <Text style={styles.costCount}>{confirm ? "Sure?" : "Evolve"}</Text>
        {confirm ? <Text style={styles.costValue}>Tap again</Text> : <GameIcon name="evolve" size={20} />}
      </Pressable>
    </View>
  );
}

function RebirthRow({ state, onRebirth }: { state: IdleState; onRebirth: () => void }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(t);
  }, [confirm]);
  const gain = starscaleGain(state);
  const after = state.starscale + gain;
  const growsNext = IDLE_CONFIG.companions.growth.find((g) => g.minDepth === state.depth + 1);
  return (
    <View style={[styles.row, styles.rebirthRow]}>
      <View style={[styles.iconFrame, styles.rebirthIconFrame]}>
        <DragonImage
          element={dragonElement(state.element)}
          stage={tierArt(0).stage}
          dragonClass={IDLE_DRAGON_LOOK.dragonClass}
          path={IDLE_DRAGON_LOOK.path}
          size={40}
        />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowName}>Rebirth → Depth {state.depth + 1}</Text>
        <Text style={styles.rowEffect}>
          +{gain} starscale: damage & gold ×{formatNumber(starscaleMultiplier(state.starscale))} → ×
          {formatNumber(starscaleMultiplier(after))}.{growsNext ? ` Companions grow into ${growsNext.name === "Drake" ? "drakes" : "young dragons"} (damage ×${growsNext.damageMultiplier}).` : ""} Choose a relic. Back to Hatchling; soulfire resets, egg and relics stay.
        </Text>
      </View>
      <Pressable
        onPress={() => {
          if (confirm) {
            setConfirm(false);
            onRebirth();
          } else setConfirm(true);
        }}
        style={[styles.costButton, styles.rebirthButton]}
      >
        <Text style={[styles.costCount, styles.rebirthText]}>{confirm ? "Sure?" : "Rebirth"}</Text>
        {confirm ? <Text style={[styles.costValue, styles.rebirthText]}>Tap again</Text> : <GameIcon name="starscale" size={20} />}
      </Pressable>
    </View>
  );
}

function UpgradeRow({ id, state, mode, onBuy }: { id: UpgradeId; state: IdleState; mode: BuyMode; onBuy: () => void }) {
  const u = IDLE_CONFIG.upgrades[id];
  const level = state.upgrades[id];
  const discount = costDiscount(state);
  const affordableMax = maxAffordable(id, level, state.gold, discount);
  const count = mode === "max" ? Math.max(1, affordableMax) : mode;
  const cost = bulkCost(id, level, count, discount);
  const canBuy = mode === "max" ? affordableMax > 0 : state.gold >= cost;
  return (
    <View style={styles.row}>
      <View style={styles.iconFrame}>
        <GameIcon name={UPGRADE_ICON[id]} size={32} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowName}>
          {u.name} <Text style={styles.rowLevel}>Lv {level}</Text>
        </Text>
        <Text style={styles.rowEffect}>{upgradeEffect(id, level)}</Text>
      </View>
      <Pressable disabled={!canBuy} onPress={onBuy} style={[styles.costButton, !canBuy && styles.costButtonDisabled]}>
        <Text style={styles.costCount}>{mode === "max" ? `Max ${affordableMax}` : `x${count}`}</Text>
        <View style={styles.inline}>
          <GoldIcon size={12} />
          <Text style={styles.costValue}>{formatNumber(cost)}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const c = uiTheme.colors;
// Shared with CompanionList so its rows match the upgrade rows.
export const rowStyles = StyleSheet.create({
  root: { flex: 1 },
  statStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: c.panelStrong,
    borderBottomWidth: 1,
    borderBottomColor: c.border
  },
  stats: { flex: 1, flexDirection: "row", justifyContent: "space-between", gap: 4 },
  stat: { alignItems: "center", minWidth: 54 },
  inline: { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },

  statValue: { color: c.text, fontSize: 14, fontWeight: "800" },
  statLabel: { color: c.faint, fontSize: 10, fontWeight: "700" },
  modes: { flexDirection: "row", gap: 4 },
  mode: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: c.border, minWidth: 36, alignItems: "center" },
  modeActive: { backgroundColor: c.gold, borderColor: c.gold },
  modeText: { color: c.muted, fontSize: 12, fontWeight: "800" },
  modeTextActive: { color: c.goldDark },
  currency: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  goldAmount: { color: c.gold, fontSize: 24, fontWeight: "900", flexShrink: 1 },
  soulfire: { color: "#ffb37a", fontSize: 13, fontWeight: "800", flexShrink: 1 },
  currencyRight: { alignItems: "flex-end", gap: 2, flexShrink: 1 },
  starscale: { color: "#9fdcff", fontSize: 12, fontWeight: "800", flexShrink: 1 },
  rebirthFill: { backgroundColor: "#8fb8ff" },
  rebirthRow: { borderColor: "#8fb8ff", backgroundColor: "rgba(143,184,255,0.12)" },
  rebirthIconFrame: { borderColor: "#8fb8ff" },
  rebirthButton: { backgroundColor: "#8fb8ff" },
  rebirthText: { color: "#101a3a" },
  evolveProgress: { paddingHorizontal: 14, paddingTop: 4, gap: 3 },
  evolveTrack: { height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  evolveFill: { height: "100%", backgroundColor: c.green },
  evolveNote: { color: c.faint, fontSize: 11 },
  list: { flex: 1 },
  listContent: { padding: 12, gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panelRaised
  },
  evolveRow: { borderColor: c.green, backgroundColor: "rgba(143,255,210,0.12)" },
  iconFrame: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center"
  },
  evolveIconFrame: { borderColor: c.green },

  rowBody: { flex: 1, gap: 2 },
  rowName: { color: c.text, fontSize: 15, fontWeight: "800" },
  rowLevel: { color: c.muted, fontSize: 12, fontWeight: "700" },
  rowEffect: { color: c.muted, fontSize: 12 },
  costButton: { minWidth: 86, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.gold, alignItems: "center" },
  costButtonDisabled: { opacity: 0.35 },
  evolveButton: { backgroundColor: c.green },
  costCount: { color: c.goldDark, fontSize: 11, fontWeight: "800" },
  costValue: { color: c.goldDark, fontSize: 14, fontWeight: "900" }
});
const styles = rowStyles;
