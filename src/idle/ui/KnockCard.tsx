// Why the dragon was knocked back (idleKnock.ts), over the bottom of the fight:
// what beat it, what made that fight hard, and the cheapest upgrade that wins
// the stage back, with a button that buys exactly that. It opens when the
// dragon falls, folds to a small pill while it farms (tap to open again), and
// goes away once it has pushed past that stage.

import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { uiTheme } from "../../constants/theme";
import { IDLE_CONFIG } from "../idleConfig";
import { fixKind, knockDetail, knockHeadline, knockReason } from "../idleKnock";
import { formatNumber } from "../formatNumber";
import type { IdleLoop } from "../useIdleLoop";
import GoldIcon from "./GoldIcon";

// stageHeight: the fight's height; the card sits over its bottom edge, the pill in its bottom-right corner.
export default function KnockCard({ idle, stageHeight, held }: { idle: IdleLoop; stageHeight: number; held: boolean }) {
  const { state } = idle;
  const knock = state.lastKnock;
  const knockKey = knock ? `${knock.stage}:${state.stats.defeats ?? 0}` : "";
  // The advice runs the fight's own rules (a few dozen stage checks), so it's
  // worked out again only when something it depends on changes, or every few seconds.
  const bucket = Math.floor(Date.now() / 4000);
  const reason = useMemo(
    () => (knock ? knockReason(state) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [knockKey, state.stage, state.tier, state.depth, JSON.stringify(state.upgrades), bucket]
  );
  // A new knock-back opens it, once the fall and the "Knocked back!" banner
  // have played (OPEN_AFTER_MS). One from before the app opened (or while away)
  // starts folded. Folded once dismissed.
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const seenKey = useRef(knockKey);
  useEffect(() => {
    if (!knockKey || knockKey === seenKey.current) return;
    seenKey.current = knockKey;
    setWaiting(true);
    const t = setTimeout(() => {
      setWaiting(false);
      setOpen(true);
    }, OPEN_AFTER_MS);
    return () => {
      clearTimeout(t);
      setWaiting(false);
    };
  }, [knockKey]);

  // (A knock-back the effect above hasn't seen yet is just as new: hidden on that first frame too.)
  if (!reason || held || waiting || knockKey !== seenKey.current) return null;
  const fix = reason.fix;
  const name = fix ? IDLE_CONFIG.upgrades[fix.id].name : "";
  const afford = fix ? state.gold >= fix.gold : false;
  const buy = () => fix && idle.buy(fix.id, fix.levels);
  const fixText = fix ? `+${fix.levels} ${name}` : "";

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} style={[styles.pill, { top: stageHeight - 38 }]} accessibilityRole="button" accessibilityLabel="Why was my dragon knocked back?">
        <Text style={styles.pillText} numberOfLines={1}>
          {reason.ready ? `Strong enough for stage ${reason.stage}` : fix ? `Win stage ${reason.stage}: ${fixText}` : `Win stage ${reason.stage}: grow stronger`}
          <Text style={styles.pillMore}>{"  ·  Why?"}</Text>
        </Text>
      </Pressable>
    );
  }

  const detail = knockDetail(reason);
  return (
    <View style={[styles.wrap, { height: stageHeight - 6 }]} pointerEvents="box-none">
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.head}>
        <Text style={styles.kicker}>KNOCKED BACK</Text>
        <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fold the knock-back card">
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>
      <Text style={styles.headline}>{knockHeadline(reason)}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {reason.ready ? (
        <Text style={styles.fixText}>
          <Text style={styles.readyText}>Strong enough now.</Text> Your dragon pushes on to stage {reason.stage} as soon as it clears stage {state.stage}.
        </Text>
      ) : fix ? (
        <View style={styles.fixRow}>
          <Text style={styles.fixText}>
            Cheapest way to win it: <Text style={styles.fixStrong}>more {fixKind(fix.id)}</Text>. Your dragon keeps farming stage {state.stage} and pushes on by itself once it can win.
          </Text>
          <Pressable onPress={buy} disabled={!afford} style={[styles.buy, !afford && styles.buyOff]} accessibilityRole="button" accessibilityLabel={`Buy ${fixText}`}>
            <Text style={[styles.buyText, !afford && styles.buyTextOff]}>{fixText}</Text>
            <View style={styles.inline}>
              <GoldIcon size={12} />
              <Text style={[styles.buyCost, !afford && styles.buyTextOff]}>{formatNumber(fix.gold)}</Text>
            </View>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.fixText}>
          No single upgrade wins it soon. Evolve, forge gear or level your spirits. Your dragon keeps farming stage {state.stage} for gold meanwhile.
        </Text>
      )}
    </View>
    </View>
  );
}

// The battle view's knock-down (stagger, red flash) and its 1.8 s banner play first.
const OPEN_AFTER_MS = 2000;

const c = uiTheme.colors;
const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 0, left: 10, right: 10, justifyContent: "flex-end", zIndex: 14 },
  card: {
    padding: 12,
    gap: 6,
    borderRadius: uiTheme.radius.sm,
    backgroundColor: c.panelStrong,
    borderWidth: 1,
    borderColor: "rgba(255,120,140,0.55)",
    zIndex: 14,
    ...uiTheme.shadow
  },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  kicker: { color: "#ff8f9c", fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  close: { color: c.muted, fontSize: 16, fontWeight: "900" },
  headline: { color: c.text, fontSize: 15, fontWeight: "800" },
  detail: { color: c.muted, fontSize: 12, fontWeight: "700" },
  fixRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 },
  fixText: { flex: 1, color: c.muted, fontSize: 12, fontWeight: "600" },
  fixStrong: { color: c.text, fontWeight: "900" },
  readyText: { color: "#8fe3a1", fontWeight: "900" },
  buy: { alignItems: "center", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: c.gold },
  buyOff: { backgroundColor: c.panelRaised, borderWidth: 1, borderColor: c.border },
  buyText: { color: c.goldDark, fontSize: 13, fontWeight: "900" },
  buyCost: { color: c.goldDark, fontSize: 12, fontWeight: "800" },
  buyTextOff: { color: c.muted },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  pill: {
    position: "absolute",
    right: 10,
    maxWidth: "80%",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(40,8,16,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,120,140,0.5)",
    zIndex: 14
  },
  pillText: { color: c.text, fontSize: 12, fontWeight: "800" },
  pillMore: { color: "#ff8f9c", fontWeight: "900" }
});
