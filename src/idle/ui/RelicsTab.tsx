// Relics tab: a Relics | Hoard switch. Hoard: the treasure pile's jewels
// (TreasureList), then the starscale upgrades (HoardList) once there's starscale. Relics: the three equipped slots, then every relic in the game. Owned
// relics can be equipped or removed at any time; undiscovered ones show
// which floor they drop from.

import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG, type RelicId } from "../idleConfig";
import { relicLevel, starscalePouch, type IdleState } from "../idleState";
import HoardList from "./HoardList";
import TreasureList from "./TreasureList";
import { totalJewels } from "../idleTreasure";
import type { IdleLoop } from "../useIdleLoop";
import GameIcon from "./GameIcon";
import { FLOOR_COLOR, FLOOR_NAME, RelicIcon, relicEffectText } from "./relicUi";

const { slots, maxLevel } = IDLE_CONFIG.relics;

export type RelicsView = "relics" | "hoard";

export default function RelicsTab({ idle, view, onView }: { idle: IdleLoop; view: RelicsView; onView: (v: RelicsView) => void }) {
  const { state } = idle;
  const equipped = state.equippedRelics;
  const full = equipped.length >= slots;
  // The starscale upgrades open once there's starscale (after the first Rebirth); the treasure pile is always there.
  const hoardOpen = state.starscale > 0;
  const shown = view;
  const jewels = totalJewels(state.treasure);

  return (
    <View style={styles.root}>
      {(
        <View style={styles.switch}>
          {(["relics", "hoard"] as const).map((v) => (
            <Pressable key={v} onPress={() => onView(v)} style={[styles.switchButton, shown === v && styles.switchActive]} accessibilityRole="tab" accessibilityState={{ selected: shown === v }}>
              <Text style={[styles.switchText, shown === v && styles.switchTextActive]}>
                {v === "relics" ? "Relics" : `Hoard${jewels > 0 ? ` · ${jewels}` : ""}${hoardOpen && starscalePouch(state) >= 1 ? " ✦" : ""}`}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    <ScrollView contentContainerStyle={styles.content}>
      {shown === "hoard" ? (
        <>
          <TreasureList state={state} />
          <Text style={styles.heading}>Starscale upgrades</Text>
          {hoardOpen ? <HoardList state={state} onBuy={idle.buyHoard} /> : <Text style={styles.hint}>Rebirth earns starscale, spent here on permanent upgrades.</Text>}
        </>
      ) : <>
      <View style={styles.slotsCard}>
        <Text style={styles.heading}>
          Equipped <Text style={styles.count}>{equipped.length}/{slots}</Text>
        </Text>
        <View style={styles.slots}>
          {Array.from({ length: slots }, (_, i) => {
            const id = equipped[i];
            return id ? (
              <Pressable key={id} onPress={() => idle.toggleRelic(id)} style={styles.slot} accessibilityLabel={`Remove ${IDLE_CONFIG.relics.list[id].name}`}>
                <RelicIcon id={id} size={56} />
                <Text style={styles.slotName} numberOfLines={1}>
                  {IDLE_CONFIG.relics.list[id].name}
                </Text>
              </Pressable>
            ) : (
              <View key={`empty-${i}`} style={styles.slot}>
                <View style={styles.emptySlot} />
                <Text style={styles.slotEmptyText}>Empty</Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.hint}>
          Each Evolve lets you choose a relic. Finding one again levels it up (max {maxLevel}). Swap them any time.
        </Text>
      </View>

      {IDLE_CONFIG.relics.order.map((id) => (
        <RelicRow key={id} id={id} state={state} full={full} onToggle={() => idle.toggleRelic(id)} />
      ))}
      </>}
    </ScrollView>
    </View>
  );
}

function RelicRow({ id, state, full, onToggle }: { id: RelicId; state: IdleState; full: boolean; onToggle: () => void }) {
  const r = IDLE_CONFIG.relics.list[id];
  const level = relicLevel(state, id);
  const isEquipped = state.equippedRelics.includes(id);

  if (level <= 0) {
    return (
      <View style={[styles.row, styles.rowLocked]}>
        <RelicIcon id={id} size={44} dim />
        <View style={styles.rowBody}>
          <Text style={styles.lockedName}>Undiscovered</Text>
          <View style={styles.inline}>
            <GameIcon name="lock" size={11} />
            <Text style={[styles.floorText, { color: FLOOR_COLOR[r.floor] }]}>
              {r.floor === "dark" ? "Drops on Rebirth" : `Drops after the ${FLOOR_NAME[r.floor]} floor`}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const canEquip = !isEquipped && !full;
  return (
    <View style={[styles.row, isEquipped && { borderColor: FLOOR_COLOR[r.floor] }]}>
      <RelicIcon id={id} size={44} />
      <View style={styles.rowBody}>
        <Text style={styles.name}>
          {r.name} <Text style={styles.level}>Lv {level}{level >= maxLevel ? " (max)" : ""}</Text>
        </Text>
        <Text style={styles.effect}>{relicEffectText(id, level)}</Text>
      </View>
      <Pressable
        onPress={onToggle}
        disabled={!isEquipped && !canEquip}
        style={[styles.button, isEquipped ? styles.buttonRemove : styles.buttonEquip, !isEquipped && !canEquip && styles.buttonDisabled]}
      >
        <Text style={[styles.buttonText, isEquipped && styles.buttonTextRemove]}>
          {isEquipped ? "Remove" : full ? "Slots full" : "Equip"}
        </Text>
      </Pressable>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 12, gap: 8 },
  switch: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingTop: 10 },
  switchButton: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  switchActive: { backgroundColor: c.gold, borderColor: c.gold },
  switchText: { color: c.muted, fontSize: 13, fontWeight: "800" },
  switchTextActive: { color: c.goldDark },
  slotsCard: {
    padding: 12,
    gap: 10,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.panelStrong
  },
  heading: { color: c.text, fontSize: 16, fontWeight: "900" },
  count: { color: c.muted, fontSize: 13, fontWeight: "700" },
  slots: { flexDirection: "row", justifyContent: "space-around" },
  slot: { width: 96, alignItems: "center", gap: 4 },
  emptySlot: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: c.border,
    backgroundColor: "rgba(0,0,0,0.25)"
  },
  slotName: { color: c.text, fontSize: 11, fontWeight: "700" },
  slotEmptyText: { color: c.faint, fontSize: 11 },
  hint: { color: c.faint, fontSize: 11, textAlign: "center" },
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
  rowLocked: { backgroundColor: "rgba(255,255,255,0.03)" },
  rowBody: { flex: 1, gap: 2 },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  name: { color: c.text, fontSize: 15, fontWeight: "800" },
  level: { color: c.muted, fontSize: 12, fontWeight: "700" },
  effect: { color: c.muted, fontSize: 12 },
  lockedName: { color: c.faint, fontSize: 14, fontWeight: "800" },
  floorText: { fontSize: 11, fontWeight: "700" },
  button: { minWidth: 78, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10, alignItems: "center" },
  buttonEquip: { backgroundColor: c.gold },
  buttonRemove: { borderWidth: 1, borderColor: c.borderStrong },
  buttonDisabled: { opacity: 0.35 },
  buttonText: { color: c.goldDark, fontSize: 13, fontWeight: "900" },
  buttonTextRemove: { color: c.muted }
});
