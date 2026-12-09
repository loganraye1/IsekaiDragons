// Stage 4 debug screen for the idle core: text and plain bars only, no art.
// All math lives in src/idle/; this screen only reads state and calls actions.

import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../constants/theme";
import { IDLE_CONFIG, MAX_TIER, type UpgradeId } from "../idle/idleConfig";
import {
  attacksPerSecond,
  bulkCost,
  canEvolve,
  currentEnemyHp,
  currentFloor,
  damagePerHit,
  enemyHp,
  evolveThreshold,
  goldMultiplier,
  killReward,
  killTime,
  maxAffordable,
  soulfireMultiplier,
  tierName,
  type IdleState
} from "../idle/idleState";
import { formatNumber } from "../idle/formatNumber";
import { useIdleLoop } from "../idle/useIdleLoop";
import IdleBattleView from "../idle/IdleBattleView";
import IdleEggScreen from "./IdleEggScreen";

type BuyMode = 1 | 5 | 10 | "max";
const BUY_MODES: BuyMode[] = [1, 5, 10, "max"];

const EFFECT_TEXT: Record<UpgradeId, (level: number) => string> = {
  claws: (l) => `+${l * IDLE_CONFIG.upgrades.claws.effectPerLevel} damage per hit`,
  quickening: (l) => `+${Math.round(l * IDLE_CONFIG.upgrades.quickening.effectPerLevel * 100)}% attack speed`,
  plunder: (l) => `+${Math.round(l * IDLE_CONFIG.upgrades.plunder.effectPerLevel * 100)}% gold per kill`
};

function formatDuration(ms: number) {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function IdleScreen() {
  const idle = useIdleLoop();
  const { state } = idle;
  const [mode, setMode] = useState<BuyMode>(1);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!idle.ready) {
    return (
      <View style={styles.root}>
        <Text style={styles.muted}>Loading…</Text>
      </View>
    );
  }

  if (state.phase === "egg") {
    return <IdleEggScreen idle={idle} />;
  }

  const threshold = evolveThreshold(state.tier);
  const evolveReady = canEvolve(state);
  const atMaxTier = state.tier >= MAX_TIER;
  const maxHp = enemyHp(state.stage);
  const hpLeft = currentEnemyHp(state);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>IDLE CORE · DEBUG</Text>

        <IdleBattleView state={state} lastKills={idle.lastKills} />

        {/* Tier / soulfire / floor */}
        <View style={styles.row}>
          <Text style={styles.title}>{tierName(state.tier)}</Text>
          <Text style={styles.muted}>Floor: {currentFloor(state.tier)}</Text>
        </View>
        <Text style={styles.line}>
          Soulfire {state.soulfire} (gold x{formatNumber(soulfireMultiplier(state.soulfire))})
        </Text>
        <Text style={styles.muted}>
          Egg boosts: {IDLE_CONFIG.egg.boostOrder.map((id) => `${IDLE_CONFIG.egg.boosts[id].name} ${state.eggBoosts[id]}`).join(" · ")}
        </Text>

        {idle.offlineReport ? (
          <Pressable style={styles.banner} onPress={idle.dismissOfflineReport}>
            <Text style={styles.line}>
              While you were away ({formatDuration(idle.offlineReport.elapsedMs)}
              {idle.offlineReport.capped ? `, capped at ${IDLE_CONFIG.offline.maxMs / 3600000}h` : ""}):{" "}
              {formatNumber(idle.offlineReport.kills)} kills, +{formatNumber(idle.offlineReport.goldGained)} gold
            </Text>
            <Text style={styles.muted}>Tap to dismiss</Text>
          </Pressable>
        ) : null}

        {/* Gold */}
        <View style={styles.card}>
          <Text style={styles.gold}>{formatNumber(state.gold)} gold</Text>
          <Text style={styles.muted}>
            Earned this run: {formatNumber(state.goldEarnedThisRun)} / {formatNumber(threshold)}
          </Text>
          <Text style={styles.muted}>
            Last kill: {idle.lastKills ? `+${formatNumber(idle.lastKills.gold)} gold${idle.lastKills.kills > 1 ? ` (${idle.lastKills.kills} kills)` : ""}` : "—"}
          </Text>
        </View>

        {/* Fight */}
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.line}>Stage {state.stage}</Text>
            <Text style={styles.line}>
              Kills {state.killsInStage}/{IDLE_CONFIG.enemy.killsPerStage}
            </Text>
          </View>
          <KillRow state={state} />
          <Text style={styles.muted}>
            Enemy HP {formatNumber(Math.ceil(hpLeft))} / {formatNumber(Math.ceil(maxHp))}
          </Text>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${Math.max(0, Math.min(1, hpLeft / maxHp)) * 100}%` }]} />
          </View>
          <Text style={styles.muted}>
            {formatNumber(damagePerHit(state))} dmg/hit · {attacksPerSecond(state).toFixed(2)} atk/s ·{" "}
            {killTime(state).toFixed(2)}s/kill · {formatNumber(killReward(state))} gold/kill (x
            {goldMultiplier(state).toFixed(2)})
          </Text>
        </View>

        {/* Buy multiplier */}
        <View style={styles.modeRow}>
          {BUY_MODES.map((m) => (
            <Pressable key={String(m)} onPress={() => setMode(m)} style={[styles.modeButton, mode === m && styles.modeButtonActive]}>
              <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>{m === "max" ? "Max" : `x${m}`}</Text>
            </Pressable>
          ))}
        </View>

        {/* Upgrades */}
        {IDLE_CONFIG.upgradeOrder.map((id) => {
          const level = state.upgrades[id];
          const affordableMax = maxAffordable(id, level, state.gold);
          const count = mode === "max" ? Math.max(1, affordableMax) : mode;
          const cost = bulkCost(id, level, count);
          const canBuy = mode === "max" ? affordableMax > 0 : state.gold >= cost;
          return (
            <View key={id} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.line}>
                  {IDLE_CONFIG.upgrades[id].name} · Lv {level}
                </Text>
                <Text style={styles.muted}>{EFFECT_TEXT[id](level)}</Text>
              </View>
              <Pressable
                disabled={!canBuy}
                onPress={() => idle.buy(id, mode)}
                style={[styles.button, !canBuy && styles.buttonDisabled]}
              >
                <Text style={styles.buttonText}>
                  Buy {mode === "max" ? `Max (${affordableMax})` : `x${count}`} — {formatNumber(cost)} gold
                </Text>
              </Pressable>
            </View>
          );
        })}

        {/* Evolve */}
        <Pressable
          disabled={!evolveReady}
          onPress={idle.evolve}
          style={[styles.button, styles.evolveButton, !evolveReady && styles.buttonDisabled]}
        >
          <Text style={styles.buttonText}>
            {atMaxTier
              ? "Max tier reached"
              : evolveReady
                ? `Evolve → ${tierName(state.tier + 1)} (+${IDLE_CONFIG.evolve.soulfirePerEvolve} soulfire)`
                : `Evolve at ${formatNumber(threshold)} earned (${Math.floor((state.goldEarnedThisRun / threshold) * 100)}%)`}
          </Text>
        </Pressable>

        {__DEV__ ? (
          <Pressable
            onPress={() => {
              if (confirmReset) {
                idle.resetSave();
                setConfirmReset(false);
              } else {
                setConfirmReset(true);
              }
            }}
            style={styles.resetButton}
          >
            <Text style={styles.muted}>{confirmReset ? "Tap again to wipe the idle save" : "Dev: reset idle save"}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function KillRow({ state }: { state: IdleState }) {
  const total = IDLE_CONFIG.enemy.killsPerStage;
  return (
    <View style={styles.killRow}>
      {Array.from({ length: total }, (_, i) => {
        const isLast = i === total - 1;
        const done = i < state.killsInStage;
        const current = i === state.killsInStage;
        const icon = isLast ? (done ? "✔" : "☠") : done ? "●" : current ? "◉" : "○";
        return (
          <Text key={i} style={[styles.killIcon, current && styles.killIconCurrent, isLast && styles.killIconLast]}>
            {icon}
          </Text>
        );
      })}
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.ink },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  kicker: { color: c.faint, fontSize: 11, letterSpacing: 2, marginTop: 8 },
  title: { color: c.text, fontSize: 24, fontWeight: "800" },
  line: { color: c.text, fontSize: 15, fontWeight: "600" },
  muted: { color: c.muted, fontSize: 13 },
  gold: { color: c.gold, fontSize: 28, fontWeight: "800" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 6 },
  banner: { backgroundColor: "rgba(143,255,210,0.12)", borderColor: c.green, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 4 },
  barTrack: { height: 12, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: c.danger },
  killRow: { flexDirection: "row", justifyContent: "space-between" },
  killIcon: { color: c.muted, fontSize: 18, width: 24, textAlign: "center" },
  killIconCurrent: { color: c.info },
  killIconLast: { color: c.gold },
  modeRow: { flexDirection: "row", gap: 8 },
  modeButton: { flex: 1, paddingVertical: 8, borderRadius: uiTheme.radius.sm, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  modeButtonActive: { backgroundColor: c.gold, borderColor: c.gold },
  modeText: { color: c.muted, fontWeight: "700" },
  modeTextActive: { color: c.goldDark },
  button: { backgroundColor: c.gold, borderRadius: uiTheme.radius.sm, paddingVertical: 10, alignItems: "center" },
  buttonDisabled: { opacity: 0.35 },
  buttonText: { color: c.goldDark, fontWeight: "800" },
  evolveButton: { backgroundColor: c.green, paddingVertical: 14 },
  resetButton: { alignItems: "center", paddingVertical: 12 }
});
