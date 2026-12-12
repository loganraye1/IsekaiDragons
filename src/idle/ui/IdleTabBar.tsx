// Bottom tab bar (Dragon, Spirits, Gear, Relics, Arena, Stats, Settings). Spirits stays locked until the first spirit joins,
// Gear and the Arena until the first Evolve, Relics until the first jewel or relic
// (idleUnlocks); the Arena is left out of builds without it (arena.enabled). The Dragon tab's icon is the
// player's own dragon sprite (existing art); the rest come from the game icon set.

import { Pressable, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { uiTheme } from "../../constants/theme";
import { clutchMates, companionUnlocked, type IdleState } from "../idleState";
import { arenaUnlocked } from "../idlePvp";
import { anyDungeonUnlocked } from "../idleDungeon";
import { arenaInBuild, gearOpen, relicsTabOpen } from "../idleUnlocks";
import GameIcon, { type IconName } from "./GameIcon";
import CoachMark from "./CoachMark";
import { dragonElement, dragonLook, tierArt } from "../idleVisuals";

// "event" (the seasonal event) opens from the Dragon tab's banner, not the bar.
export type IdleTab = "dragon" | "companions" | "gear" | "relics" | "dungeons" | "arena" | "shop" | "stats" | "settings" | "event";

const TABS: Array<{ key: IdleTab; label: string; icon: IconName | null; locked: boolean }> = [
  { key: "dragon", label: "Dragon", icon: null, locked: false },
  { key: "companions", label: "Spirits", icon: "companions", locked: false },
  { key: "gear", label: "Gear", icon: "anvil", locked: false },
  { key: "relics", label: "Relics", icon: "relics", locked: false },
  { key: "dungeons", label: "Dungeons", icon: "dungeon", locked: false },
  { key: "arena", label: "Arena", icon: "arena", locked: false },
  { key: "shop", label: "Shop", icon: "dragonstone", locked: false },
  { key: "stats", label: "Stats", icon: "stats", locked: false },
  { key: "settings", label: "Settings", icon: "settings", locked: false }
];

export default function IdleTabBar({
  tab,
  onTab,
  state,
  dots = [],
  point = null
}: {
  tab: IdleTab;
  onTab: (tab: IdleTab) => void;
  state: IdleState;
  // Tabs with something new a tip pointed at, not visited yet.
  dots?: IdleTab[];
  // The tab a tip on screen is about: Kindle points at it.
  point?: IdleTab | null;
}) {
  return (
    <View style={styles.bar}>
      {TABS.filter((tabDef) => tabDef.key !== "arena" || arenaInBuild()).map((tabDef) => {
        const locked =
          tabDef.key === "companions"
            ? !companionUnlocked(state, clutchMates(state.element)[0])
            : tabDef.key === "arena"
              ? !arenaUnlocked(state)
              : tabDef.key === "gear"
                ? !gearOpen(state)
                : tabDef.key === "relics"
                  ? !relicsTabOpen(state)
                  : tabDef.key === "dungeons"
                    ? !anyDungeonUnlocked(state)
                    : false;
        // Tabs appear as they open, one at a time, instead of a row of padlocks.
        if (locked) return null;
        const t = { ...tabDef, locked };
        const active = t.key === tab;
        return (
          <Pressable
            key={t.key}
            disabled={t.locked}
            onPress={() => onTab(t.key)}
            style={[styles.tab, active && styles.tabActive, t.locked && styles.tabLocked]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled: t.locked }}
            accessibilityLabel={t.locked ? `${t.label}, locked` : t.label}
          >
            <CoachMark on={point === t.key} from="above" style={styles.iconBox} radius={10}>
              {t.key === "dragon" ? (
                <DragonImage
                  element={dragonElement(state.element)}
                  stage={tierArt(state.tier).stage}
                  dragonClass={dragonLook(state).dragonClass}
                  path={dragonLook(state).path}
                  size={30}
                />
              ) : t.icon ? (
                <GameIcon name={t.icon} size={26} />
              ) : null}
              {dots.includes(t.key) && !t.locked && !active ? <View style={styles.dot} /> : null}
              {t.locked ? (
                <View style={styles.lock}>
                  <GameIcon name="lock" size={13} />
                </View>
              ) : null}
            </CoachMark>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const c = uiTheme.colors;
const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: c.border,
    backgroundColor: c.panelStrong,
    paddingTop: 6,
    paddingBottom: 4,
    paddingHorizontal: 4
  },
  tab: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 4, borderRadius: 12 },
  tabActive: { backgroundColor: "rgba(248,217,135,0.14)" },
  tabLocked: { opacity: 0.4 },
  iconBox: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },

  lock: { position: "absolute", right: -5, bottom: -3 },
  dot: {
    position: "absolute",
    right: -4,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#ff6b5a",
    borderWidth: 2,
    borderColor: c.panelStrong
  },
  label: { color: c.muted, fontSize: 10, fontWeight: "700" },
  labelActive: { color: c.gold }
});
