// Shared relic presentation: the framed icon (gem-coloured by the floor it
// comes from) and the one-line effect text. Numbers come from IDLE_CONFIG.

import { StyleSheet, View } from "react-native";
import { IDLE_CONFIG, type RelicId, type VaultFloor } from "../idleConfig";
import GameIcon, { type IconName } from "./GameIcon";

const RELIC_ICON: Record<RelicId, IconName> = {
  sunstoneFang: "claws",
  auroraFeather: "quickening",
  wardensCoin: "coin",
  tidecallerPearl: "hourglass",
  coralLedger: "plunder",
  graniteHeart: "skull",
  emberCrown: "soulfire",
  umbralEye: "eye",
  voidHourglass: "hourglass",
  roaringHorn: "evolve",
  stormSigil: "quickening",
  dragonhide: "scales",
  prismLens: "eye",
  haloShard: "evolve",
  frostCharm: "claws",
  mirrorScale: "scales",
  bloodstone: "heart",
  titanKnuckle: "skull",
  phoenixTalon: "soulfire",
  kindlingCore: "soulfire",
  nightshadeVial: "eye",
  reapersMark: "skull",
  dawnLantern: "coin",
  spireHalo: "eye",
  grottoPearl: "heart",
  coralCrown: "claws",
  rootbarkCharm: "heart",
  heartstone: "claws",
  forgeEmber: "skull",
  phoenixPlume: "quickening",
  umbralCrown: "eye",
  nightsEdge: "soulfire"
};

export const FLOOR_COLOR: Record<VaultFloor, string> = {
  light: "#f8d987",
  water: "#6fd3ff",
  earth: "#9bd46a",
  fire: "#ff8a4a",
  dark: "#b884ff"
};

export const FLOOR_NAME: Record<VaultFloor, string> = {
  light: "Light",
  water: "Water",
  earth: "Earth",
  fire: "Fire",
  dark: "Dark"
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** What the relic does at `level` (level 0 previews level 1). */
export function relicEffectText(id: RelicId, level: number) {
  const r = IDLE_CONFIG.relics.list[id];
  const amount = Math.max(1, level) * r.effectPerLevel;
  switch (r.stat) {
    case "damage":
      return `+${pct(amount)} damage per hit`;
    case "speed":
      return `+${pct(amount)} attack speed`;
    case "gold":
      return `+${pct(amount)} gold per kill`;
    case "offline":
      return `Time away counts ${pct(IDLE_CONFIG.offline.rateMultiplier + amount)}`;
    case "discount":
      return `Upgrades cost ${pct(Math.min(0.9, amount))} less`;
    case "bossGold":
      return `Stage bosses pay +${pct(amount)} of a kill's gold`;
    case "soulfireGold":
      return `+${pct(amount)} gold per soulfire`;
    case "depthGold":
      return `+${pct(amount)} gold per depth`;
    case "offlineCap":
      return `Offline cap ${IDLE_CONFIG.offline.maxMs / 3_600_000}h → ${IDLE_CONFIG.offline.maxMs / 3_600_000 + amount}h`;
    case "abilityDuration":
      return `Abilities last +${pct(amount)} longer`;
    case "abilityCooldown":
      return `Abilities recharge ${pct(Math.min(1 - IDLE_CONFIG.abilities.minCooldownShare, amount))} faster`;
    case "hp":
      return `+${pct(amount)} dragon HP`;
    case "critChance":
      return `+${pct(amount)} crit chance`;
    case "critDamage":
      return `+${pct(amount)} crit damage`;
    case "doubleStrike":
      return `+${pct(amount)} combo (extra strikes)`;
    case "lifesteal":
      return `+${pct(amount)} lifesteal`;
    case "dodge":
      return `+${pct(amount)} dodge`;
    case "bossDamage":
      return `+${pct(amount)} damage to the stage boss`;
    case "element":
      return `+${pct(amount)} signature power (Burn, Freeze, Armor Break, Radiance or Poison)`;
  }
}

export function RelicIcon({ id, size = 48, dim = false }: { id: RelicId; size?: number; dim?: boolean }) {
  const color = FLOOR_COLOR[IDLE_CONFIG.relics.list[id].floor];
  return (
    <View
      style={[
        styles.frame,
        { width: size, height: size, borderRadius: size * 0.28, borderColor: color, shadowColor: color },
        dim && styles.dim
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: 0.14, borderRadius: size * 0.28 }]} />
      <GameIcon name={RELIC_ICON[id]} size={size * 0.62} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.4)",
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 }
  },
  dim: { opacity: 0.3 }
});
