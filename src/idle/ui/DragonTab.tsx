// Dragon tab, below the battle stage: stat strip + buy selector, currency row,
// and the upgrade list (Evolve appears as a highlighted row at the top when
// it's available; at Ancient, Rebirth takes its place). Reads state and calls
// actions only; all math is in idleState.

import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { IDLE_CONFIG, MAX_TIER, type UpgradeId } from "../idleConfig";
import {
  attacksPerSecond,
  bulkCost,
  canEvolve,
  canRebirth,
  costDiscount,
  damagePerHit,
  evolveGoal,
  landmarksReached,
  evolveWait,
  killReward,
  maxAffordable,
  upgradeScale,
  clawDamage,
  tailDamage,
  breathDamage,
  breathPower,
  nextMilestone,
  nextStarscaleStage,
  soulfireMultiplier,
  starscaleGain,
  starscaleMultiplier,
  tierName,
  type IdleState,
  loadout,
  eggStatsOpen
} from "../idleState";
import { formatNumber } from "../formatNumber";
import type { IdleLoop } from "../useIdleLoop";
import { currentFormName, formOptions } from "../idleForms";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";
import EvolveChoice from "./EvolveChoice";
import { rowStyles } from "./rowStyles";

export { rowStyles };
import GameIcon, { type IconName } from "./GameIcon";
import FightStats from "./FightStats";
import { TalentCard, TalentTreeModal } from "./TalentTree";
import { EggStatsCard, EggStatsModal } from "./EggStats";
import CoachMark from "./CoachMark";
import KindleSays from "./KindleSays";
import { buyModesShown, coachOn, type CoachStep } from "../idleCoach";
import { elementTheme } from "../../content";
import { talentsOpen as talentsUnlocked } from "../idleUnlocks";
import GoldIcon from "./GoldIcon";
import CompanionList from "./CompanionList";
import CurrencyGuide from "./CurrencyGuide";
import { bestBuy } from "../idleAdvice";

// Controls a new player doesn't need yet (idleCoach) are hidden, not dimmed.
const HIDDEN = { display: "none" as const };

export type BuyMode = 1 | 5 | 10 | "max";
const BUY_MODES: BuyMode[] = [1, 5, 10, "max"];

const UPGRADE_ICON: Record<UpgradeId, IconName> = { claws: "claws", tail: "tail", breath: "breath", ferocity: "ferocity", plunder: "plunder", scales: "scales" };

/** "· x2 at Lv 25" for the attack upgrades (milestones double their damage). */
function milestoneNote(level: number) {
  return ` · x2 at Lv ${nextMilestone(level)}`;
}

function upgradeEffect(id: UpgradeId, level: number, state: IdleState) {
  const u = IDLE_CONFIG.upgrades[id];
  switch (id) {
    case "claws":
      return `${formatNumber(clawDamage(state))} Claw damage · hits the front enemy${milestoneNote(level)}`;
    case "tail": {
      const every = IDLE_CONFIG.combat.tailEvery;
      const targets = loadout(state).tailTargets ?? IDLE_CONFIG.combat.tailTargets;
      return level === 0
        ? `Learn it: every ${every}th attack sweeps everyone around the dragon (up to ${targets})`
        : `${formatNumber(tailDamage(state))} damage to everyone around the dragon (up to ${targets}) · every ${every}th attack${milestoneNote(level)}`;
    }
    case "breath": {
      const every = IDLE_CONFIG.combat.breathEvery;
      return level === 0
        ? `Learn it: an ultimate your attacks charge, unleashed every ${every}th attack: a long, narrow cone of flame at the front enemy, ${IDLE_CONFIG.combat.breathBasePower}x your Claws`
        : `${formatNumber(breathDamage(state))} damage (${breathPower(level).toFixed(2)}x your Claws, +${Math.round(u.effectPerLevel * 100)}% a level) to each enemy in its cone · every ${every}th attack, widening as the dragon evolves`;
    }
    case "ferocity":
      return `+${Math.round(level * u.effectPerLevel * 100)}% damage · Claws, Tail Swipe, Breath and spirits all hit harder`;
    case "plunder":
      return `+${Math.round(level * u.effectPerLevel * 100)}% gold per kill`;
    case "scales":
      return `+${Math.round(level * u.effectPerLevel * 100)}% HP · standing enemies wear the dragon down each wave`;
  }
}

export default function DragonTab({
  idle,
  mode,
  onMode,
  view = "upgrades",
  coach = null
}: {
  idle: IdleLoop;
  mode: BuyMode;
  onMode: (m: BuyMode) => void;
  // The Companions tab shares this header (stats, gold, buy mode) and swaps the list.
  view?: "upgrades" | "companions";
  // Kindle's guided first taps (idleCoach): what to point at, with a line.
  coach?: CoachStep | null;
}) {
  const { state } = idle;
  const evolveReady = canEvolve(state);
  const rebirthReady = canRebirth(state);
  const [talentsOpen, setTalentsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [eggOpen, setEggOpen] = useState(false);
  // What to buy next: recomputed when anything the fight reads could have
  // moved (upgrades, stage, form), and every few seconds for the rest (gear,
  // spirits, talents). Only on the upgrade list.
  const bucket = Math.floor(Date.now() / 5000);
  const best = useMemo(
    () => (view === "upgrades" ? bestBuy(state) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, state.stage, state.tier, state.depth, JSON.stringify(state.upgrades), bucket]
  );

  return (
    <View style={styles.root}>
      {/* 2. Stat strip + buy selector */}
      <View style={styles.statStrip}>
        <View style={styles.stats}>
          <Stat icon={<GameIcon name="claws" size={15} />} value={formatNumber(damagePerHit(state))} label="dmg/hit" />
          <Stat icon={<GameIcon name="quickening" size={15} />} value={attacksPerSecond(state).toFixed(2)} label="atk/s" />
          <Stat icon={<GoldIcon size={15} />} value={formatNumber(killReward(state))} label="gold/kill" />
        </View>
        <View style={[styles.modes, !buyModesShown(state) && HIDDEN]}>
          {BUY_MODES.map((m) => (
            <Pressable key={String(m)} onPress={() => onMode(m)} style={[styles.mode, mode === m && styles.modeActive]}>
              <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>{m === "max" ? "Max" : `x${m}`}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 3. Currency row */}
      <Pressable style={styles.currency} onPress={() => setGuideOpen(true)} accessibilityRole="button" accessibilityLabel="What is each currency for?">
        <View style={styles.inline}>
          <GoldIcon size={22} />
          <Text style={styles.goldAmount} numberOfLines={1}>
            {formatNumber(state.gold)}
          </Text>
        </View>
        <View style={styles.currencyRight}>
          <View style={[styles.inline, state.soulfire === 0 && coachOn(state) && HIDDEN]}>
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
        <View style={styles.guideDot}>
          <Text style={styles.guideDotText}>?</Text>
        </View>
      </Pressable>
      <EvolveProgress state={state} />

      {/* 4. Upgrade list */}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {view === "companions" ? (
          <CompanionList idle={idle} mode={mode} />
        ) : (
          <>
            {coach ? (
              <KindleSays mood={coach.mood} color={state.element ? elementTheme[state.element].primary : undefined}>
                {coach.line}
              </KindleSays>
            ) : null}
            {evolveReady ? <EvolveChoice state={state} onEvolve={idle.evolve} /> : null}
            {rebirthReady ? <RebirthRow state={state} onRebirth={idle.rebirth} /> : null}
            {eggStatsOpen(state) ? <EggStatsCard state={state} onOpen={() => setEggOpen(true)} /> : null}
            {talentsUnlocked(state) ? <TalentCard state={state} onOpen={() => setTalentsOpen(true)} /> : null}
            {IDLE_CONFIG.upgradeOrder.map((id) => (
              <UpgradeRow key={id} id={id} state={state} mode={mode} best={best?.id === id ? best.wall : null} onBuy={() => idle.buy(id, mode)} pointed={coach?.target.kind === "upgrade" && coach.target.id === id} />
            ))}
            <FightStats state={state} />
          </>
        )}
      </ScrollView>
      <CurrencyGuide state={state} visible={guideOpen} onClose={() => setGuideOpen(false)} />
      <EggStatsModal idle={idle} visible={eggOpen} onClose={() => setEggOpen(false)} />
      <TalentTreeModal state={state} visible={talentsOpen} onClose={() => setTalentsOpen(false)} onLearn={idle.learnTalent} onRespec={idle.respecTalents} />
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
    // Ancient: the bar tracks the walk to the last landmark (Rebirth), then the next Starscale.
    const goal = evolveGoal(state);
    const ready = canRebirth(state);
    const target = nextStarscaleStage(state);
    const ratio = ready ? 1 : Math.min(1, (state.stage - 1) / goal);
    return (
      <View style={styles.evolveProgress}>
        <View style={styles.evolveTrack}>
          <View style={[styles.evolveFill, styles.rebirthFill, { width: `${ratio * 100}%` }]} />
        </View>
        <Text style={styles.evolveNote}>
          {ready
            ? `Rebirth ready: +${starscaleGain(state)} starscale. Push to stage ${target} for +${starscaleGain(state) + 1}.`
            : `Rebirth unlocks at the last landmark: ${landmarksReached(state)} / ${IDLE_CONFIG.zones.landmarks} landmarks · beat the guardian of stage ${goal}`}
        </Text>
      </View>
    );
  }
  const goal = evolveGoal(state);
  const ratio = Math.min(1, (state.stage - 1) / goal);
  return (
    <View style={styles.evolveProgress}>
      <View style={styles.evolveTrack}>
        <View style={[styles.evolveFill, { width: `${ratio * 100}%` }]} />
      </View>
      <Text style={styles.evolveNote}>
        Evolve to {tierName(state.tier + 1)} ({formOptions(state.element, state.evolvePath ?? []).length} forms to choose from) at the last landmark: {landmarksReached(state)} / {IDLE_CONFIG.zones.landmarks} landmarks · beat the guardian of stage {goal}
        {ratio >= 1 && evolveWait(state) > 0 ? ` · ready in ${Math.ceil(evolveWait(state))}s` : ""}
      </Text>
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
          dragonClass={dragonLook({ ...state, tier: 0 }).dragonClass}
          path={dragonLook({ ...state, tier: 0 }).path}
          size={40}
        />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowName}>Rebirth → Depth {state.depth + 1}</Text>
        <Text style={styles.rowEffect}>
          +{gain} starscale: damage & gold ×{formatNumber(starscaleMultiplier(state.starscale))} → ×
          {formatNumber(starscaleMultiplier(after))}.{growsNext ? ` Spirits grow into ${growsNext.name.toLowerCase()}s (damage ×${growsNext.damageMultiplier}).` : ""} Choose a relic. Back to Hatchling ({currentFormName(state)} ends: choose new forms); soulfire resets, egg and relics stay.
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

// best: the stage it helps toward, when this row is the best buy.
function UpgradeRow({ id, state, mode, best, onBuy, pointed = false }: { id: UpgradeId; state: IdleState; mode: BuyMode; best: number | null; onBuy: () => void; pointed?: boolean }) {
  const u = IDLE_CONFIG.upgrades[id];
  const level = state.upgrades[id];
  const discount = costDiscount(state);
  const affordableMax = maxAffordable(id, level, state.gold, discount, upgradeScale(state, id));
  const count = mode === "max" ? Math.max(1, affordableMax) : mode;
  const cost = bulkCost(id, level, count, discount, upgradeScale(state, id));
  const canBuy = mode === "max" ? affordableMax > 0 : state.gold >= cost;
  return (
    <View style={[styles.row, best !== null && styles.bestRow]}>
      <View style={styles.iconFrame}>
        <GameIcon name={UPGRADE_ICON[id]} size={32} />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.nameLine}>
          <Text style={styles.rowName}>
            {u.name} <Text style={styles.rowLevel}>Lv {level}</Text>
          </Text>
          {best !== null ? (
            <View style={styles.bestTag} accessible accessibilityLabel={`Best buy: does the most toward stage ${best} for the gold`}>
              <Text style={styles.bestTagText}>BEST BUY</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.rowEffect}>{upgradeEffect(id, level, state)}</Text>
      </View>
      <CoachMark on={pointed} radius={12}>
      <Pressable disabled={!canBuy} onPress={onBuy} style={[styles.costButton, !canBuy && styles.costButtonDisabled]}>
        <Text style={styles.costCount}>{mode === "max" ? `Max ${affordableMax}` : `x${count}`}</Text>
        <View style={styles.inline}>
          <GoldIcon size={12} />
          <Text style={styles.costValue}>{formatNumber(cost)}</Text>
        </View>
      </Pressable>
      </CoachMark>
    </View>
  );
}

const styles = rowStyles;
