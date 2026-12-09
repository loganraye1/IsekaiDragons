// Evolve row with the form choice: the options for this Evolve as cards (art,
// name, bonus). Tap a card to pick it, then Evolve. Rules are in idleForms.

import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import { formOptions, type FormOption } from "../idleForms";
import { soulfireMultiplier, type IdleState } from "../idleState";
import { dragonElement, tierArt } from "../idleVisuals";
import { formatNumber } from "../formatNumber";
import { perkText } from "./CompanionList";
import { rowStyles } from "./DragonTab";
import GameIcon from "./GameIcon";

const KIND_LABEL: Record<FormOption["kind"], string> = { branch: "", deepen: "Deepen", broaden: "Broaden" };

export default function EvolveChoice({ state, onEvolve }: { state: IdleState; onEvolve: (choice: number) => void }) {
  const options = formOptions(state.element, state.evolvePath ?? []);
  const [picked, setPicked] = useState<number | null>(null);
  // A new set of options (after an Evolve or Rebirth) clears the pick.
  const key = `${state.tier}:${state.depth}`;
  useEffect(() => setPicked(null), [key]);
  const next = state.tier + 1;
  const soulfire = IDLE_CONFIG.evolve.soulfirePerEvolve;
  const choice = options.find((o) => o.index === picked) ?? null;

  return (
    <View style={[rowStyles.row, rowStyles.evolveRow, styles.root]}>
      <View style={styles.head}>
        <GameIcon name="evolve" size={22} />
        <View style={rowStyles.rowBody}>
          <Text style={rowStyles.rowName}>Evolve: choose your form</Text>
          <Text style={rowStyles.rowEffect}>
            +{soulfire} soulfire: gold ×{formatNumber(soulfireMultiplier(state.soulfire))} → ×
            {formatNumber(soulfireMultiplier(state.soulfire + soulfire))}. Choose a relic. Resets gold, upgrades and stage. Your form lasts until Rebirth.
          </Text>
        </View>
      </View>

      <View style={styles.cards}>
        {options.map((o) => {
          const on = o.index === picked;
          return (
            <Pressable
              key={o.index}
              onPress={() => setPicked(on ? null : o.index)}
              style={[styles.card, on && { borderColor: o.color, backgroundColor: "rgba(255,255,255,0.08)" }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${o.name}: ${perkText(o.stat, o.amount)}`}
            >
              <View style={[styles.art, { shadowColor: o.color }, on && { backgroundColor: o.color + "33" }]}>
                <DragonImage element={dragonElement(state.element)} stage={tierArt(next).stage} dragonClass={o.artClass} path={o.artPath} size={58} />
              </View>
              {KIND_LABEL[o.kind] ? <Text style={[styles.kind, { color: o.color }]}>{KIND_LABEL[o.kind]}</Text> : null}
              <Text style={styles.name} numberOfLines={2}>
                {o.name}
              </Text>
              <Text style={styles.bonus}>{perkText(o.stat, o.amount)}</Text>
              {o.idea ? <Text style={styles.idea}>{o.idea}</Text> : null}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        disabled={!choice}
        onPress={() => {
          if (!choice) return;
          setPicked(null);
          onEvolve(choice.index);
        }}
        style={[styles.go, !choice && rowStyles.costButtonDisabled]}
        accessibilityRole="button"
      >
        <Text style={styles.goText} numberOfLines={1}>
          {choice ? `Evolve into ${choice.name}` : "Pick a form above"}
        </Text>
      </Pressable>
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  root: { flexDirection: "column", alignItems: "stretch" },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  cards: { flexDirection: "row", gap: 6 },
  card: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.border,
    backgroundColor: "rgba(0,0,0,0.25)"
  },
  art: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", shadowOpacity: 0.8, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  kind: { fontSize: 10, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.5 },
  name: { color: c.text, fontSize: 12, fontWeight: "800", textAlign: "center" },
  bonus: { color: c.green, fontSize: 11, fontWeight: "700", textAlign: "center" },
  idea: { color: c.faint, fontSize: 10, textAlign: "center" },
  go: { paddingVertical: 10, borderRadius: 10, backgroundColor: c.green, alignItems: "center" },
  goText: { color: c.goldDark, fontSize: 14, fontWeight: "900" }
});
