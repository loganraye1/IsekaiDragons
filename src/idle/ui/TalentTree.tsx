// The talent tree: a card in the Dragon tab (level, XP, free points) that opens
// the full tree. Three branches side by side (Fang / Sweep / Flame), four rows
// each; a row opens once enough points are spent in its branch. Tap a talent
// to read it, then Learn. Reset takes every point back for gold.

import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { formatNumber } from "../formatNumber";
import { respecCost, type IdleState } from "../idleState";
import {
  BRANCHES,
  canLearn,
  levelInfo,
  pointsFree,
  pointsSpent,
  rankOf,
  rowNeeds,
  rowOpen,
  TALENT_CONFIG,
  TALENT_ORDER,
  TALENTS,
  type TalentBranch,
  type TalentId
} from "../idleTalents";
import GameIcon, { type IconName } from "./GameIcon";
import GoldIcon from "./GoldIcon";

const c = uiTheme.colors;
const BRANCH_ICON: Record<TalentBranch, IconName> = { fang: "claws", sweep: "tail", flame: "breath" };
const ROWS = [0, 1, 2, 3];

/** The Dragon tab's card: level, XP bar and free points; opens the tree. */
export function TalentCard({ state, onOpen }: { state: IdleState; onOpen: () => void }) {
  const info = levelInfo(state.talents?.xp ?? 0);
  const free = pointsFree(state.talents);
  const maxed = info.need === 0;
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Talents: level ${info.level}, ${free} points to spend`} style={[styles.card, free > 0 && styles.cardReady]}>
      <View style={[styles.levelBadge, free > 0 && styles.levelBadgeReady]}>
        <Text style={styles.levelKicker}>LV</Text>
        <Text style={styles.levelNumber}>{info.level}</Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>Talents</Text>
        <View style={styles.xpTrack}>
          <View style={[styles.xpFill, { width: `${maxed ? 100 : Math.min(100, (info.into / info.need) * 100)}%` }]} />
        </View>
        <Text style={styles.cardNote}>{maxed ? "Max level" : `${formatNumber(info.into)} / ${formatNumber(info.need)} XP · 1 XP a kill · resets on Evolve`}</Text>
      </View>
      {free > 0 ? (
        <View style={styles.pointsPill}>
          <Text style={styles.pointsPillText}>{free} {free === 1 ? "point" : "points"}</Text>
        </View>
      ) : (
        <Text style={styles.openText}>Open ›</Text>
      )}
    </Pressable>
  );
}

/** The full tree, over the whole screen. */
export function TalentTreeModal({
  state,
  visible,
  onClose,
  onLearn,
  onRespec
}: {
  state: IdleState;
  visible: boolean;
  onClose: () => void;
  onLearn: (id: TalentId) => void;
  onRespec: () => void;
}) {
  const [picked, setPicked] = useState<TalentId | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const t = state.talents;
  const info = levelInfo(t?.xp ?? 0);
  const free = pointsFree(t);
  const spent = pointsSpent(t);
  const cost = respecCost(state);
  const canReset = spent > 0 && state.gold >= cost;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Talents</Text>
            <Text style={styles.subtitle}>
              Level {info.level} · {free} {free === 1 ? "point" : "points"} to spend · {spent} spent
            </Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close talents" style={styles.close}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.treeContent}>
          <View style={styles.branches}>
            {BRANCHES.map((b) => (
              <View key={b.id} style={styles.branch}>
                <View style={[styles.branchHead, { borderColor: b.color }]}>
                  <GameIcon name={BRANCH_ICON[b.id]} size={18} />
                  <View>
                    <Text style={[styles.branchName, { color: b.color }]}>{b.name}</Text>
                    <Text style={styles.branchAttack}>
                      {b.attack} · {pointsSpent(t, b.id)}
                    </Text>
                  </View>
                </View>
                {ROWS.map((row) => {
                  const ids = TALENT_ORDER.filter((id) => TALENTS[id].branch === b.id && TALENTS[id].row === row);
                  const open = rowOpen(t, b.id, row);
                  return (
                    <View key={row} style={styles.rowWrap}>
                      {row > 0 ? <View style={[styles.link, { backgroundColor: open ? b.color : "rgba(255,255,255,0.12)" }]} /> : null}
                      {!open ? <Text style={styles.rowLock}>{rowNeeds(row)} in {b.name}</Text> : null}
                      <View style={styles.rowNodes}>
                        {ids.map((id) => (
                          <TalentNode key={id} id={id} state={state} color={b.color} open={open} picked={picked === id} onPress={() => setPicked(id)} />
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
          <Text style={styles.footNote}>
            Each row opens once {TALENT_CONFIG.rowCost} points per row are spent in its branch. Your level and talents start over when you Evolve.
          </Text>
        </ScrollView>

        {/* The picked talent: what it does now and next, and Learn */}
        <View style={styles.detail}>
          {picked ? (
            <TalentDetail id={picked} state={state} onLearn={() => onLearn(picked)} />
          ) : (
            <Text style={styles.detailHint}>Tap a talent to see what it does.</Text>
          )}
          <View style={styles.resetRow}>
            <Pressable
              disabled={!canReset}
              onPress={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                setConfirmReset(false);
                onRespec();
              }}
              accessibilityRole="button"
              accessibilityLabel={`Reset talents for ${formatNumber(cost)} gold`}
              style={[styles.resetButton, !canReset && styles.disabled, confirmReset && styles.resetConfirm]}
            >
              <Text style={styles.resetText}>{confirmReset ? "Tap again to reset" : "Reset talents"}</Text>
              <View style={styles.inline}>
                <GoldIcon size={13} />
                <Text style={styles.resetCost}>{formatNumber(cost)}</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function TalentNode({ id, state, color, open, picked, onPress }: { id: TalentId; state: IdleState; color: string; open: boolean; picked: boolean; onPress: () => void }) {
  const def = TALENTS[id];
  const r = rankOf(state.talents, id);
  const learnable = canLearn(state.talents, id);
  const full = r >= def.max;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${def.name}, rank ${r} of ${def.max}${open ? "" : ", locked"}`}
      style={[
        styles.node,
        def.stat ? styles.nodeStat : null,
        { borderColor: r > 0 ? color : "rgba(255,255,255,0.18)" },
        r > 0 && { backgroundColor: `${color}2a` },
        !open && styles.nodeLocked,
        learnable && styles.nodeLearnable,
        picked && styles.nodePicked
      ]}
    >
      {open ? <GameIcon name={BRANCH_ICON[def.branch]} size={def.stat ? 16 : 20} /> : <GameIcon name="lock" size={14} />}
      <Text style={[styles.nodeName, !open && styles.dim]} numberOfLines={2}>
        {def.name}
      </Text>
      <Text style={[styles.nodeRank, full && { color }]}>
        {r}/{def.max}
      </Text>
    </Pressable>
  );
}

function TalentDetail({ id, state, onLearn }: { id: TalentId; state: IdleState; onLearn: () => void }) {
  const def = TALENTS[id];
  const r = rankOf(state.talents, id);
  const learnable = canLearn(state.talents, id);
  const open = rowOpen(state.talents, def.branch, def.row);
  const branch = BRANCHES.find((b) => b.id === def.branch)!;
  const why = r >= def.max ? "Fully learned" : !open ? `Needs ${rowNeeds(def.row)} points in ${branch.name}` : pointsFree(state.talents) <= 0 ? "No points: level up by defeating enemies" : null;
  return (
    <View style={styles.detailBody}>
      <View style={styles.detailText}>
        <Text style={styles.detailName}>
          {def.name} <Text style={styles.detailRank}>{r}/{def.max}</Text>
        </Text>
        {r > 0 ? <Text style={styles.detailNow}>Now: {def.text(r)}</Text> : null}
        {r < def.max ? <Text style={styles.detailNext}>{r > 0 ? "Next: " : ""}{def.text(r + 1)}</Text> : null}
        {why ? <Text style={styles.detailWhy}>{why}</Text> : null}
      </View>
      <Pressable
        disabled={!learnable}
        onPress={onLearn}
        accessibilityRole="button"
        accessibilityLabel={`Learn ${def.name}`}
        style={[styles.learnButton, { backgroundColor: branch.color }, !learnable && styles.disabled]}
      >
        <Text style={styles.learnText}>Learn</Text>
        <Text style={styles.learnCost}>1 point</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: uiTheme.radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.panelRaised },
  cardReady: { borderColor: c.gold, backgroundColor: "rgba(248,217,135,0.1)" },
  levelBadge: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: c.borderStrong, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.35)" },
  levelBadgeReady: { borderColor: c.gold },
  levelKicker: { color: c.faint, fontSize: 9, fontWeight: "900", marginBottom: -3 },
  levelNumber: { color: c.text, fontSize: 18, fontWeight: "900" },
  cardBody: { flex: 1, gap: 3 },
  cardTitle: { color: c.text, fontSize: 15, fontWeight: "800" },
  xpTrack: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" },
  xpFill: { height: "100%", backgroundColor: "#b98cff" },
  cardNote: { color: c.faint, fontSize: 11 },
  pointsPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: c.gold },
  pointsPillText: { color: c.goldDark, fontSize: 12, fontWeight: "900" },
  openText: { color: c.muted, fontSize: 13, fontWeight: "800" },

  screen: { flex: 1, backgroundColor: c.ink },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 18, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: c.panel },
  title: { color: c.text, fontSize: 22, fontWeight: "900" },
  subtitle: { color: c.muted, fontSize: 12, fontWeight: "700" },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.panelRaised },
  closeText: { color: c.text, fontSize: 16, fontWeight: "900" },
  treeContent: { padding: 10, paddingBottom: 24 },
  branches: { flexDirection: "row", gap: 6 },
  branch: { flex: 1, alignItems: "stretch" },
  branchHead: { flexDirection: "row", alignItems: "center", gap: 6, padding: 6, borderRadius: 10, borderWidth: 1, backgroundColor: c.panelRaised, marginBottom: 4 },
  branchName: { fontSize: 14, fontWeight: "900" },
  branchAttack: { color: c.faint, fontSize: 10, fontWeight: "700" },
  rowWrap: { alignItems: "center", paddingTop: 14 },
  link: { position: "absolute", top: 0, width: 3, height: 14, borderRadius: 2 },
  rowLock: { color: c.faint, fontSize: 9, fontWeight: "800", marginBottom: 3 },
  rowNodes: { flexDirection: "row", gap: 4, justifyContent: "center" },
  node: { width: 64, minHeight: 76, paddingVertical: 6, paddingHorizontal: 3, borderRadius: 14, borderWidth: 2, alignItems: "center", gap: 2, backgroundColor: "rgba(0,0,0,0.35)" },
  nodeStat: { borderRadius: 32 },
  nodeLocked: { opacity: 0.45 },
  nodeLearnable: { shadowColor: c.gold, shadowOpacity: 0.7, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  nodePicked: { borderColor: c.text, transform: [{ scale: 1.05 }] },
  nodeName: { color: c.text, fontSize: 10, fontWeight: "800", textAlign: "center" },
  nodeRank: { color: c.muted, fontSize: 11, fontWeight: "900" },
  dim: { color: c.faint },
  footNote: { color: c.faint, fontSize: 11, textAlign: "center", marginTop: 14, paddingHorizontal: 12 },

  detail: { borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.panel, padding: 12, gap: 10 },
  detailHint: { color: c.muted, fontSize: 13, textAlign: "center", paddingVertical: 10 },
  detailBody: { flexDirection: "row", alignItems: "center", gap: 10 },
  detailText: { flex: 1, gap: 3 },
  detailName: { color: c.text, fontSize: 16, fontWeight: "900" },
  detailRank: { color: c.muted, fontSize: 13, fontWeight: "800" },
  detailNow: { color: c.green, fontSize: 12 },
  detailNext: { color: c.text, fontSize: 12 },
  detailWhy: { color: c.faint, fontSize: 11, fontStyle: "italic" },
  learnButton: { minWidth: 76, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, alignItems: "center" },
  learnText: { color: c.goldDark, fontSize: 15, fontWeight: "900" },
  learnCost: { color: c.goldDark, fontSize: 10, fontWeight: "800" },
  disabled: { opacity: 0.35 },
  resetRow: { flexDirection: "row", justifyContent: "flex-end" },
  resetButton: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border },
  resetConfirm: { borderColor: c.danger, backgroundColor: "rgba(255,120,79,0.15)" },
  resetText: { color: c.muted, fontSize: 12, fontWeight: "800" },
  resetCost: { color: c.gold, fontSize: 12, fontWeight: "900" },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 }
});
