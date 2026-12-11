// The Forge's odds, shown before Ore is bought (Apple requires the odds of any
// paid random reward) and from the Forge itself. Numbers come from forgeOdds().

import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import type { IdleState } from "../idleState";
import { forgeOdds } from "../idleShop";

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

export function ForgeOddsTable({ state }: { state: IdleState }) {
  const o = forgeOdds(state);
  return (
    <View style={styles.box}>
      <Text style={styles.line}>
        <Text style={styles.strong}>Rarity:</Text> {o.rarity.name} {pct(o.rarity.chance)} (the best your Forge has unlocked)
      </Text>
      <Text style={styles.line}>
        <Text style={styles.strong}>Slot:</Text> {o.slots.map((s) => `${s.name} ${pct(s.chance)}`).join(" · ")}
      </Text>
      {o.extras > 0 ? (
        <Text style={styles.line}>
          <Text style={styles.strong}>
            Each of {o.extras} extra {o.extras === 1 ? "stat" : "stats"}:
          </Text>{" "}
          {o.extraTiers.map((t) => `${t.name} ${pct(t.chance)}`).join(" · ")}
        </Text>
      ) : (
        <Text style={styles.line}>No extra stats at this rarity.</Text>
      )}
      <Text style={styles.fine}>Better strikes in the Forge raise stat values, not these chances.</Text>
    </View>
  );
}

/** "Forge odds" link that opens the table in place. */
export default function ForgeOddsLink({ state }: { state: IdleState }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={open ? "Hide Forge odds" : "Forge odds"} hitSlop={8}>
        <Text style={styles.link}>{open ? "Hide Forge odds" : "Forge odds"}</Text>
      </Pressable>
      {open ? <ForgeOddsTable state={state} /> : null}
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  box: { marginTop: 6, padding: 10, gap: 4, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: c.border },
  line: { color: c.muted, fontSize: 12 },
  strong: { color: c.text, fontWeight: "800" },
  fine: { color: c.faint, fontSize: 11 },
  link: { color: c.info, fontSize: 12, fontWeight: "800", textDecorationLine: "underline" }
});
