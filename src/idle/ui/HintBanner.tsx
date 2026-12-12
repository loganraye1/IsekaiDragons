// First-time tips, spoken by Kindle, laid over the top of the battle scene. Play keeps
// running underneath. Tapping the card opens the tab it's about (if any) and
// dismisses it; the x only dismisses. Which tip is due comes from idleHints.

import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import type { HintId, HintTab } from "../idleHints";
import { clutchMates, companionBonded, evolveGoal, type IdleState } from "../idleState";
import { CompanionArt, perkText } from "./CompanionList";
import GameIcon, { type IconName } from "./GameIcon";
import { elementTheme } from "../../content";
import Kindle, { type KindleMood } from "./Kindle";
import { arenaInBuild } from "../idleUnlocks";

// Kindle's face for each tip.
const MOOD: Partial<Record<HintId, KindleMood>> = {
  kindleHello: "excited",
  firstFight: "excited",
  evolveReady: "excited",
  evolved: "excited",
  reborn: "calm",
  rebirthReady: "thinking",
  ancient: "surprised",
  firstGuardian: "surprised",
  firstElite: "surprised",
  firstDefeat: "thinking",
  firstRelic: "wink",
  firstHoard: "happy",
  firstJewel: "excited",
  abilityGoldRush: "wink"
};

type HintText = { title: string; body: string; icon: IconName | { hatchling: ReturnType<typeof clutchMates>[number] } };

function hintText(id: HintId, state: IdleState): HintText {
  const mates = clutchMates(state.element);
  const { roster, bondLevel } = IDLE_CONFIG.companions;
  switch (id) {
    case "kindleHello":
      return {
        title: "Hi! I'm Kindle!",
        body: "The last spark of the Elder Wyrm's flame. I've watched over your egg since the Vault, and now I'll pop up whenever something new opens. You can replay the opening story in Settings!",
        icon: "evolve"
      };
    case "evolved":
      return {
        title: "You evolved! Look at you!",
        body: arenaInBuild()
          ? "Bigger, stronger, and the world's noticed: the Arena is open, so you can test your dragon against other players' dragons. Tap to take a look. This month's event realm opened too (see the banner below)."
          : "Bigger, stronger, and there's more to do: the Forge is lit (turn Ore into gear), Talents open on the Dragon tab, and bounties and a daily gift wait in Stats. This month's event realm opened too (see the banner below).",
        icon: "evolve"
      };
    case "reborn":
      return {
        title: "Welcome to your new life",
        body: "Small again, but you carry everything that mattered: your egg stats, relics and starscale. Choose your temperament, and let's go deeper this time.",
        icon: "starscale"
      };
    case "firstFight":
      return {
        title: "Your dragon fights on its own",
        body: "Every kill pays gold. Spend it on upgrades below: the one tagged BEST BUY helps most for the gold. Each stage ends with a tougher foe.",
        icon: "claws"
      };
    case "companion0":
    case "companion1":
    case "companion2":
    case "companion3": {
      const slot = Number(id.slice(-1));
      const el = mates[slot];
      const info = roster[el];
      return slot === 0
        ? {
            title: `${info.name}, a ${el} spirit, has joined you!`,
            body: `Spirits add their damage to every attack, plus their element's fight stat, and their average level (resonance) powers your signature effect. Each beats one element: strong on that floor. Level them in the Spirits tab.`,
            icon: { hatchling: el }
          }
        : {
            title: `${info.name}, a ${el} spirit, has joined you!`,
            body: `Another spirit to level up: ${perkText(info.stat, info.amount)} per level, and it beats ${IDLE_CONFIG.spirits.beats[el]} foes.`,
            icon: { hatchling: el }
          };
    }
    case "evolveReady":
      return {
        title: "Evolve is ready",
        body: "Evolving starts a new run as a bigger dragon, with soulfire for more gold and a relic to choose. Pick the form you want at the top of the list: each gives its own bonus.",
        icon: "evolve"
      };
    case "firstRelic":
      return {
        title: "Relics last forever",
        body: "Equip up to 3 in the Relics tab and swap them any time. Finding one again levels it up.",
        icon: "relics"
      };
    case "firstBond": {
      const el = mates.find((e) => companionBonded(state, e)) ?? mates[0];
      const info = roster[el];
      return {
        title: `${info.name} has awakened!`,
        body: `Lv ${bondLevel}: ${perkText(info.stat, info.amount * bondLevel)} so far, and still growing. Spirits double their damage at levels 10, 25, 50, 100, then every 50.`,
        icon: { hatchling: el }
      };
    }
    case "ancient":
      return {
        title: "Ancient: your final form",
        body: `No more Evolves. Walk to the floor's last landmark: beat the guardian of stage ${evolveGoal(state)} and you can Rebirth.`,
        icon: "evolve"
      };
    case "growDrake":
    case "growYoung": {
      const g = IDLE_CONFIG.companions.growth[id === "growDrake" ? 1 : 2];
      return {
        title: id === "growDrake" ? "Your spirits grew brighter!" : "Your spirits are great spirits!",
        body: `Rebirth made them stronger: spirit damage ×${g.damageMultiplier}.${id === "growDrake" ? ` They grow again at depth ${IDLE_CONFIG.companions.growth[2].minDepth}.` : ""}`,
        icon: { hatchling: mates[0] }
      };
    }
    case "abilityFrenzy":
      return {
        title: "New ability: Frenzy",
        body: "Tap the Frenzy button on the battle scene to attack twice as fast for a short time. It recharges over a few minutes, even while you're away.",
        icon: "quickening"
      };
    case "abilityInferno":
      return {
        title: "New ability: Inferno",
        body: "Tap Inferno and every attack becomes a Breath that hits every enemy near the dragon, at least as hard as a Claw.",
        icon: "breath"
      };
    case "abilityGoldRush":
      return {
        title: "New ability: Gold Rush",
        body: "Tap Gold Rush for triple gold from every kill while it lasts. Save it for when you're about to Evolve, or use it whenever it's ready.",
        icon: "coin"
      };
    case "firstGuardian":
      return {
        title: "Zone Guardian",
        body: "Each zone walks you to a landmark on the horizon, and its last stage ends with one huge Zone Guardian. Beat it the first time for a burst of Ore and Shards. Beat the sixth landmark's guardian to Evolve.",
        icon: "skull"
      };
    case "eggStats":
      return {
        title: "Your egg left you a gift",
        body: `Your dragon is finding its feet, so it's time to shape it: the ${IDLE_CONFIG.egg.budget} essence from its egg buys egg stats (more damage, HP, speed, gold or crits) that last your whole game. Dragon tab, Egg stats. Undo is free.`,
        icon: "evolve"
      };
    case "firstDungeon":
      return {
        title: "A dungeon opened!",
        body: "Beating a landmark's guardian opens its dungeon. Spend a key to go room by room, pick a new skill after every fight, and face the guardian at the end. Clearing one blesses your dragon with more damage and gold forever.",
        icon: "dungeon"
      };
    case "firstForge":
      return {
        title: "The Forge is ready",
        body: "Stage bosses and elites drop Ore. Spend it in the Gear tab to forge a random piece for one of six slots. Keep the best and salvage the rest into Shards to level your gear. Gear is never lost.",
        icon: "anvil"
      };
    case "firstElite":
      return {
        title: "Elite wave ahead",
        body: "Every 10th stage ends with an elite wave with a trait: Swarm (more enemies), Armored (Claws do half), Swift (bites harder) or Shielded (Breath or Tail Swipe breaks it). Deeper zones add Giant (one huge enemy). Elites pay 5x gold.",
        icon: "skull"
      };
    case "firstDefeat":
      return {
        title: "Knocked back",
        body: "Enemies still standing wear your dragon down, and a long wave can knock it back a stage. It keeps farming there for gold. Buy Scales for more HP, or more damage to clear waves faster, and it pushes on by itself.",
        icon: "scales"
      };
    case "firstJewel":
      return {
        title: "A jewel!",
        body: "Stage bosses and elite waves drop jewels in their floor's color; Zone Guardians drop diamonds. Each kind gives a small permanent bonus, and they pile up with your gold in Relics → Hoard.",
        icon: "relics"
      };
    case "firstHoard":
      return {
        title: "The Dragon Hoard",
        body: "Rebirth filled your starscale pouch. Spend it on permanent upgrades in Relics → Hoard, under your treasure pile. Spending never lowers your starscale boost.",
        icon: "starscale"
      };
    case "firstBounty":
      return {
        title: "Bounty complete",
        body: "Bounties are short goals in the Stats tab. Claim this one for a burst of gold; a new bounty takes its place a little later.",
        icon: "coin"
      };
    case "rebirthReady":
      return {
        title: "Rebirth is ready",
        body: "Start over as a Hatchling, deeper in the Vault, keeping your egg and relics. Starscale makes every later life stronger; pushing further first earns more.",
        icon: "starscale"
      };
  }
}

export default function HintBanner({
  hint,
  state,
  onGo,
  onClose
}: {
  hint: { id: HintId; tab: HintTab };
  state: IdleState;
  onGo: () => void;
  onClose: () => void;
}) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [hint.id, enter]);

  const text = hintText(hint.id, state);
  const color = state.element ? elementTheme[state.element].primary : undefined;
  return (
    <Animated.View
      style={[
        styles.wrap,
        { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }
      ]}
    >
      <Pressable onPress={onGo} style={styles.card} accessibilityRole="button" accessibilityLabel={`${text.title}. ${text.body}`}>
        <View style={styles.kindle}>
          <Kindle size={58} mood={MOOD[hint.id] ?? "happy"} color={color} />
          <View style={styles.icon}>
            {typeof text.icon === "string" ? (
              <GameIcon name={text.icon} size={18} />
            ) : (
              <CompanionArt element={text.icon.hatchling} depth={state.depth} size={24} />
            )}
          </View>
        </View>
        <View style={styles.body}>
          <Text style={[styles.name, color ? { color } : null]}>KINDLE</Text>
          <Text style={styles.title}>{text.title}</Text>
          <Text style={styles.text}>{text.body}</Text>
          <Text style={styles.action}>{hint.tab && hint.tab !== "dragon" ? "Tap to open →" : "Tap to dismiss"}</Text>
        </View>
      </Pressable>
      {/* Beside the card, not inside it: a button can't sit inside another button. */}
      <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityRole="button" accessibilityLabel="Dismiss tip">
        <Text style={styles.closeText}>×</Text>
      </Pressable>
    </Animated.View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 70, left: 10, right: 10, zIndex: 30 },
  card: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
    paddingRight: 30,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.gold,
    backgroundColor: "rgba(16,12,28,0.94)",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8
  },
  kindle: { width: 58, alignItems: "center", justifyContent: "center" },
  name: { color: "#b98cff", fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  icon: {
    position: "absolute",
    right: -4,
    bottom: -6,
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center"
  },
  body: { flex: 1, gap: 3 },
  title: { color: c.gold, fontSize: 15, fontWeight: "900" },
  text: { color: c.text, fontSize: 12, lineHeight: 17 },
  action: { color: c.faint, fontSize: 11, fontWeight: "700", marginTop: 2 },
  close: { position: "absolute", top: 4, right: 8, padding: 4 },
  closeText: { color: c.muted, fontSize: 20, fontWeight: "700", lineHeight: 22 }
});
