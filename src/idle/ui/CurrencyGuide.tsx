// "What is each currency for?": a sheet opened from the Dragon tab's currency
// row. Lists only the currencies the player has met (rules in idleAdvice).

import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { currencyGuide, type CurrencyId } from "../idleAdvice";
import type { IdleState } from "../idleState";
import { formatNumber } from "../formatNumber";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";

const ICON: Record<Exclude<CurrencyId, "gold">, IconName> = {
  soulfire: "soulfire",
  starscale: "starscale",
  essence: "essence",
  ore: "anvil",
  shards: "anvil",
  jewels: "relics",
  dragonstones: "dragonstone"
};

export default function CurrencyGuide({ state, visible, onClose }: { state: IdleState; visible: boolean; onClose: () => void }) {
  const list = visible ? currencyGuide(state) : [];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close the currency guide">
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.head}>
            <Text style={styles.title}>Your currencies</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close the currency guide">
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {list.map((c) => (
              <View key={c.id} style={styles.item}>
                <View style={styles.itemHead}>
                  {c.id === "gold" ? <GoldIcon size={20} /> : <GameIcon name={ICON[c.id]} size={20} />}
                  <Text style={styles.name}>{c.name}</Text>
                  <Text style={styles.have}>{formatNumber(c.have)}</Text>
                </View>
                <Text style={styles.does}>{c.does}</Text>
                <Text style={styles.line}>
                  <Text style={styles.label}>From: </Text>
                  {c.from}
                </Text>
                <Text style={styles.line}>
                  <Text style={styles.label}>Kept: </Text>
                  {c.keeps}
                </Text>
              </View>
            ))}
            {list.length < 8 ? <Text style={styles.fine}>More appear here as they open up.</Text> : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 18 },
  sheet: { maxHeight: "85%", width: "100%", maxWidth: 480, alignSelf: "center", borderRadius: 16, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.panelStrong, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
  title: { color: c.text, fontSize: 17, fontWeight: "900" },
  close: { color: c.muted, fontSize: 18, fontWeight: "800" },
  list: { padding: 12, gap: 10 },
  item: { padding: 10, gap: 3, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.panelRaised },
  itemHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, color: c.text, fontSize: 15, fontWeight: "800" },
  have: { color: c.gold, fontSize: 14, fontWeight: "900" },
  does: { color: c.text, fontSize: 13 },
  line: { color: c.muted, fontSize: 12 },
  label: { color: c.faint, fontWeight: "800" },
  fine: { color: c.faint, fontSize: 11, textAlign: "center", marginTop: 2 }
});
