// Settings tab: your dragon at a glance, reset progress, and (dev builds only)
// a raw readout of the numbers the balance sim uses.

import { useState } from "react";
import CloudSaveCard from "./CloudSaveCard";
import type { IdleLoop } from "../useIdleLoop";
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { dragonForms } from "../../content";
import { IDLE_CONFIG } from "../idleConfig";
import { currentFormName } from "../idleForms";
import {
  attacksPerSecond,
  damagePerHit,
  evolveTarget,
  goldMultiplier,
  killReward,
  waveTime,
  soulfireMultiplier,
  starscaleMultiplier,
  type IdleState
} from "../idleState";
import { formatNumber } from "../formatNumber";
import { DEV_SAVES, type DevSaveId } from "../devSaves";
import type { IdlePrefs } from "../idlePrefs";
import GameIcon, { type IconName } from "./GameIcon";
import SaveBackupCard from "./SaveBackupCard";
import { useRestore } from "./useShopActions";
import appJson from "../../../app.json";

const APP_VERSION = appJson.expo.version;

const ICON_NAMES: IconName[] = [
  "claws", "quickening", "plunder", "coin", "soulfire", "evolve", "skull",
  "lock", "companions", "relics", "stats", "settings", "defeated", "hourglass", "starscale", "eye"
];

export default function IdleSettingsPanel({
  state,
  prefs,
  onPrefs,
  onReset,
  onReplayTips,
  onReplayIntro,
  onImport,
  onLoadDevSave,
  cloud,
  shopAction
}: {
  state: IdleState;
  prefs: IdlePrefs;
  onPrefs: (patch: Partial<IdlePrefs>) => void;
  onReset: () => void;
  onReplayTips: () => void;
  onReplayIntro?: () => void;
  onImport: (s: IdleState) => void;
  onLoadDevSave: (id: DevSaveId) => void;
  cloud?: IdleLoop["cloud"];
  shopAction?: IdleLoop["shopAction"];
}) {
  const [confirm, setConfirm] = useState(false);
  const [tipsReplayed, setTipsReplayed] = useState(false);
  const [devConfirm, setDevConfirm] = useState<DevSaveId | null>(null);
  const egg = state.element ? dragonForms.find((f) => f.stage === "egg" && f.element === state.element) : undefined;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Settings</Text>

      {cloud ? <CloudSaveCard cloud={cloud} /> : null}
      {shopAction ? <PurchasesCard shopAction={shopAction} /> : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Sound & haptics</Text>
        <Toggle label="Sound effects" value={prefs.sound} onChange={(sound) => onPrefs({ sound })} />
        {Platform.OS !== "web" ? <Toggle label="Haptics" value={prefs.haptics} onChange={(haptics) => onPrefs({ haptics })} /> : null}
        <Text style={styles.hint}>Sounds follow your phone's silent switch.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Kindle's tips</Text>
        <Text style={styles.muted}>Kindle pops up the first time something new opens up.</Text>
        <Pressable
          onPress={() => {
            onReplayTips();
            setTipsReplayed(true);
          }}
          style={styles.tipsButton}
        >
          <Text style={styles.tipsText}>{tipsReplayed ? "Tips will show again" : "Show tips again"}</Text>
        </Pressable>
        {onReplayIntro ? (
          <Pressable onPress={onReplayIntro} style={styles.tipsButton} accessibilityRole="button">
            <Text style={styles.tipsText}>Replay the opening story</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your dragon</Text>
        <Row label="Hatched from" value={egg?.name ?? "—"} />
        <Row label="Form" value={currentFormName(state)} />
        <Row label="Soulfire" value={`${state.soulfire} (gold ×${formatNumber(soulfireMultiplier(state.soulfire))})`} />
        <Row label="Depth (Rebirths)" value={String(state.depth)} />
        <Row label="Starscale" value={`${state.starscale} (damage & gold ×${formatNumber(starscaleMultiplier(state.starscale))})`} />
        {IDLE_CONFIG.egg.boostOrder.map((id) => (
          <Row key={id} label={`Egg: ${IDLE_CONFIG.egg.boosts[id].name}`} value={`${state.eggBoosts[id]}/${IDLE_CONFIG.egg.levelCosts.length}`} />
        ))}
        <Row label="Temperament" value={state.temperament ? IDLE_CONFIG.egg.temperaments[state.temperament].name : "not chosen"} />
      </View>

      <SaveBackupCard state={state} onImport={onImport} />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Progress</Text>
        <Text style={styles.muted}>
          Starts a brand-new game: a new egg, tier, soulfire, egg boosts, relics, depth and Starscale all reset. This can't be undone.
        </Text>
        <Pressable
          onPress={() => {
            if (confirm) {
              onReset();
              setConfirm(false);
            } else setConfirm(true);
          }}
          style={[styles.resetButton, confirm && styles.resetButtonConfirm]}
        >
          <Text style={styles.resetText}>{confirm ? "Tap again to erase everything" : "Reset all progress"}</Text>
        </Pressable>
        {confirm ? (
          <Pressable onPress={() => setConfirm(false)} style={styles.cancel}>
            <Text style={styles.muted}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>

      {__DEV__ ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dev test saves</Text>
          <Text style={styles.muted}>Replaces your current progress (keeps your egg). Dev builds only.</Text>
          {DEV_SAVES.map((d) => {
            const armed = devConfirm === d.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => {
                  if (armed) {
                    setDevConfirm(null);
                    onLoadDevSave(d.id);
                  } else setDevConfirm(d.id);
                }}
                style={[styles.devButton, armed && styles.devButtonArmed]}
              >
                <Text style={styles.devButtonText}>{armed ? "Tap again to load" : d.label}</Text>
                <Text style={styles.devButtonNote}>{d.note}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {__DEV__ ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dev readout</Text>
          <Row label="Damage / hit" value={damagePerHit(state).toFixed(2)} />
          <Row label="Attacks / s" value={attacksPerSecond(state).toFixed(3)} />
          <Row label="Wave time (5 enemies)" value={`${waveTime(state).toFixed(2)} s`} />
          <Row label="Gold / kill" value={`${killReward(state).toFixed(2)} (×${goldMultiplier(state).toFixed(2)})`} />
          <Row label="Earned this run" value={`${formatNumber(state.goldEarnedThisRun)} / ${formatNumber(evolveTarget(state))}`} />
          <Row label="Stage / kills" value={`${state.stage} / ${state.killsInStage}`} />
          <Text style={styles.muted}>Icon set</Text>
          <View style={styles.iconGrid}>
            {ICON_NAMES.map((n) => (
              <View key={n} style={styles.iconCell}>
                <GameIcon name={n} size={40} />
                <Text style={styles.iconLabel}>{n}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <Text style={styles.footer}>Isekai Dragons v{APP_VERSION}</Text>
    </ScrollView>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[styles.row, styles.toggleRow]}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "rgba(255,255,255,0.15)", true: c.gold }}
        thumbColor={value ? c.goldDark : "#cfc9e6"}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Restore Purchases (Apple requires one): brings back the starter pack, Golden Hoard and Ad-free Rewards. */
function PurchasesCard({ shopAction }: { shopAction: IdleLoop["shopAction"] }) {
  const r = useRestore({ shopAction });
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Purchases</Text>
      <Pressable onPress={() => void r.restore()} disabled={!r.available || r.busy} style={[styles.tipsButton, (!r.available || r.busy) && { opacity: 0.4 }]} accessibilityRole="button">
        <Text style={styles.tipsText}>{r.busy ? "Restoring…" : "Restore Purchases"}</Text>
      </Pressable>
      <Text style={styles.hint}>{r.message ?? (r.available ? "Brings back the starter pack, Golden Hoard and Ad-free Rewards on a new phone or after a reinstall." : "Purchases work in the app from the App Store.")}</Text>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 30 },
  heading: { color: c.text, fontSize: 24, fontWeight: "800" },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 14, gap: 8 },
  cardTitle: { color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  muted: { color: c.muted, fontSize: 13 },
  value: { color: c.text, fontSize: 13, fontWeight: "700" },
  resetButton: { borderWidth: 1, borderColor: c.danger, borderRadius: uiTheme.radius.sm, paddingVertical: 10, alignItems: "center" },
  resetButtonConfirm: { backgroundColor: c.danger },
  resetText: { color: c.text, fontWeight: "800" },
  tipsButton: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: uiTheme.radius.sm, paddingVertical: 10, alignItems: "center", marginTop: 8 },
  tipsText: { color: c.text, fontWeight: "800" },
  cancel: { alignItems: "center", paddingVertical: 4 },
  toggleRow: { alignItems: "center" },
  toggleLabel: { color: c.text, fontSize: 15, fontWeight: "700" },
  hint: { color: c.faint, fontSize: 11 },
  devButton: { borderWidth: 1, borderColor: "#8fb8ff", borderRadius: uiTheme.radius.sm, paddingVertical: 9, paddingHorizontal: 12, gap: 2 },
  devButtonArmed: { backgroundColor: "rgba(143,184,255,0.25)" },
  devButtonText: { color: c.text, fontWeight: "800", fontSize: 14 },
  devButtonNote: { color: c.faint, fontSize: 11 },
  iconGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  iconCell: { width: 64, alignItems: "center", gap: 2 },
  iconLabel: { color: c.faint, fontSize: 9 },
  footer: { color: c.faint, fontSize: 11, textAlign: "center" }
});
