// Codex: what the player has met so far. Evolution forms (per element, by
// branch), the enemies of every Vault floor (silhouettes until fought on that
// floor) and the elite traits. Display only: the record lives in state.stats
// (formsSeen, floorsSeen, elitesSeen).

import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { replayEnemyIntro } from "./EnemyIntro";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG, type IdleElement, type VaultFloor } from "../idleConfig";
import { FORM_TREE } from "../formTree";
import { formId, formName } from "../idleForms";
import type { IdleState } from "../idleState";
import { floorGuardians, floorRoster } from "../idleVisuals";
import { guardianTitle } from "../idleRoster";
import { zoneName, zoneStages } from "../idleZones";
import { ELITE_LOOK } from "../IdleBattleView";

const c = uiTheme.colors;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every form path of a branch below the Hatchling, grouped by tier: Drake, Young, Dragon, Ancient. */
function branchPaths(b: number): number[][][] {
  const tiers: number[][][] = [[[b]]];
  for (let level = 1; level < 4; level += 1) {
    tiers.push(tiers[level - 1].flatMap((p) => [[...p, 0], [...p, 1]]));
  }
  return tiers;
}

/** Codex counts: discovered / total, over forms (all elements), enemies and elite traits. */
export function codexProgress(state: IdleState) {
  const s = state.stats;
  const forms = new Set(s.formsSeen ?? []);
  let formsSeen = 0;
  let formsTotal = 0;
  for (const el of IDLE_CONFIG.egg.elements) {
    FORM_TREE[el].forEach((_, b) =>
      branchPaths(b).forEach((tier) =>
        tier.forEach((p) => {
          formsTotal += 1;
          if (forms.has(formId(el, p))) formsSeen += 1;
        })
      )
    );
  }
  let enemiesSeen = 0;
  let enemiesTotal = 0;
  for (const floor of IDLE_CONFIG.floors) {
    for (const cute of [true, false]) {
      const n = new Set(floorRoster(floor, cute).map((e) => e.key)).size;
      enemiesTotal += n;
      if ((s.floorsSeen ?? []).includes(cute ? `cute-${floor}` : floor)) enemiesSeen += n;
    }
  }
  const elitesTotal = IDLE_CONFIG.elites.order.length;
  const elitesSeen = (s.elitesSeen ?? []).length;
  return { formsSeen, formsTotal, enemiesSeen, enemiesTotal, elitesSeen, elitesTotal, seen: formsSeen + enemiesSeen + elitesSeen, total: formsTotal + enemiesTotal + elitesTotal };
}

type Section = "forms" | "enemies" | "zones" | "elites";

export default function CodexList({ state }: { state: IdleState }) {
  const [section, setSection] = useState<Section>("forms");
  const p = codexProgress(state);
  const label: Record<Section, string> = {
    forms: `Forms ${p.formsSeen}/${p.formsTotal}`,
    enemies: `Enemies ${p.enemiesSeen}/${p.enemiesTotal}`,
    zones: `Zones ${(state.stats.zonesSeen ?? []).length}`,
    elites: `Elites ${p.elitesSeen}/${p.elitesTotal}`
  };
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.summary}>
        {p.seen} / {p.total} discovered. Evolve into new forms, push to new floors and beat elites to fill it in.
      </Text>
      <View style={styles.chips}>
        {(["forms", "enemies", "zones", "elites"] as const).map((k) => (
          <Pressable key={k} onPress={() => setSection(k)} style={[styles.chip, section === k && styles.chipActive]} accessibilityRole="tab" accessibilityState={{ selected: section === k }}>
            <Text style={[styles.chipText, section === k && styles.chipTextActive]}>{label[k]}</Text>
          </Pressable>
        ))}
      </View>
      {section === "forms" ? (
        <FormsSection state={state} />
      ) : section === "enemies" ? (
        <EnemiesSection state={state} />
      ) : section === "zones" ? (
        <ZonesSection state={state} />
      ) : (
        <ElitesSection state={state} />
      )}
    </ScrollView>
  );
}

const TIER_LABEL = ["Drake", "Young Dragon", "Dragon", "Ancient"];

function FormsSection({ state }: { state: IdleState }) {
  const [element, setElement] = useState<IdleElement>(state.element ?? "fire");
  const seen = new Set(state.stats.formsSeen ?? []);
  return (
    <View style={styles.section}>
      <View style={styles.chips}>
        {IDLE_CONFIG.egg.elements.map((el) => (
          <Pressable key={el} onPress={() => setElement(el)} style={[styles.chip, styles.chipSmall, element === el && styles.chipActive]}>
            <Text style={[styles.chipText, element === el && styles.chipTextActive]}>{cap(el)}</Text>
          </Pressable>
        ))}
      </View>
      {FORM_TREE[element].map((branch, b) => {
        const tiers = branchPaths(b);
        const found = tiers.flat().filter((path) => seen.has(formId(element, path))).length;
        return (
          <View key={branch.name} style={[styles.card, { borderColor: branch.color + "66" }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: branch.color }]}>{branch.name} branch</Text>
              <Text style={styles.count}>{found} / {tiers.flat().length}</Text>
            </View>
            <Text style={styles.idea}>{cap(branch.idea)}</Text>
            {tiers.map((paths, level) => (
              <View key={level} style={styles.tierRow}>
                <Text style={styles.tierLabel}>{TIER_LABEL[level]}</Text>
                <View style={styles.names}>
                  {paths.map((path) => {
                    const known = seen.has(formId(element, path));
                    return (
                      <Text key={path.join("-")} style={[styles.formName, known ? { color: c.text, borderColor: branch.color + "88" } : styles.unknown]}>
                        {known ? formName(element, path) : "???"}
                      </Text>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

function EnemiesSection({ state }: { state: IdleState }) {
  const floorsSeen = state.stats.floorsSeen ?? [];
  return (
    <View style={styles.section}>
      {IDLE_CONFIG.floors.flatMap((floor: VaultFloor) =>
        [true, false].map((cute) => {
          const known = floorsSeen.includes(cute ? `cute-${floor}` : floor);
          const roster = floorRoster(floor, cute).filter((e, i, all) => all.findIndex((o) => o.key === e.key) === i);
          return (
            <View key={`${floor}-${cute}`} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>{cap(floor)} floor · {cute ? "Hatchling critters" : "monsters"}</Text>
                <Text style={styles.count}>{known ? roster.length : 0} / {roster.length}</Text>
              </View>
              <View style={styles.enemyGrid}>
                {roster.map((e) => (
                  <Pressable
                    key={e.key}
                    style={styles.enemy}
                    disabled={!known}
                    onPress={() => replayEnemyIntro(e)}
                    accessibilityRole={known ? "button" : undefined}
                    accessibilityLabel={known ? `${e.name}: replay intro` : "Unknown enemy"}
                  >
                    <View style={[styles.enemyFrame, e.stageEnd && styles.bossFrame]}>
                      <Image source={e.image} resizeMode="contain" style={[styles.enemyImage, !known && styles.silhouette]} />
                    </View>
                    <Text style={[styles.enemyName, !known && styles.unknownText]} numberOfLines={2}>
                      {known ? e.name : "???"}
                      {known && e.stageEnd ? " (boss)" : ""}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {known ? <Text style={styles.hint}>Tap an enemy to replay its intro.</Text> : null}
              {!known ? <Text style={styles.hint}>{cute ? `Hatch on the ${cap(floor)} floor to meet them.` : `Fight on the ${cap(floor)} floor past Hatchling to meet them.`}</Text> : null}
            </View>
          );
        })
      )}
    </View>
  );
}

function ZonesSection({ state }: { state: IdleState }) {
  const seen = state.stats.zonesSeen ?? [];
  const beaten = state.stats.guardiansBeaten ?? [];
  return (
    <View style={styles.section}>
      <Text style={styles.idea}>Each zone walks to a landmark and ends in a Zone Guardian ({IDLE_CONFIG.zones.stagesByTier.join(" / ")} stages per zone, Hatchling to Ancient). Beat the last landmark's guardian to Evolve. Its first clear pays Ore and Shards.</Text>
      {IDLE_CONFIG.floors.map((floor: VaultFloor, fi: number) => {
        // The form this life meets this floor as (floors shift one per Rebirth): its zones' length.
        const n = IDLE_CONFIG.floors.length;
        const tier = (((fi - state.depth) % n) + n) % n;
        const zones = seen.filter((k) => k.startsWith(`${floor}:`)).map((k) => Number(k.split(":")[1]));
        const deepest = zones.length ? Math.max(...zones) : -1;
        const guardians = floorGuardians(floor);
        return (
          <View key={floor} style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>{cap(floor)} floor</Text>
              <Text style={styles.count}>{zones.length} found</Text>
            </View>
            {Array.from({ length: deepest + 2 }, (_, z) => {
              const known = zones.includes(z);
              const won = beaten.includes(`${floor}:${z}`);
              const g = guardians[z % guardians.length];
              return (
                <Pressable
                  key={z}
                  style={styles.zoneRow}
                  disabled={!won}
                  onPress={() => replayEnemyIntro({ ...g, name: guardianTitle(g.name), guardian: true })}
                  accessibilityRole={won ? "button" : undefined}
                >
                  <View style={[styles.zoneThumb, won && styles.bossFrame]}>
                    <Image source={g.image} resizeMode="contain" style={[styles.enemyImage, !won && styles.silhouette]} />
                  </View>
                  <View style={styles.zoneInfo}>
                    <Text style={[styles.zoneName, !known && styles.unknownText]}>{known ? zoneName(floor, z) : "???"}</Text>
                    <Text style={styles.hint}>
                      Stages {zoneStages(z, tier).first}–{zoneStages(z, tier).guardian} · {won ? `${guardianTitle(g.name)} beaten` : known ? "Guardian not beaten yet" : "Not reached"}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

function ElitesSection({ state }: { state: IdleState }) {
  const seen = state.stats.elitesSeen ?? [];
  return (
    <View style={styles.section}>
      <Text style={styles.idea}>Every {IDLE_CONFIG.elites.every}th stage ends with an elite wave. Elite kills pay {IDLE_CONFIG.elites.goldMultiplier}x gold.</Text>
      {IDLE_CONFIG.elites.order.map((trait) => {
        const look = ELITE_LOOK[trait];
        const known = seen.includes(trait);
        return (
          <View key={trait} style={[styles.card, known && { borderColor: look.color + "88" }]}>
            <Text style={[styles.cardTitle, { color: known ? look.color : c.faint }]}>{known ? look.name : "???"}</Text>
            <Text style={styles.idea}>{known ? cap(look.note) : "Beat an elite wave of this trait to learn it."}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 10, paddingBottom: 24 },
  summary: { color: c.muted, fontSize: 12 },
  section: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border },
  chipSmall: { paddingVertical: 4, paddingHorizontal: 9 },
  chipActive: { backgroundColor: c.gold, borderColor: c.gold },
  chipText: { color: c.muted, fontSize: 12, fontWeight: "800" },
  chipTextActive: { color: c.goldDark },
  card: { backgroundColor: c.panelRaised, borderColor: c.border, borderWidth: 1, borderRadius: uiTheme.radius.sm, padding: 12, gap: 6 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { color: c.gold, fontSize: 13, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  count: { color: c.faint, fontSize: 12, fontWeight: "800" },
  idea: { color: c.muted, fontSize: 12 },
  tierRow: { gap: 4 },
  tierLabel: { color: c.faint, fontSize: 11, fontWeight: "800" },
  names: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  formName: { fontSize: 11, fontWeight: "700", paddingVertical: 3, paddingHorizontal: 7, borderRadius: 8, borderWidth: 1, overflow: "hidden" },
  unknown: { color: c.faint, borderColor: c.border },
  enemyGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  enemy: { width: 70, alignItems: "center", gap: 3 },
  enemyFrame: { width: 58, height: 58, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(0,0,0,0.25)", padding: 4 },
  bossFrame: { borderColor: c.danger },
  enemyImage: { width: "100%", height: "100%" },
  silhouette: { tintColor: "#000", opacity: 0.55 },
  enemyName: { color: c.text, fontSize: 10, fontWeight: "700", textAlign: "center" },
  unknownText: { color: c.faint },
  hint: { color: c.faint, fontSize: 11 },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  zoneThumb: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: "rgba(0,0,0,0.25)", padding: 3 },
  zoneInfo: { flex: 1 },
  zoneName: { color: c.text, fontSize: 13, fontWeight: "800" }
});
