// Fight stats (Dragon tab): the dragon's signature effect and every fight stat,
// with where each comes from (gear, relics, form). Tap a stat for its sources.

import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG, type CombatStat } from "../idleConfig";
import { SIGNATURE, signatureMods, signatureText } from "../idleElements";
import { formStatBonus } from "../idleForms";
import { gearStat } from "../idleGear";
import { clutchMates, combatStat, critChance, relicBonus, signaturePower, spiritResonance, spiritStatBonus, type IdleState } from "../idleState";

const c = uiTheme.colors;

const ROWS: Array<{ stat: CombatStat; label: string; hint: string }> = [
  { stat: "critChance", label: "Crit chance", hint: "Chance a hit crits." },
  { stat: "critDamage", label: "Crit damage", hint: `A crit deals +${Math.round(IDLE_CONFIG.gear.baseCritDamage * 100)}% plus this.` },
  { stat: "doubleStrike", label: "Combo", hint: "Chance to strike again at once." },
  { stat: "lifesteal", label: "Lifesteal", hint: "Heals this share of the damage each attack deals." },
  { stat: "dodge", label: "Dodge", hint: "Enemies bite this much less." },
  { stat: "bossDamage", label: "Last-wave damage", hint: "More damage to each stage's last wave (boss, elite, guardian)." },
  { stat: "element", label: "Signature power", hint: "Makes the signature effect stronger." }
];

const pct = (x: number) => {
  const p = x * 100;
  return `${p < 10 && p > 0 ? p.toFixed(1).replace(/\.0$/, "") : Math.round(p)}%`;
};

export default function FightStats({ state }: { state: IdleState }) {
  const [open, setOpen] = useState<CombatStat | null>(null);
  const el = state.element;
  const sig = el ? SIGNATURE[el] : null;
  const s = signaturePower(state);
  const radiance = el === "light" ? signatureMods("light", s, false) : null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Fight stats</Text>
      {sig && el ? (
        <View style={[styles.sig, { borderColor: sig.color }]}>
          <Text style={[styles.sigName, { color: sig.color }]}>
            {sig.name} <Text style={styles.sigStrength}>· strength {pct(s)}</Text>
          </Text>
          <Text style={styles.sigText}>{signatureText(el, s)}</Text>
          <Text style={styles.sigStrength}>Resonance from spirits: +{pct(spiritResonance(state))} power</Text>
        </View>
      ) : null}
      {ROWS.map(({ stat, label, hint }) => {
        const gear = gearStat(state, stat);
        const relics = relicBonus(state, stat);
        const spirits = clutchMates(state.element)
          .filter((m) => IDLE_CONFIG.companions.roster[m].stat === stat)
          .reduce((a, m) => a + spiritStatBonus(state, m), 0);
        const form = formStatBonus(state.element, state.evolvePath, stat);
        const extra = stat === "critChance" && radiance ? radiance.critChance : stat === "lifesteal" && radiance ? radiance.lifesteal : 0;
        const total = stat === "critChance" ? critChance(state) : combatStat(state, stat) + extra;
        const cap = (IDLE_CONFIG.gear.caps as Partial<Record<string, number>>)[stat];
        const label2 = stat === "element" && sig ? `${sig.name} power` : label;
        const isOpen = open === stat;
        return (
          <Pressable key={stat} onPress={() => setOpen(isOpen ? null : stat)} style={styles.row} accessibilityRole="button">
            <View style={styles.rowHead}>
              <Text style={[styles.name, total <= 0 && styles.faint]}>{label2}</Text>
              <Text style={[styles.value, total <= 0 && styles.faint]}>
                {total > 0 ? `+${pct(total)}` : "—"}
                {cap !== undefined && total >= cap - 1e-9 ? <Text style={styles.cap}> max</Text> : null}
              </Text>
            </View>
            {isOpen ? (
              <Text style={styles.sources}>
                {hint}
                {"\n"}
                {[gear > 0 && `Gear +${pct(gear)}`, relics > 0 && `Relics +${pct(relics)}`, spirits > 0 && `Spirits +${pct(spirits)}`, form > 0 && `Form +${pct(form)}`, extra > 0 && `Radiance +${pct(extra)}`].filter(Boolean).join(" · ") ||
                  "Nothing yet: forge gear, find relics, level spirits or pick forms with it."}
                {cap !== undefined ? ` (max ${pct(cap)})` : ""}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
      <Text style={styles.foot}>Tap a stat to see where it comes from.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: c.panel, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 12, gap: 6 },
  title: { color: c.gold, fontSize: 14, fontWeight: "900" },
  sig: { borderWidth: 1, borderRadius: 10, padding: 8, backgroundColor: "rgba(255,255,255,0.03)", gap: 2 },
  sigName: { fontSize: 14, fontWeight: "900" },
  sigStrength: { color: c.muted, fontSize: 12, fontWeight: "700" },
  sigText: { color: c.text, fontSize: 12 },
  row: { paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  rowHead: { flexDirection: "row", justifyContent: "space-between" },
  name: { color: c.text, fontSize: 13, fontWeight: "700" },
  value: { color: c.text, fontSize: 13, fontWeight: "900" },
  faint: { color: c.faint },
  cap: { color: c.gold, fontSize: 11, fontWeight: "800" },
  sources: { color: c.muted, fontSize: 11, marginTop: 2 },
  foot: { color: c.faint, fontSize: 11 }
});
