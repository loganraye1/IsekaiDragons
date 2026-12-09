// Bottom tab bar. Dragon, Relics and Settings work; Companions and Stats are
// locked placeholders until those systems exist. The Dragon tab's icon is the
// player's own dragon sprite (existing art); the rest come from the game icon set.

import { Pressable, StyleSheet, Text, View } from "react-native";
import DragonImage from "../../components/DragonImage";
import { uiTheme } from "../../constants/theme";
import type { IdleState } from "../idleState";
import GameIcon, { type IconName } from "./GameIcon";
import { IDLE_DRAGON_LOOK, dragonElement, tierArt } from "../idleVisuals";

export type IdleTab = "dragon" | "companions" | "relics" | "stats" | "settings";

const TABS: Array<{ key: IdleTab; label: string; icon: IconName | null; locked: boolean }> = [
  { key: "dragon", label: "Dragon", icon: null, locked: false },
  { key: "companions", label: "Companions", icon: "companions", locked: true },
  { key: "relics", label: "Relics", icon: "relics", locked: false },
  { key: "stats", label: "Stats", icon: "stats", locked: true },
  { key: "settings", label: "Settings", icon: "settings", locked: false }
];

export default function IdleTabBar({ tab, onTab, state }: { tab: IdleTab; onTab: (tab: IdleTab) => void; state: IdleState }) {
  return (
    <View style={styles.bar}>
      {TABS.map((t) => {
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
            <View style={styles.iconBox}>
              {t.key === "dragon" ? (
                <DragonImage
                  element={dragonElement(state.element)}
                  stage={tierArt(state.tier).stage}
                  dragonClass={IDLE_DRAGON_LOOK.dragonClass}
                  path={IDLE_DRAGON_LOOK.path}
                  size={30}
                />
              ) : t.icon ? (
                <GameIcon name={t.icon} size={26} />
              ) : null}
              {t.locked ? (
                <View style={styles.lock}>
                  <GameIcon name="lock" size={13} />
                </View>
              ) : null}
            </View>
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
  label: { color: c.muted, fontSize: 10, fontWeight: "700" },
  labelActive: { color: c.gold }
});
