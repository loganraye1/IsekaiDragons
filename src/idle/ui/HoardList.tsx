// Dragon Hoard view (Relics tab): permanent upgrades paid from the starscale
// pouch. Spending never lowers starscale's damage & gold boost, which counts
// every starscale earned. Rules in idleState (hoardCost, buyHoard).

import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { IDLE_CONFIG, type HoardId } from "../idleConfig";
import { hoardCost, hoardLevel, starscaleMultiplier, starscalePouch, type IdleState } from "../idleState";
import GameIcon, { type IconName } from "./GameIcon";

const ICON: Record<HoardId, IconName> = {
  deepPockets: "coin",
  dragonMight: "claws",
  swiftEvolve: "evolve",
  starborn: "starscale",
  abilityMastery: "quickening",
  bountyHunter: "defeated",
  luckyRelics: "relics",
  patientHoard: "hourglass",
  thickHide: "scales"
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const times = (x: number) => `×${x < 10 ? x.toFixed(2).replace(/\.?0+$/, "") : formatNumber(x)}`;

/** What an upgrade does at `level` (0 = nothing yet). */
export function hoardEffectText(id: HoardId, level: number) {
  const e = IDLE_CONFIG.hoard.list[id].effect;
  switch (id) {
    case "deepPockets":
      return `Gold ${times(Math.pow(1 + e, level))}`;
    case "dragonMight":
      return `Damage ${times(Math.pow(1 + e, level))}`;
    case "swiftEvolve":
      return `Zone Guardians' HP −${pct(1 - Math.pow(1 - e, level))}`;
    case "starborn":
      return `+${level * e} starscale from every Rebirth`;
    case "abilityMastery":
      return `Abilities last +${pct(level * e)}, recharge ${pct(1 - Math.pow(1 - e / 2, level))} faster`;
    case "bountyHunter":
      return `Bounty rewards +${pct(level * e)}`;
    case "luckyRelics":
      return `+${level * e} relic ${level * e === 1 ? "choice" : "choices"} at every Evolve and Rebirth`;
    case "patientHoard":
      return `Time away: +${pct(level * e)} speed, +${level}h counted`;
    case "thickHide":
      return `Dragon HP +${pct(level * e)}`;
  }
}

export default function HoardList({ state, onBuy }: { state: IdleState; onBuy: (id: HoardId) => void }) {
  const pouch = starscalePouch(state);
  return (
    <>
      <View style={styles.card}>
        <View style={styles.inline}>
          <GameIcon name="starscale" size={26} />
          <Text style={styles.pouch}>{formatNumber(pouch)}</Text>
          <Text style={styles.pouchLabel}>starscale to spend</Text>
        </View>
        <Text style={styles.note}>
          Rebirth fills this pouch. Spending it never lowers your starscale boost (damage & gold {times(starscaleMultiplier(state.starscale))}, from all {formatNumber(state.starscale)} ever earned).
        </Text>
      </View>
      {IDLE_CONFIG.hoard.order.map((id) => (
        <HoardRow key={id} id={id} state={state} pouch={pouch} onBuy={() => onBuy(id)} />
      ))}
    </>
  );
}

function HoardRow({ id, state, pouch, onBuy }: { id: HoardId; state: IdleState; pouch: number; onBuy: () => void }) {
  const def = IDLE_CONFIG.hoard.list[id];
  const level = hoardLevel(state, id);
  const cost = hoardCost(state, id);
  const maxed = !Number.isFinite(cost);
  const affordable = !maxed && pouch >= cost;
  return (
    <View style={[styles.row, level > 0 && styles.rowOwned]}>
      <View style={styles.icon}>
        <GameIcon name={ICON[id]} size={24} />
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>
          {def.name} <Text style={styles.level}>{maxed ? "MAX" : `Lv ${level}/${def.maxLevel}`}</Text>
        </Text>
        <Text style={styles.effect}>{level > 0 ? hoardEffectText(id, level) : "Not bought yet"}</Text>
        {!maxed ? <Text style={styles.next}>Next: {hoardEffectText(id, level + 1)}</Text> : null}
      </View>
      {maxed ? null : (
        <Pressable
          disabled={!affordable}
          onPress={onBuy}
          style={({ pressed }) => [styles.buy, !affordable && styles.buyLocked, pressed && styles.buyPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Buy ${def.name} level ${level + 1} for ${cost} starscale`}
        >
          <GameIcon name="starscale" size={14} />
          <Text style={styles.buyText}>{cost}</Text>
        </Pressable>
      )}
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  card: {
    padding: 12,
    gap: 6,
    borderRadius: uiTheme.radius.sm,
    borderWidth: 1,
    borderColor: "rgba(150,190,255,0.5)",
    backgroundColor: "rgba(120,160,255,0.08)",
    alignItems: "center"
  },
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  pouch: { color: "#bcd4ff", fontSize: 26, fontWeight: "900" },
  pouchLabel: { color: c.muted, fontSize: 13, fontWeight: "700" },
  note: { color: c.faint, fontSize: 11, textAlign: "center" },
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
  rowOwned: { borderColor: "rgba(150,190,255,0.45)" },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center"
  },
  body: { flex: 1, gap: 2 },
  name: { color: c.text, fontSize: 15, fontWeight: "800" },
  level: { color: c.muted, fontSize: 12, fontWeight: "700" },
  effect: { color: c.text, fontSize: 12 },
  next: { color: c.faint, fontSize: 11 },
  buy: {
    minWidth: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: "#bcd4ff"
  },
  buyLocked: { opacity: 0.35 },
  buyPressed: { opacity: 0.75 },
  buyText: { color: "#152040", fontSize: 15, fontWeight: "900" }
});
